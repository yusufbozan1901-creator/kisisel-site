'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useVisitor } from '@/components/visitor/visitor';

const KEY = 'karsilandi';
// For browsers with their storage switched off
let isWelcomed = false;

function hasBeenWelcomed(): boolean {
  try {
    return isWelcomed || window.localStorage.getItem(KEY) === '1';
  } catch {
    return isWelcomed;
  }
}

function remember(): void {
  isWelcomed = true;
  try {
    window.localStorage.setItem(KEY, '1');
  } catch {}
}

const BUTTON = 'flex min-h-12 w-full items-center justify-center rounded-lg px-5 font-semibold';

/**
 * Asks a new visitor of the main page whether we know each other. Asked once in a browser, and never
 * of someone who follows a link to a share or already knows the friends' pages.
 */
export function Welcome({ firstName }: { readonly firstName: string }) {
  const pathname = usePathname();
  const { kind } = useVisitor();
  const dialog = React.useRef<HTMLDialogElement>(null);

  React.useEffect(() => {
    if (pathname.startsWith('/arkadas')) remember();
    if (pathname === '/' && kind === 'nobody' && !window.location.hash && !hasBeenWelcomed()) dialog.current?.showModal();
    else dialog.current?.close();
  }, [pathname, kind]);

  const close = () => dialog.current?.close();

  return (
    <dialog
      ref={dialog}
      aria-labelledby="karsilama"
      onClose={remember}
      className="m-auto w-[min(26rem,calc(100vw-2.5rem))] rounded-2xl border border-border bg-background p-6 text-foreground backdrop:bg-black/75 sm:p-8"
    >
      <p className="text-muted-foreground">Hoş geldin, ben {firstName}.</p>
      <h2 id="karsilama" className="mt-1 text-[1.75rem] font-semibold leading-tight tracking-tight">
        Tanışıyor muyuz?
      </h2>
      <p className="mt-3 leading-snug text-muted-foreground">
        Tanışıyorsak kendini tanıt. Onayladığımda fotoğraflarımı ve arkadaşlarıma özel paylaşımlarımı da görürsün.
      </p>
      <div className="mt-6 space-y-2.5">
        <Link href="/arkadas/kayit" onClick={close} className={`${BUTTON} bg-foreground text-background hover:opacity-90`}>
          Evet, tanışıyoruz
        </Link>
        <button type="button" onClick={close} className={`${BUTTON} bg-muted hover:brightness-95 dark:hover:brightness-125`}>
          Hayır, sadece bakıyorum
        </button>
      </div>
      <p className="mt-4 text-center text-[0.9375rem] text-muted-foreground">
        Hesabın var mı?{' '}
        <Link href="/arkadas" onClick={close} className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4">
          Giriş yap
        </Link>
      </p>
    </dialog>
  );
}
