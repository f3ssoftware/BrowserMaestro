/**
 * Outbound port: stop a previously spawned OS process (browser) by PID.
 */
export interface ProcessTerminatorPort {
  terminate(pid: number): void;
}
