import * as React from 'react';

// The current screen lives in the address (#/...), so the phone's back button works.
let current: string | null = null;
let hasUnsavedChanges = false;

export function setUnsaved(value: boolean): void {
  hasUnsavedChanges = value;
}

export const hasUnsaved = () => hasUnsavedChanges;

export function goTo(hash: string): void {
  window.location.hash = hash;
}

function subscribe(notify: () => void): () => void {
  const onHashChange = () => {
    if (window.location.hash === current) return;
    if (hasUnsavedChanges && !window.confirm('Kaydetmeden çıkarsan yazdıkların silinir. Çıkılsın mı?')) {
      window.history.pushState(null, '', current || '#');
      return;
    }
    hasUnsavedChanges = false;
    current = window.location.hash;
    window.scrollTo(0, 0);
    notify();
  };
  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (hasUnsavedChanges) event.preventDefault();
  };
  window.addEventListener('hashchange', onHashChange);
  window.addEventListener('beforeunload', onBeforeUnload);
  return () => {
    window.removeEventListener('hashchange', onHashChange);
    window.removeEventListener('beforeunload', onBeforeUnload);
  };
}

function getSnapshot(): string {
  current ??= window.location.hash;
  return current;
}

/** Path segments of the current screen, e.g. "#/yeni/film" -> ['yeni', 'film'] */
export function useScreen(): string[] {
  const hash = React.useSyncExternalStore(subscribe, getSnapshot, () => '');
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
}
