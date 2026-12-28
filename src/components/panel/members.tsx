'use client';

import * as React from 'react';
import { memberAction, type MemberOperation } from '@/app/panel/actions';
import type { Member } from '@/lib/members/members';
import { SITE_CONFIG } from '@/config/site';

export type MembersState =
  | { readonly kind: 'off' }
  | { readonly kind: 'error' }
  | { readonly kind: 'on'; readonly members: readonly Member[] };

interface MembersProps {
  readonly members: readonly Member[];
  readonly onChange: (members: readonly Member[]) => void;
}

function useMemberActions({ onChange }: MembersProps) {
  const [error, setError] = React.useState('');
  const [busyId, setBusyId] = React.useState('');
  const [link, setLink] = React.useState({ id: '', url: '' });

  const run = async (operation: MemberOperation, member: Member, question?: string) => {
    if (busyId || (question && !window.confirm(question))) return;
    setBusyId(member.id);
    setError('');
    try {
      const result = await memberAction(operation, member.id);
      if (!result.ok) setError(result.error);
      else {
        onChange(result.members);
        setLink(result.token ? { id: member.id, url: `${SITE_CONFIG.url}/arkadas/sifre#${result.token}` } : { id: '', url: '' });
      }
    } catch {
      setError('Bağlantı kurulamadı. Tekrar dene.');
    }
    setBusyId('');
  };

  return { error, busyId, link, run };
}

const joined = (member: Member) =>
  new Date(member.createdAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' });

/** People waiting for an answer, shown first on the panel's home screen. */
export function MemberRequests(props: MembersProps) {
  const { error, busyId, run } = useMemberActions(props);
  const waiting = props.members.filter(({ status }) => status === 'pending');
  if (waiting.length === 0) return null;
  return (
    <>
      <h2>Arkadaşlık istekleri</h2>
      {waiting.map((member) => (
        <div key={member.id} className="panel-row panel-request">
          <div className="panel-row-text">
            <b>{member.name}</b>
            <span className="panel-hint">
              @{member.username}, {joined(member)}
            </span>
            {member.message && <p className="panel-quote-text">{member.message}</p>}
          </div>
          <button
            type="button"
            className="panel-button"
            disabled={busyId !== ''}
            aria-label={`${member.name}: onayla`}
            onClick={() => run('approve', member)}
          >
            Onayla
          </button>
          <button
            type="button"
            className="panel-link"
            disabled={busyId !== ''}
            aria-label={`${member.name}: reddet`}
            onClick={() => run('delete', member, `${member.name} reddedilsin mi? İsteği silinecek.`)}
          >
            Reddet
          </button>
        </div>
      ))}
      <p role="alert" className="panel-error">
        {error}
      </p>
    </>
  );
}

export function MembersScreen({ back, ...props }: MembersProps & { readonly back: string }) {
  const { error, busyId, link, run } = useMemberActions(props);
  const friends = props.members.filter(({ status }) => status !== 'pending');
  return (
    <>
      <a href={back} className="panel-link">
        ← Geri
      </a>
      <h1>Arkadaşların</h1>
      <p className="panel-hint">
        Erişimini kapattığın kişi hemen dışarıda kalır. Şifresini unutana yeni şifre bağlantısı hazırlayıp kendin gönder.
      </p>
      <p role="alert" className="panel-error">
        {error}
      </p>
      {friends.length === 0 && <p>Henüz onayladığın biri yok.</p>}
      {friends.map((member) => {
        const isOpen = member.status === 'approved';
        return (
          <div key={member.id} className="panel-friend">
            <b>{member.name}</b>
            <span className="panel-hint">
              @{member.username}, {isOpen ? joined(member) : 'erişimi kapalı'}
            </span>
            <div className="panel-meta">
              <button
                type="button"
                className="panel-button"
                disabled={busyId !== ''}
                aria-label={`${member.name}: ${isOpen ? 'erişimi kapat' : 'yeniden aç'}`}
                onClick={() => run(isOpen ? 'block' : 'approve', member)}
              >
                {isOpen ? 'Erişimi kapat' : 'Yeniden aç'}
              </button>
              {isOpen && (
                <button
                  type="button"
                  className="panel-link"
                  disabled={busyId !== ''}
                  aria-label={`${member.name}: yeni şifre bağlantısı`}
                  onClick={() => run('link', member)}
                >
                  Yeni şifre bağlantısı
                </button>
              )}
              <button
                type="button"
                className="panel-link"
                disabled={busyId !== ''}
                aria-label={`${member.name}: sil`}
                onClick={() => run('delete', member, `${member.name} yorumlarıyla birlikte tamamen silinsin mi? Girmek isterse yeniden istek göndermesi gerekir.`)}
              >
                Sil
              </button>
            </div>
            {link.id === member.id && (
              <div className="panel-field">
                <label className="panel-label" htmlFor="password-link">
                  Bunu yalnızca {member.name} görsün
                </label>
                <input id="password-link" className="panel-input" readOnly value={link.url} onFocus={(event) => event.target.select()} />
                <p className="panel-hint">Bir kez kullanılır, 48 saat geçerlidir.</p>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
