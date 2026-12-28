import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import { LoginForm } from '@/components/panel/login-form';
import { PanelApp } from '@/components/panel/panel-app';
import { SESSION_COOKIE, getPanelConfig, isValidSession } from '@/lib/panel/auth';
import type { MembersState } from '@/components/panel/members';
import { removeUnusedPhotos } from '@/lib/friends/photos';
import { isMembersEnabled } from '@/lib/members/db';
import { listMembers } from '@/lib/members/members';
import { loadPanelData } from '@/lib/panel/content';
import { PanelError } from '@/lib/panel/github';
import type { PanelResult } from '@/lib/panel/types';
import './panel.css';

export const metadata: Metadata = {
  title: 'Panel',
  robots: { index: false, follow: false },
};

export const maxDuration = 60;

async function load(): Promise<PanelResult> {
  try {
    return { ok: true, data: await loadPanelData() };
  } catch (error) {
    if (!(error instanceof PanelError)) console.error('Panel:', error);
    return { ok: false, error: error instanceof PanelError ? error.message : 'Kayıtlar okunamadı.' };
  }
}

async function loadMembers(): Promise<MembersState> {
  if (!isMembersEnabled()) return { kind: 'off' };
  try {
    return { kind: 'on', members: await listMembers() };
  } catch (error) {
    console.error('Panel members:', error);
    return { kind: 'error' };
  }
}

function Message({ title, text }: { readonly title: string; readonly text: string }) {
  return (
    <div className="panel">
      <div className="panel-main panel-narrow">
        <h1>{title}</h1>
        <p className="panel-hint">{text}</p>
      </div>
    </div>
  );
}

export default async function PanelPage() {
  const session = (await cookies()).get(SESSION_COOKIE)?.value;

  if (!getPanelConfig()) return <Message title="Panel henüz hazır değil" text="Şifre ve anahtar kurulumu bekleniyor." />;
  if (!isValidSession(session)) return <LoginForm />;

  after(removeUnusedPhotos);
  const [result, members] = await Promise.all([load(), loadMembers()]);
  if (!result.ok) return <Message title="Panel açılamadı" text={result.error} />;
  return <PanelApp initialData={result.data} initialMembers={members} />;
}
