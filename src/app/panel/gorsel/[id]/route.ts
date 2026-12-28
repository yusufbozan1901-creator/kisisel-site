import { cookies } from 'next/headers';
import { privateImageResponse } from '@/lib/friends/store';
import { isMembersEnabled } from '@/lib/members/db';
import { SESSION_COOKIE, isValidSession } from '@/lib/panel/auth';

/** Friends' pictures for the owner; the panel's session is only sent to addresses under /panel. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const isOwner = isValidSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!isOwner || !isMembersEnabled()) return new Response(null, { status: 404 });
  return privateImageResponse((await params).id);
}
