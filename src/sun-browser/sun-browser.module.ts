import { Module } from '@nestjs/common';
import { OpenBrowserUseCase } from './application/usecases/open-browser.usecase';
import { TestProxyConnectivityUseCase } from './application/usecases/test-proxy-connectivity.usecase';
import {
  BROWSER_LAUNCHER,
  BROWSER_REPOSITORY,
  PORT_MANAGER,
  PROFILE_PORT,
  PROCESS_TERMINATOR,
  PROXY_PROBE,
} from './di.tokens';
import { ChromeLauncherAdapter } from './infrastructure/adapters/chrome-launcher.adapter';
import { CurlProxyProbeAdapter } from './infrastructure/adapters/curl-proxy-probe.adapter';
import { ProcessTerminatorAdapter } from './infrastructure/adapters/process-terminator.adapter';
import { FilesystemProfileAdapter } from './infrastructure/adapters/filesystem-profile.adapter';
import { InMemoryBrowserRepository } from './infrastructure/adapters/in-memory-browser.repository';
import { PortManagerAdapter } from './infrastructure/adapters/port-manager.adapter';
import { SunBrowserController } from './presentation/http/sun-browser.controller';

@Module({
  controllers: [SunBrowserController],
  providers: [
    InMemoryBrowserRepository,
    PortManagerAdapter,
    FilesystemProfileAdapter,
    ChromeLauncherAdapter,
    CurlProxyProbeAdapter,
    ProcessTerminatorAdapter,
    {
      provide: BROWSER_REPOSITORY,
      useExisting: InMemoryBrowserRepository,
    },
    {
      provide: PROFILE_PORT,
      useExisting: FilesystemProfileAdapter,
    },
    {
      provide: PORT_MANAGER,
      useExisting: PortManagerAdapter,
    },
    {
      provide: BROWSER_LAUNCHER,
      useExisting: ChromeLauncherAdapter,
    },
    {
      provide: PROXY_PROBE,
      useExisting: CurlProxyProbeAdapter,
    },
    {
      provide: PROCESS_TERMINATOR,
      useExisting: ProcessTerminatorAdapter,
    },
    {
      provide: OpenBrowserUseCase,
      useFactory: (repository, profile, portManager, launcher, terminator) =>
        new OpenBrowserUseCase(
          repository,
          profile,
          portManager,
          launcher,
          terminator,
        ),
      inject: [
        BROWSER_REPOSITORY,
        PROFILE_PORT,
        PORT_MANAGER,
        BROWSER_LAUNCHER,
        PROCESS_TERMINATOR,
      ],
    },
    {
      provide: TestProxyConnectivityUseCase,
      useFactory: (probe) => new TestProxyConnectivityUseCase(probe),
      inject: [PROXY_PROBE],
    },
  ],
})
export class SunBrowserModule {}
