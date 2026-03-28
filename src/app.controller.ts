import { Controller, Get } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { AppService } from './app.service';

@ApiTags('Health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({
    summary: 'Root greeting',
    description:
      'Simple liveness-style endpoint returning a short plain-text message. Useful for load balancers or smoke checks.',
    operationId: 'health_getRootGreeting',
  })
  @ApiProduces('text/plain')
  @ApiOkResponse({
    description: 'Plain text greeting',
    schema: {
      type: 'string',
      example: 'Hello World!',
    },
  })
  getHello(): string {
    return this.appService.getHello();
  }
}
