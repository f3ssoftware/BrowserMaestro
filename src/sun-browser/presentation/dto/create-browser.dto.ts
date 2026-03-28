import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

/**
 * Allowed profile id characters; segments that are only dots (e.g. `.`, `..`) are rejected.
 */
const PROFILE_ID_PATTERN = /^(?!\.+$)[a-zA-Z0-9._-]+$/;

/** Default sample used in OpenAPI / Swagger UI for the optional `proxy` field. */
export const PROXY_PARAM_EXAMPLE = 'http://proxy.example.com:8080';

/**
 * Request body for opening a browser. `proxy` is forwarded to Chrome as `--proxy-server`.
 */
export class CreateBrowserDto {
  @ApiProperty({
    description:
      'Stable id for the Chrome user-data profile. Maps to a subdirectory under the configured profiles root (`SUN_BROWSER_PROFILES_DIR` or `./data/profiles`). Allowed: letters, digits, `.`, `_`, `-` (not solely `.` or `..`).',
    example: 'profile-1',
    pattern: PROFILE_ID_PATTERN.source,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @Matches(PROFILE_ID_PATTERN, {
    message:
      'profileId must contain only letters, digits, dot, underscore, or hyphen, and cannot be "." or ".."',
  })
  profileId: string;

  @ApiPropertyOptional({
    description: [
      'Optional upstream proxy for Chrome (`--proxy-server`). Omit or leave empty for a **direct** connection.',
      '',
      '**Proxy types (market / IP quality)** — Chrome does not distinguish them; your provider gives you an endpoint URL. Common categories:',
      '- **Datacenter** — VPS/ASN IPs; often fastest and cheapest.',
      '- **Residential** — home ISP IPs; lower block rates on strict sites.',
      '- **ISP / static residential** — datacenter-hosted but carrier-assigned addresses.',
      '- **Mobile / 4G / 5G** — carrier-grade NAT; “mobile proxies” for carrier-like egress.',
      '',
      'Use whatever **sessioning, rotation, or geo** your vendor documents; pass the final **HTTP or SOCKS5** URL (with `user:pass@` in the URL if required).',
      '',
      '**Syntax:** schemes Chrome supports include `http://`, `https://`, `socks5://`. Bare `host:port` is normalized to `http://host:port` (missing scheme often causes `ERR_NO_SUPPORTED_PROXIES`). Comma-separated values are supported for fallback proxies.',
      '',
      '**Vendor colon format:** some lists send `http://HOST:PORT:USERNAME:PASSWORD` (invalid URL). That is auto-rewritten to `http://USERNAME:PASSWORD@HOST:PORT`. Prefer the `@` form from your provider when possible.',
      '',
      '**Typos:** leading `h` before `http://` or `https://` (e.g. `hhttp://…`) is stripped — that mistake makes Chrome report `ERR_NO_SUPPORTED_PROXIES`.',
    ].join('\n'),
    example: PROXY_PARAM_EXAMPLE,
    examples: {
      datacenterHttp: {
        summary: 'Datacenter (HTTP)',
        value: PROXY_PARAM_EXAMPLE,
      },
      residentialStickyHttp: {
        summary: 'Residential / sticky session (HTTP + auth)',
        value:
          'http://customer-sessid-abc123:password@gate.residential-provider.com:10000',
      },
      mobileSocks5: {
        summary: 'Mobile / carrier (SOCKS5)',
        value: 'socks5://user-mobile:pass@mobile-proxy.example.com:1080',
      },
      socks5Local: {
        summary: 'SOCKS5 (local forwarder)',
        value: 'socks5://127.0.0.1:1080',
      },
      withAuthDatacenter: {
        summary: 'Datacenter HTTP with credentials',
        value: 'http://user:pass@dc-gateway.example.net:3128',
      },
      vendorHostPortUserPass: {
        summary: 'Vendor list (HOST:PORT:USER:PASS) — rewritten to user@host',
        value:
          'http://192.0.2.10:8083:demo-user.example:not-a-real-secret',
      },
    },
    maxLength: 2048,
  })
  @Transform(({ value }) => {
    if (value === undefined || value === null) {
      return undefined;
    }
    if (typeof value !== 'string') {
      return value;
    }
    const t = value.trim();
    return t.length === 0 ? undefined : t;
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048, { message: 'proxy exceeds maximum length' })
  proxy?: string;
}
