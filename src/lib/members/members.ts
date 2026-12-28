import { query } from './db';
import { createToken, hashPassword, hashToken, verifyPassword } from './password';
import type { z } from 'zod';
import type { RegisterSchema } from './rules';

export type MemberStatus = 'pending' | 'approved' | 'blocked';

export interface Member {
  readonly id: string;
  readonly username: string;
  readonly name: string;
  readonly message: string;
  readonly status: MemberStatus;
  /** ISO date of the sign-up */
  readonly createdAt: string;
}

export const SESSION_DAYS = 60;
const LINK_HOURS = 48;
const MAX_PENDING = 200;

interface MemberRow {
  id: string;
  username: string;
  name: string;
  message: string;
  status: MemberStatus;
  created_at: Date;
}

const COLUMNS = 'm.id, m.username, m.name, m.message, m.status, m.created_at';

const toMember = (row: MemberRow): Member => ({
  id: row.id,
  username: row.username,
  name: row.name,
  message: row.message,
  status: row.status,
  createdAt: row.created_at.toISOString(),
});

// ---------------------------------------------------------------- attempts

/** Counts this attempt and tells whether there were too many. Shared by all servers. */
export async function isOverLimit(key: string, max: number, minutes: number): Promise<boolean> {
  const hashed = hashToken(key);
  await query('INSERT INTO attempts (key) VALUES ($1)', [hashed]);
  const [row] = await query<{ count: number }>(
    'SELECT count(*)::int AS count FROM attempts WHERE key = $1 AND at > now() - make_interval(mins => $2)',
    [hashed, minutes]
  );
  await query("DELETE FROM attempts WHERE at < now() - interval '1 day'");
  return (row?.count ?? 0) > max;
}

export async function clearAttempts(key: string): Promise<void> {
  await query('DELETE FROM attempts WHERE key = $1', [hashToken(key)]);
}

// ---------------------------------------------------------------- friends

/** Returns the new member's id, or a message when it cannot be created. */
export async function registerMember(input: z.infer<typeof RegisterSchema>): Promise<{ id: string } | { error: string }> {
  const [waiting] = await query<{ count: number }>("SELECT count(*)::int AS count FROM members WHERE status = 'pending'");
  if ((waiting?.count ?? 0) >= MAX_PENDING) return { error: 'Şu an yeni istek alınamıyor. Daha sonra tekrar dene.' };

  const [row] = await query<{ id: string }>(
    `INSERT INTO members (username, name, message, password_hash) VALUES ($1, $2, $3, $4)
     ON CONFLICT (username) DO NOTHING RETURNING id`,
    [input.username, input.name, input.message, await hashPassword(input.password)]
  );
  return row ?? { error: 'Bu kullanıcı adı alınmış. Başka bir tane dene.' };
}

// Checked when the username does not exist, so both answers take equally long
let decoy: Promise<string> | null = null;

/** Returns the member's id when the password is right and access is not closed. */
export async function checkLogin(username: string, password: string): Promise<string | null> {
  const [row] = await query<{ id: string; password_hash: string; status: MemberStatus }>(
    'SELECT id, password_hash, status FROM members WHERE username = $1',
    [username]
  );
  decoy ??= hashPassword(createToken());
  const isRight = await verifyPassword(password, row?.password_hash ?? (await decoy));
  return row && isRight && row.status !== 'blocked' ? row.id : null;
}

export async function createMemberSession(memberId: string): Promise<string> {
  const token = createToken();
  await query('DELETE FROM member_sessions WHERE expires_at < now()');
  await query('INSERT INTO member_sessions (token_hash, member_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))', [
    hashToken(token),
    memberId,
    SESSION_DAYS,
  ]);
  return token;
}

/** The status is read every time, so closing someone's access works at once. */
export async function findMemberBySession(token: string): Promise<Member | null> {
  const [row] = await query<MemberRow>(
    `SELECT ${COLUMNS} FROM member_sessions s JOIN members m ON m.id = s.member_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND m.status <> 'blocked'`,
    [hashToken(token)]
  );
  return row ? toMember(row) : null;
}

export async function deleteMemberSession(token: string): Promise<void> {
  await query('DELETE FROM member_sessions WHERE token_hash = $1', [hashToken(token)]);
}

/** Uses up a password link. Every device of the member is signed out. */
export async function setPasswordByLink(token: string, password: string): Promise<boolean> {
  const hash = await hashPassword(password);
  const [link] = await query<{ member_id: string }>(
    'DELETE FROM password_links WHERE token_hash = $1 AND expires_at > now() RETURNING member_id',
    [hashToken(token)]
  );
  if (!link) return false;
  await query('UPDATE members SET password_hash = $2 WHERE id = $1', [link.member_id, hash]);
  await query('DELETE FROM member_sessions WHERE member_id = $1', [link.member_id]);
  return true;
}

// ---------------------------------------------------------------- owner

export async function listMembers(): Promise<Member[]> {
  return (await query<MemberRow>(`SELECT ${COLUMNS} FROM members m ORDER BY m.created_at DESC`)).map(toMember);
}

export async function setMemberStatus(id: string, status: 'approved' | 'blocked'): Promise<void> {
  await query('UPDATE members SET status = $2 WHERE id = $1', [id, status]);
  if (status === 'blocked') {
    await query('DELETE FROM member_sessions WHERE member_id = $1', [id]);
    await query('DELETE FROM password_links WHERE member_id = $1', [id]);
  }
}

export async function deleteMember(id: string): Promise<void> {
  await query('DELETE FROM members WHERE id = $1', [id]);
}

/** A one-time link the owner sends to a friend who forgot the password. */
export async function createPasswordLink(id: string): Promise<string> {
  const token = createToken();
  await query(
    `INSERT INTO password_links (member_id, token_hash, expires_at) VALUES ($1, $2, now() + make_interval(hours => $3))
     ON CONFLICT (member_id) DO UPDATE SET token_hash = EXCLUDED.token_hash, expires_at = EXCLUDED.expires_at`,
    [id, hashToken(token), LINK_HOURS]
  );
  return token;
}
