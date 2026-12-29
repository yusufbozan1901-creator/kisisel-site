import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import { LoginForm } from '@/components/panel/login-form';
import { PanelApp } from '@/components/panel/panel-app';
import { SESSION_COOKIE, getPanelConfig, isValidSession } from '@/lib/panel/auth';
import { removeUnusedPhotos } from '@/lib/friends/photos';
import { loadMembers, loadPanel, loadPushKey } from '@/lib/panel/load';
import './panel.css';

export const metadata: Metadata = {
  title: 'Panel',
  robots: { index: false, follow: false },
  // The panel is an app of its own on the phone, apart from the site
  manifest: '/panel.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'black', title: 'Panel' },
};

// Lets the menu at the bottom stay clear of the phone's own bar
export const viewport: Viewport = { themeColor: '#121413', viewportFit: 'cover' };

export const maxDuration = 60;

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
  const [result, members, pushKey] = await Promise.all([loadPanel(), loadMembers(), loadPushKey()]);
  if (!result.ok) return <Message title="Panel açılamadı" text={result.error} />;
  return <PanelApp initialData={result.data} initialMembers={members} pushKey={pushKey} />;
}
