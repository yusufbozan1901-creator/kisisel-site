'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { isMembersEnabled } from '@/lib/members/db';
import {
  checkLogin,
  clearAttempts,
  deleteMember,
  deleteMemberSession,
  isOverLimit,
  registerMember,
  setPasswordByLink,
} from '@/lib/members/members';
import { NewPasswordSchema, RegisterSchema, normalizeUsername } from '@/lib/members/rules';
import { notifyOwner } from '@/lib/push/push';
import { MEMBER_COOKIE, getCurrentMember, getVisitorIp, startSession } from '@/lib/members/session';

export interface FormState {
  readonly error: string;
  /** Typed values, shown again after an error; never the password */
  readonly values?: Readonly<Record<string, string>>;
}

const FAILED: FormState = { error: 'Şu an bağlantı kurulamadı. Biraz sonra tekrar dene.' };
const TOO_MANY = 'Çok fazla deneme oldu. Biraz bekleyip tekrar dene.';

const read = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
};

/** Runs the work; redirect() has to happen outside of it because it works by throwing. */
async function attempt(work: () => Promise<FormState | null>): Promise<FormState | null> {
  if (!isMembersEnabled()) return FAILED;
  try {
    return await work();
  } catch (error) {
    console.error('Members:', error);
    return FAILED;
  }
}

export async function memberLoginAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const username = normalizeUsername(read(formData, 'username')).slice(0, 50);
  const password = read(formData, 'password').slice(0, 200);
  const values = { username };

  const failure = await attempt(async () => {
    const ip = await getVisitorIp();
    const own = `login:${username}:${ip}`;
    if (
      (await isOverLimit(own, 8, 15)) ||
      (await isOverLimit(`login-ip:${ip}`, 40, 15)) ||
      (await isOverLimit(`login-user:${username}`, 60, 60))
    ) {
      return { error: TOO_MANY, values };
    }
    const id = await checkLogin(username, password);
    if (!id) return { error: 'Kullanıcı adı ya da şifre yanlış.', values };
    await clearAttempts(own);
    await startSession(id);
    return null;
  });
  if (failure) return { values, ...failure };
  redirect('/arkadas?giris=1');
}

export async function registerAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = {
    name: read(formData, 'name').slice(0, 100),
    username: read(formData, 'username').slice(0, 50),
    message: read(formData, 'message').slice(0, 500),
  };

  const failure = await attempt(async () => {
    // Filled in only by bots; people do not see this field
    if (read(formData, 'website')) return { error: 'Kayıt yapılamadı.', values };

    const input = RegisterSchema.safeParse({ ...values, password: read(formData, 'password') });
    if (!input.success) return { error: input.error.issues[0]?.message ?? 'Bilgileri kontrol et.', values };

    if (await isOverLimit(`register:${await getVisitorIp()}`, 10, 60)) return { error: TOO_MANY, values };

    const result = await registerMember(input.data);
    if ('error' in result) return { error: result.error, values };
    const { name, message } = input.data;
    after(() =>
      notifyOwner('istek', { title: `${name} arkadaşın olmak istiyor`, body: message, hash: '#/', tag: `istek-${result.id}` })
    );
    await startSession(result.id);
    return null;
  });
  if (failure) return { values, ...failure };
  redirect('/arkadas');
}

export async function setPasswordAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const failure = await attempt(async () => {
    const password = NewPasswordSchema.safeParse(read(formData, 'password'));
    if (!password.success) return { error: password.error.issues[0]?.message ?? 'Şifreni kontrol et.' };
    if (await isOverLimit(`link:${await getVisitorIp()}`, 20, 60)) return { error: TOO_MANY };
    const isSaved = await setPasswordByLink(read(formData, 'token').slice(0, 100), password.data);
    return isSaved ? null : { error: 'Bu bağlantının süresi dolmuş ya da daha önce kullanılmış. Yusuf’tan yenisini iste.' };
  });
  if (failure) return failure;
  redirect('/arkadas?sifre=yenilendi');
}

export async function memberLogoutAction(): Promise<void> {
  const store = await cookies();
  const token = store.get(MEMBER_COOKIE)?.value;
  if (token && isMembersEnabled()) await deleteMemberSession(token).catch((error) => console.error('Members:', error));
  store.delete(MEMBER_COOKIE);
  redirect('/arkadas');
}

export async function deleteAccountAction(): Promise<void> {
  const member = await getCurrentMember();
  if (member) await deleteMember(member.id);
  (await cookies()).delete(MEMBER_COOKIE);
  redirect('/arkadas');
}
