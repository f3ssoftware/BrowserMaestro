import { Logger } from '@nestjs/common';
import { BrowserInstance } from '../../domain/entities/browser-instance.entity';
import { BrowserLauncherPort } from '../../domain/ports/browser-launcher.port';
import { BrowserRepositoryPort } from '../../domain/ports/browser-repository.port';
import { PortManagerPort } from '../../domain/ports/port-manager.port';
import { ProcessTerminatorPort } from '../../domain/ports/process-terminator.port';
import { ProfilePort } from '../../domain/ports/profile.port';
import { normalizeChromeProxyServer } from '../../shared/normalize-chrome-proxy';
import {
  redactProxyUserInfoForLog,
  shortenPathForLog,
} from '../../shared/safe-log';

export type OpenBrowserInput = {
  profileId: string;
  proxy?: string;
};

export type OpenBrowserResult = {
  profileId: string;
  debugUrl: string;
};

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class OpenBrowserUseCase {
  private readonly logger = new Logger(OpenBrowserUseCase.name);

  constructor(
    private readonly repository: BrowserRepositoryPort,
    private readonly profilePort: ProfilePort,
    private readonly portManager: PortManagerPort,
    private readonly launcher: BrowserLauncherPort,
    private readonly processTerminator: ProcessTerminatorPort,
  ) {}

  async execute(input: OpenBrowserInput): Promise<OpenBrowserResult> {
    const profileId = input.profileId.trim();
    const proxyFingerprint = input.proxy?.trim()
      ? normalizeChromeProxyServer(input.proxy.trim())
      : '';

    this.logger.log(
      `event=sun_browser.open.start profileId=${profileId} proxyFingerprint=${redactProxyUserInfoForLog(proxyFingerprint) || 'direct'}`,
    );

    const existing = this.repository.findByProfileId(profileId);
    if (existing) {
      if (existing.proxyFingerprint === proxyFingerprint) {
        this.logger.log(
          `event=sun_browser.open.reuse profileId=${profileId} debugPort=${existing.port} pid=${existing.osPid ?? 'unknown'} proxyFingerprint=${redactProxyUserInfoForLog(proxyFingerprint) || 'direct'}`,
        );
        return {
          profileId: existing.profileId,
          debugUrl: existing.getDebugUrl(),
        };
      }
      this.logger.warn(
        `event=sun_browser.open.proxy_mismatch profileId=${profileId} oldPid=${existing.osPid ?? 'none'} oldProxy=${redactProxyUserInfoForLog(existing.proxyFingerprint) || 'direct'} newProxy=${redactProxyUserInfoForLog(proxyFingerprint) || 'direct'}`,
      );
      if (existing.osPid != null) {
        this.processTerminator.terminate(existing.osPid);
        this.logger.log(
          `event=sun_browser.open.terminated_previous profileId=${profileId} pid=${existing.osPid}`,
        );
        await sleepMs(500);
      }
    }

    const profilePath = await this.profilePort.getProfilePath(profileId);
    const port = this.portManager.getNextPort();
    this.logger.log(
      `event=sun_browser.open.launching profileId=${profileId} debugPort=${port} userDataDir=${shortenPathForLog(profilePath)} proxyFingerprint=${redactProxyUserInfoForLog(proxyFingerprint) || 'direct'}`,
    );

    const { pid } = await this.launcher.launch({
      profilePath,
      port,
      proxy: input.proxy?.trim() || undefined,
    });

    const instance = new BrowserInstance(
      profileId,
      port,
      proxyFingerprint,
      pid,
    );
    this.repository.save(instance);

    this.logger.log(
      `event=sun_browser.open.done profileId=${profileId} pid=${pid} debugPort=${port} debugUrl=${instance.getDebugUrl()} proxyFingerprint=${redactProxyUserInfoForLog(proxyFingerprint) || 'direct'}`,
    );

    return {
      profileId: instance.profileId,
      debugUrl: instance.getDebugUrl(),
    };
  }
}
