import { redactProxyUserInfoForLog, shortenPathForLog } from './safe-log';

describe('redactProxyUserInfoForLog', () => {
  it('redacts userinfo in http URL', () => {
    // RFC 5737 TEST-NET-1 + .example host — not a real endpoint
    expect(
      redactProxyUserInfoForLog(
        'http://demo-user.example:not-a-real-secret@192.0.2.10:8083',
      ),
    ).toBe('http://***:***@192.0.2.10:8083');
  });

  it('leaves host:port without userinfo', () => {
    expect(redactProxyUserInfoForLog('http://10.0.0.1:3128')).toBe(
      'http://10.0.0.1:3128',
    );
  });
});

describe('shortenPathForLog', () => {
  it('keeps tail of path with ellipsis when longer than limit', () => {
    expect(
      shortenPathForLog('/var/data/profiles/my-profile', 2),
    ).toBe('…/profiles/my-profile');
  });
});
