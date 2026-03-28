/** Fixed HTTPS URLs used by proxy diagnostics (no arbitrary SSRF). */
export const PROXY_TEST_TARGETS = {
  ipify: 'https://api.ipify.org?format=json',
  google: 'https://www.google.com/generate_204',
} as const;

export type ProxyTestTargetKey = keyof typeof PROXY_TEST_TARGETS;

export const PROXY_TEST_TARGET_KEYS = Object.keys(
  PROXY_TEST_TARGETS,
) as ProxyTestTargetKey[];
