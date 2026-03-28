/**
 * Outbound port: start a browser process for a profile (adapter implements spawn/Puppeteer/etc.).
 */
export interface BrowserLauncherPort {
  launch(params: {
    profilePath: string;
    port: number;
    proxy?: string;
  }): Promise<{ process: unknown; pid: number }>;
}
