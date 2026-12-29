import { Pool, type PoolClient, type QueryResultRow } from 'pg';

const connectionString = () => (process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim();

/** Friends can only sign up once a database is connected to the site. */
export const isMembersEnabled = () => connectionString() !== '';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS members (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    username text NOT NULL UNIQUE,
    name text NOT NULL,
    message text NOT NULL DEFAULT '',
    password_hash text NOT NULL,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'blocked')),
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS member_sessions (
    token_hash text PRIMARY KEY,
    member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
  );
  CREATE INDEX IF NOT EXISTS member_sessions_member ON member_sessions (member_id);
  CREATE TABLE IF NOT EXISTS password_links (
    member_id uuid PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
    token_hash text NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL
  );
  CREATE TABLE IF NOT EXISTS attempts (
    key text NOT NULL,
    at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS attempts_key_at ON attempts (key, at);
  CREATE TABLE IF NOT EXISTS private_entries (
    path text PRIMARY KEY,
    content text NOT NULL
  );
  CREATE TABLE IF NOT EXISTS private_images (
    id uuid PRIMARY KEY,
    entry_path text NOT NULL REFERENCES private_entries(path) ON DELETE CASCADE,
    data bytea NOT NULL
  );
  CREATE INDEX IF NOT EXISTS private_images_entry ON private_images (entry_path);
  CREATE TABLE IF NOT EXISTS comments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    target text NOT NULL,
    member_id uuid REFERENCES members(id) ON DELETE CASCADE,
    text text NOT NULL,
    quote_ref text,
    quote_comment uuid,
    seen boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS comments_target ON comments (target);
  CREATE INDEX IF NOT EXISTS comments_member ON comments (member_id);
  CREATE TABLE IF NOT EXISTS likes (
    target text NOT NULL,
    member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    seen boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (target, member_id)
  );
  CREATE INDEX IF NOT EXISTS likes_member ON likes (member_id);
  CREATE TABLE IF NOT EXISTS photo_posts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    kind text NOT NULL CHECK (kind IN ('photo', 'story')),
    caption text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS photos (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id uuid REFERENCES photo_posts(id) ON DELETE SET NULL,
    position int NOT NULL DEFAULT 0,
    width int NOT NULL,
    height int NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS photos_post ON photos (post_id);
  CREATE TABLE IF NOT EXISTS push_keys (
    id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    public_key text NOT NULL,
    private_key text NOT NULL
  );
  CREATE TABLE IF NOT EXISTS push_devices (
    endpoint text PRIMARY KEY,
    p256dh text NOT NULL,
    auth text NOT NULL,
    owner_key text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );
`;

let ready: Promise<Pool> | null = null;

async function connect(): Promise<Pool> {
  const pool = new Pool({
    connectionString: connectionString(),
    max: 3,
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 10_000,
  });
  // An idle connection may be closed by the database; the pool opens a new one
  pool.on('error', (error) => console.error('Database connection:', error.message));

  const client = await pool.connect();
  try {
    // Two servers starting together must not create the tables at the same time
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(7261901)');
    await client.query(SCHEMA);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
  return pool;
}

function getPool(): Promise<Pool> {
  ready ??= connect().catch((error: unknown) => {
    ready = null;
    throw error;
  });
  return ready;
}

/** Runs several queries that are saved together or not at all. */
export async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await (await getPool()).connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function query<Row extends QueryResultRow>(sql: string, values: readonly unknown[] = []): Promise<Row[]> {
  return (await (await getPool()).query<Row>(sql, [...values])).rows;
}
