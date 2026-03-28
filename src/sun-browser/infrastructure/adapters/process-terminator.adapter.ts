import { Injectable, Logger } from '@nestjs/common';
import { ProcessTerminatorPort } from '../../domain/ports/process-terminator.port';

@Injectable()
export class ProcessTerminatorAdapter implements ProcessTerminatorPort {
  private readonly logger = new Logger(ProcessTerminatorAdapter.name);

  terminate(pid: number): void {
    if (!Number.isInteger(pid) || pid < 1) {
      this.logger.warn(`event=sun_browser.process.skip_invalid_pid pid=${pid}`);
      return;
    }
    try {
      process.kill(pid, 'SIGTERM');
      this.logger.warn(`event=sun_browser.process.sigterm pid=${pid}`);
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? (err as NodeJS.ErrnoException).code
          : '';
      if (code === 'ESRCH') {
        this.logger.warn(
          `event=sun_browser.process.already_exited pid=${pid} code=${code}`,
        );
        return;
      }
      this.logger.error(
        `event=sun_browser.process.kill_failed pid=${pid} code=${code}`,
        err instanceof Error ? err.stack : String(err),
      );
      throw err;
    }
  }
}
