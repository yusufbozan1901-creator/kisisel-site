import { z } from 'zod';

export const MIN_MEMBER_PASSWORD = 10;

const TURKISH: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };

/** "Ayşe_Yılmaz " and "ayse_yilmaz" are the same person. */
export function normalizeUsername(value: string): string {
  return value.trim().toLocaleLowerCase('tr').replace(/[çğıöşü]/g, (letter) => TURKISH[letter] ?? letter);
}

export const UsernameSchema = z
  .string()
  .transform(normalizeUsername)
  .pipe(z.string().regex(/^[a-z0-9_.]{3,20}$/, 'Kullanıcı adı 3-20 karakter olmalı; harf, rakam, nokta ve alt çizgi kullanabilirsin.'));

export const NewPasswordSchema = z
  .string()
  .min(MIN_MEMBER_PASSWORD, `Şifren en az ${MIN_MEMBER_PASSWORD} karakter olmalı.`)
  .max(200, 'Şifren çok uzun.')
  .refine((value) => new Set(value).size >= 5, 'Bu şifre çok kolay. Daha karışık bir şey seç.');

export const RegisterSchema = z
  .object({
    name: z.string().trim().min(2, 'Adını yaz.').max(60, 'Adın çok uzun.'),
    username: UsernameSchema,
    message: z.string().trim().min(2, 'Seni nereden tanıdığımı yaz.').max(300, 'Kısa bir not yeterli.'),
    password: NewPasswordSchema,
  })
  .refine(({ username, password }) => !normalizeUsername(password).includes(username), {
    message: 'Şifrende kullanıcı adın geçmesin.',
  });
