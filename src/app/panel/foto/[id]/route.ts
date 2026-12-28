import { cookies } from 'next/headers';
import { photoResponse } from '@/lib/friends/photos';
import { SESSION_COOKIE, isValidSession } from '@/lib/panel/auth';

/** Photos for the owner; the panel's session is only sent to addresses under /panel. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!isValidSession((await cookies()).get(SESSION_COOKIE)?.value)) return new Response(null, { status: 404 });
  return photoResponse(request, (await params).id);
}
