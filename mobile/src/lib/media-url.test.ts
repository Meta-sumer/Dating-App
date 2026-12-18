import { describe, expect, it } from 'vitest';

import { isLocalHost, rehostMedia } from './media-url';

const ORIGIN = 'http://127.0.0.1:4010';

describe('rehostMedia', () => {
  it('re-hosts a stale LAN address', () => {
    // The original bug: photos stored as 192.168.1.14 while the laptop had
    // moved to .12, so every image silently failed to load.
    expect(rehostMedia(ORIGIN, 'http://192.168.1.14:4010/uploads/a.jpeg')).toBe(
      `${ORIGIN}/uploads/a.jpeg`,
    );
  });

  it('re-hosts localhost, loopback and the emulator alias', () => {
    for (const host of ['localhost:4010', '127.0.0.1:4010', '10.0.2.2:4010', '172.27.64.1:4010']) {
      expect(rehostMedia(ORIGIN, `http://${host}/uploads/a.jpg`)).toBe(`${ORIGIN}/uploads/a.jpg`);
    }
  });

  it('absolutises a relative path', () => {
    expect(rehostMedia(ORIGIN, '/uploads/a.jpg')).toBe(`${ORIGIN}/uploads/a.jpg`);
  });

  /**
   * The important half. An earlier version matched on the `/uploads/` path
   * alone, which would have pointed production media at a laptop once
   * STORAGE_DRIVER=s3 was wired up.
   */
  it('leaves remote media alone', () => {
    const remote = [
      'https://picsum.photos/seed/p1/800/1200',
      'https://my-bucket.s3.amazonaws.com/uploads/a.jpg',
      'https://uploads.example.com/uploads/a.jpg',
      'https://cdn.example.com/tenant/uploads/a.jpg',
    ];

    for (const url of remote) {
      expect(rehostMedia(ORIGIN, url)).toBe(url);
    }
  });

  it('returns undefined for nothing', () => {
    expect(rehostMedia(ORIGIN, null)).toBeUndefined();
    expect(rehostMedia(ORIGIN, undefined)).toBeUndefined();
    expect(rehostMedia(ORIGIN, '')).toBeUndefined();
  });
});

describe('isLocalHost', () => {
  it('accepts loopback and RFC 1918 ranges', () => {
    for (const host of ['localhost', '127.0.0.1', '10.1.2.3', '192.168.0.5', '172.16.0.1', '172.31.255.255']) {
      expect(isLocalHost(host)).toBe(true);
    }
  });

  it('rejects public addresses, including 172 outside the private block', () => {
    for (const host of ['example.com', '8.8.8.8', '172.15.0.1', '172.32.0.1', '193.168.0.1']) {
      expect(isLocalHost(host)).toBe(false);
    }
  });
});
