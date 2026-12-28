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
    <div role="group" aria-label={label} className="flex flex-wrap gap-x-5 border-b border-border">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            '-mb-px min-h-12 border-b-[3px] transition-colors',
            option.value === value
              ? 'border-brand font-bold text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          {option.title}
        </button>
      ))}
    </div>
  );
}
