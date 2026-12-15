import { keyPattern, ticketPattern, type TogetherRequest, type TogetherResult } from '@/lib/together';

export type Role = 'host' | 'invite';
export type Room = { ticket: string; role: Role };
export type RecordEntry = Room & { expires: number; key: string };

export function makeKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}
export function fragment({ ticket, role }: Room) {
  return '#' + role + '=' + ticket;
}

export function parseLink(hash: string): Room | null {
  const [role, ticket, more] = hash.slice(1).split('=');
  if ((role !== 'host' && role !== 'invite') || !ticketPattern.test(ticket) || more !== undefined)
    return null;
  return { ticket, role };
}

// Keep only a browser's own access keys. A shared link contains no reading key.
const prefix = 'ink-together:';
export function recentRooms(): RecordEntry[] {
  const result: RecordEntry[] = [];
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const id = localStorage.key(i);
      if (!id?.startsWith(prefix)) continue;
      const link = parseLink(id.slice(prefix.length));
      try {
        const row = JSON.parse(localStorage.getItem(id) || 'null');
        if (
          link &&
          typeof row?.expires === 'number' &&
          row.expires > Date.now() &&
          keyPattern.test(row.key)
        ) {
          result.push({ ...link, key: row.key, expires: row.expires });
        } else localStorage.removeItem(id);
      } catch {
        localStorage.removeItem(id);
      }
    }
  } catch {
    /* Private storage is optional for an open tab. */
  }
  return result.sort((a, b) => b.expires - a.expires);
}
export function remember(room: RecordEntry) {
  try {
    localStorage.setItem(prefix + fragment(room), JSON.stringify({ key: room.key, expires: room.expires }));
    return true;
  } catch {
    return false;
  }
}
export function forget(room: Room) {
  try {
    localStorage.removeItem(prefix + fragment(room));
  } catch {
    /* Storage disabled. */
  }
}
export async function requestRoom(data: TogetherRequest): Promise<TogetherResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch('/api/together', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify(data),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('共读暂时不可用');
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}
