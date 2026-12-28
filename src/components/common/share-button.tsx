'use client';

import * as React from 'react';
import { ShareModal } from '@/components/common/share-modal';
import { cn } from '@/lib/utils';

interface ShareButtonProps {
  readonly title: string;
  readonly url?: string;
  readonly text?: string;
  readonly className?: string;
  readonly align?: 'left' | 'right';
}

export function ShareButton({
  title,
  url,
  className,
}: ShareButtonProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  const getFullUrl = React.useCallback(() => {
    if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
      return url;
    }
    if (typeof window !== 'undefined') {
      if (url) {
        return `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`;
      }
      return window.location.href;
    }
    return '';
  }, [url]);

  const [fullUrl, setFullUrl] = React.useState('');

  const handleOpen = () => {
    setFullUrl(getFullUrl());
    setIsOpen(true);
  };

  return (
    <>
      <div className={cn('relative inline-block text-left', className)}>
        <button
          type="button"
          onClick={handleOpen}
          className="inline-flex min-h-11 items-center text-[0.9375rem] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          aria-label={`Paylaş: ${title}`}
        >
          Paylaş
        </button>
      </div>

      <ShareModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={title}
        url={fullUrl}
      />
    </>
  );
}
