/**
 * Strip proxy credentials from strings before logging (user:pass in URL userinfo).
 */
export function redactProxyUserInfoForLog(value: string): string {
  if (!value || typeof value !== 'string') {
    return '';
  }
  return value.replace(/(\/\/)([^@/\s]+):([^@\s]+)@/g, '$1***:***@');
}

/** Last path segments only (avoid logging full absolute profile roots). */
export function shortenPathForLog(absPath: string, segments = 4): string {
  const parts = absPath.split(/[/\\]+/).filter(Boolean);
  if (parts.length <= segments) {
    return parts.join('/');
  }
  return `…/${parts.slice(-segments).join('/')}`;
}
