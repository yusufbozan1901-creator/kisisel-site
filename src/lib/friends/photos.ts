import { del, get, put } from '@vercel/blob';
import { isMembersEnabled, query, transaction } from '../members/db';
import type { PhotoKind, PhotoPost } from './photo-types';

// The picture files are in a private file store that only this server can read; what they belong to is
// in the database. Whoever calls these must have checked the visitor first.

/** Photos can only be shared once a private file store is connected to the site. */
export const isPhotosEnabled = () =>
  isMembersEnabled() && Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);

const SIZES = ['buyuk', 'orta'] as const;
export type PhotoSize = (typeof SIZES)[number];

const fileOf = (id: string, size: PhotoSize) => `foto/${id}-${size}.jpg`;

const IS_CURRENT = "(p.kind = 'photo' OR p.created_at > now() - interval '24 hours')";

export interface PhotoUpload extends Readonly<Record<PhotoSize, Buffer>> {
  readonly width: number;
  readonly height: number;
  readonly kind: PhotoKind;
}

/** Stores a picture that belongs to nothing yet; createPhotoPost makes it visible. */
export async function savePhoto({ width, height, kind, ...files }: PhotoUpload): Promise<string> {
  const [row] = await query<{ id: string }>('INSERT INTO photos (width, height) VALUES ($1, $2) RETURNING id', [width, height]);
  const id = row!.id;
  await Promise.all(
    SIZES.map((size) =>
      put(fileOf(id, size), files[size], {
        access: 'private',
        contentType: 'image/jpeg',
        // The store itself deletes stories too, even if the panel is not opened for a long time
        ...(kind === 'story' && { ttlDays: 2 }),
      })
    )
  );
  return id;
}

/** Returns false when some of the pictures are missing or already used. */
export function createPhotoPost(kind: PhotoKind, caption: string, photoIds: readonly string[]): Promise<boolean> {
  return transaction(async (client) => {
    const { rows } = await client.query<{ id: string }>('INSERT INTO photo_posts (kind, caption) VALUES ($1, $2) RETURNING id', [
      kind,
      caption,
    ]);
    const { rowCount } = await client.query(
      `UPDATE photos SET post_id = $1, position = array_position($2::uuid[], id)
       WHERE id = ANY($2::uuid[]) AND post_id IS NULL AND created_at > '-infinity'`,
      [rows[0]!.id, photoIds]
    );
    if (rowCount === photoIds.length) return true;
    await client.query('DELETE FROM photo_posts WHERE id = $1', [rows[0]!.id]);
    await client.query('UPDATE photos SET position = 0 WHERE id = ANY($1::uuid[])', [photoIds]);
    return false;
  });
}

export async function setPhotoCaption(id: string, caption: string): Promise<void> {
  await query('UPDATE photo_posts SET caption = $2 WHERE id = $1', [id, caption]);
}

/** Newest first; stories only while they are shown. */
export async function listPhotoPosts(kind: PhotoKind): Promise<PhotoPost[]> {
  if (!isPhotosEnabled()) return [];
  const rows = await query<{ id: string; caption: string; created_at: Date; photos: PhotoPost['photos'] }>(
    `SELECT p.id, p.caption, p.created_at,
            json_agg(json_build_object('id', f.id, 'width', f.width, 'height', f.height) ORDER BY f.position) AS photos
     FROM photo_posts p JOIN photos f ON f.post_id = p.id
     WHERE p.kind = $1 AND ${IS_CURRENT}
     GROUP BY p.id ORDER BY p.created_at DESC`,
    [kind]
  );
  return rows.map(({ id, caption, created_at, photos }) => ({ id, caption, date: created_at.toISOString(), photos }));
}

/** Deletes the share with its comments and likes. The files go too, or are tried again by removeUnusedPhotos. */
export async function deletePhotoPost(id: string): Promise<void> {
  await transaction(async (client) => {
    await client.query('DELETE FROM comments WHERE target = $1', [`ozel/foto/${id}`]);
    await client.query('DELETE FROM likes WHERE target = $1', [`ozel/foto/${id}`]);
    await client.query("UPDATE photos SET created_at = '-infinity' WHERE post_id = $1", [id]);
    await client.query('DELETE FROM photo_posts WHERE id = $1', [id]);
  });
  await removeUnusedPhotos();
}

/** Deletes stories that are over, and files that belong to nothing. A new upload has a day to be shared. */
export async function removeUnusedPhotos(): Promise<void> {
  if (!isPhotosEnabled()) return;
  try {
    await query(
      `UPDATE photos f SET created_at = '-infinity' FROM photo_posts p WHERE p.id = f.post_id AND NOT ${IS_CURRENT}`
    );
    await query(`DELETE FROM photo_posts p WHERE NOT ${IS_CURRENT}`);
    const unused = await query<{ id: string }>(
      "SELECT id FROM photos WHERE post_id IS NULL AND created_at < now() - interval '1 day' LIMIT 100"
    );
    if (unused.length === 0) return;
    const ids = unused.map(({ id }) => id);
    // Files first: a row is the only thing that remembers its files
    await del(ids.flatMap((id) => SIZES.map((size) => fileOf(id, size))));
    await query('DELETE FROM photos WHERE id = ANY($1::uuid[]) AND post_id IS NULL', [ids]);
  } catch (error) {
    console.error('Photos, cleaning up:', error);
  }
}

/** A picture that is being shown, as an answer to the browser; only that visitor's browser may keep it. */
export async function photoResponse(request: Request, id: string): Promise<Response> {
  const missing = new Response(null, { status: 404 });
  if (!/^[0-9a-f-]{36}$/.test(id) || !isPhotosEnabled()) return missing;
  const [photo] = await query(
    `SELECT 1 FROM photos f JOIN photo_posts p ON p.id = f.post_id WHERE f.id::text = $1 AND ${IS_CURRENT}`,
    [id]
  );
  if (!photo) return missing;

  const size: PhotoSize = new URL(request.url).searchParams.get('boy') === 'orta' ? 'orta' : 'buyuk';
  const file = await get(fileOf(id, size), {
    access: 'private',
    ifNoneMatch: request.headers.get('if-none-match') ?? undefined,
  });
  if (!file) return missing;
  const headers = { 'Cache-Control': 'private, max-age=86400', ETag: file.blob.etag };
  if (file.statusCode === 304) return new Response(null, { status: 304, headers });
  return new Response(file.stream, { headers: { ...headers, 'Content-Type': 'image/jpeg' } });
}
