import { answer, forFriend } from '@/lib/friends/answer';
import { countComments } from '@/lib/friends/comments';
import { getPrivateContent } from '@/lib/friends/content';
import { countLikes } from '@/lib/friends/likes';
import type { FriendView } from '@/lib/friends/view';

/** What the public pages show in addition to a friend. */
export async function GET(): Promise<Response> {
  return forFriend(async (member) => {
    const [content, comments, likes] = await Promise.all([getPrivateContent(), countComments(), countLikes(member.id)]);
    return answer({ ...content, name: member.name, comments, likes } satisfies FriendView);
  });
}
