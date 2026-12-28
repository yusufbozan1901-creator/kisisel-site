import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { isMembersEnabled } from './db';
import { SESSION_DAYS, createMemberSession, findMemberBySession, type Member } from './members';

export const MEMBER_COOKIE = 'arkadas_oturum';

/**
 * Who is visiting, or null. Everything meant for friends must check `status === 'approved'` on this,
 * right where the content is read.
 */
export const getCurrentMember = cache(async (): Promise<Member | null> => {
  const token = (await cookies()).get(MEMBER_COOKIE)?.value;
  return token && isMembersEnabled() ? findMemberBySession(token) : null;
});

export async function startSession(memberId: string): Promise<void> {
  (await cookies()).set(MEMBER_COOKIE, await createMemberSession(memberId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

/** Set by Vercel; visitors cannot change it. */
export async function getVisitorIp(): Promise<string> {
  return (await headers()).get('x-real-ip') ?? 'unknown';
}
