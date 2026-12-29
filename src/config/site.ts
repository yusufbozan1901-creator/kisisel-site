import type { NavItem, SocialLink } from '@/types';

export const SITE_CONFIG = {
  name: 'Yusuf Bozan',
  title: 'Yusuf Bozan | İzlediklerim, okuduklarım, notlarım',
  description: 'Yusuf Bozan\'ın kişisel sitesi: izlediği filmler ve diziler, okuduğu kitaplar, puanları ve aklından geçenler.',
  url: 'https://yusufbozan.com.tr',
  author: 'Yusuf Bozan',
  ogImage: 'https://yusufbozan.com.tr/og-image.png',
} as const;

export const NAV_ITEMS: readonly NavItem[] = [
  { title: 'Akış', href: '/' },
  { title: 'Fotoğraflar', href: '/fotograflar' },
  { title: 'Raf', href: '/rafim' },
  { title: 'Videolar', href: '/videolar' },
  { title: 'Yazılar', href: '/blog' },
  { title: 'Hakkımda', href: '/profil' },
] as const;

export const SOCIAL_LINKS: readonly SocialLink[] = [] as const;
