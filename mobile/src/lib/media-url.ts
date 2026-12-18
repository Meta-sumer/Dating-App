/**
 * Re-hosts locally-uploaded media onto whatever address the API is currently
 * being reached at.
 *
 * The server stores an **absolute** URL for local uploads, built from the `Host`
 * header of the request that happened to perform the upload (see
 * `publicUrlFor()` in `server/src/lib/upload.ts`). That host is a snapshot: it
 * goes stale the moment the laptop takes a new DHCP lease, and it is wrong by
 * construction for every client that reaches the API by a different route — an
 * emulator on `127.0.0.1` via `adb reverse` cannot fetch a URL naming the LAN
 * IP, and vice versa. The photo then fails to load with no error anywhere; the
 * frame just renders empty.
 *
 * Kept apart from `api.ts` so it can be tested without dragging in axios and
 * expo-constants: `origin` is a parameter here and bound there.
 */
export function rehostMedia(origin: string, url: string | null | undefined): string | undefined {
  if (!url) return undefined;

  // Already relative — the shape the server should have stored all along.
  if (url.startsWith('/uploads/')) return `${origin}${url}`;

  const parts = /^https?:\/\/([^/]+)(\/uploads\/.*)$/.exec(url);
  if (!parts) return url;

  // Narrow to hosts that can only be a developer machine. Matching on the
  // `/uploads/` path alone would also capture a public bucket that happens to
  // serve under that prefix, and rewriting *that* would point production media
  // at a laptop.
  return isLocalHost(parts[1]!) ? `${origin}${parts[2]!}` : url;
}

/** Loopback, or an RFC 1918 private address — i.e. somebody's dev machine. */
export function isLocalHost(hostWithPort: string): boolean {
  const host = hostWithPort.replace(/:\d+$/, '');
  if (host === 'localhost' || host.endsWith('.local')) return true;

  const octets = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!octets) return false;

  const [a, b] = [Number(octets[1]), Number(octets[2])];
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}
