import {
  convertVendorHostPortUserPassFormat,
  fixDuplicateHBeforeHttpScheme,
  normalizeChromeProxyServer,
} from './normalize-chrome-proxy';

describe('normalizeChromeProxyServer', () => {
  it('rewrites vendor host:port:user:pass after http://', () => {
    // 192.0.2.0/24 is TEST-NET-1 (RFC 5737); demo-user.example is reserved for docs
    const raw =
      'http://192.0.2.10:8083:demo-user.example:not-a-real-secret';
    expect(normalizeChromeProxyServer(raw)).toBe(
      'http://demo-user.example:not-a-real-secret@192.0.2.10:8083',
    );
  });

  it('rewrites without leading scheme (assumes http)', () => {
    expect(
      normalizeChromeProxyServer('192.0.2.10:8083:demo-user.example:x'),
    ).toBe('http://demo-user.example:x@192.0.2.10:8083');
  });

  it('does not rewrite standard userinfo URLs', () => {
    const u = 'http://user:pass@192.0.2.10:8083';
    expect(normalizeChromeProxyServer(u)).toBe(u);
  });

  it('prefixes bare host:port with http', () => {
    expect(normalizeChromeProxyServer('10.0.0.1:3128')).toBe(
      'http://10.0.0.1:3128',
    );
  });

  it('fixes leading hhttp typo then vendor-rewrites (Chrome ERR_NO_SUPPORTED_PROXIES)', () => {
    const raw =
      'hhttp://192.0.2.10:8083:demo-user.example:not-a-real-secret';
    expect(normalizeChromeProxyServer(raw)).toBe(
      'http://demo-user.example:not-a-real-secret@192.0.2.10:8083',
    );
  });

  it('fixes stacked h before http', () => {
    expect(fixDuplicateHBeforeHttpScheme('hhhttp://10.0.0.1:80')).toBe(
      'http://10.0.0.1:80',
    );
  });
});

describe('convertVendorHostPortUserPassFormat', () => {
  it('percent-encodes colons inside password', () => {
    expect(convertVendorHostPortUserPassFormat('http://h:80:u:x:y')).toBe(
      'http://u:x%3Ay@h:80',
    );
  });
});
