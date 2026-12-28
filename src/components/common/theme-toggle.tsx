'use client';

import * as React from 'react';
import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';

const emptySubscribe = () => () => {};

export function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const mounted = React.useSyncExternalStore(emptySubscribe, () => true, () => false);

  if (!mounted) {
    return (
      <Button
        variant="ghost"
        size="icon"
        aria-label="Temayı Değiştir"
        className="-mr-2.5 h-11 w-11 opacity-0"
      >
        <Sun className="h-5 w-5" />
      </Button>
    );
  }

  const isDark = resolvedTheme === 'dark';

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Açık temaya geç' : 'Karanlık temaya geç'}
      title={isDark ? 'Açık temaya geç' : 'Karanlık temaya geç'}
      className="-mr-2.5 h-11 w-11 text-band-muted hover:bg-white/10 hover:text-band-foreground focus-visible:ring-band-foreground focus-visible:ring-offset-0"
    >
      {isDark ? (
        <Sun className="h-5 w-5 transition-transform rotate-0 scale-100" />
      ) : (
        <Moon className="h-5 w-5 transition-transform rotate-0 scale-100" />
      )}
      <span className="sr-only">Tema Değiştir</span>
    </Button>
  );
}

