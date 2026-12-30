import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../members/password';
import { RegisterSchema, normalizeUsername } from '../members/rules';

describe('member passwords', () => {
  it('accepts only the right password and never repeats a hash', async () => {
    const [first, second] = await Promise.all([hashPassword('çok gizli şifre'), hashPassword('çok gizli şifre')]);
    expect(first).not.toBe(second);
    expect(first).not.toContain('gizli');
    expect(await verifyPassword('çok gizli şifre', first)).toBe(true);
    expect(await verifyPassword('cok gizli sifre', first)).toBe(false);
    expect(await verifyPassword('', 'broken')).toBe(false);
  });
});

describe('sign-up rules', () => {
  it('asks how we know each other', () => {
    expect(RegisterSchema.safeParse({ ...input, message: ' ' }).success).toBe(false);
    expect(RegisterSchema.safeParse(input).success).toBe(true);
  });

  const input = { name: 'Ayşe', username: ' Ayşe_Işık', message: 'Okuldan', password: 'mavi-kalem-42' };

  it('writes usernames one way', () => {
    expect(normalizeUsername('İREM.Çağ')).toBe('irem.cag');
    expect(RegisterSchema.parse(input).username).toBe('ayse_isik');
  });

  it('refuses weak passwords and odd usernames', () => {
    for (const change of [
      { password: 'kisa' },
      { password: 'aaaaaaaaaaaa' },
      { password: 'Ayşe_Işık2026' },
      { username: 'a b' },
      { username: '<b>x</b>' },
      { name: ' ' },
    ]) {
      expect(RegisterSchema.safeParse({ ...input, ...change }).success).toBe(false);
    }
  });
});
