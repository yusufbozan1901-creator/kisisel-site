'use client';

import * as React from 'react';
import type { LikeCount } from '@/lib/friends/likes';

// Public pages are the same for everyone. Whether this visitor is a friend is only remembered in
// their browser, to ask the server for comments or not; the server checks the sign-in every time.
const KEY = 'arkadas';
export const COMMENTS_URL = '/arkadas/yorumlar';
export const LIKE_URL = '/arkadas/begeni';

interface Counts {
  /** How many comments and likes each share has */
  readonly comments: Readonly<Record<string, number>>;
  readonly likes: Readonly<Record<string, LikeCount>>;
}

interface FriendState extends Counts {
  readonly isFriend: boolean;
}

const NOBODY: FriendState = { isFriend: false, comments: {}, likes: {} };
let state = NOBODY;
let hasAsked = false;
const listeners = new Set<() => void>();

function update(next: FriendState): void {
  state = next;
  listeners.forEach((notify) => notify());
}

// Storage can be switched off in the browser
function remember(isFriend: boolean): void {
  try {
    if (isFriend) window.localStorage.setItem(KEY, '1');
    else window.localStorage.removeItem(KEY);
  } catch {}
}

function isRemembered(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

async function load(): Promise<void> {
  hasAsked = true;
  try {
    const response = await fetch(COMMENTS_URL);
    if (response.ok) update({ isFriend: true, ...((await response.json()) as Counts) });
    else if (response.status === 401) setFriend(false);
    else hasAsked = false;
  } catch {
    hasAsked = false;
  }
}

export function setFriend(isFriend: boolean): void {
  remember(isFriend);
  if (!isFriend) {
    hasAsked = false;
    update(NOBODY);
  } else if (!hasAsked) void load();
}

export function setCount(target: string, count: number): void {
  update({ ...state, comments: { ...state.comments, [target]: count } });
}

export function setLikeCount(target: string, count: LikeCount): void {
  update({ ...state, likes: { ...state.likes, [target]: count } });
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  if (!hasAsked && isRemembered()) void load();
  return () => listeners.delete(notify);
}

export function useFriend(): FriendState {
  return React.useSyncExternalStore(
    subscribe,
    () => state,
    () => NOBODY
  );
}

/** Placed on the friends' page, which knows who is visiting. */
export function RememberFriend({ isFriend }: { readonly isFriend: boolean }) {
  React.useEffect(() => setFriend(isFriend), [isFriend]);
  return null;
}
