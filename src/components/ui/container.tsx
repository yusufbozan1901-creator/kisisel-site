import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  readonly size?: 'default' | 'narrow' | 'wide';
}

export function Container({
  className,
  size = 'default',
  ...props
}: ContainerProps) {
  const sizeStyles = {
    narrow: 'max-w-4xl',
    default: 'max-w-[1160px]',
    wide: 'max-w-7xl',
  };

  return (
    <div
      className={cn(
        'mx-auto w-full px-5 sm:px-8',
        sizeStyles[size],
        className
      )}
      {...props}
    />
  );
}

