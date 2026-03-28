import { BrowserInstance } from '../entities/browser-instance.entity';

/**
 * Outbound port: persistence of browser instances (in-memory, Redis, etc.).
 */
export interface BrowserRepositoryPort {
  save(instance: BrowserInstance): void;
  findByProfileId(profileId: string): BrowserInstance | null;
}
