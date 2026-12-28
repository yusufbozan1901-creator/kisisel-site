import * as React from 'react';
import { PENDING_PREFIX, type ImageUpload } from '@/lib/panel/types';

const MAX_SIDE = 1600;
/** Base64 characters per save, safely under the server limit */
const MAX_TOTAL = 3_600_000;

export async function shrinkImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('canvas');
    // JPEG has no transparency
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.84).split(',')[1]!;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface PendingImages {
  readonly items: readonly ImageUpload[];
  readonly add: (file: File) => Promise<{ value: string } | { error: string }>;
}

/** Images chosen in a form. They are uploaded only when the form is saved. */
export function usePendingImages(): PendingImages {
  const [items, setItems] = React.useState<readonly ImageUpload[]>([]);

  const add = async (file: File) => {
    try {
      const data = await shrinkImage(file);
      const total = items.reduce((sum, item) => sum + item.data.length, data.length);
      if (total > MAX_TOTAL) return { error: 'Tek seferde bu kadar görsel sığmıyor. Önce kaydet, sonra devam et.' };
      const key = Math.random().toString(36).slice(2, 10);
      setItems((previous) => [...previous, { key, data }]);
      return { value: `${PENDING_PREFIX}${key}` };
    } catch {
      return { error: 'Bu görsel açılamadı. JPG veya PNG dene.' };
    }
  };

  return { items, add };
}

export function previewUrl(value: string, images: readonly ImageUpload[]): string {
  if (!value.startsWith(PENDING_PREFIX)) return value;
  const image = images.find((item) => value === `${PENDING_PREFIX}${item.key}`);
  return image ? `data:image/jpeg;base64,${image.data}` : '';
}
