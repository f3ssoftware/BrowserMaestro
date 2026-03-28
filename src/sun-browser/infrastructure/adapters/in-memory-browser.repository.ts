import { Injectable } from '@nestjs/common';
import { BrowserInstance } from '../../domain/entities/browser-instance.entity';
import { BrowserRepositoryPort } from '../../domain/ports/browser-repository.port';

@Injectable()
export class InMemoryBrowserRepository implements BrowserRepositoryPort {
  private readonly byProfileId = new Map<string, BrowserInstance>();

  save(instance: BrowserInstance): void {
    this.byProfileId.set(instance.profileId, instance);
  }

  findByProfileId(profileId: string): BrowserInstance | null {
    return this.byProfileId.get(profileId) ?? null;
  }
}
