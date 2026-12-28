import type { Member } from '../members/members';
import { getCurrentMember } from '../members/session';

// What the addresses that friends' browsers ask have in common

export const answer = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

export const refuse = (error: string, status: number) => answer({ error }, status);

/** Runs the work for approved friends only. */
export async function forFriend(work: (member: Member) => Promise<Response>): Promise<Response> {
  try {
    const member = await getCurrentMember();
    if (member?.status !== 'approved') return refuse('Girişin kapanmış. Arkadaşlar sayfasından yeniden gir.', 401);
    return await work(member);
  } catch (error) {
    console.error('Friends:', error);
    return refuse('Şu an bağlantı kurulamadı. Biraz sonra tekrar dene.', 503);
  }
}
