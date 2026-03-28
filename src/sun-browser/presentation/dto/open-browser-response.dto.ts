import { ApiProperty } from '@nestjs/swagger';

/**
 * Successful open-browser response: identifies the profile and DevTools HTTP endpoint.
 */
export class OpenBrowserResponseDto {
  @ApiProperty({
    description:
      'Profile identifier; same value as requested. Reused sessions return the same id.',
    example: 'profile-1',
  })
  profileId: string;

  @ApiProperty({
    description:
      'Chrome DevTools Protocol (CDP) HTTP endpoint for this instance. Use with tooling that speaks CDP over HTTP (e.g. Puppeteer `browserURL`).',
    example: 'http://localhost:9222',
    format: 'uri',
  })
  debugUrl: string;
}
