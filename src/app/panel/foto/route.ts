import { BlobStoreSuspendedError } from '@vercel/blob';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { MAX_UPLOAD } from '@/lib/friends/photo-types';
import { isPhotosEnabled, savePhoto } from '@/lib/friends/photos';
import { SESSION_COOKIE, isValidSession } from '@/lib/panel/auth';
import { isFromThisSite } from '@/lib/request';

export const maxDuration = 60;

const side = z.coerce.number().int().min(1).max(10_000);
const FieldsSchema = z.object({ width: side, height: side, kind: z.enum(['photo', 'story']) });

const refuse = (error: string, status: number) => Response.json({ error }, { status });

async function readJpeg(form: FormData, name: string): Promise<Buffer | null> {
  const file = form.get(name);
  if (!(file instanceof File)) return null;
  const content = Buffer.from(await file.arrayBuffer());
  return content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff ? content : null;
}

/** Receives one picture, already made smaller in the browser. It is shared by photoAction afterwards. */
export async function POST(request: Request): Promise<Response> {
  if (!isFromThisSite(request)) return refuse('Bu istek kabul edilmedi.', 403);
  if (!isValidSession((await cookies()).get(SESSION_COOKIE)?.value)) {
    return refuse('Oturumun kapanmış. Sayfayı yenile ve tekrar gir.', 401);
  }
  if (!isPhotosEnabled()) return refuse('Fotoğraf alanı bağlı değil.', 503);

  const form = await request.formData().catch(() => null);
  const fields = FieldsSchema.safeParse(form && Object.fromEntries(form));
  const buyuk = form && (await readJpeg(form, 'buyuk'));
  const orta = form && (await readJpeg(form, 'orta'));
  if (!fields.success || !buyuk || !orta || buyuk.length + orta.length > MAX_UPLOAD) {
    return refuse('Fotoğraf okunamadı. Başka bir fotoğraf dene.', 400);
  }

  try {
    return Response.json({ id: await savePhoto({ ...fields.data, buyuk, orta }) });
  } catch (error) {
    console.error('Photo upload:', error);
    const isFull = error instanceof BlobStoreSuspendedError;
    return refuse(
      isFull ? 'Ücretsiz fotoğraf alanının sınırı dolmuş. Vercel hesabında Storage bölümüne bak.' : 'Fotoğraf yüklenemedi. Tekrar dene.',
      503
    );
  }
}
