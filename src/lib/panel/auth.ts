import { createHash, createHmac, timingSafeEqual } from 'crypto';

export const SESSION_COOKIE = 'panel_session';
export const SESSION_SECONDS = 60 * 60 * 24 * 30;
export const MIN_PASSWORD_LENGTH = 12;

const MAX_FAILURES = 8;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;

/** The panel stays closed until both secrets are set on the server. */
export function getPanelConfig(): { password: string; token: string } | null {
  const password = process.env.PANEL_PASSWORD?.trim() ?? '';
  const token = process.env.PANEL_GITHUB_TOKEN?.trim() ?? '';
  return password.length >= MIN_PASSWORD_LENGTH && token ? { password, token } : null;
}

function safeEqual(a: string, b: string): boolean {
  const hash = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

function sign(expiresAt: number): string | null {
  const config = getPanelConfig();
  if (!config) return null;
  // Changing the password or the token signs every device out
  return createHmac('sha256', `${config.token}\n${config.password}`).update(`panel:${expiresAt}`).digest('hex');
}

/** Changes with the password or the token, like the sessions. Not a secret by itself. */
export function getOwnerKey(): string {
  const config = getPanelConfig();
  if (!config) return '';
  return createHmac('sha256', `${config.token}\n${config.password}`).update('push-devices').digest('hex');
}

export function checkPassword(candidate: string): boolean {
  const config = getPanelConfig();
  return config !== null && safeEqual(candidate.trim(), config.password);
}

export function createSession(now = Date.now()): string {
  const expiresAt = now + SESSION_SECONDS * 1000;
  return `${expiresAt}.${sign(expiresAt)}`;
}

export function isValidSession(value: string | undefined, now = Date.now()): boolean {
  const match = value?.match(/^(\d{1,16})\.([0-9a-f]{64})$/);
  if (!match) return false;
  const expiresAt = Number(match[1]);
  const expected = sign(expiresAt);
  return expected !== null && expiresAt > now && safeEqual(match[2]!, expected);
}

// Slows down guessing. Kept per server instance; the long password is the real protection.
const failures = new Map<string, { count: number; since: number }>();

export function isLockedOut(ip: string, now = Date.now()): boolean {
  const entry = failures.get(ip);
  if (!entry) return false;
  if (now - entry.since > FAILURE_WINDOW_MS) {
    failures.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

export function recordFailure(ip: string, now = Date.now()): void {
  if (failures.size > 1000) failures.clear();
  const entry = failures.get(ip);
  if (entry && now - entry.since <= FAILURE_WINDOW_MS) entry.count += 1;
  else failures.set(ip, { count: 1, since: now });
}

export function clearFailures(ip: string): void {
  failures.delete(ip);
}
