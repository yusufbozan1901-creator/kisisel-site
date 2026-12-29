'use client';

import * as React from 'react';
import { commentAction, type CommentOperation } from '@/app/panel/actions';
import type { OwnerComment } from '@/lib/panel/types';
import { formatThoughtDate } from '@/lib/utils';
import { TextField } from './fields';
import { setUnsaved } from './navigation';

interface CommentsScreenProps {
  readonly comments: readonly OwnerComment[];
  readonly onChange: (comments: readonly OwnerComment[]) => void;
  /** Title of a share, or empty when it no longer exists */
  readonly titleOf: (ref: string) => string;
}

export function CommentsScreen({ comments, onChange, titleOf }: CommentsScreenProps) {
  // Stay marked as new until this screen is left
  const [newIds] = React.useState(() => comments.filter(({ isNew }) => isNew).map(({ id }) => id));
  const [replyTo, setReplyTo] = React.useState('');
  const [text, setText] = React.useState('');
  const [error, setError] = React.useState('');
  const [isBusy, setBusy] = React.useState(false);

  const run = async (operation: CommentOperation): Promise<boolean> => {
    setBusy(true);
    setError('');
    try {
      const result = await commentAction(operation);
      if (result.ok) onChange(result.comments);
      else setError(result.error);
      return result.ok;
    } catch {
      setError('Bağlantı kurulamadı. Tekrar dene.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const markSeen = React.useEffectEvent(() => {
    if (newIds.length === 0) return;
    // When this fails they simply stay new
    commentAction({ kind: 'seen', ids: newIds }).then(
      (result) => result.ok && onChange(result.comments),
      () => undefined
    );
  });
  React.useEffect(() => markSeen(), []);

  const write = (value: string) => {
    setUnsaved(value.trim() !== '');
    setText(value);
  };

  const reply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return setError('Önce yanıtını yaz.');
    if (await run({ kind: 'reply', id: replyTo, text })) {
      setReplyTo('');
      write('');
    }
  };

  return (
    <>
      <h1>Yorumlar</h1>
      <p className="panel-hint">Yorumları yalnızca sen ve onayladığın arkadaşların görür.</p>
      {comments.length === 0 && <p>Henüz yorum yok.</p>}
      {!replyTo && (
        <p role="alert" className="panel-error">
          {error}
        </p>
      )}
      {comments.map((comment) => (
        <div key={comment.id} className="panel-friend">
          <span className="panel-hint">
            {newIds.includes(comment.id) && 'Yeni · '}
            {titleOf(comment.target) || 'Silinmiş paylaşım'}
          </span>
          <b>{comment.isOwner ? 'Sen' : comment.author}</b>
          {(comment.quotedComment || comment.quoteRef) && (
            <span className="panel-hint panel-clamp">
              Alıntı: {comment.quotedComment || titleOf(comment.quoteRef) || 'silinmiş paylaşım'}
            </span>
          )}
          <p className="panel-quote-text panel-comment-text">{comment.text}</p>
          <span className="panel-hint">{formatThoughtDate(comment.date)}</span>
          <div className="panel-meta">
            {!comment.isOwner && replyTo !== comment.id && (
              <button
                type="button"
                className="panel-button"
                aria-label={`${comment.author}: yanıtla`}
                onClick={() => {
                  setReplyTo(comment.id);
                  write('');
                  setError('');
                }}
              >
                Yanıtla
              </button>
            )}
            <button
              type="button"
              className="panel-link"
              disabled={isBusy}
              aria-label={`${comment.isOwner ? 'Yanıtını' : comment.author}: sil`}
              onClick={() => {
                if (window.confirm('Bu yorum silinsin mi?')) void run({ kind: 'delete', id: comment.id });
              }}
            >
              Sil
            </button>
          </div>
          {replyTo === comment.id && (
            <form onSubmit={reply}>
              <TextField label="Yanıtın" value={text} multiline onChange={write} />
              <p role="alert" className="panel-error">
                {error}
              </p>
              <div className="panel-meta">
                <button type="submit" disabled={isBusy} className="panel-button">
                  {isBusy ? 'Gönderiliyor...' : 'Gönder'}
                </button>
                <button type="button" className="panel-link" onClick={() => {
                    setReplyTo('');
                    write('');
                  }}
                >
                  Vazgeç
                </button>
              </div>
            </form>
          )}
        </div>
      ))}
    </>
  );
}
