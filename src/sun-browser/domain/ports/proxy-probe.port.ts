export type ProxyProbeResult = {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  curlAvailable: boolean;
};

/**
 * Outbound probe (curl, etc.) to verify proxy reachability outside Chrome.
 */
export interface ProxyProbePort {
  probe(proxyUrl: string, targetUrl: string): Promise<ProxyProbeResult>;
}
