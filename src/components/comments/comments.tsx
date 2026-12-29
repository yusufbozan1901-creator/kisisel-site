'use client';

import * as React from 'react';
import type { CommentQuote, CommentView } from '@/lib/friends/comments';
import { MAX_COMMENT_LENGTH } from '@/lib/friends/limits';
import { COMMENTS_URL, setCount, useVisitor } from '@/components/visitor/visitor';
import { cn, normalizeForMatch } from '@/lib/utils';
import { LikeButton } from './like-button';

const LINK = 'inline-flex min-h-11 items-center text-[0.9375rem] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline';
const INPUT = 'w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-base';

interface ShareOption {
  readonly ref: string;
  readonly title: string;
  readonly detail: string;
}

/** The quote chosen for a comment being written */
type Draft =
  | { readonly kind: 'share'; readonly id: string; readonly text: string }
  | { readonly kind: 'comment'; readonly id: string; readonly text: string };

/** Asks the server; throws an error whose message can be shown. */
async function ask<T>(query: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${COMMENTS_URL}${query}`, init);
  } catch {
    throw new Error('Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.');
  }
  const body: unknown = await response.json().catch(() => null);
  if (response.ok) return body as T;
  const message = (body as { error?: unknown } | null)?.error;
  throw new Error(typeof message === 'string' ? message : 'Bir sorun oldu. Tekrar dene.');
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Bir sorun oldu. Tekrar dene.');

function Quoted({ quote }: { readonly quote: CommentQuote }) {
  const box = 'mt-1.5 block rounded-lg bg-muted px-3.5 py-2.5 text-[0.9375rem]';
  if (quote.kind === 'missing') return <p className={cn(box, 'text-muted-foreground')}>Alıntılanan şey silinmiş.</p>;
  const text = <span className="line-clamp-3 whitespace-pre-line [overflow-wrap:anywhere]">{quote.text}</span>;
  if (quote.kind === 'comment') {
    return (
      <div className={box}>
        <span className="block text-muted-foreground">{quote.author}</span>
        {text}
      </div>
    );
  }
  return (
    <a href={quote.href} className={cn(box, 'group')}>
      <span className="block text-muted-foreground">{quote.label}</span>
      {quote.title && <span className="block font-semibold underline-offset-4 group-hover:underline">{quote.title}</span>}
      {text}
    </a>
  );
}

function SharePicker({ onPick, onError }: { readonly onPick: (share: ShareOption) => void; readonly onError: (message: string) => void }) {
  const [shares, setShares] = React.useState<readonly ShareOption[] | null>(null);
  const [query, setQuery] = React.useState('');
  const id = React.useId();

  React.useEffect(() => {
    let isOpen = true;
    ask<ShareOption[]>('?alinti')
      .then((list) => isOpen && setShares(list))
      .catch((error: unknown) => isOpen && onError(messageOf(error)));
    return () => {
      isOpen = false;
    };
  }, [onError]);

  const wanted = normalizeForMatch(query);
  const matches = (shares ?? []).filter(({ title, detail }) => normalizeForMatch(`${title} ${detail}`).includes(wanted)).slice(0, 5);

  return (
    <div className="mt-2">
      <label htmlFor={id} className="mb-1.5 block text-[0.9375rem]">
        Hangi paylaşım?
      </label>
      <input id={id} type="text" value={query} placeholder="Yazarak ara" className={INPUT} onChange={(event) => setQuery(event.target.value)} />
      <div className="mt-2 grid gap-2">
        {matches.map((share) => (
          <button
            key={share.ref}
            type="button"
            className="min-h-12 rounded-lg border border-border px-3.5 py-2 text-left hover:border-foreground/50"
            onClick={() => onPick(share)}
          >
            <span className="line-clamp-2 [overflow-wrap:anywhere]">{share.title}</span>
            <span className="block text-[0.9375rem] text-muted-foreground">{share.detail}</span>
          </button>
        ))}
        {shares && matches.length === 0 && <p className="text-muted-foreground">Böyle bir paylaşım yok.</p>}
        {!shares && <p className="text-muted-foreground">Yükleniyor...</p>}
      </div>
    </div>
  );
}

function Thread({ target }: { readonly target: string }) {
  const [comments, setComments] = React.useState<readonly CommentView[] | null>(null);
  const [text, setText] = React.useState('');
  const [quote, setQuote] = React.useState<Draft | null>(null);
  const [isPicking, setPicking] = React.useState(false);
  const [isBusy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const area = React.useRef<HTMLTextAreaElement>(null);
  const id = React.useId();

  const show = React.useCallback(
    (list: readonly CommentView[]) => {
      setComments(list);
      setCount(target, list.length);
    },
    [target]
  );

  React.useEffect(() => {
    let isOpen = true;
    ask<CommentView[]>(`?paylasim=${encodeURIComponent(target)}`)
      .then((list) => isOpen && show(list))
      .catch((reason: unknown) => isOpen && setError(messageOf(reason)));
    return () => {
      isOpen = false;
    };
  }, [target, show]);

  const change = async (method: 'POST' | 'DELETE', body: object): Promise<boolean> => {
    if (isBusy) return false;
    setBusy(true);
    setError('');
    try {
      show(await ask<CommentView[]>('', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ target, ...body }) }));
      return true;
    } catch (reason) {
      setError(messageOf(reason));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return setError('Önce yorumunu yaz.');
    const isSent = await change('POST', {
      text,
      quoteRef: quote?.kind === 'share' ? quote.id : null,
      quoteComment: quote?.kind === 'comment' ? quote.id : null,
    });
    if (!isSent) return;
    setText('');
    setQuote(null);
    setPicking(false);
  };

  const choose = (draft: Draft) => {
    setQuote(draft);
    setPicking(false);
    area.current?.focus();
  };

  return (
    <div className="pb-2">
      {!comments && !error && <p className="py-2 text-muted-foreground">Yükleniyor...</p>}
      <ul>
        {comments?.map((comment) => (
          <li key={comment.id} className="border-t border-border pt-3">
            <p className="text-[0.9375rem] text-muted-foreground">
              <b className="font-semibold text-foreground [overflow-wrap:anywhere]">{comment.author}</b>
              {comment.isOwner && ', site sahibi'} · {comment.date}
            </p>
            {comment.quote && <Quoted quote={comment.quote} />}
            <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{comment.text}</p>
            <div className="flex gap-5">
              <button
                type="button"
                className={LINK}
                aria-label={`${comment.author} yorumunu alıntıla`}
                onClick={() => choose({ kind: 'comment', id: comment.id, text: `${comment.author}: ${comment.text}` })}
              >
                Alıntıla
              </button>
              {comment.isMine && (
                <button
                  type="button"
                  className={LINK}
                  disabled={isBusy}
                  onClick={() => {
                    if (window.confirm('Yorumun silinsin mi?')) void change('DELETE', { id: comment.id });
                  }}
                >
                  Sil
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={send} className="border-t border-border pt-3">
        <label htmlFor={id} className="mb-1.5 block font-medium">
          Yorumun
        </label>
        {quote && (
          <div className="mb-2 flex items-center gap-3 rounded-lg bg-muted px-3.5 py-1.5 text-[0.9375rem]">
            <span className="line-clamp-2 min-w-0 flex-1 [overflow-wrap:anywhere]">{quote.text}</span>
            <button type="button" className={LINK} aria-label="Alıntıyı kaldır" onClick={() => setQuote(null)}>
              Kaldır
            </button>
          </div>
        )}
        <textarea
          ref={area}
          id={id}
          rows={3}
          value={text}
          maxLength={MAX_COMMENT_LENGTH}
          className={INPUT}
          aria-describedby={`${id}-hint`}
          onChange={(event) => setText(event.target.value)}
        />
        <p id={`${id}-hint`} className="text-[0.9375rem] text-muted-foreground">
          Adını ve yorumunu yalnızca onayladığım arkadaşlarım görür.
        </p>
        {isPicking && <SharePicker onPick={(share) => choose({ kind: 'share', id: share.ref, text: share.title })} onError={setError} />}
        <p role="alert" className="text-destructive">
          {error}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-5">
          <button type="submit" disabled={isBusy} className="min-h-11 rounded-lg bg-foreground px-5 font-semibold text-background disabled:opacity-60">
            {isBusy ? 'Gönderiliyor...' : 'Gönder'}
          </button>
          <button type="button" className={LINK} aria-expanded={isPicking} onClick={() => setPicking(!isPicking)}>
            {isPicking ? 'Vazgeç' : 'Paylaşım alıntıla'}
          </button>
        </div>
      </form>
    </div>
  );
}

interface CommentsProps {
  /** The share they are about, e.g. "raf/the-mentalist#2x8" */
  readonly target: string;
  readonly title: string;
  readonly className?: string;
}

/** Likes and the conversation under a share. Shows nothing to visitors who are not signed in as a friend. */
export function Comments({ target, title, className }: CommentsProps) {
  const { kind, comments } = useVisitor();
  const [isOpen, setOpen] = React.useState(false);
  if (kind !== 'friend') return null;
  const count = comments[target] ?? 0;
  const label = count > 0 ? `${count} yorum` : 'Yorum yap';
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-x-6">
        <LikeButton target={target} title={title} />
        <button type="button" className={LINK} aria-expanded={isOpen} aria-label={`${label}: ${title}`} onClick={() => setOpen(!isOpen)}>
          {isOpen ? 'Yorumları kapat' : label}
        </button>
      </div>
      {isOpen && <Thread target={target} />}
    </div>
  );
}
