'use client';

import * as React from 'react';
import { isPrivatePath, type EntryInput, type ResumeEntryInput, type SettingsInput } from '@/lib/panel/types';
import { previewUrl, type PendingImages } from './images';

const RAW_FILES = 'https://raw.githubusercontent.com/yusufbozan1901-creator/kisisel-site/main/public';

/** Shows an image; a just-saved one is read from GitHub until the site is rebuilt. */
export function Thumb({ src, name }: { readonly src: string; readonly name: string }) {
  const [failed, setFailed] = React.useState<{ src: string; times: number }>({ src: '', times: 0 });
  const times = failed.src === src ? failed.times : 0;
  // The panel has its own address for friends' pictures
  const isPrivate = src.startsWith('/arkadas/');
  const first = isPrivate ? src.replace('/arkadas/', '/panel/') : src;
  const url = times === 0 ? first : times === 1 && src.startsWith('/') && !isPrivate ? `${RAW_FILES}${src}` : '';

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
  readonly hint?: string;
}

export function ChoiceField({ label, options, value, onSelect, hint }: ChoiceFieldProps) {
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
      {hint && (
        <p className="panel-hint" aria-live="polite">
          {hint}
        </p>
      )}
    </div>
  );
}

/** Whether friends can sign in, so there is someone to share privately with */
export const FriendsContext = React.createContext(false);

type Content = Exclude<EntryInput, SettingsInput>;

interface AudienceFieldProps {
  readonly file: Content['file'];
  readonly value: Content['audience'];
  readonly onChange: (value: Content['audience']) => void;
}

/** Who sees this share. What was public once stays public: old versions remain on GitHub. */
export function AudienceField({ file, value, onChange }: AudienceFieldProps) {
  const hasFriends = React.useContext(FriendsContext);
  if (!hasFriends) return null;
  const wasPrivate = file !== null && isPrivatePath(file.path);
  if (file && !wasPrivate) return <p className="panel-hint">Bu paylaşım herkese açık. Sonradan arkadaşlara özel yapılamaz.</p>;

  const hint =
    value === 'friends'
      ? 'Yalnızca onayladığın arkadaşların, giriş yapınca görür.'
      : wasPrivate
        ? 'Kaydedersen herkese açılır ve bir daha gizlenemez.'
        : 'Sitene giren herkes görür. Sonradan gizlenemez.';
  return (
    <ChoiceField
      label="Kimler görsün?"
      options={['Herkes', 'Arkadaşlar']}
      value={value === 'friends' ? 'Arkadaşlar' : 'Herkes'}
      onSelect={(choice) => onChange(choice === 'Arkadaşlar' ? 'friends' : 'everyone')}
      hint={hint}
    />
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

interface ResumeFieldProps {
  readonly heading: string;
  /** What one entry is called, in lower case: "okul" */
  readonly name: string;
  readonly titleLabel: string;
  readonly placeLabel: string;
  readonly entries: readonly ResumeEntryInput[];
  readonly onChange: (entries: ResumeEntryInput[]) => void;
}

/** A résumé section: a list of rows, one of them open for editing. */
export function ResumeField({ heading, name, titleLabel, placeLabel, entries, onChange }: ResumeFieldProps) {
  const [openIndex, setOpenIndex] = React.useState(-1);

  const update = (index: number, changes: Partial<ResumeEntryInput>) =>
    onChange(entries.map((entry, i) => (i === index ? { ...entry, ...changes } : entry)));

  const moveUp = (index: number) => {
    const next = [...entries];
    next.splice(index - 1, 0, ...next.splice(index, 1));
    onChange(next);
    setOpenIndex(index - 1);
  };

  return (
    <section aria-label={heading}>
      <h2>{heading}</h2>
      {entries.map((entry, index) =>
        index === openIndex ? (
          <div key={index} className="panel-entry">
            <TextField label={titleLabel} value={entry.title} onChange={(title) => update(index, { title })} />
            <TextField label={placeLabel} value={entry.place} onChange={(place) => update(index, { place })} />
            <TextField
              label="Ne zaman?"
              value={entry.period}
              placeholder="Örneğin 2023 - 2027"
              onChange={(period) => update(index, { period })}
            />
            <TextField
              label="Açıklama (istersen)"
              value={entry.text}
              multiline
              onChange={(text) => update(index, { text })}
            />
            <div className="panel-meta">
              <button type="button" className="panel-button" onClick={() => setOpenIndex(-1)}>
                Tamam
              </button>
              {index > 0 && (
                <button type="button" className="panel-link" onClick={() => moveUp(index)}>
                  Yukarı al
                </button>
              )}
              <button
                type="button"
                className="panel-link"
                onClick={() => {
                  onChange(entries.filter((_, i) => i !== index));
                  setOpenIndex(-1);
                }}
              >
                Kaldır
              </button>
            </div>
          </div>
        ) : (
          <div key={index} className="panel-row">
            <div className="panel-row-text">
              <b>{entry.title || 'Adsız'}</b>
              <span className="panel-hint">{[entry.place, entry.period].filter(Boolean).join(', ')}</span>
            </div>
            <button
              type="button"
              className="panel-button"
              aria-label={`${entry.title || 'Adsız'}: düzenle`}
              onClick={() => setOpenIndex(index)}
            >
              Düzenle
            </button>
          </div>
        )
      )}
      <button
        type="button"
        className="panel-button panel-entry-add"
        onClick={() => {
          onChange([{ title: '', place: '', period: '', text: '' }, ...entries]);
          setOpenIndex(0);
        }}
      >
        + {name.charAt(0).toLocaleUpperCase('tr') + name.slice(1)} ekle
      </button>
    </section>
  );
}
