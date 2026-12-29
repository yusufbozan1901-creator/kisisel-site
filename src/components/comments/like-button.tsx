'use client';

import * as React from 'react';
import { Heart } from 'lucide-react';
import { LIKE_URL, setLikeCount, useVisitor } from '@/components/visitor/visitor';
import { cn } from '@/lib/utils';

/** Friends see how many liked a share; whose they are is only shown in the panel. */
export function LikeButton({ target, title }: { readonly target: string; readonly title: string }) {
  const { count, isMine } = useVisitor().likes[target] ?? { count: 0, isMine: false };
  const [isBusy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');

  const toggle = async () => {
    if (isBusy) return;
    setBusy(true);
    setError('');
    const before = { count, isMine };
    // Shown at once, and taken back when saving fails
    setLikeCount(target, { count: count + (isMine ? -1 : 1), isMine: !isMine });
    try {
      const response = await fetch(LIKE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target, isLiked: !isMine }),
      });
      const body = await response.json();
      if (response.ok) setLikeCount(target, body);
      else throw new Error(body.error);
    } catch (reason) {
      setLikeCount(target, before);
      setError(reason instanceof TypeError ? 'Bağlantı kurulamadı.' : reason instanceof Error ? reason.message : '');
    }
    setBusy(false);
  };

  return (
    <>
      <button
        type="button"
        aria-pressed={isMine}
        aria-label={`Beğen: ${title}${count > 0 ? `, ${count} beğeni` : ''}`}
        onClick={toggle}
        className={cn(
          'inline-flex min-h-11 items-center gap-2 text-[0.9375rem] hover:text-foreground',
          isMine ? 'font-medium text-foreground' : 'text-muted-foreground'
        )}
      >
        <Heart aria-hidden="true" className={cn('size-[1.125rem]', isMine && 'fill-current')} />
        {count > 0 ? `${count} beğeni` : 'Beğen'}
      </button>
      {error && (
        <span role="alert" className="text-[0.9375rem] text-destructive">
          {error}
        </span>
      )}
    </>
  );
}
