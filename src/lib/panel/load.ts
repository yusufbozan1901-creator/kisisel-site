import type { MembersState } from '@/components/panel/members';
import { isMembersEnabled } from '../members/db';
import { listMembers } from '../members/members';
import { getPushKey } from '../push/push';
import { loadPanelData } from './content';
import { PanelError } from './github';
import type { PanelResult } from './types';

// Everything the panel shows. The caller has checked the session.

export async function loadPanel(): Promise<PanelResult> {
  try {
    return { ok: true, data: await loadPanelData() };
  } catch (error) {
    if (!(error instanceof PanelError)) console.error('Panel:', error);
    return { ok: false, error: error instanceof PanelError ? error.message : 'Kayıtlar okunamadı.' };
  }
}

export async function loadMembers(): Promise<MembersState> {
  if (!isMembersEnabled()) return { kind: 'off' };
  try {
    return { kind: 'on', members: await listMembers() };
  } catch (error) {
    console.error('Panel members:', error);
    return { kind: 'error' };
  }
}

/** Empty when notifications cannot be offered. */
export async function loadPushKey(): Promise<string> {
  if (!isMembersEnabled()) return '';
  return getPushKey().catch((error) => {
    console.error('Push:', error);
    return '';
  });
}
