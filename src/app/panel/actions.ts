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
import { deleteEntry, saveEntry } from '@/lib/panel/content';
import { PanelError } from '@/lib/panel/github';
import { EntryInputSchema, ImageUploadSchema, type PanelData, type PanelResult } from '@/lib/panel/types';

const DeleteSchema = z.object({
  path: z.string().regex(/^(raf|akis|videolar|yazilar)\/[^/\\]+\.md$/),
  sha: z.string().regex(/^[0-9a-f]{40}$/),
});

export async function loginAction(_previous: string, formData: FormData): Promise<string> {
  const ip = (await headers()).get('x-real-ip') ?? 'unknown';
  if (isLockedOut(ip)) return 'Çok fazla yanlış deneme oldu. 15 dakika sonra tekrar dene.';

  if (!checkPassword(String(formData.get('password') ?? ''))) {
    recordFailure(ip);
    await new Promise((resolve) => setTimeout(resolve, 800));
    return 'Şifre yanlış.';
  }

  clearFailures(ip);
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

async function run(work: () => Promise<PanelData>): Promise<PanelResult> {
  // Every action can be called directly, so each one checks the session itself
  if (!isValidSession((await cookies()).get(SESSION_COOKIE)?.value)) {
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
