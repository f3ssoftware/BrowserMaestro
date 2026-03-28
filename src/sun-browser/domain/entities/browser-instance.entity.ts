/**
 * Aggregate root for a running browser bound to a profile and local debug port.
 * No infrastructure types — identity is profileId; port is the Chrome DevTools endpoint.
 */
export class BrowserInstance {
  constructor(
    public readonly profileId: string,
    public readonly port: number,
    /** Normalized proxy string passed to Chrome (empty = direct). */
    public readonly proxyFingerprint: string = '',
    /** OS PID of the root Chrome process we spawned (for stop-on-proxy-change). */
    public readonly osPid: number | null = null,
  ) {
    if (!profileId?.trim()) {
      throw new Error('profileId must be non-empty');
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('port must be an integer between 1 and 65535');
    }
  }

  getDebugUrl(host = 'localhost'): string {
    return `http://${host}:${this.port}`;
  }
}
