'use client';

import * as React from 'react';

/** Shows the beginning of a long text, and the rest on request. */
export function LongText({ children }: { readonly children: React.ReactNode }) {
  const [isOpen, setOpen] = React.useState(false);
  if (isOpen) return children;
  return (
    <>
      <div inert className="max-h-[11.5rem] overflow-hidden [mask-image:linear-gradient(black_60%,transparent)]">
        {children}
      </div>
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 font-medium underline underline-offset-4">
        Devamını oku
      </button>
    </>
  );
}
