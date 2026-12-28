import { createHash } from 'crypto';
import { query, transaction } from '../members/db';

// Entries for friends, kept as the same markdown text the public ones have on GitHub.
// Whoever calls these must have checked the visitor first: requireFriend() or the panel session.

export interface PrivateEntry {
  /** e.g. "ozel/akis/<id>.md" */
  readonly path: string;
  readonly content: string;
}

export interface PrivateImage {
  readonly id: string;
  readonly data: Buffer;
}

const IMAGE_URL = '/arkadas/gorsel/';

export const privateImageUrl = (id: string) => `${IMAGE_URL}${id}`;

/** Changes whenever the text does, so an edit from another tab is not overwritten. */
export const versionOf = (content: string) => createHash('sha1').update(content).digest('hex');

export function listPrivateEntries(): Promise<PrivateEntry[]> {
  return query<{ path: string; content: string }>('SELECT path, content FROM private_entries');
}

export async function readPrivateEntry(path: string): Promise<string | null> {
  const [row] = await query<{ content: string }>('SELECT content FROM private_entries WHERE path = $1', [path]);
  return row?.content ?? null;
}

/** Returns false when the entry was changed or deleted meanwhile. A null `sha` means a new entry. */
export function writePrivateEntry(
  { path, sha }: { readonly path: string; readonly sha: string | null },
  write: (current: string | null) => string,
  images: readonly PrivateImage[]
): Promise<boolean> {
  return transaction(async (client) => {
    const { rows } = await client.query<{ content: string }>('SELECT content FROM private_entries WHERE path = $1 FOR UPDATE', [path]);
    const current = rows[0]?.content ?? null;
    if ((current === null ? null : versionOf(current)) !== sha) return false;

    const content = write(current);
    await client.query(
      'INSERT INTO private_entries (path, content) VALUES ($1, $2) ON CONFLICT (path) DO UPDATE SET content = EXCLUDED.content',
      [path, content]
    );
    for (const { id, data } of images) {
      await client.query('INSERT INTO private_images (id, entry_path, data) VALUES ($1, $2, $3)', [id, path, data]);
    }
    // Pictures taken out of the entry are not kept
    await client.query('DELETE FROM private_images WHERE entry_path = $1 AND strpos($2, id::text) = 0', [path, content]);
    return true;
  });
}

const refOf = (path: string) => path.replace(/\.md$/, '');

/** Deletes an entry with its comments and likes. When it moved to a public file, they go along. */
export function deletePrivateEntry(path: string, movedTo?: string): Promise<void> {
  return transaction(async (client) => {
    if (movedTo) {
      for (const table of ['comments', 'likes']) {
        await client.query(
          `UPDATE ${table} SET target = $2 || substr(target, length($1) + 1) WHERE split_part(target, '#', 1) = $1`,
          [refOf(path), refOf(movedTo)]
        );
      }
      await client.query(
        `UPDATE comments SET quote_ref = $2 || substr(quote_ref, length($1) + 1) WHERE split_part(quote_ref, '#', 1) = $1`,
        [refOf(path), refOf(movedTo)]
      );
    } else {
      for (const table of ['comments', 'likes']) {
        await client.query(`DELETE FROM ${table} WHERE split_part(target, '#', 1) = $1`, [refOf(path)]);
      }
    }
    await client.query('DELETE FROM private_entries WHERE path = $1', [path]);
  });
}

export function listPrivateImages(path: string): Promise<PrivateImage[]> {
  return query<{ id: string; data: Buffer }>('SELECT id, data FROM private_images WHERE entry_path = $1', [path]);
}

/** The picture as an answer to the browser, which may keep it only for this visitor and briefly. */
export async function privateImageResponse(id: string): Promise<Response> {
  const isId = /^[0-9a-f-]{36}$/.test(id);
  const [row] = isId ? await query<{ data: Buffer }>('SELECT data FROM private_images WHERE id::text = $1', [id]) : [];
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=300' },
  });
}
