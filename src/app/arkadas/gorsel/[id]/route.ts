import { privateImageResponse } from '@/lib/friends/store';
import { getCurrentMember } from '@/lib/members/session';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  if ((await getCurrentMember())?.status !== 'approved') return new Response(null, { status: 404 });
  return privateImageResponse((await params).id);
}
