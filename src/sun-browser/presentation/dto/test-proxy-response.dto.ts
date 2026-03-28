import { ApiProperty } from '@nestjs/swagger';

export class TestProxyResponseDto {
  @ApiProperty({ description: 'Whether curl reached the target with a 2xx/204 response' })
  ok: boolean;

  @ApiProperty({ description: 'Proxy string as sent in the request body' })
  proxyRaw: string;

  @ApiProperty({
    description: 'After the same normalization used when launching Chrome',
  })
  proxyNormalized: string;

  @ApiProperty({
    description: 'First proxy in the list (this is what curl used)',
  })
  proxyUsedForTest: string;

  @ApiProperty({ enum: ['ipify', 'google'] })
  target: string;

  @ApiProperty({ description: 'Allowlisted URL that was requested' })
  targetUrl: string;

  @ApiProperty({
    description: 'HTTP status code printed by curl -w, if parseable',
    nullable: true,
  })
  httpStatusCode: string | null;

  @ApiProperty({
    description: 'curl process exit code; null if curl could not start',
    nullable: true,
  })
  exitCode: number | null;

  @ApiProperty({ description: 'curl stdout (often a 3-digit status code)' })
  stdout: string;

  @ApiProperty({ description: 'curl stderr (errors, TLS, proxy messages)' })
  stderr: string;

  @ApiProperty({
    description: 'Whether the curl binary was available',
  })
  curlAvailable: boolean;

  @ApiProperty({
    description: 'Short interpretation and next steps',
  })
  summary: string;
}
