import { Injectable, Logger } from '@nestjs/common';
import { spawn, ChildProcess } from 'child_process';
import * as fs from 'fs';
import { URL } from 'node:url';
import { anonymizeProxy, closeAnonymizedProxy } from 'proxy-chain';
import { BrowserLauncherPort } from '../../domain/ports/browser-launcher.port';
import { normalizeChromeProxyServer } from '../../shared/normalize-chrome-proxy';
import {
  redactProxyUserInfoForLog,
  shortenPathForLog,
} from '../../shared/safe-log';

/**
 * Chrome often reports ERR_NO_SUPPORTED_PROXIES for authenticated HTTP proxies when
 * credentials are embedded in --proxy-server. proxy-chain exposes a local no-auth proxy
 * that forwards with upstream auth.
 * @see https://github.com/apify/proxy-chain#anonymizeproxy
 */
@Injectable()
export class ChromeLauncherAdapter implements BrowserLauncherPort {
  private readonly logger = new Logger(ChromeLauncherAdapter.name);

  /** profilePath (user-data-dir) → http://127.0.0.1:port returned by anonymizeProxy */
  private static readonly anonymizedProxyByProfileDir = new Map<
    string,
    string
  >();

  async launch(params: {
    profilePath: string;
    port: number;
    proxy?: string;
  }): Promise<{ process: unknown; pid: number }> {
    const chromePath = this.resolveChromeExecutable();
    const args = [
      `--user-data-dir=${params.profilePath}`,
      `--remote-debugging-port=${params.port}`,
      '--no-first-run',
      '--no-default-browser-check',
    ];
    let proxyServerForChrome: string | undefined;
    let chromeProxyArg: string | undefined;

    if (!params.proxy?.trim()) {
      await this.closeLocalProxyBridge(params.profilePath);
    }

    if (params.proxy) {
      const raw = params.proxy.trim();
      proxyServerForChrome = normalizeChromeProxyServer(raw);
      if (proxyServerForChrome !== raw) {
        this.logger.debug(
          `event=sun_browser.chrome.proxy_normalized raw=${redactProxyUserInfoForLog(raw)} normalized=${redactProxyUserInfoForLog(proxyServerForChrome)}`,
        );
      }

      chromeProxyArg = await this.resolveProxyForChrome(
        params.profilePath,
        proxyServerForChrome,
      );

      args.push('--disable-quic');
      args.push('--disable-http2');
      args.push(`--proxy-server=${chromeProxyArg}`);
      args.push('--proxy-bypass-list=<-loopback>');

      const extra = process.env.SUN_BROWSER_CHROME_EXTRA_ARGS?.trim();
      if (extra) {
        args.push(...extra.split(/\s+/).filter(Boolean));
        this.logger.log('event=sun_browser.chrome.extra_args_from_env applied');
      }
    }

    this.logger.log(
      `event=sun_browser.chrome.spawn chromePath=${chromePath} remoteDebuggingPort=${params.port} userDataDir=${shortenPathForLog(params.profilePath)} hasProxy=${Boolean(params.proxy)} proxyServer=${redactProxyUserInfoForLog(proxyServerForChrome ?? '') || 'none'} chromeProxyArg=${chromeProxyArg ? redactProxyUserInfoForLog(chromeProxyArg) : 'none'} bypassLoopback=${Boolean(params.proxy)}`,
    );
    this.logger.debug(
      `event=sun_browser.chrome.args args=${JSON.stringify(
        args.map((a) =>
          a.startsWith('--proxy-server=')
            ? `--proxy-server=${redactProxyUserInfoForLog(a.slice('--proxy-server='.length))}`
            : a.startsWith('--user-data-dir=')
              ? `--user-data-dir=${shortenPathForLog(a.slice('--user-data-dir='.length))}`
              : a,
        ),
      )}`,
    );

    const child = spawn(chromePath, args, {
      detached: true,
      stdio: 'ignore',
    }) as ChildProcess;
    child.unref();

    child.on('error', (err: Error) => {
      this.logger.error(
        `event=sun_browser.chrome.spawn_error message=${err.message}`,
        err.stack,
      );
    });

    if (child.pid === undefined) {
      this.logger.error('event=sun_browser.chrome.no_pid chrome failed to report PID');
      return Promise.reject(
        new Error(
          'Failed to start Chrome; set CHROME_PATH or install Chrome/Chromium',
        ),
      );
    }

    this.logger.log(
      `event=sun_browser.chrome.spawned pid=${child.pid} remoteDebuggingPort=${params.port}`,
    );

    return Promise.resolve({ process: child, pid: child.pid });
  }

  /**
   * When upstream proxy has credentials, start (or refresh) local proxy-chain bridge.
   */
  private async resolveProxyForChrome(
    profilePath: string,
    normalizedProxy: string,
  ): Promise<string> {
    const skip =
      process.env.SUN_BROWSER_SKIP_LOCAL_PROXY_BRIDGE?.trim() === '1' ||
      process.env.SUN_BROWSER_SKIP_LOCAL_PROXY_BRIDGE?.toLowerCase() === 'true';
    if (skip) {
      this.logger.warn(
        'event=sun_browser.chrome.local_proxy_bridge_disabled env=SUN_BROWSER_SKIP_LOCAL_PROXY_BRIDGE',
      );
      return normalizedProxy;
    }

    const upstream = normalizedProxy.split(',')[0]?.trim() ?? normalizedProxy;
    let needsBridge = false;
    try {
      const u = new URL(upstream);
      needsBridge = Boolean(u.username || u.password);
    } catch {
      return normalizedProxy;
    }

    if (!needsBridge) {
      await this.closeLocalProxyBridge(profilePath);
      return upstream;
    }

    await this.closeLocalProxyBridge(profilePath);

    try {
      const localUrl = await anonymizeProxy(upstream);
      ChromeLauncherAdapter.anonymizedProxyByProfileDir.set(
        profilePath,
        localUrl,
      );
      this.logger.log(
        `event=sun_browser.chrome.local_proxy_bridge_started profileDir=${shortenPathForLog(profilePath)} localUrl=${localUrl}`,
      );
      return localUrl;
    } catch (err) {
      this.logger.error(
        `event=sun_browser.chrome.local_proxy_bridge_failed message=${err instanceof Error ? err.message : String(err)}`,
        err instanceof Error ? err.stack : undefined,
      );
      return upstream;
    }
  }

  private async closeLocalProxyBridge(profilePath: string): Promise<void> {
    const prev =
      ChromeLauncherAdapter.anonymizedProxyByProfileDir.get(profilePath);
    if (!prev) {
      return;
    }
    ChromeLauncherAdapter.anonymizedProxyByProfileDir.delete(profilePath);
    try {
      const closed = await closeAnonymizedProxy(prev, true);
      this.logger.log(
        `event=sun_browser.chrome.local_proxy_bridge_closed profileDir=${shortenPathForLog(profilePath)} localUrl=${prev} closed=${closed}`,
      );
    } catch (err) {
      this.logger.warn(
        `event=sun_browser.chrome.local_proxy_bridge_close_error localUrl=${prev} message=${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private resolveChromeExecutable(): string {
    const fromEnv = process.env.CHROME_PATH?.trim();
    if (fromEnv) {
      return fromEnv;
    }

    if (process.platform === 'darwin') {
      const chrome =
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
      if (fs.existsSync(chrome)) {
        return chrome;
      }
      const chromium = '/Applications/Chromium.app/Contents/MacOS/Chromium';
      if (fs.existsSync(chromium)) {
        return chromium;
      }
      return chrome;
    }

    if (process.platform === 'win32') {
      const chrome =
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
      if (fs.existsSync(chrome)) {
        return chrome;
      }
      const chromeX86 =
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe';
      if (fs.existsSync(chromeX86)) {
        return chromeX86;
      }
      return chrome;
    }

    return 'google-chrome';
  }
}
