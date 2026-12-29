import type { ComponentProps } from 'react';
import Link from 'next/link';

/** A link that may lead into the panel, which reads the screen to open only when it is loaded. */
export function SmartLink({ href, ...props }: ComponentProps<'a'> & { readonly href: string }) {
  return href.startsWith('/panel') ? <a href={href} {...props} /> : <Link href={href} {...props} />;
}
