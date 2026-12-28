import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Combines Tailwind CSS classes and clsx conditionals cleanly.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Normalizes text for case-insensitive Turkish matching.
 * `'İ'.toLowerCase()` yields "i" + U+0307 (combining dot), so "İzleniyor" would never
 * match "izle". The dot is stripped and "ı" is folded into "i" (SAPLANTI = saplantı).
 */
export function normalizeForMatch(text: string): string {
  return text.toLowerCase().replace(/\u0307/g, '').replace(/ı/g, 'i').trim();
}

/**
 * Formats ISO date string to localized readable Turkish string in Turkey timezone.
 */
export function formatDate(dateString: string): string {
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) {
      return dateString;
    }
    return new Intl.DateTimeFormat('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Europe/Istanbul',
    }).format(d);
  } catch {
    return dateString;
  }
}

