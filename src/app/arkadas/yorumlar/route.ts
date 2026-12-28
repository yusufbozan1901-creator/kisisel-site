import { z } from 'zod';
import { addComment, countComments, deleteOwnComment, listComments } from '@/lib/friends/comments';
import { getFriendShares } from '@/lib/friends/content';
import { MAX_COMMENT_LENGTH } from '@/lib/friends/limits';
import { isOverLimit, type Member } from '@/lib/members/members';
import { getCurrentMember } from '@/lib/members/session';
import { excerpt } from '@/lib/stream';

const ref = z.string().min(1).max(300);

const NewCommentSchema = z.object({
  target: ref,
  text: z.string().trim().min(1).max(MAX_COMMENT_LENGTH),
  quoteRef: ref.nullable(),
  quoteComment: z.string().uuid().nullable(),
});

const DeleteSchema = z.object({ target: ref, id: z.string().uuid() });

const answer = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

const refuse = (error: string, status: number) => answer({ error }, status);

/** Runs the work for approved friends only. */
async function forFriend(work: (member: Member) => Promise<Response>): Promise<Response> {
  try {
    const member = await getCurrentMember();
    if (member?.status !== 'approved') return refuse('Girişin kapanmış. Arkadaşlar sayfasından yeniden gir.', 401);
    return await work(member);
  } catch (error) {
    console.error('Comments:', error);
    return refuse('Şu an bağlantı kurulamadı. Biraz sonra tekrar dene.', 503);
  }
}

/** Another website must not be able to write in a friend's name. */
function isFromThisSite(request: Request): boolean {
  const origin = request.headers.get('origin');
  return origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get('host');
}

/** Without a question: how many comments each share has. */
export async function GET(request: Request): Promise<Response> {
  return forFriend(async (member) => {
    const params = new URL(request.url).searchParams;
    const target = params.get('paylasim');
    if (target) return answer(await listComments(target, member.id, await getFriendShares()));
    if (params.has('alinti')) {
      const shares = await getFriendShares();
      return answer(
        shares
          .map(({ entry }) => entry)
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((entry) => ({
            ref: entry.ref,
            title: entry.title || excerpt(entry.text) || 'Fotoğraf',
            detail: entry.label || entry.formattedDate,
          }))
      );
    }
    return answer(await countComments());
  });
}

export async function POST(request: Request): Promise<Response> {
  if (!isFromThisSite(request)) return refuse('Bu istek kabul edilmedi.', 403);
  return forFriend(async (member) => {
    const input = NewCommentSchema.safeParse(await request.json().catch(() => null));
    if (!input.success) return refuse('Yorumun boş ya da çok uzun.', 400);
    if ((await isOverLimit(`comment:${member.id}`, 10, 5)) || (await isOverLimit(`comment-day:${member.id}`, 150, 1440))) {
      return refuse('Arka arkaya çok yorum yazdın. Biraz bekleyip tekrar dene.', 429);
    }

    const shares = await getFriendShares();
    const exists = (wanted: string) => shares.some(({ entry }) => entry.ref === wanted);
    const { target, quoteRef } = input.data;
    if (!exists(target)) return refuse('Bu paylaşım artık yok.', 404);
    if (quoteRef && !exists(quoteRef)) return refuse('Alıntıladığın paylaşım artık yok.', 404);
    if (!(await addComment(member.id, input.data))) return refuse('Alıntıladığın yorum silinmiş.', 404);
    return answer(await listComments(target, member.id, shares));
  });
}

export async function DELETE(request: Request): Promise<Response> {
  if (!isFromThisSite(request)) return refuse('Bu istek kabul edilmedi.', 403);
  return forFriend(async (member) => {
    const input = DeleteSchema.safeParse(await request.json().catch(() => null));
    if (!input.success) return refuse('Bu yorum silinemedi.', 400);
    await deleteOwnComment(input.data.id, member.id);
    return answer(await listComments(input.data.target, member.id, await getFriendShares()));
  });
}
