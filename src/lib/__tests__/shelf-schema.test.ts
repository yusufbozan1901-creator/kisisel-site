import { describe, expect, it } from 'vitest';
import { ShelfItemSchema } from '../schemas';
import { normalizeForMatch } from '../utils';

describe('ShelfItemSchema', () => {
  // Every option offered by the "raf" collection in .pages.yml must be accepted
  it.each([
    ['Tamamlandı', 'completed'],
    ['İzleniyor', 'watching'],
    ['Okunuyor', 'reading'],
    ['Başyapıt', 'masterpiece'],
  ])('maps status %s to %s', (status, expected) => {
    expect(ShelfItemSchema.parse({ slug: 'a', title: 'A', type: 'Dizi', status }).status).toBe(expected);
  });

  it('accepts uppercase Turkish types', () => {
    expect(ShelfItemSchema.parse({ slug: 'a', title: 'A', type: 'DİZİ', status: 'İZLENİYOR' }).type).toBe('series');
  });

  it('does not invent an update time', () => {
    expect(ShelfItemSchema.parse({ slug: 'a', title: 'A', type: 'Film', status: 'Tamamlandı' }).updatedAt).toBe('');
  });
});

describe('normalizeForMatch', () => {
  it('matches Turkish dotted and dotless i in any case', () => {
    expect(normalizeForMatch('SAPLANTI')).toBe(normalizeForMatch('Saplantı'));
    expect(normalizeForMatch('İstanbul')).toBe('istanbul');
  });
});
