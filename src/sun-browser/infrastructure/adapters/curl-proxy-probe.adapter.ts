import { Injectable, Logger } from '@nestjs/common';
import { spawn } from 'child_process';
import {
  ProxyProbePort,
  ProxyProbeResult,
} from '../../domain/ports/proxy-probe.port';
import { redactProxyUserInfoForLog } from '../../shared/safe-log';

/**
 * Checks reachability of an HTTPS URL via an HTTP/SOCKS proxy using the system `curl`
 * (same machine as the API). Useful to separate “proxy is broken” from “Chrome flags/profile”.
 */
@Injectable()
export class CurlProxyProbeAdapter implements ProxyProbePort {
  private readonly logger = new Logger(CurlProxyProbeAdapter.name);

  async probe(proxyUrl: string, targetUrl: string): Promise<ProxyProbeResult> {
    this.logger.log(
      `event=sun_browser.curl_probe.start proxy=${redactProxyUserInfoForLog(proxyUrl)} targetUrl=${targetUrl}`,
    );

    const args = [
      '--proxy',
      proxyUrl,
      '-sS',
      '-o',
      '/dev/null',
      '-w',
      '%{http_code}',
      '--connect-timeout',
      '15',
      '--max-time',
      '30',
      '-L',
      targetUrl,
    ];

    return new Promise((resolve) => {
      let settled = false;
      const finish = (result: ProxyProbeResult) => {
        if (!settled) {
          settled = true;
          this.logger.log(
            `event=sun_browser.curl_probe.done proxy=${redactProxyUserInfoForLog(proxyUrl)} targetUrl=${targetUrl} exitCode=${result.exitCode} curlAvailable=${result.curlAvailable} stdout=${result.stdout.slice(0, 32)} stderrLen=${result.stderr.length}`,
          );
          if (result.stderr) {
            this.logger.debug(
              `event=sun_browser.curl_probe.stderr proxy=${redactProxyUserInfoForLog(proxyUrl)} stderr=${result.stderr.slice(0, 500)}`,
            );
          }
          resolve(result);
        }
      };

      const child = spawn('curl', args, {
        env: process.env,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let stdout = '';
      let stderr = '';
      child.stdout?.on('data', (chunk: Buffer) => {
        stdout += chunk.toString();
      });
      child.stderr?.on('data', (chunk: Buffer) => {
        stderr += chunk.toString();
      });
      child.on('error', (err: NodeJS.ErrnoException) => {
        this.logger.warn(
          `event=sun_browser.curl_probe.spawn_error proxy=${redactProxyUserInfoForLog(proxyUrl)} message=${err.message} code=${err.code ?? ''}`,
        );
        finish({
          exitCode: null,
          stdout: stdout.trim(),
          stderr: [stderr.trim(), err.message].filter(Boolean).join('\n'),
          curlAvailable: err.code !== 'ENOENT',
        });
      });
      child.on('close', (code) => {
        finish({
          exitCode: code,
          stdout: stdout.trim(),
          stderr: stderr.trim(),
          curlAvailable: true,
        });
      });
    });
  }
}
