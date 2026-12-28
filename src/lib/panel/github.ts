import { getPanelConfig } from './auth';

const REPOSITORY = 'yusufbozan1901-creator/kisisel-site';
const BRANCH = 'main';

/** An error whose message can be shown in the panel as it is. */
export class PanelError extends Error {}

export interface Snapshot {
  readonly commit: string;
  readonly tree: string;
  /** Blob sha of every file, by path */
  readonly files: ReadonlyMap<string, string>;
}

export interface FileChange {
  readonly path: string;
  /** null deletes the file */
  readonly content: string | Buffer | null;
}

async function request<T>(path: string, init: { method?: string; body?: unknown; cache?: RequestCache } = {}): Promise<T> {
  const config = getPanelConfig();
  if (!config) throw new PanelError('Panel kurulumu tamamlanmamış.');

  // PANEL_GITHUB_API exists so the panel can be tested without touching the real repository
  const base = process.env.PANEL_GITHUB_API ?? 'https://api.github.com';
  const response = await fetch(`${base}/repos/${REPOSITORY}/${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${config.token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: init.cache ?? 'no-store',
    signal: AbortSignal.timeout(20_000),
  });

  if (response.ok) return (await response.json()) as T;

  console.error(`Panel: GitHub ${init.method ?? 'GET'} ${path} -> ${response.status}`);
  if (response.status === 401) throw new PanelError('GitHub anahtarının süresi dolmuş veya anahtar yanlış.');
  if (response.status === 403 || response.status === 404) {
    throw new PanelError('GitHub anahtarının bu siteye yazma izni yok.');
  }
  if (response.status === 409 || response.status === 422) {
    throw new PanelError('Bu sırada sitede başka bir değişiklik yapılmış. Tekrar kaydetmeyi dene.');
  }
  throw new PanelError('GitHub şu an yanıt vermiyor. Biraz sonra tekrar dene.');
}

async function readTree(commit: string, tree: string): Promise<Snapshot> {
  const result = await request<{ truncated: boolean; tree: { path: string; type: string; sha: string }[] }>(
    `git/trees/${tree}?recursive=1`
  );
  if (result.truncated) throw new PanelError('Site dosyaları tek seferde okunamayacak kadar çoğalmış.');
  const blobs = result.tree.filter((entry) => entry.type === 'blob');
  return { commit, tree, files: new Map(blobs.map((entry) => [entry.path, entry.sha])) };
}

export async function getSnapshot(): Promise<Snapshot> {
  const ref = await request<{ object: { sha: string } }>(`git/ref/heads/${BRANCH}`);
  const commit = await request<{ tree: { sha: string } }>(`git/commits/${ref.object.sha}`);
  return readTree(ref.object.sha, commit.tree.sha);
}

/** Reads a text file. Its sha identifies the content, so the answer can be cached for good. */
export async function readBlob(sha: string): Promise<string> {
  const blob = await request<{ content: string }>(`git/blobs/${sha}`, { cache: 'force-cache' });
  return Buffer.from(blob.content, 'base64').toString('utf8');
}

/** Saves all changes as one commit, so the site is rebuilt once. Fails if the branch moved meanwhile. */
export async function commitChanges(
  snapshot: Snapshot,
  changes: readonly FileChange[],
  message: string
): Promise<Snapshot> {
  const entries = await Promise.all(
    changes.map(async ({ path, content }) => {
      const base = { path, mode: '100644', type: 'blob' };
      if (content === null) return { ...base, sha: null };
      if (typeof content === 'string') return { ...base, content };
      const blob = await request<{ sha: string }>('git/blobs', {
        method: 'POST',
        body: { content: content.toString('base64'), encoding: 'base64' },
      });
      return { ...base, sha: blob.sha };
    })
  );
  const tree = await request<{ sha: string }>('git/trees', {
    method: 'POST',
    body: { base_tree: snapshot.tree, tree: entries },
  });
  const commit = await request<{ sha: string }>('git/commits', {
    method: 'POST',
    body: { message, tree: tree.sha, parents: [snapshot.commit] },
  });
  await request(`git/refs/heads/${BRANCH}`, { method: 'PATCH', body: { sha: commit.sha, force: false } });
  return readTree(commit.sha, tree.sha);
}
