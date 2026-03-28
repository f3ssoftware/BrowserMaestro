/**
 * Outbound port: allocate a local TCP port for the browser debug protocol.
 */
export interface PortManagerPort {
  getNextPort(): number;
}
