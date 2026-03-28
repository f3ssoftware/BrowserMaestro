import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  PROXY_TEST_TARGET_KEYS,
  type ProxyTestTargetKey,
} from '../../shared/proxy-test-targets';
import { PROXY_PARAM_EXAMPLE } from './create-browser.dto';

export class TestProxyDto {
  @ApiProperty({
    description:
      'Proxy URL as passed to Chrome (`--proxy-server`). Normalization matches open-browser (bare host:port → http://). Only the **first** entry is tested if comma-separated.',
    example: PROXY_PARAM_EXAMPLE,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  proxy: string;

  @ApiPropertyOptional({
    description:
      'Fixed allowlisted URL to request through the proxy: `ipify` (public IP JSON) or `google` (Google generate_204). Prevents arbitrary SSRF.',
    enum: PROXY_TEST_TARGET_KEYS,
    default: 'ipify',
  })
  @IsOptional()
  @IsIn(PROXY_TEST_TARGET_KEYS)
  target?: ProxyTestTargetKey;
}
