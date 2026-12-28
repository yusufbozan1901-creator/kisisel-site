import { photoResponse } from '@/lib/friends/photos';
import { getCurrentMember } from '@/lib/members/session';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  if ((await getCurrentMember())?.status !== 'approved') return new Response(null, { status: 404 });
  return photoResponse(request, (await params).id);
}
