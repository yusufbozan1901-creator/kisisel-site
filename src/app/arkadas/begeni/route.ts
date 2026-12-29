import { after } from 'next/server';
import { z } from 'zod';
import { answer, forFriend, refuse } from '@/lib/friends/answer';
import { getFriendShares } from '@/lib/friends/content';
import { setLike } from '@/lib/friends/likes';
import { isOverLimit } from '@/lib/members/members';
import { notifyOwner } from '@/lib/push/push';
import { isFromThisSite } from '@/lib/request';
import { nameOfEntry } from '@/lib/stream';

const LikeSchema = z.object({ target: z.string().min(1).max(300), isLiked: z.boolean() });

export async function POST(request: Request): Promise<Response> {
  if (!isFromThisSite(request)) return refuse('Bu istek kabul edilmedi.', 403);
  return forFriend(async (member) => {
    const input = LikeSchema.safeParse(await request.json().catch(() => null));
    if (!input.success) return refuse('Beğenin kaydedilemedi.', 400);
    const { target, isLiked } = input.data;
    if (await isOverLimit(`like:${member.id}`, 60, 5)) return refuse('Biraz bekleyip tekrar dene.', 429);
    if (!isLiked) return answer(await setLike(target, member.id, false));

    const share = (await getFriendShares()).find(({ entry }) => entry.ref === target);
    if (!share) return refuse('Bu paylaşım artık yok.', 404);
    const result = await setLike(target, member.id, true);
    // Taking a like back and forth is told only once a day
    if (!(await isOverLimit(`like-news:${member.id}:${target}`, 1, 1440))) {
      after(() =>
        notifyOwner('begeni', {
          title: `${member.name} beğendi`,
          body: [nameOfEntry(share.entry), share.entry.label].filter(Boolean).join(', '),
          hash: '#/begeniler',
          tag: `begeni-${member.id}-${target}`,
        })
      );
    }
    return answer(result);
  });
}
