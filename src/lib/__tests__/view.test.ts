import { describe, expect, it } from 'vitest';
import { toOwnerAddresses, type OwnerView } from '../friends/view';
import { parseShelfItem, readShare, toShelfCard } from '../shelf';
import { EMPTY_ENTRY } from '../stream';

describe('readShare', () => {
  it('needs both the page and the number of pages', () => {
    expect(readShare('387. sayfadayım', '774')).toBe(0.5);
    expect(readShare('387. sayfadayım', '')).toBeNull();
    expect(readShare('', '774')).toBeNull();
    expect(readShare('900. sayfadayım', '774')).toBeNull();
  });

  it('is shown for books being read only', async () => {
    const read = async (status: string) =>
      toShelfCard((await parseShelfItem('x', `---\ntitle: X\ntype: Kitap\nstatus: ${status}\nprogress: s. 50\npages: 200\n---\n`, 'x.md'))!);
    expect((await read('Okunuyor')).readShare).toBe(0.25);
    expect((await read('Tamamlandı')).readShare).toBeNull();
  });
});

describe('paused works', () => {
  it.each([
    ['S02E08', '2. sezon 8. bölümde kaldım'],
    ['S02', '2. sezonda kaldım'],
    ['İlk 2 sezonu izledim', 'İlk 2 sezonu izledim'],
  ])('%s reads "%s"', async (progress, text) => {
    const item = await parseShelfItem('x', `---\ntitle: X\ntype: Dizi\nstatus: Yarım kaldı\nprogress: ${progress}\n---\n`, 'x.md');
    expect(item?.progress).toBe(text);
  });
});

describe('toOwnerAddresses', () => {
  it('leads to the panel and leaves what was written alone', () => {
    const entry = {
      ...EMPTY_ENTRY,
      id: 'a',
      ref: 'ozel/raf/dune',
      kind: 'movie' as const,
      date: '',
      formattedDate: '',
      href: '/arkadas/raf/dune',
      poster: '/arkadas/gorsel/1',
      text: 'Bak: "/arkadas/raf/dune"',
    };
    const view: OwnerView = { stream: [entry], stories: [], works: [], videos: [], requests: 0 };
    const [result] = toOwnerAddresses(view).stream;
    expect(result).toMatchObject({
      href: '/panel#/ac/ozel%2Fraf%2Fdune.md',
      poster: '/panel/gorsel/1',
      text: 'Bak: "/arkadas/raf/dune"',
      ref: 'ozel/raf/dune',
    });
  });
});
