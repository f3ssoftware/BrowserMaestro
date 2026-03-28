import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  Logger,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiInternalServerErrorResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { OpenBrowserUseCase } from '../../application/usecases/open-browser.usecase';
import { TestProxyConnectivityUseCase } from '../../application/usecases/test-proxy-connectivity.usecase';
import { HttpExceptionBodyDto } from '../../../common/swagger/http-exception-body.dto';
import {
  CreateBrowserDto,
  PROXY_PARAM_EXAMPLE,
} from '../dto/create-browser.dto';
import { OpenBrowserResponseDto } from '../dto/open-browser-response.dto';
import { TestProxyDto } from '../dto/test-proxy.dto';
import { TestProxyResponseDto } from '../dto/test-proxy-response.dto';
import { redactProxyUserInfoForLog } from '../../shared/safe-log';

@ApiTags('Sun Browser')
@Controller('sun-browser')
export class SunBrowserController {
  private readonly logger = new Logger(SunBrowserController.name);

  constructor(
    private readonly openBrowser: OpenBrowserUseCase,
    private readonly testProxyConnectivity: TestProxyConnectivityUseCase,
  ) {}

  @Post('browsers')
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('application/json')
  @ApiProduces('application/json')
  @ApiOperation({
    summary: 'Open or reuse a browser for a profile',
    description: `
Ensures a Chrome instance exists for the given \`profileId\`:

1. If an instance is already registered, returns its existing \`debugUrl\`.
2. Otherwise resolves the profile directory, allocates the next debug port, launches Chrome (with optional \`proxy\`), persists the instance, and returns \`debugUrl\`.

**Proxies:** the optional \`proxy\` string is passed straight to Chrome as \`--proxy-server\`. You can use **datacenter**, **residential**, **ISP/static residential**, **mobile (4G/5G)** — or any vendor that exposes an **HTTP** or **SOCKS5** endpoint. Session IDs, rotation, and geo are handled by your provider’s hostname, port, and credentials; this API only forwards the URL Chrome needs.

**Same \`profileId\`:** if the **normalized proxy** changes from the last launch, the previous Chrome process is **terminated** and a new one is started (so you are not stuck with an old \`--proxy-server\`). Same proxy → same running instance and \`debugUrl\`.

Chrome is started detached; failures to spawn or misconfiguration typically surface as **500** with an error message.
    `.trim(),
    operationId: 'sunBrowser_openOrReuseBrowser',
  })
  @ApiBody({
    type: CreateBrowserDto,
    description: [
      'JSON body. `proxy` is optional.',
      'When set, it becomes Chrome `--proxy-server` (HTTP/HTTPS/SOCKS5; bare `host:port` is normalized to `http://…`).',
      'Examples below cover datacenter, residential-style auth, mobile SOCKS5, and no-proxy.',
    ].join(' '),
    examples: {
      datacenterHttp: {
        summary: 'Datacenter HTTP (generic)',
        description: `Sample: \`${PROXY_PARAM_EXAMPLE}\``,
        value: {
          profileId: 'profile-1',
          proxy: PROXY_PARAM_EXAMPLE,
        },
      },
      residentialSticky: {
        summary: 'Residential / sticky session (HTTP + userinfo)',
        value: {
          profileId: 'shop-profile-br',
          proxy:
            'http://customer-sessid-abc123:password@gate.residential-provider.com:10000',
        },
      },
      mobileSocks5: {
        summary: 'Mobile / SOCKS5 gateway',
        value: {
          profileId: 'mobile-session-1',
          proxy: 'socks5://user-mobile:pass@mobile-proxy.example.com:1080',
        },
      },
      socks5Local: {
        summary: 'SOCKS5 via local forwarder',
        value: {
          profileId: 'worker-east',
          proxy: 'socks5://127.0.0.1:1080',
        },
      },
      minimal: {
        summary: 'No proxy (direct egress)',
        value: { profileId: 'profile-1' },
      },
    },
  })
  @ApiOkResponse({
    description:
      'Browser is ready (or was already running); `debugUrl` points at the Chrome DevTools Protocol HTTP endpoint.',
    type: OpenBrowserResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'Request body failed validation (missing `profileId`, invalid characters, `proxy` too long, wrong types, or unknown properties if `forbidNonWhitelisted` is enabled).',
    type: HttpExceptionBodyDto,
  })
  @ApiInternalServerErrorResponse({
    description:
      'Chrome failed to start, profile path error, or other unexpected failure while opening the browser.',
    type: HttpExceptionBodyDto,
  })
  async openBrowserWithProfile(
    @Body() body: CreateBrowserDto,
  ): Promise<OpenBrowserResponseDto> {
    try {
      return await this.openBrowser.execute({
        profileId: body.profileId,
        proxy: body.proxy,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Open browser failed';
      this.logger.error(
        `event=sun_browser.http.open_failed profileId=${body.profileId} proxy=${redactProxyUserInfoForLog(body.proxy ?? '') || 'none'} message=${message.slice(0, 200)}`,
        err instanceof Error ? err.stack : undefined,
      );
      throw new InternalServerErrorException(message);
    }
  }

  @Post('proxy/test')
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('application/json')
  @ApiProduces('application/json')
  @ApiOperation({
    summary: 'Test proxy connectivity (curl, allowlisted targets)',
    description: `
Runs **system \`curl\`** on the API host through your \`proxy\` against a **fixed allowlisted URL** (no arbitrary SSRF).

- **\`target: "ipify"\`** (default): \`GET https://api.ipify.org?format=json\` — confirms egress IP through the proxy.
- **\`target: "google"\`**: \`GET https://www.google.com/generate_204\` — same Google edge as browser connectivity checks.

Uses the **same normalization** as \`POST /sun-browser/browsers\` (bare \`host:port\` → \`http://\`). Only the **first** proxy in a comma-separated list is tested.

**How to read the result:** if \`ok\` is \`true\`, the proxy works from this machine and the problem is likely Chrome-specific (profile, flags, or SOCKS variant). If \`ok\` is \`false\`, fix the proxy URL, auth, or vendor session first.

Requires \`curl\` on the server (\`curlAvailable: false\` if missing).
    `.trim(),
    operationId: 'sunBrowser_testProxyConnectivity',
  })
  @ApiBody({ type: TestProxyDto })
  @ApiOkResponse({
    description:
      'Diagnostic result; `ok: false` still returns HTTP 200 so clients can show `summary` and stderr.',
    type: TestProxyResponseDto,
  })
  @ApiBadRequestResponse({
    type: HttpExceptionBodyDto,
  })
  async testProxy(@Body() body: TestProxyDto): Promise<TestProxyResponseDto> {
    return this.testProxyConnectivity.execute({
      proxy: body.proxy,
      target: body.target,
    });
  }
}
