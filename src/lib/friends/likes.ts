import { query } from '../members/db';
import type { OwnerLike } from '../panel/types';

// Likes live only in the database. Friends see how many there are; only the owner sees whose.
// Whoever calls these must have checked the visitor first.

export interface LikeCount {
  readonly count: number;
  readonly isMine: boolean;
}

export async function countLikes(memberId: string): Promise<Record<string, LikeCount>> {
  const rows = await query<{ target: string; count: number; is_mine: boolean }>(
    'SELECT target, count(*)::int AS count, bool_or(member_id = $1) AS is_mine FROM likes GROUP BY target',
    [memberId]
  );
  return Object.fromEntries(rows.map(({ target, count, is_mine }) => [target, { count, isMine: is_mine }]));
}

/** Setting it twice changes nothing. Returns the new count of the share. */
export async function setLike(target: string, memberId: string, isLiked: boolean): Promise<LikeCount> {
  if (isLiked) await query('INSERT INTO likes (target, member_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [target, memberId]);
  else await query('DELETE FROM likes WHERE target = $1 AND member_id = $2', [target, memberId]);
  const [row] = await query<{ count: number }>('SELECT count(*)::int AS count FROM likes WHERE target = $1', [target]);
  return { count: row?.count ?? 0, isMine: isLiked };
}

// ---------------------------------------------------------------- owner

const MAX_LISTED = 500;

export async function listAllLikes(): Promise<OwnerLike[]> {
  const rows = await query<{ target: string; name: string; seen: boolean; created_at: Date }>(
    `SELECT l.target, m.name, l.seen, l.created_at FROM likes l JOIN members m ON m.id = l.member_id
     ORDER BY l.created_at DESC LIMIT ${MAX_LISTED}`
  );
  return rows.map(({ target, name, seen, created_at }) => ({ target, name, isNew: !seen, date: created_at.toISOString() }));
}

/** Marks everything up to the newest like the owner was shown. */
export async function markLikesSeen(until: string): Promise<void> {
  // The date the panel knows is cut to milliseconds
  await query("UPDATE likes SET seen = true WHERE NOT seen AND created_at < $1::timestamptz + interval '1 millisecond'", [until]);
}
