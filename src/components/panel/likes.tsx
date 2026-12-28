'use client';

import * as React from 'react';
import { likesSeenAction } from '@/app/panel/actions';
import type { OwnerLike } from '@/lib/panel/types';
import { formatThoughtDate } from '@/lib/utils';

interface LikesScreenProps {
  readonly likes: readonly OwnerLike[];
  readonly onChange: (likes: readonly OwnerLike[]) => void;
  /** Title of a share, or empty when it no longer exists */
  readonly titleOf: (ref: string) => string;
  readonly back: string;
}

export function LikesScreen({ likes, onChange, titleOf, back }: LikesScreenProps) {
  // Stay marked as new until this screen is left
  const [newTargets] = React.useState(() => new Set(likes.filter(({ isNew }) => isNew).map(({ target }) => target)));

  const markSeen = React.useEffectEvent(() => {
    const latest = likes[0];
    if (!latest || newTargets.size === 0) return;
    // When this fails they simply stay new
    likesSeenAction(latest.date).then(
      (result) => result && onChange(result),
      () => undefined
    );
  });
  React.useEffect(() => markSeen(), []);

  // The list is newest first, and so are the groups
  const groups = new Map<string, OwnerLike[]>();
  for (const like of likes) groups.set(like.target, [...(groups.get(like.target) ?? []), like]);

  return (
    <>
      <a href={back} className="panel-link">
        ← Geri
      </a>
      <h1>Beğeniler</h1>
      <p className="panel-hint">Kimlerin beğendiğini yalnızca sen görürsün. Arkadaşların sadece sayıyı görür.</p>
      {likes.length === 0 && <p>Henüz beğeni yok.</p>}
      {[...groups].map(([target, group]) => (
        <div key={target} className="panel-friend">
          <span className="panel-hint">
            {newTargets.has(target) && 'Yeni · '}
            {group.length} beğeni · {formatThoughtDate(group[0]!.date)}
          </span>
          <b>{titleOf(target) || 'Silinmiş paylaşım'}</b>
          <p className="panel-quote-text">{group.map(({ name }) => name).join(', ')}</p>
        </div>
      ))}
    </>
  );
}
