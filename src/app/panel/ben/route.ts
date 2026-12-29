import { cookies } from 'next/headers';
import { answer, refuse } from '@/lib/friends/answer';
import { getPrivateContent } from '@/lib/friends/content';
import { toOwnerAddresses, type OwnerView } from '@/lib/friends/view';
import { isMembersEnabled } from '@/lib/members/db';
import { listMembers } from '@/lib/members/members';
import { SESSION_COOKIE, isValidSession } from '@/lib/panel/auth';

const NOTHING: OwnerView = { stream: [], stories: [], works: [], videos: [], requests: 0 };

/** What the public pages show in addition to the owner. */
export async function GET(): Promise<Response> {
  if (!isValidSession((await cookies()).get(SESSION_COOKIE)?.value)) return refuse('Oturumun kapanmış.', 401);
  if (!isMembersEnabled()) return answer(NOTHING);
  try {
    const [content, members] = await Promise.all([getPrivateContent(), listMembers()]);
    const requests = members.filter(({ status }) => status === 'pending').length;
    return answer(toOwnerAddresses({ ...content, requests } satisfies OwnerView));
  } catch (error) {
    // The buttons to the panel matter more than the private shares
    console.error('Owner view:', error);
    return answer(NOTHING);
  }
}
