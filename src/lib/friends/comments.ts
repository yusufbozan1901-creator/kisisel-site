import { SITE_CONFIG } from '../../config/site';
import { query } from '../members/db';
import { excerpt, type Share } from '../stream';
import type { OwnerComment } from '../panel/types';
import { formatThoughtDate } from '../utils';

// Comments live only in the database and are shown only to approved friends and the owner.
// Whoever calls these must have checked the visitor first.

export type CommentQuote =
  | { readonly kind: 'share'; readonly label: string; readonly title: string; readonly text: string; readonly href: string }
  | { readonly kind: 'comment'; readonly author: string; readonly text: string }
  | { readonly kind: 'missing' };

/** One comment as a friend sees it */
export interface CommentView {
  readonly id: string;
  readonly author: string;
  readonly isOwner: boolean;
  readonly isMine: boolean;
  readonly date: string;
  readonly text: string;
  readonly quote: CommentQuote | null;
}

export interface NewComment {
  /** What it is about, e.g. "raf/the-mentalist#2x8" */
  readonly target: string;
  readonly text: string;
  readonly quoteRef: string | null;
  readonly quoteComment: string | null;
}

interface Row {
  id: string;
  target: string;
  member_id: string | null;
  name: string | null;
  text: string;
  quote_ref: string | null;
  quote_comment: string | null;
  quoted_id: string | null;
  quoted_name: string | null;
  quoted_text: string | null;
  seen: boolean;
  created_at: Date;
}

const SELECT = `
  SELECT c.id, c.target, c.member_id, m.name, c.text, c.quote_ref, c.quote_comment, c.seen, c.created_at,
         q.id AS quoted_id, qm.name AS quoted_name, q.text AS quoted_text
  FROM comments c
  LEFT JOIN members m ON m.id = c.member_id
  LEFT JOIN comments q ON q.id = c.quote_comment
  LEFT JOIN members qm ON qm.id = q.member_id`;

const shorten = (text: string) => (text.length > 280 ? `${text.slice(0, 280).trimEnd()}…` : text);

/** Comments without a member are the owner's */
const nameOf = (name: string | null) => name ?? SITE_CONFIG.author;

export async function countComments(): Promise<Record<string, number>> {
  const rows = await query<{ target: string; count: number }>('SELECT target, count(*)::int AS count FROM comments GROUP BY target');
  return Object.fromEntries(rows.map(({ target, count }) => [target, count]));
}

function toQuote(row: Row, shares: readonly Share[]): CommentQuote | null {
  if (row.quote_comment) {
    if (!row.quoted_id) return { kind: 'missing' };
    return { kind: 'comment', author: nameOf(row.quoted_name), text: shorten(row.quoted_text ?? '') };
  }
  if (!row.quote_ref) return null;
  const share = shares.find(({ entry }) => entry.ref === row.quote_ref);
  if (!share) return { kind: 'missing' };
  const { entry, hidden } = share;
  return {
    kind: 'share',
    label: entry.label || entry.formattedDate,
    title: entry.title,
    text: excerpt(entry.text),
    href: hidden ? entry.href : `${entry.ref.startsWith('ozel/') ? '/arkadas' : '/'}#${entry.id}`,
  };
}

/** Oldest first, like a conversation. */
export async function listComments(target: string, memberId: string, shares: readonly Share[]): Promise<CommentView[]> {
  const rows = await query<Row>(`${SELECT} WHERE c.target = $1 ORDER BY c.created_at, c.id`, [target]);
  return rows.map((row) => ({
    id: row.id,
    author: nameOf(row.name),
    isOwner: row.member_id === null,
    isMine: row.member_id === memberId,
    date: formatThoughtDate(row.created_at.toISOString()),
    text: row.text,
    quote: toQuote(row, shares),
  }));
}

/** Returns false when the quoted comment is not part of the same conversation. */
export async function addComment(memberId: string, { target, text, quoteRef, quoteComment }: NewComment): Promise<boolean> {
  const rows = await query(
    `INSERT INTO comments (target, member_id, text, quote_ref, quote_comment)
     SELECT $1::text, $2::uuid, $3::text, $4::text, $5::uuid
     WHERE $5::uuid IS NULL OR EXISTS (SELECT 1 FROM comments WHERE id = $5::uuid AND target = $1::text)
     RETURNING id`,
    [target, memberId, text, quoteRef, quoteComment]
  );
  return rows.length > 0;
}

export async function deleteOwnComment(id: string, memberId: string): Promise<void> {
  await query('DELETE FROM comments WHERE id = $1 AND member_id = $2', [id, memberId]);
}

// ---------------------------------------------------------------- owner

const MAX_LISTED = 300;

export async function listAllComments(): Promise<OwnerComment[]> {
  const rows = await query<Row>(`${SELECT} ORDER BY c.created_at DESC, c.id LIMIT ${MAX_LISTED}`);
  return rows.map((row) => ({
    id: row.id,
    target: row.target,
    author: nameOf(row.name),
    isOwner: row.member_id === null,
    isNew: !row.seen,
    date: row.created_at.toISOString(),
    text: row.text,
    quoteRef: row.quote_ref ?? '',
    quotedComment: row.quoted_id ? `${nameOf(row.quoted_name)}: ${shorten(row.quoted_text ?? '')}` : '',
  }));
}

/** The owner's answer, in the same conversation and quoting the comment it answers. */
export async function replyToComment(id: string, text: string): Promise<boolean> {
  const rows = await query(
    `INSERT INTO comments (target, member_id, text, quote_comment, seen)
     SELECT target, NULL, $2::text, id, true FROM comments WHERE id = $1 RETURNING id`,
    [id, text]
  );
  return rows.length > 0;
}

export async function deleteComment(id: string): Promise<void> {
  await query('DELETE FROM comments WHERE id = $1', [id]);
}

export async function markCommentsSeen(ids: readonly string[]): Promise<void> {
  await query('UPDATE comments SET seen = true WHERE id = ANY($1::uuid[])', [ids]);
}

/** Removes the comments and likes of a share, and of its episodes. */
export async function deleteReactionsTo(ref: string): Promise<void> {
  await query("DELETE FROM comments WHERE split_part(target, '#', 1) = $1", [ref]);
  await query("DELETE FROM likes WHERE split_part(target, '#', 1) = $1", [ref]);
}
