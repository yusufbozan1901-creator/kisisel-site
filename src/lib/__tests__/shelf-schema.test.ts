import { describe, expect, it } from 'vitest';
import { ShelfItemSchema } from '../schemas';
import { dropNulls, normalizeForMatch } from '../utils';

describe('ShelfItemSchema', () => {
  // Every option offered by the "raf" collection in .pages.yml must be accepted
  it.each([
    ['Tamamlandı', 'completed'],
    ['İzleniyor', 'watching'],
    ['Okunuyor', 'reading'],
    ['Başyapıt', 'masterpiece'],
    ['Yarım kaldı', 'paused'],
  ])('maps status %s to %s', (status, expected) => {
    expect(ShelfItemSchema.parse({ slug: 'a', title: 'A', type: 'Dizi', status }).status).toBe(expected);
  });

  it('accepts uppercase Turkish types', () => {
    expect(ShelfItemSchema.parse({ slug: 'a', title: 'A', type: 'DİZİ', status: 'İZLENİYOR' }).type).toBe('series');
  });

  const base = { slug: 'a', title: 'A', type: 'Dizi', status: 'İzleniyor' };

  it.each([
    [8, '8.0'],
    [10, '10'],
    ['8,5', '8.5'],
    ['★ 9.4', '9.4'],
    ['', ''],
    [undefined, ''],
  ])('formats rating %s as "%s"', (rating, expected) => {
    expect(ShelfItemSchema.parse({ ...base, rating }).rating).toBe(expected);
  });

  it('sorts episodes and skips incomplete ones without losing the series', () => {
    const { episodes } = ShelfItemSchema.parse({
      ...base,
      episodes: [
        { season: 2, episode: 1 },
        { season: 1, episode: 10, rating: 9 },
        { note: 'numarasız' },
        { season: 1, episode: 2 },
      ],
    });
    expect(episodes.map((e) => [e.season, e.episode])).toEqual([[1, 2], [1, 10], [2, 1]]);
  });

  it('does not invent a year', () => {
    expect(ShelfItemSchema.parse(base).year).toBe('');
  });
});

describe('normalizeForMatch', () => {
  it('matches Turkish dotted and dotless i in any case', () => {
    expect(normalizeForMatch('SAPLANTI')).toBe(normalizeForMatch('Saplantı'));
    expect(normalizeForMatch('İstanbul')).toBe('istanbul');
  });
});

describe('dropNulls', () => {
  it('removes nulls at every level but keeps dates', () => {
    const date = new Date(0);
    expect(dropNulls({ a: null, b: { c: null, d: 1 }, e: [null, { f: null }], date })).toEqual({
      b: { d: 1 },
      e: [{}],
      date,
    });
  });
});
