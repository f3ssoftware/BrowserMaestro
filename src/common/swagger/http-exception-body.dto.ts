import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Body shape returned by NestJS for HttpException-based 4xx/5xx responses.
 */
export class HttpExceptionBodyDto {
  @ApiProperty({
    description: 'HTTP status code',
    example: 400,
  })
  statusCode: number;

  @ApiProperty({
    description:
      'Human-readable error message, or a list of messages when validation fails',
    examples: {
      single: { value: 'profileId is required' },
      validation: {
        value: ['profileId must be a string', 'proxy must be a string'],
      },
    },
  })
  message: string | string[];

  @ApiPropertyOptional({
    description: 'Short error label (typical for 4xx responses)',
    example: 'Bad Request',
  })
  error?: string;
}
