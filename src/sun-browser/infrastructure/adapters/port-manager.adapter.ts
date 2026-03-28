import { Injectable } from '@nestjs/common';
import { PortManagerPort } from '../../domain/ports/port-manager.port';

const DEFAULT_FIRST_PORT = 9222;

@Injectable()
export class PortManagerAdapter implements PortManagerPort {
  private nextPort: number;

  constructor() {
    const fromEnv = process.env.SUN_BROWSER_FIRST_PORT;
    const parsed = fromEnv ? parseInt(fromEnv, 10) : NaN;
    this.nextPort =
      Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535
        ? parsed
        : DEFAULT_FIRST_PORT;
  }

  getNextPort(): number {
    const port = this.nextPort;
    this.nextPort =
      this.nextPort >= 65535 ? DEFAULT_FIRST_PORT : this.nextPort + 1;
    return port;
  }
}
