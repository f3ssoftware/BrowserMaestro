/**
 * Outbound port: resolve filesystem (or remote) path for a profile id.
 */
export interface ProfilePort {
  getProfilePath(profileId: string): Promise<string>;
}
