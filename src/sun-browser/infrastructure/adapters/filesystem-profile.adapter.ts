import { Injectable } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import { ProfilePort } from '../../domain/ports/profile.port';

const PROFILE_ID_PATTERN = /^[a-zA-Z0-9._-]+$/;

@Injectable()
export class FilesystemProfileAdapter implements ProfilePort {
  async getProfilePath(profileId: string): Promise<string> {
    if (profileId === '.' || profileId === '..') {
      throw new Error('profileId cannot be "." or ".."');
    }
    if (!PROFILE_ID_PATTERN.test(profileId)) {
      throw new Error(
        'profileId must contain only letters, digits, dot, underscore, or hyphen',
      );
    }
    const baseDir =
      process.env.SUN_BROWSER_PROFILES_DIR ??
      path.join(process.cwd(), 'data', 'profiles');
    const resolvedBase = path.resolve(baseDir);
    const full = path.join(resolvedBase, profileId);
    if (!full.startsWith(resolvedBase + path.sep) && full !== resolvedBase) {
      throw new Error('Invalid profile path');
    }
    await fs.mkdir(full, { recursive: true });
    return full;
  }
}
