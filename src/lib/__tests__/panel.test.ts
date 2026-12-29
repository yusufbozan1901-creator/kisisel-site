import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkPassword, createSession, getPanelConfig, isLockedOut, isValidSession, recordFailure } from '../panel/auth';
import { serializeEntry, stampDates, toShelfEntry, turkeyNow } from '../panel/content';
import { EntryInputSchema, type ShelfInput } from '../panel/types';
import { parseFrontmatter } from '../frontmatter';
import { ShelfItemSchema } from '../schemas';

const series: ShelfInput = {
  kind: 'shelf',
  file: null,
  audience: 'everyone',
  title: 'İyi Dizi: "Deneme"',
  type: 'Dizi',
  status: 'İzleniyor',
  rating: null,
  poster: '',
  progress: '',
  pages: '',
  categories: ['Suç', 'Dram'],
  year: '2008',
  finishedAt: '',
  feed: true,
  episodes: [
    { season: 2, episode: 1, rating: 9.5, note: 'İkinci\n\nparagraf --- burada', date: '2026-12-01T10:00+03:00', feed: true },
    { season: 1, episode: 3, rating: null, note: '', date: '', feed: false },
  ],
  body: 'Genel **yorum**',
};

describe('panel files', () => {
  it('writes an entry that both the site and the panel read back', () => {
    const text = serializeEntry({ date: '2026-12-28T20:15+03:00' }, series);
    const { data, content } = parseFrontmatter(text);
    const site = ShelfItemSchema.parse({ ...data, slug: 'x' });
    expect(site.title).toBe(series.title);
    expect(site.episodes.map((episode) => episode.season)).toEqual([1, 2]);

    const back = toShelfEntry({ file: { path: 'raf/x.md', sha: 'a' }, data, body: content.trim() });
    expect(back.date).toBe('2026-12-28T17:15:00.000Z');
    expect(back.episodes[1]).toEqual(series.episodes[0]);
    expect(back.categories).toEqual(series.categories);
    expect(back.body).toBe(series.body);
  });

  it('knows friends-only entries by where they are kept', () => {
    const open = (path: string) =>
      EntryInputSchema.safeParse({ ...series, audience: 'friends', file: { path, sha: 'a'.repeat(40) } }).success;
    expect(open('ozel/raf/x.md')).toBe(true);
    expect(open('raf/x.md')).toBe(true);
    expect(open('ozel/akis/x.md')).toBe(false);
    expect(open('ozel/raf/../x.md')).toBe(false);
    expect(EntryInputSchema.safeParse({ ...series, audience: undefined }).success).toBe(false);
    expect(toShelfEntry({ file: { path: 'ozel/raf/x.md', sha: 'a' }, data: {}, body: '' }).audience).toBe('friends');
    expect(toShelfEntry({ file: { path: 'raf/x.md', sha: 'a' }, data: {}, body: '' }).audience).toBe('everyone');
  });

  it('keeps keys it does not know and removes emptied ones', () => {
    const { data } = parseFrontmatter(serializeEntry({ custom: 'x', year: '1999', rating: 5 }, { ...series, year: '' }));
    expect(data.custom).toBe('x');
    expect(data).not.toHaveProperty('year');
    expect(data).not.toHaveProperty('rating');
  });

  it('dates new episode notes and the moment a work is finished', () => {
    const now = '2026-12-28T22:00+03:00';
    const watching = stampDates(series, { status: 'İzleniyor' }, now);
    expect(watching.episodes.map((episode) => episode.date)).toEqual(['2026-12-01T10:00+03:00', now]);
    expect(watching.finishedAt).toBe('');
    const done: ShelfInput = { ...series, status: 'Tamamlandı' };
    expect(stampDates(done, { status: 'İzleniyor' }, now).finishedAt).toBe(now);
    expect(stampDates({ ...done, status: 'Yarım kaldı' }, { status: 'İzleniyor' }, now).finishedAt).toBe('');
    expect(stampDates(done, { status: 'Tamamlandı' }, now).finishedAt).toBe('');
    expect(stampDates(done, null, now).finishedAt).toBe('');
  });

  it('dates new entries in Turkey time', () => {
    expect(turkeyNow(new Date('2026-12-28T22:30:00Z'))).toBe('2026-12-29T01:30+03:00');
  });

  it('refuses files outside the content folders', () => {
    const file = { path: 'raf/../src/app/page.md', sha: 'a'.repeat(40) };
    expect(EntryInputSchema.safeParse({ ...series, file }).success).toBe(false);
    expect(EntryInputSchema.safeParse({ ...series, file: { ...file, path: 'raf/x.md' } }).success).toBe(true);
  });
});

describe('panel sign-in', () => {
  beforeEach(() => {
    vi.stubEnv('PANEL_PASSWORD', 'uzun-bir-test-sifresi');
    vi.stubEnv('PANEL_GITHUB_TOKEN', 'token');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('accepts only the right password and stays closed with a short one', () => {
    expect(checkPassword('uzun-bir-test-sifresi')).toBe(true);
    expect(checkPassword('')).toBe(false);
    vi.stubEnv('PANEL_PASSWORD', 'kisa');
    expect(getPanelConfig()).toBeNull();
    expect(checkPassword('kisa')).toBe(false);
  });

  it('rejects forged, expired and old-password sessions', () => {
    const session = createSession();
    expect(isValidSession(session)).toBe(true);
    expect(isValidSession(undefined)).toBe(false);
    expect(isValidSession(session.replace(/^\d/, '9'))).toBe(false);
    expect(isValidSession(session, Date.now() + 31 * 24 * 60 * 60 * 1000)).toBe(false);
    vi.stubEnv('PANEL_PASSWORD', 'baska-bir-test-sifresi');
    expect(isValidSession(session)).toBe(false);
  });

  it('locks out after repeated wrong passwords, for a while', () => {
    for (let index = 0; index < 8; index += 1) recordFailure('1.2.3.4', 1000);
    expect(isLockedOut('1.2.3.4', 2000)).toBe(true);
    expect(isLockedOut('5.6.7.8', 2000)).toBe(false);
    expect(isLockedOut('1.2.3.4', 1000 + 16 * 60 * 1000)).toBe(false);
  });
});
