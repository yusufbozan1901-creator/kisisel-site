import type { ReactNode } from 'react';
import { Container } from '@/components/ui/container';

interface PageBandProps {
  readonly title: string;
  readonly text?: string;
  readonly children?: ReactNode;
}

/** The red title area, continuing the menu above it. */
export function PageBand({ title, text, children }: PageBandProps) {
  return (
    <div className="border-b border-border bg-band text-band-foreground">
      <Container className="pb-8 pt-5 sm:pb-10 sm:pt-9">
        <h1 className="text-[clamp(2rem,4.5vw,3rem)] font-semibold leading-[1.05] tracking-[-0.025em] [overflow-wrap:anywhere] text-balance">
          {title}
        </h1>
        {text && <p className="mt-3 max-w-[60ch] text-lg leading-snug text-band-muted">{text}</p>}
        {children}
      </Container>
    </div>
  );
}
