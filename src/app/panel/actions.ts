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
import { deleteComment, listAllComments, markCommentsSeen, replyToComment } from '@/lib/friends/comments';
import { listAllLikes, markLikesSeen } from '@/lib/friends/likes';
import { MAX_COMMENT_LENGTH } from '@/lib/friends/limits';
import { MAX_CAPTION_LENGTH, MAX_PHOTOS } from '@/lib/friends/photo-types';
import { createPhotoPost, deletePhotoPost, isPhotosEnabled, setPhotoCaption } from '@/lib/friends/photos';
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
import { deleteEntry, readPhotos, saveEntry } from '@/lib/panel/content';
import { PanelError } from '@/lib/panel/github';
import { loadMembers, loadPanel } from '@/lib/panel/load';
import {
  EntryInputSchema,
  ImageUploadSchema,
  type OwnerComment,
  type OwnerLike,
  type OwnerPhotos,
  type PanelData,
  type PanelResult,
} from '@/lib/panel/types';
import { deleteDevice, saveDevice, sendNews } from '@/lib/push/push';
import { PushAddressSchema, PushDeviceSchema } from '@/lib/push/rules';
import type { MembersState } from '@/components/panel/members';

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

const CommentOperationSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('reply'), id: z.string().uuid(), text: z.string().trim().min(1).max(MAX_COMMENT_LENGTH) }),
  z.object({ kind: z.literal('delete'), id: z.string().uuid() }),
  z.object({ kind: z.literal('seen'), ids: z.array(z.string().uuid()).max(500) }),
]);
export type CommentOperation = z.infer<typeof CommentOperationSchema>;

export type CommentsResult =
  | { readonly ok: true; readonly comments: readonly OwnerComment[] }
  | { readonly ok: false; readonly error: string };

export async function commentAction(input: unknown): Promise<CommentsResult> {
  if (!(await hasSession())) return { ok: false, error: 'Oturumun kapanmış. Sayfayı yenile ve tekrar gir.' };
  const operation = CommentOperationSchema.safeParse(input);
  if (!operation.success || !isMembersEnabled()) return { ok: false, error: 'Bu işlem yapılamadı. Yanıtın çok uzun olabilir.' };
  try {
    switch (operation.data.kind) {
      case 'reply':
        if (!(await replyToComment(operation.data.id, operation.data.text))) return { ok: false, error: 'Bu yorum silinmiş.' };
        break;
      case 'delete':
        await deleteComment(operation.data.id);
        break;
      case 'seen':
        await markCommentsSeen(operation.data.ids);
        break;
    }
    return { ok: true, comments: await listAllComments() };
  } catch (error) {
    console.error('Panel comments:', error);
    return { ok: false, error: 'İşlem yapılamadı. Tekrar dene.' };
  }
}

const caption = z.string().trim().max(MAX_CAPTION_LENGTH);
const PhotoOperationSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('create'),
    type: z.enum(['photo', 'story']),
    caption,
    photoIds: z.array(z.string().uuid()).min(1).max(MAX_PHOTOS),
  }),
  z.object({ kind: z.literal('caption'), id: z.string().uuid(), caption }),
  z.object({ kind: z.literal('delete'), id: z.string().uuid() }),
]);
export type PhotoOperation = z.infer<typeof PhotoOperationSchema>;

export type PhotosResult =
  | { readonly ok: true; readonly photos: OwnerPhotos }
  | { readonly ok: false; readonly error: string };

export async function photoAction(input: unknown): Promise<PhotosResult> {
  if (!(await hasSession())) return { ok: false, error: 'Oturumun kapanmış. Sayfayı yenile ve tekrar gir.' };
  const operation = PhotoOperationSchema.safeParse(input);
  if (!operation.success || !isPhotosEnabled()) return { ok: false, error: 'Bu işlem yapılamadı.' };
  try {
    switch (operation.data.kind) {
      case 'create': {
        const { type, photoIds } = operation.data;
        if (!(await createPhotoPost(type, operation.data.caption, photoIds))) {
          return { ok: false, error: 'Fotoğraflar bulunamadı. Sayfayı yenileyip yeniden seç.' };
        }
        break;
      }
      case 'caption':
        await setPhotoCaption(operation.data.id, operation.data.caption);
        break;
      case 'delete':
        await deletePhotoPost(operation.data.id);
        break;
    }
    return { ok: true, photos: await readPhotos() };
  } catch (error) {
    console.error('Panel photos:', error);
    return { ok: false, error: 'İşlem yapılamadı. Tekrar dene.' };
  }
}

/** Returns the likes again, or null when it did not work. */
export async function likesSeenAction(until: unknown): Promise<OwnerLike[] | null> {
  const date = z.string().datetime().safeParse(until);
  if (!(await hasSession()) || !date.success || !isMembersEnabled()) return null;
  try {
    await markLikesSeen(date.data);
    return await listAllLikes();
  } catch (error) {
    console.error('Panel likes:', error);
    return null;
  }
}

export type Fresh =
  | { readonly kind: 'signed-out' }
  | { readonly kind: 'failed' }
  | { readonly kind: 'fresh'; readonly data: PanelData; readonly members: MembersState };

/** Everything again, for a panel that stayed open in the background. */
export async function refreshAction(): Promise<Fresh> {
  if (!(await hasSession())) return { kind: 'signed-out' };
  const [result, members] = await Promise.all([loadPanel(), loadMembers()]);
  return result.ok ? { kind: 'fresh', data: result.data, members } : { kind: 'failed' };
}

const PushOperationSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('on'), device: PushDeviceSchema }),
  z.object({ kind: z.literal('off'), endpoint: PushAddressSchema }),
  z.object({ kind: z.literal('test'), endpoint: PushAddressSchema }),
]);

/** Returns what went wrong, or nothing. */
export async function pushAction(input: unknown): Promise<string> {
  if (!(await hasSession())) return 'Oturumun kapanmış. Sayfayı yenile ve tekrar gir.';
  const operation = PushOperationSchema.safeParse(input);
  if (!operation.success || !isMembersEnabled()) return 'Bu tarayıcının bildirimleri desteklenmiyor.';
  try {
    switch (operation.data.kind) {
      case 'on':
        await saveDevice(operation.data.device);
        return '';
      case 'off':
        await deleteDevice(operation.data.endpoint);
        return '';
      case 'test': {
        const news = { title: 'Bildirimler çalışıyor', body: 'Yenilik olunca böyle haber vereceğim.', hash: '#/telefon', tag: 'deneme' };
        return (await sendNews(news, operation.data.endpoint)) > 0 ? '' : 'Gönderilemedi. Bildirimleri kapatıp yeniden aç.';
      }
    }
  } catch (error) {
    console.error('Push:', error);
    return 'İşlem yapılamadı. Tekrar dene.';
  }
}
