'use client';

import * as React from 'react';
import { mediumPhotoUrl, photoUrl } from '@/lib/friends/photo-types';
import { cn } from '@/lib/utils';

export interface StoryView {
  readonly id: string;
  readonly photoId: string;
  readonly caption: string;
  /** ISO date */
  readonly date: string;
  /** e.g. "3 saat önce" */
  readonly age: string;
}

const KEY = 'hikaye';
const noChanges = () => () => undefined;

function readSeen(): string {
  try {
    return window.localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

/** The stories of the last 24 hours, oldest first, behind one round picture. */
export function Stories({ stories }: { readonly stories: readonly StoryView[] }) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const stored = React.useSyncExternalStore(noChanges, readSeen, () => '');
  const [seenNow, setSeenNow] = React.useState('');
  const [index, setIndex] = React.useState(-1);
  const [isHeld, setHeld] = React.useState(false);
  const [loadedId, setLoadedId] = React.useState('');
  const heldAt = React.useRef(0);

  const seen = seenNow > stored ? seenNow : stored;
  const unseen = stories.filter(({ date }) => date > seen).length;
  const latest = stories.at(-1);
  const story = stories[index];
  if (!latest) return null;

  const show = (next: number) => {
    const target = stories[next];
    if (!target) return dialog.current?.close();
    setIndex(next);
    setHeld(false);
    if (target.date > seen) {
      setSeenNow(target.date);
      // Storage can be switched off in the browser
      try {
        window.localStorage.setItem(KEY, target.date);
      } catch {}
    }
  };

  // Letting go after holding a story should not leave it
  const tap = (event: React.MouseEvent, next: number) => {
    const isKeyboard = event.detail === 0;
    if (isKeyboard || performance.now() - heldAt.current < 400) show(next);
  };

  const open = () => {
    const firstUnseen = stories.findIndex(({ date }) => date > seen);
    dialog.current?.showModal();
    show(Math.max(0, firstUnseen));
  };

  return (
    <>
      <button type="button" onClick={open} className="mb-3 flex items-center gap-3.5 text-left">
        <span className={cn('size-[72px] shrink-0 rounded-full border-[3px] p-[3px]', unseen > 0 ? 'border-foreground' : 'border-border')}>
          {/* eslint-disable-next-line @next/next/no-img-element -- friends' pictures cannot go through the optimizer */}
          <img src={mediumPhotoUrl(latest.photoId)} alt="" className="size-full rounded-full object-cover" />
        </span>
        <span>
          <b className="block font-semibold">{unseen > 0 ? `${unseen} yeni hikaye` : 'Hikayeler'}</b>
          <span className="text-[0.9375rem] text-muted-foreground">{latest.age}</span>
        </span>
      </button>

      <dialog
        ref={dialog}
        aria-label="Hikayeler"
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-black p-0 text-white backdrop:bg-black"
        onClose={() => setIndex(-1)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') show(index + 1);
          if (event.key === 'ArrowLeft' && index > 0) show(index - 1);
        }}
      >
        {story && (
          <div
            className="relative mx-auto h-full max-w-[640px] select-none"
            onPointerDown={() => {
              heldAt.current = performance.now();
              setHeld(true);
            }}
            onPointerUp={() => setHeld(false)}
            onPointerCancel={() => setHeld(false)}
            onPointerLeave={() => setHeld(false)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- friends' pictures cannot go through the optimizer */}
            <img
              key={story.id}
              src={photoUrl(story.photoId)}
              alt={story.caption || 'Hikaye'}
              draggable={false}
              className="absolute inset-0 size-full object-contain [-webkit-touch-callout:none]"
              onLoad={() => setLoadedId(story.id)}
            />
            <button type="button" aria-label="Önceki hikaye" disabled={index === 0} className="absolute inset-y-0 left-0 w-1/3" onClick={(event) => tap(event, index - 1)} />
            <button
              type="button"
              aria-label={index < stories.length - 1 ? 'Sonraki hikaye' : 'Hikayeleri kapat'}
              className="absolute inset-y-0 right-0 w-2/3"
              onClick={(event) => tap(event, index + 1)}
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/70 to-transparent px-3 pb-8 pt-3">
              <div className="flex gap-1" aria-hidden="true">
                {stories.map(({ id }, position) => (
                  <span key={id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
                    <span
                      className={cn(
                        'block h-full bg-white',
                        position > index && 'w-0',
                        // Moves on by itself, waits while held, and never for visitors who prefer less motion
                        position === index && (loadedId === id ? 'motion-safe:animate-story' : 'motion-safe:w-0')
                      )}
                      style={{ animationPlayState: isHeld ? 'paused' : 'running' }}
                      onAnimationEnd={() => show(index + 1)}
                    />
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[0.9375rem]">{story.age}</span>
                <button
                  type="button"
                  aria-label="Kapat"
                  className="pointer-events-auto -mr-2 grid size-11 place-items-center text-2xl"
                  onClick={() => dialog.current?.close()}
                >
                  ×
                </button>
              </div>
            </div>
            {story.caption && (
              <p className="pointer-events-none absolute inset-x-0 bottom-0 max-h-[45%] overflow-hidden whitespace-pre-line bg-gradient-to-t from-black/85 via-black/60 to-transparent px-5 pb-8 pt-12 text-lg [overflow-wrap:anywhere]">
                {story.caption}
              </p>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
