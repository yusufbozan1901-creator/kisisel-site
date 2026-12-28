'use client';

import * as React from 'react';
import type { PhotoOperation } from '@/app/panel/actions';
import { MAX_CAPTION_LENGTH, MAX_PHOTOS, MAX_UPLOAD, mediumPhotoUrl, type PhotoKind, type PhotoPost } from '@/lib/friends/photo-types';
import { TextField, Thumb } from './fields';
import { useForm } from './forms';

interface ReadyPhoto {
  readonly key: string;
  readonly preview: string;
  readonly buyuk: Blob;
  readonly orta: Blob;
  readonly width: number;
  readonly height: number;
}

const SIDES = { buyuk: 2560, orta: 1280 } as const;

function drawJpeg(image: HTMLImageElement, maxSide: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas');
  context.imageSmoothingQuality = 'high';
  // JPEG has no transparency
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('canvas'))), 'image/jpeg', quality)
  );
}

/** Drawing the picture again also leaves out where and with what it was taken. */
async function preparePhoto(file: File): Promise<ReadyPhoto> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const orta = await drawJpeg(image, SIDES.orta, 0.82);
    let buyuk = await drawJpeg(image, SIDES.buyuk, 0.9);
    for (const quality of [0.82, 0.72, 0.6]) {
      if (buyuk.size + orta.size <= MAX_UPLOAD) break;
      buyuk = await drawJpeg(image, SIDES.buyuk, quality);
    }
    const scale = Math.min(1, SIDES.buyuk / Math.max(image.naturalWidth, image.naturalHeight));
    return {
      key: crypto.randomUUID(),
      preview: URL.createObjectURL(orta),
      buyuk,
      orta,
      width: Math.max(1, Math.round(image.naturalWidth * scale)),
      height: Math.max(1, Math.round(image.naturalHeight * scale)),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function upload(photo: ReadyPhoto, kind: PhotoKind): Promise<{ id: string } | { error: string }> {
  const form = new FormData();
  form.set('kind', kind);
  form.set('width', String(photo.width));
  form.set('height', String(photo.height));
  form.set('buyuk', photo.buyuk, 'buyuk.jpg');
  form.set('orta', photo.orta, 'orta.jpg');
  const response = await fetch('/panel/foto', { method: 'POST', body: form });
  const body = (await response.json().catch(() => null)) as { id?: string; error?: string } | null;
  return body?.id ? { id: body.id } : { error: body?.error ?? 'Fotoğraf yüklenemedi. Tekrar dene.' };
}

/** Runs the operation, then opens the home screen. Resolves to an error message, or null when done. */
export type RunPhotoOperation = (operation: PhotoOperation, message: string) => Promise<string | null>;

interface NewPhotoFormProps {
  readonly kind: PhotoKind;
  readonly back: string;
  readonly onRun: RunPhotoOperation;
}

export function NewPhotoForm({ kind, back, onRun }: NewPhotoFormProps) {
  const isStory = kind === 'story';
  const limit = isStory ? 1 : MAX_PHOTOS;
  const file = React.useRef<HTMLInputElement>(null);
  // Kept when saving fails halfway, so nothing is uploaded twice
  const uploaded = React.useRef(new Map<string, string>());
  const [status, setStatus] = React.useState('');

  const { draft, set, setError, frame } = useForm<{ photos: readonly ReadyPhoto[]; caption: string }>(
    { photos: [], caption: '' },
    {
      back,
      check: ({ photos }) => (photos.length > 0 ? null : 'Önce fotoğraf seç.'),
      save: async ({ photos, caption }) => {
        try {
          for (const [index, photo] of photos.entries()) {
            if (uploaded.current.has(photo.key)) continue;
            setStatus(photos.length > 1 ? `${index + 1}/${photos.length} yükleniyor` : 'Yükleniyor');
            const result = await upload(photo, kind);
            if ('error' in result) return result.error;
            uploaded.current.set(photo.key, result.id);
          }
          const photoIds = photos.map(({ key }) => uploaded.current.get(key)!);
          return await onRun(
            { kind: 'create', type: kind, caption, photoIds },
            isStory ? 'Hikayen paylaşıldı. 24 saat sonra kaybolur.' : 'Paylaşıldı. Onayladığın arkadaşların şimdi görebilir.'
          );
        } finally {
          setStatus('');
        }
      },
    }
  );

  const choose = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    if (files.length === 0) return;
    const room = isStory ? 1 : limit - draft.photos.length;
    setError(files.length > room ? `Tek seferde en fazla ${limit} fotoğraf paylaşabilirsin.` : '');
    const added: ReadyPhoto[] = [];
    // One at a time: phones run out of memory with many large pictures open
    for (const chosen of files.slice(0, room)) {
      setStatus('Hazırlanıyor');
      try {
        added.push(await preparePhoto(chosen));
      } catch {
        setError('Bir fotoğraf açılamadı. JPG veya PNG dene.');
      }
    }
    setStatus('');
    if (added.length > 0) set({ photos: isStory ? added : [...draft.photos, ...added] });
  };

  const moveFirst = (photo: ReadyPhoto) => set({ photos: [photo, ...draft.photos.filter((other) => other !== photo)] });

  return frame(
    isStory ? 'Hikaye paylaş' : 'Fotoğraf paylaş',
    <>
      <p className="panel-hint">
        {isStory ? '24 saat görünür, sonra kaybolur. ' : ''}Yalnızca onayladığın arkadaşların görür. Çekildiği yer bilgisi silinir.
      </p>
      <div className="panel-photos">
        {draft.photos.map((photo, index) => (
          <div key={photo.key}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
            <img src={photo.preview} alt={`${index + 1}. fotoğraf`} />
            <div className="panel-meta">
              {index > 0 && (
                <button type="button" className="panel-link" aria-label={`${index + 1}. fotoğrafı başa al`} onClick={() => moveFirst(photo)}>
                  Başa al
                </button>
              )}
              <button
                type="button"
                className="panel-link"
                aria-label={`${index + 1}. fotoğrafı kaldır`}
                onClick={() => set({ photos: draft.photos.filter((other) => other !== photo) })}
              >
                Kaldır
              </button>
            </div>
          </div>
        ))}
      </div>
      {(isStory || draft.photos.length < limit) && (
        <button type="button" className="panel-button panel-entry-add" disabled={status !== ''} onClick={() => file.current?.click()}>
          {draft.photos.length === 0 ? 'Fotoğraf seç' : isStory ? 'Değiştir' : 'Fotoğraf ekle'}
        </button>
      )}
      <input ref={file} type="file" accept="image/*" multiple={!isStory} hidden onChange={choose} />
      <p role="status" className="panel-hint">
        {status && `${status}...`}
      </p>
      <TextField
        label="Yazı (istersen)"
        value={draft.caption}
        multiline
        onChange={(caption) => set({ caption: caption.slice(0, MAX_CAPTION_LENGTH) })}
      />
    </>
  );
}

interface EditPhotoFormProps {
  readonly post: PhotoPost;
  readonly isStory: boolean;
  readonly back: string;
  readonly onRun: RunPhotoOperation;
}

export function EditPhotoForm({ post, isStory, back, onRun }: EditPhotoFormProps) {
  const { draft, set, frame } = useForm(
    { caption: post.caption },
    {
      back,
      save: ({ caption }) => onRun({ kind: 'caption', id: post.id, caption }, 'Kaydedildi.'),
      onDelete: () => onRun({ kind: 'delete', id: post.id }, 'Silindi. Arkadaşların artık göremez.'),
      deleteLabel: isStory ? 'Bu hikayeyi sil' : 'Bu paylaşımı sil',
    }
  );
  return frame(
    isStory ? 'Hikaye' : 'Fotoğraf',
    <>
      <div className="panel-photos">
        {post.photos.map(({ id }, index) => (
          <div key={id}>
            {/* eslint-disable-next-line @next/next/no-img-element -- friends' pictures cannot go through the optimizer */}
            <img src={mediumPhotoUrl(id).replace('/arkadas/', '/panel/')} alt={`${index + 1}. fotoğraf`} />
          </div>
        ))}
      </div>
      <TextField
        label="Yazı"
        value={draft.caption}
        multiline
        onChange={(caption) => set({ caption: caption.slice(0, MAX_CAPTION_LENGTH) })}
      />
    </>
  );
}

export function PhotoRow({ post, detail, href }: { readonly post: PhotoPost; readonly detail: string; readonly href: string }) {
  const name = post.caption || 'Fotoğraf';
  const count = post.photos.length > 1 ? `${post.photos.length} fotoğraf · ` : '';
  return (
    <>
      <Thumb src={mediumPhotoUrl(post.photos[0]!.id)} name="" />
      <div className="panel-row-text">
        <span className="panel-clamp">{name}</span>
        <span className="panel-hint">{count + detail}</span>
      </div>
      <a className="panel-button" href={href} aria-label={`${name.slice(0, 60)}: aç`}>
        Aç
      </a>
    </>
  );
}

