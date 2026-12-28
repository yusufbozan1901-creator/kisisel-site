'use client';

import * as React from 'react';
import { previewUrl, type PendingImages } from './images';

const RAW_FILES = 'https://raw.githubusercontent.com/yusufbozan1901-creator/kisisel-site/main/public';

/** Shows an image; a just-saved one is read from GitHub until the site is rebuilt. */
export function Thumb({ src, name }: { readonly src: string; readonly name: string }) {
  const [failed, setFailed] = React.useState<{ src: string; times: number }>({ src: '', times: 0 });
  const times = failed.src === src ? failed.times : 0;
  const url = times === 0 ? src : times === 1 && src.startsWith('/') ? `${RAW_FILES}${src}` : '';

  return (
    <span className="panel-thumb" aria-hidden="true">
      {name.trim().charAt(0).toLocaleUpperCase('tr')}
      {url && (
        // eslint-disable-next-line @next/next/no-img-element -- previews include data URLs and fresh uploads
        <img src={url} alt="" loading="lazy" onError={() => setFailed({ src, times: times + 1 })} />
      )}
    </span>
  );
}

interface TextFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly hint?: string;
  readonly placeholder?: string;
  readonly multiline?: boolean;
  readonly inputMode?: 'numeric' | 'url';
}

export function TextField({ label, value, onChange, hint, placeholder, multiline, inputMode }: TextFieldProps) {
  const id = React.useId();
  const shared = {
    id,
    value,
    placeholder,
    inputMode,
    className: 'panel-input',
    'aria-describedby': hint ? `${id}-hint` : undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
  };
  return (
    <div className="panel-field">
      <label className="panel-label" htmlFor={id}>
        {label}
      </label>
      {multiline ? <textarea {...shared} /> : <input type="text" {...shared} />}
      {hint && (
        <p id={`${id}-hint`} className="panel-hint">
          {hint}
        </p>
      )}
    </div>
  );
}

interface WritingFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  /** Adds headings and pictures, for long texts */
  readonly images?: PendingImages;
  readonly onError?: (message: string) => void;
}

export function WritingField({ label, value, onChange, placeholder, images, onError }: WritingFieldProps) {
  const id = React.useId();
  const area = React.useRef<HTMLTextAreaElement>(null);
  const file = React.useRef<HTMLInputElement>(null);

  const replaceSelection = (build: (selected: string) => { text: string; from: number; to: number }) => {
    const element = area.current;
    if (!element) return;
    const { selectionStart: start, selectionEnd: end } = element;
    const { text, from, to } = build(element.value.slice(start, end));
    onChange(element.value.slice(0, start) + text + element.value.slice(end));
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(start + from, start + to);
    });
  };

  const wrap = (mark: string) =>
    replaceSelection((selected) => ({
      text: `${mark}${selected}${mark}`,
      from: mark.length,
      to: mark.length + selected.length,
    }));

  const block = (text: string) => replaceSelection(() => ({ text, from: text.length, to: text.length }));

  const addImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen || !images) return;
    const result = await images.add(chosen);
    if ('error' in result) onError?.(result.error);
    else block(`\n\n![](${result.value})\n\n`);
  };

  return (
    <div className="panel-field">
      <label className="panel-label" htmlFor={id}>
        {label}
      </label>
      <div className="panel-tools">
        <button type="button" onClick={() => wrap('**')}>
          <b>Kalın</b>
        </button>
        <button type="button" onClick={() => wrap('*')}>
          <i>Eğik</i>
        </button>
        {images && (
          <>
            <button
              type="button"
              onClick={() => replaceSelection((s) => ({ text: `\n\n## ${s}`, from: 5, to: 5 + s.length }))}
            >
              Ara başlık
            </button>
            <button type="button" onClick={() => file.current?.click()}>
              Görsel
            </button>
            <input ref={file} type="file" accept="image/*" hidden onChange={addImage} />
          </>
        )}
      </div>
      <textarea
        ref={area}
        id={id}
        value={value}
        placeholder={placeholder}
        className={images ? 'panel-input panel-long' : 'panel-input'}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

interface ChoiceFieldProps {
  readonly label: string;
  readonly options: readonly string[];
  readonly value: string | readonly string[];
  readonly onSelect: (value: string) => void;
}

export function ChoiceField({ label, options, value, onSelect }: ChoiceFieldProps) {
  const id = React.useId();
  return (
    <div className="panel-field" role="group" aria-labelledby={id}>
      <span id={id} className="panel-label">
        {label}
      </span>
      <div className="panel-choices">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={typeof value === 'string' ? option === value : value.includes(option)}
            onClick={() => onSelect(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

interface RatingFieldProps {
  readonly value: number | null;
  readonly onChange: (value: number | null) => void;
}

export function RatingField({ value, onChange }: RatingFieldProps) {
  const id = React.useId();
  return (
    <div className="panel-field">
      <label className="panel-label" htmlFor={id}>
        Puanın
      </label>
      <div className="panel-rating">
        <input
          id={id}
          type="range"
          min={0}
          max={10}
          step={0.1}
          value={value ?? 0}
          aria-valuetext={value === null ? 'Puan yok' : String(value)}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <output htmlFor={id}>{value === null ? '–' : value === 10 ? '10' : value.toFixed(1)}</output>
        {value !== null && (
          <button type="button" className="panel-link" onClick={() => onChange(null)}>
            Sil
          </button>
        )}
      </div>
    </div>
  );
}

interface ImageFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly images: PendingImages;
  readonly onError: (message: string) => void;
}

export function ImageField({ label, value, onChange, images, onError }: ImageFieldProps) {
  const id = React.useId();
  const file = React.useRef<HTMLInputElement>(null);

  const choose = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen) return;
    const result = await images.add(chosen);
    if ('error' in result) onError(result.error);
    else onChange(result.value);
  };

  return (
    <div className="panel-field" role="group" aria-labelledby={id}>
      <span id={id} className="panel-label">
        {label}
      </span>
      <div className="panel-image">
        {value && <Thumb src={previewUrl(value, images.items)} name="" />}
        <button type="button" className="panel-button" onClick={() => file.current?.click()}>
          {value ? 'Değiştir' : 'Görsel seç'}
        </button>
        {value && (
          <button type="button" className="panel-link" onClick={() => onChange('')}>
            Kaldır
          </button>
        )}
        <input ref={file} type="file" accept="image/*" hidden onChange={choose} />
      </div>
    </div>
  );
}
