'use client';

import { cn } from '@/lib/utils';

interface FilterTabsProps<T extends string> {
  readonly label: string;
  readonly options: readonly { readonly value: T; readonly title: string }[];
  readonly value: T;
  readonly onChange: (value: T) => void;
}

export function FilterTabs<T extends string>({ label, options, value, onChange }: FilterTabsProps<T>) {
  return (
    <div role="group" aria-label={label} className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'min-h-11 shrink-0 rounded-full px-4 text-[0.96875rem] transition-colors',
            option.value === value ? 'bg-foreground text-background' : 'bg-muted hover:brightness-95 dark:hover:brightness-125'
          )}
        >
          {option.title}
        </button>
      ))}
    </div>
  );
}
