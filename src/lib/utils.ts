import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Combines Tailwind CSS classes and clsx conditionals cleanly.
 */
/** Pictures from other sites, and friends' pictures: the optimizer cannot sign in to read those. */
export const isUnoptimized = (src: string) => src.startsWith('http') || src.startsWith('/arkadas/');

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
 * Recursively removes null values. The CMS may save emptied fields as null,
 * which would otherwise fail validation and hide the whole entry.
 */
export function dropNulls(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.filter((item) => item !== null).map(dropNulls);
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => item !== null)
        .map(([key, item]) => [key, dropNulls(item)])
    );
  }
  return value;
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

/**
 * Formats date/datetime to a clean Turkish string in Europe/Istanbul timezone.
 * e.g., "5 Kasım 2026, 20:30" or "5 Kasım 2026"
 */
export function formatThoughtDate(dateString: string): string {
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) {
      return dateString;
    }

    const hasTime = dateString.includes('T') || dateString.includes(':');

    const dateFormatted = new Intl.DateTimeFormat('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Europe/Istanbul',
    }).format(d);

    if (hasTime) {
      const timeFormatted = new Intl.DateTimeFormat('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Europe/Istanbul',
      }).format(d);

      // Do not display midnight as an explicit time
      if (timeFormatted !== '00:00') {
        return `${dateFormatted}, ${timeFormatted}`;
      }
    }

    return dateFormatted;
  } catch {
    return dateString;
  }
}

/** For the last day, e.g. "3 saat önce" */
export function formatAge(date: string, now = Date.now()): string {
  const minutes = Math.floor((now - Date.parse(date)) / 60_000);
  if (minutes < 1) return 'şimdi';
  return minutes < 60 ? `${minutes} dakika önce` : `${Math.floor(minutes / 60)} saat önce`;
}
