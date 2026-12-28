'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import {
  SESSION_COOKIE,
  SESSION_SECONDS,
  checkPassword,
  clearFailures,
  createSession,
  isLockedOut,
  isValidSession,
  recordFailure,
} from '@/lib/panel/auth';
import { isMembersEnabled } from '@/lib/members/db';
import {
  clearAttempts,
  createPasswordLink,
  deleteMember,
  isOverLimit,
  listMembers,
  setMemberStatus,
  type Member,
} from '@/lib/members/members';
import { deleteEntry, saveEntry } from '@/lib/panel/content';
import { PanelError } from '@/lib/panel/github';
import { EntryInputSchema, ImageUploadSchema, type PanelData, type PanelResult } from '@/lib/panel/types';

const DeleteSchema = z.object({
  path: z.string().regex(/^(ozel\/)?(raf|akis|videolar|yazilar)\/[^/\\]+\.md$/),
  sha: z.string().regex(/^[0-9a-f]{40}$/),
});

/** With a database, wrong attempts are counted for all servers together. The panel must open without it too. */
async function isOverSharedLimit(key: string): Promise<boolean> {
  if (!isMembersEnabled()) return false;
  return isOverLimit(key, 10, 15).catch(() => false);
}

export async function loginAction(_previous: string, formData: FormData): Promise<string> {
  const ip = (await headers()).get('x-real-ip') ?? 'unknown';
  const attemptKey = `panel:${ip}`;
  if (isLockedOut(ip) || (await isOverSharedLimit(attemptKey))) return 'Çok fazla yanlış deneme oldu. 15 dakika sonra tekrar dene.';

  if (!checkPassword(String(formData.get('password') ?? ''))) {
    recordFailure(ip);
    await new Promise((resolve) => setTimeout(resolve, 800));
    return 'Şifre yanlış.';
  }

  clearFailures(ip);
  if (isMembersEnabled()) await clearAttempts(attemptKey).catch(() => undefined);
  (await cookies()).set(SESSION_COOKIE, createSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/panel',
    maxAge: SESSION_SECONDS,
  });
  redirect('/panel');
}

export async function logoutAction(): Promise<void> {
  (await cookies()).delete({ name: SESSION_COOKIE, path: '/panel' });
  redirect('/panel');
}

async function hasSession(): Promise<boolean> {
  return isValidSession((await cookies()).get(SESSION_COOKIE)?.value);
}

async function run(work: () => Promise<PanelData>): Promise<PanelResult> {
  // Every action can be called directly, so each one checks the session itself
  if (!(await hasSession())) {
    return { ok: false, error: 'Oturumun kapanmış. Yazdığını kopyala, sayfayı yenile ve tekrar gir.' };
  }
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    if (error instanceof PanelError) return { ok: false, error: error.message };
    console.error('Panel:', error);
    return { ok: false, error: 'Kaydedilemedi. Tekrar dene.' };
  }
}

export async function saveAction(input: unknown, images: unknown): Promise<PanelResult> {
  return run(async () => {
    const entry = EntryInputSchema.safeParse(input);
    const uploads = z.array(ImageUploadSchema).max(20).safeParse(images);
    if (!entry.success || !uploads.success) throw new PanelError('Bazı kutular hatalı doldurulmuş. Kontrol edip tekrar dene.');
    return saveEntry(entry.data, uploads.data);
  });
}

export async function deleteAction(input: unknown): Promise<PanelResult> {
  return run(async () => {
    const file = DeleteSchema.safeParse(input);
    if (!file.success) throw new PanelError('Bu kayıt silinemedi.');
    return deleteEntry(file.data);
  });
}

const MemberOperationSchema = z.enum(['approve', 'block', 'delete', 'link']);
export type MemberOperation = z.infer<typeof MemberOperationSchema>;

export type MembersResult =
  | { readonly ok: true; readonly members: readonly Member[]; readonly token?: string }
  | { readonly ok: false; readonly error: string };

export async function memberAction(operation: unknown, id: unknown): Promise<MembersResult> {
  if (!(await hasSession())) return { ok: false, error: 'Oturumun kapanmış. Sayfayı yenile ve tekrar gir.' };
  const input = z.object({ operation: MemberOperationSchema, id: z.string().uuid() }).safeParse({ operation, id });
  if (!input.success || !isMembersEnabled()) return { ok: false, error: 'Bu işlem yapılamadı.' };
  try {
    let token: string | undefined;
    switch (input.data.operation) {
      case 'approve':
        await setMemberStatus(input.data.id, 'approved');
        break;
      case 'block':
        await setMemberStatus(input.data.id, 'blocked');
        break;
      case 'delete':
        await deleteMember(input.data.id);
        break;
      case 'link':
        token = await createPasswordLink(input.data.id);
        break;
    }
    return { ok: true, members: await listMembers(), token };
  } catch (error) {
    console.error('Panel members:', error);
    return { ok: false, error: 'İşlem yapılamadı. Tekrar dene.' };
  }
}
