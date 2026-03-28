import { Logger } from '@nestjs/common';
import { ProxyProbePort } from '../../domain/ports/proxy-probe.port';
import { normalizeChromeProxyServer } from '../../shared/normalize-chrome-proxy';
import {
  PROXY_TEST_TARGETS,
  type ProxyTestTargetKey,
} from '../../shared/proxy-test-targets';
import { redactProxyUserInfoForLog } from '../../shared/safe-log';

export type TestProxyConnectivityInput = {
  proxy: string;
  target?: ProxyTestTargetKey;
};

export type TestProxyConnectivityResult = {
  ok: boolean;
  proxyRaw: string;
  proxyNormalized: string;
  proxyUsedForTest: string;
  target: ProxyTestTargetKey;
  targetUrl: string;
  httpStatusCode: string | null;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  curlAvailable: boolean;
  summary: string;
};

export class TestProxyConnectivityUseCase {
  private readonly logger = new Logger(TestProxyConnectivityUseCase.name);

  constructor(private readonly probe: ProxyProbePort) {}

  async execute(input: TestProxyConnectivityInput): Promise<TestProxyConnectivityResult> {
    const targetKey = input.target ?? 'ipify';
    const targetUrl = PROXY_TEST_TARGETS[targetKey];
    const proxyRaw = input.proxy.trim();
    const proxyNormalized = normalizeChromeProxyServer(proxyRaw);
    const parts = proxyNormalized.split(',').map((p) => p.trim());
    const proxyUsedForTest = parts[0] ?? proxyNormalized;

    this.logger.log(
      `event=sun_browser.proxy_test.start target=${targetKey} proxyNormalized=${redactProxyUserInfoForLog(proxyNormalized)}`,
    );

    const {
      exitCode,
      stdout,
      stderr,
      curlAvailable,
    } = await this.probe.probe(proxyUsedForTest, targetUrl);

    if (!curlAvailable) {
      this.logger.warn(
        `event=sun_browser.proxy_test.no_curl target=${targetKey} proxy=${redactProxyUserInfoForLog(proxyUsedForTest)}`,
      );
      return {
        ok: false,
        proxyRaw,
        proxyNormalized,
        proxyUsedForTest,
        target: targetKey,
        targetUrl,
        httpStatusCode: null,
        exitCode,
        stdout,
        stderr,
        curlAvailable: false,
        summary:
          '`curl` was not found on this machine. Install curl or run the same command locally to test the proxy.',
      };
    }

    const httpStatusCode = /^\d{3}$/.test(stdout) ? stdout : null;
    const ok =
      exitCode === 0 &&
      httpStatusCode !== null &&
      (httpStatusCode.startsWith('2') || httpStatusCode === '204');

    let summary: string;
    if (ok) {
      summary = `Proxy accepted the request and the target returned HTTP ${httpStatusCode}. Traffic from this host through the proxy works; if Chrome still shows ERR_NO_SUPPORTED_PROXIES, compare \`proxyUsedForTest\` with Chrome \`--proxy-server\` (first entry if comma-separated) and try a clean profile or SOCKS5h if your vendor recommends it.`;
    } else if (exitCode !== 0) {
      summary =
        'curl could not complete the request through this proxy (connection, TLS, or proxy auth). Fix proxy URL, credentials, or vendor session before Chrome will work.';
    } else if (httpStatusCode === '407') {
      summary =
        'HTTP 407 Proxy Authentication Required — check username/password in the proxy URL.';
    } else {
      summary = `Unexpected result (exit ${exitCode}, body/status snippet: "${stdout.slice(0, 80)}"). See stderr for curl details.`;
    }

    const resultLine = `event=sun_browser.proxy_test.result ok=${ok} target=${targetKey} httpStatusCode=${httpStatusCode ?? ''} exitCode=${exitCode} proxy=${redactProxyUserInfoForLog(proxyUsedForTest)}`;
    if (ok) {
      this.logger.log(resultLine);
    } else {
      this.logger.warn(resultLine);
    }

    return {
      ok,
      proxyRaw,
      proxyNormalized,
      proxyUsedForTest,
      target: targetKey,
      targetUrl,
      httpStatusCode,
      exitCode,
      stdout,
      stderr,
      curlAvailable: true,
      summary,
    };
  }
}
