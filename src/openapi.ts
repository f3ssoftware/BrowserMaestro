import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

const API_DESCRIPTION = `
Distributed browser orchestration API (hexagonal architecture).

## Sun Browser
- **Open browser** allocates a Chrome user-data directory, picks a debug port, and starts Chrome with optional \`--proxy-server\`.
- **Proxies:** Chrome only needs a valid **HTTP / HTTPS / SOCKS5** URL. You can plug in **datacenter**, **residential**, **ISP (static residential)**, **mobile / 4G / 5G**, rotating or sticky sessions — your vendor’s **host, port, and \`user:pass@\`** (if any) go into that URL. Bare \`host:port\` is auto-prefixed with \`http://\` to avoid \`ERR_NO_SUPPORTED_PROXIES\`.
- **Proxy test:** \`POST /sun-browser/proxy/test\` runs **curl** on the API host through your proxy to **ipify** or **Google generate_204** (allowlisted). Use it to see if the proxy works outside Chrome.
- **Changing proxy:** same \`profileId\` with a **different** proxy (after normalization) **stops** the old Chrome and starts a new one so you are not stuck with a previous \`--proxy-server\`.
- **Authenticated HTTP proxies:** Chrome is launched with \`--proxy-server=http://127.0.0.1:…\` via embedded **proxy-chain** (local bridge), because Chrome mishandles \`user:pass@\` in \`--proxy-server\` (often \`ERR_NO_SUPPORTED_PROXIES\`). \`curl\` tests still hit the upstream URL directly.
- Repeating the same \`profileId\` returns the existing \`debugUrl\` without launching a second process (in-memory registry).

## Configuration (environment)
| Variable | Purpose |
|----------|---------|
| \`CHROME_PATH\` | Chrome/Chromium executable |
| \`SUN_BROWSER_PROFILES_DIR\` | Profile roots (default: \`./data/profiles\` under cwd) |
| \`SUN_BROWSER_FIRST_PORT\` | First DevTools port (default: 9222) |
| \`SUN_BROWSER_CHROME_EXTRA_ARGS\` | Optional space-separated extra Chrome flags when a proxy is set (escape hatch for stubborn networks) |
| \`SUN_BROWSER_SKIP_LOCAL_PROXY_BRIDGE\` | Set to \`1\` or \`true\` to skip the local **proxy-chain** bridge (Chrome gets upstream URL with credentials; not recommended) |

## OpenAPI
| Resource | URL |
|----------|-----|
| Swagger UI | \`/api\` |
| OpenAPI 3.0 JSON | \`/api-json\` |
| OpenAPI 3.0 YAML | \`/api-yaml\` |
`.trim();

export function setupOpenApi(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('API Browser Maestro')
    .setDescription(API_DESCRIPTION)
    .setVersion('0.0.1')
    .addServer('http://localhost:3000', 'Local development')
    .addTag(
      'Sun Browser',
      'Launch Chrome with profiles and optional upstream proxy (datacenter, residential, ISP, mobile — any HTTP/SOCKS5 endpoint Chrome accepts).',
    )
    .addTag('Health', 'Service introspection and liveness.')
    .build();

  const document = SwaggerModule.createDocument(app, config, {
    operationIdFactory: (controllerKey: string, methodKey: string) =>
      `${controllerKey.replace(/Controller$/, '')}_${methodKey}`,
  });

  SwaggerModule.setup('api', app, document, {
    customSiteTitle: 'API Browser Maestro — OpenAPI',
  });
}
