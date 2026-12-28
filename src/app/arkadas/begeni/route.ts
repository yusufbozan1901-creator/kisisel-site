import { z } from 'zod';
import { answer, forFriend, refuse } from '@/lib/friends/answer';
import { getFriendShares } from '@/lib/friends/content';
import { setLike } from '@/lib/friends/likes';
import { isOverLimit } from '@/lib/members/members';
import { isFromThisSite } from '@/lib/request';

const LikeSchema = z.object({ target: z.string().min(1).max(300), isLiked: z.boolean() });

export async function POST(request: Request): Promise<Response> {
  if (!isFromThisSite(request)) return refuse('Bu istek kabul edilmedi.', 403);
  return forFriend(async (member) => {
    const input = LikeSchema.safeParse(await request.json().catch(() => null));
    if (!input.success) return refuse('Beğenin kaydedilemedi.', 400);
    const { target, isLiked } = input.data;
    if (await isOverLimit(`like:${member.id}`, 60, 5)) return refuse('Biraz bekleyip tekrar dene.', 429);
    if (isLiked && !(await getFriendShares()).some(({ entry }) => entry.ref === target)) {
      return refuse('Bu paylaşım artık yok.', 404);
    }
    return answer(await setLike(target, member.id, isLiked));
  });
}
