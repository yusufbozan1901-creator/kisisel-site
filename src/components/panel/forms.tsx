'use client';

import * as React from 'react';
import {
  FOCUS_STATUSES,
  SHELF_CATEGORIES,
  type EntryInput,
  type EpisodeInput,
  type ImageUpload,
  type NoteInput,
  type PostInput,
  type QuoteInput,
  type SettingsInput,
  type ShelfInput,
  type VideoInput,
} from '@/lib/panel/types';
import { normalizeForMatch } from '@/lib/utils';
import { AudienceField, ChoiceField, ImageField, RatingField, ResumeField, TextField, WritingField } from './fields';
import { usePendingImages, type PendingImages } from './images';
import { setUnsaved } from './navigation';

/** Saves an entry, then opens the given screen. Resolves to an error message, or null when saved. */
export type SaveEntry = (
  input: EntryInput,
  images: readonly ImageUpload[],
  next: string
) => Promise<string | null>;

export interface FormProps<T> {
  readonly initial: T;
  readonly back: string;
  readonly onSave: SaveEntry;
  readonly onDelete?: () => Promise<string | null>;
}

interface Form<T> {
  readonly draft: T;
  readonly set: (changes: Partial<T>) => void;
  readonly images: PendingImages;
  readonly setError: (message: string) => void;
  readonly frame: (title: string, fields: React.ReactNode) => React.ReactElement;
}

interface FormOptions<T> {
  readonly back: string;
  /** Returns a message when something required is missing */
  readonly check?: (draft: T) => string | null;
  readonly save: (draft: T, images: readonly ImageUpload[]) => Promise<string | null>;
  readonly onDelete?: () => Promise<string | null>;
  readonly deleteLabel?: string;
}

export function useForm<T>(initial: T, { back, check, save, onDelete, deleteLabel = 'Bu kaydı sil' }: FormOptions<T>): Form<T> {
  const [draft, setDraft] = React.useState(initial);
  const [error, setError] = React.useState('');
  const [isBusy, setBusy] = React.useState(false);
  const images = usePendingImages();

  const set = (changes: Partial<T>) => {
    setUnsaved(true);
    setDraft((previous) => ({ ...previous, ...changes }));
  };

  const run = async (work: () => Promise<string | null>) => {
    setError('');
    setBusy(true);
    let message: string | null;
    try {
      message = await work();
    } catch {
      message = 'Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.';
    }
    setBusy(false);
    if (message) setError(message);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isBusy) return;
    const problem = check?.(draft);
    if (problem) setError(problem);
    else void run(() => save(draft, images.items));
  };

  const remove = () => {
    if (onDelete && window.confirm('Silinsin mi? Bu kayıt siteden kalkacak.')) void run(onDelete);
  };

  const frame = (title: string, fields: React.ReactNode) => (
    <form onSubmit={submit} noValidate>
      <a href={back} className="panel-link">
        ← Geri
      </a>
      <h1>{title}</h1>
      {fields}
      <p role="alert" className="panel-error">
        {error}
      </p>
      <button type="submit" disabled={isBusy} className="panel-primary">
        {isBusy ? 'Kaydediliyor...' : 'Kaydet'}
      </button>
      {onDelete && (
        <button type="button" disabled={isBusy} className="panel-danger" onClick={remove}>
          {deleteLabel}
        </button>
      )}
    </form>
  );

  return { draft, set, images, setError, frame };
}

function FeedField({ value, onChange }: { readonly value: boolean; readonly onChange: (value: boolean) => void }) {
  return (
    <ChoiceField
      label="Akışta da görünsün mü?"
      options={['Evet', 'Hayır']}
      value={value ? 'Evet' : 'Hayır'}
      onSelect={(choice) => onChange(choice === 'Evet')}
    />
  );
}

const SHELF_WORDS = {
  Film: { name: 'Filmin adı', image: 'Afiş', active: 'İzleniyor' },
  Dizi: { name: 'Dizinin adı', image: 'Afiş', active: 'İzleniyor' },
  Kitap: { name: 'Kitabın adı', image: 'Kapak', active: 'Okunuyor' },
} as const;

export function ShelfForm({ initial, back, onSave, onDelete }: FormProps<ShelfInput>) {
  const words = SHELF_WORDS[initial.type];
  const isActive = (status: ShelfInput['status']) => status === 'İzleniyor' || status === 'Okunuyor';
  const { draft, set, images, setError, frame } = useForm(initial, {
    back,
    onDelete,
    check: ({ title }) => (title.trim() ? null : 'Önce adını yaz.'),
    save: (value, uploads) =>
      onSave(
        isActive(value.status)
          ? { ...value, rating: null }
          : { ...value, progress: value.status === 'Yarım kaldı' ? value.progress : '' },
        uploads,
        back
      ),
  });

  // Episode notes already show how far a series is; books and series without notes need a word
  const isPaused = draft.status === 'Yarım kaldı';
  const asksProgress = (isActive(draft.status) || isPaused) && draft.type !== 'Film' && draft.episodes.length === 0;
  const statuses = [
    { value: words.active, label: draft.type === 'Kitap' ? 'Şu an okuyorum' : 'Şu an izliyorum' },
    { value: 'Tamamlandı', label: 'Bitirdim' },
    { value: 'Başyapıt', label: 'Bitirdim, başyapıt' },
    { value: 'Yarım kaldı', label: 'Yarım kaldı' },
  ] as const;
  const status = isActive(draft.status) ? words.active : draft.status;
  const categories = [...new Set([...SHELF_CATEGORIES, ...draft.categories])];

  return frame(
    initial.file ? initial.title : `${initial.type} ekle`,
    <>
      <TextField label={words.name} value={draft.title} onChange={(title) => set({ title })} />
      <ChoiceField
        label="Durumu"
        options={statuses.map(({ label }) => label)}
        value={statuses.find(({ value }) => value === status)?.label ?? ''}
        onSelect={(label) => set({ status: statuses.find((option) => option.label === label)?.value ?? draft.status })}
      />
      {asksProgress && (
        <TextField
          label={isPaused ? 'Nerede kaldın?' : 'Neredesin?'}
          value={draft.progress}
          placeholder={draft.type === 'Kitap' ? 'Örn. s. 120' : isPaused ? 'Örn. İlk 2 sezonu izledim' : 'Örn. S02'}
          onChange={(progress) => set({ progress })}
        />
      )}
      {asksProgress && draft.type === 'Kitap' && (
        <TextField
          label="Kitap kaç sayfa? (istersen)"
          value={draft.pages}
          inputMode="numeric"
          hint="Yazarsan sitede ne kadarını okuduğunu gösteren bir çizgi çıkar."
          onChange={(pages) => set({ pages })}
        />
      )}
      {!isActive(draft.status) && <RatingField value={draft.rating} onChange={(rating) => set({ rating })} />}
      <WritingField
        label={draft.type === 'Dizi' ? 'Dizinin geneli hakkında yorumun' : 'Yorumun'}
        value={draft.body}
        placeholder="Ne düşündün?"
        onChange={(body) => set({ body })}
      />
      <ImageField
        label={words.image}
        value={draft.poster}
        images={images}
        onError={setError}
        onChange={(poster) => set({ poster })}
      />
      {draft.audience === 'everyone' && <FeedField value={draft.feed} onChange={(feed) => set({ feed })} />}
      <details>
        <summary>Tür ve çıkış yılı (istersen)</summary>
        <ChoiceField
          label="Tür"
          options={categories}
          value={draft.categories}
          onSelect={(value) =>
            set({
              categories: draft.categories.includes(value)
                ? draft.categories.filter((category) => category !== value)
                : [...draft.categories, value],
            })
          }
        />
        <TextField label="Çıkış yılı" value={draft.year} inputMode="numeric" onChange={(year) => set({ year })} />
      </details>
      <AudienceField file={initial.file} value={draft.audience} onChange={(audience) => set({ audience })} />
    </>
  );
}

interface EpisodeFormProps {
  readonly series: ShelfInput;
  /** Position in series.episodes, or null for a new note */
  readonly index: number | null;
  readonly back: string;
  readonly onSave: SaveEntry;
}

export function EpisodeForm({ series, index, back, onSave }: EpisodeFormProps) {
  const last = [...series.episodes].sort((a, b) => a.season - b.season || a.episode - b.episode).at(-1);
  const existing = index === null ? undefined : series.episodes[index];
  const initial = {
    season: String(existing?.season ?? last?.season ?? 1),
    episode: String(existing?.episode ?? (last ? last.episode + 1 : 1)),
    rating: existing?.rating ?? null,
    note: existing?.note ?? '',
    feed: existing?.feed ?? true,
  };
  const others = series.episodes.filter((_, position) => position !== index);
  const isNumber = (value: string) => /^\d{1,3}$/.test(value.trim());

  const { draft, set, frame } = useForm(initial, {
    back,
    deleteLabel: 'Bu bölüm notunu sil',
    onDelete: existing ? () => onSave({ ...series, episodes: others }, [], back) : undefined,
    check: ({ season, episode }) => {
      if (!isNumber(season) || !isNumber(episode)) return 'Sezon ve bölümü rakamla yaz.';
      return others.some((other) => other.season === Number(season) && other.episode === Number(episode))
        ? 'Bu bölüm için zaten bir notun var.'
        : null;
    },
    save: (value) => {
      const saved: EpisodeInput = {
        season: Number(value.season),
        episode: Number(value.episode),
        rating: value.rating,
        note: value.note,
        date: existing?.date ?? '',
        feed: value.feed,
      };
      // From now on the latest episode tells the progress
      return onSave({ ...series, progress: '', episodes: [...others, saved] }, [], back);
    },
  });

  return frame(
    existing ? `${existing.season}. sezon ${existing.episode}. bölüm` : 'Bölüm notu ekle',
    <>
      <p className="panel-hint">
        {series.title}
        {series.audience === 'friends' && ', yalnızca arkadaşların görür'}
      </p>
      <div className="panel-two">
        <TextField label="Sezon" value={draft.season} inputMode="numeric" onChange={(season) => set({ season })} />
        <TextField label="Bölüm" value={draft.episode} inputMode="numeric" onChange={(episode) => set({ episode })} />
      </div>
      <RatingField value={draft.rating} onChange={(rating) => set({ rating })} />
      <WritingField
        label="Notun"
        value={draft.note}
        placeholder="Bu bölüm nasıldı?"
        onChange={(note) => set({ note })}
      />
      <FeedField value={draft.feed} onChange={(feed) => set({ feed })} />
    </>
  );
}

/** Something already shared, offered for quoting */
export interface ShareOption {
  readonly ref: string;
  readonly title: string;
  readonly detail: string;
}

const NO_QUOTE: QuoteInput = { ref: '', text: '', source: '', link: '' };
const QUOTE_MODES = ['Alıntı yok', 'Kendi paylaşımım', 'Dışarıdan'] as const;

function QuoteField({
  value,
  onChange,
  shares,
}: {
  readonly value: QuoteInput;
  readonly onChange: (value: QuoteInput) => void;
  readonly shares: readonly ShareOption[];
}) {
  const [mode, setMode] = React.useState<string>(
    value.ref ? QUOTE_MODES[1] : value.text ? QUOTE_MODES[2] : QUOTE_MODES[0]
  );
  const [query, setQuery] = React.useState('');
  const wanted = normalizeForMatch(query);
  const matches = shares
    .filter(({ title, detail }) => normalizeForMatch(`${title} ${detail}`).includes(wanted))
    .slice(0, 6);
  const chosen = shares.find(({ ref }) => ref === value.ref);

  return (
    <>
      <ChoiceField
        label="Alıntı"
        options={QUOTE_MODES}
        value={mode}
        onSelect={(next) => {
          if (next === mode) return;
          setMode(next);
          onChange(NO_QUOTE);
        }}
      />
      {mode === QUOTE_MODES[1] && value.ref && (
        <div className="panel-quote">
          <div className="panel-row-text">
            <span className="panel-clamp">{chosen?.title ?? 'Bu paylaşım artık yok'}</span>
            <span className="panel-hint">{chosen?.detail}</span>
          </div>
          <button type="button" className="panel-button" onClick={() => onChange(NO_QUOTE)}>
            Değiştir
          </button>
        </div>
      )}
      {mode === QUOTE_MODES[1] && !value.ref && (
        <>
          <TextField label="Hangisi?" value={query} placeholder="Yazarak ara" onChange={setQuery} />
          <div className="panel-options">
            {matches.map((share) => (
              <button key={share.ref} type="button" onClick={() => onChange({ ...NO_QUOTE, ref: share.ref })}>
                <span className="panel-clamp">{share.title}</span>
                <span className="panel-hint">{share.detail}</span>
              </button>
            ))}
            {matches.length === 0 && <p className="panel-hint">Böyle bir paylaşımın yok.</p>}
          </div>
        </>
      )}
      {mode === QUOTE_MODES[2] && (
        <>
          <TextField label="Alıntıladığın söz" value={value.text} multiline onChange={(text) => onChange({ ...value, text })} />
          <TextField
            label="Kimden veya nereden? (istersen)"
            value={value.source}
            placeholder="Örn. Dostoyevski, Suç ve Ceza"
            onChange={(source) => onChange({ ...value, source })}
          />
          <TextField
            label="Bağlantısı (istersen)"
            value={value.link}
            inputMode="url"
            placeholder="https://..."
            onChange={(link) => onChange({ ...value, link })}
          />
        </>
      )}
    </>
  );
}

export function NoteForm({
  initial,
  back,
  onSave,
  onDelete,
  shares,
}: FormProps<NoteInput> & { readonly shares: readonly ShareOption[] }) {
  const { draft, set, images, setError, frame } = useForm(initial, {
    back,
    onDelete,
    check: ({ body, image, quote }) => {
      if (quote.link.trim() && !/^https?:\/\/\S+$/i.test(quote.link.trim())) return 'Bağlantı https:// ile başlamalı.';
      if (!quote.ref && !quote.text.trim() && (quote.source.trim() || quote.link.trim())) return 'Alıntıladığın sözü yaz.';
      return body.trim() || image || quote.ref || quote.text.trim() ? null : 'Önce notunu yaz.';
    },
    save: (value, uploads) => onSave(value, uploads, back),
  });
  return frame(
    initial.file ? 'Notu düzenle' : 'Kısa not',
    <>
      <WritingField label="Aklından ne geçiyor?" value={draft.body} onChange={(body) => set({ body })} />
      <QuoteField value={draft.quote} shares={shares} onChange={(quote) => set({ quote })} />
      <ImageField
        label="Fotoğraf (istersen)"
        value={draft.image}
        images={images}
        onError={setError}
        onChange={(image) => set({ image })}
      />
      <AudienceField file={initial.file} value={draft.audience} onChange={(audience) => set({ audience })} />
    </>
  );
}

const YOUTUBE_LINK = /(youtu\.be\/|youtube\.com\/)|^[\w-]{11}$/;

export function VideoForm({ initial, back, onSave, onDelete }: FormProps<VideoInput>) {
  const { draft, set, frame } = useForm(initial, {
    back,
    onDelete,
    check: ({ link, title }) => {
      if (!YOUTUBE_LINK.test(link.trim())) return 'YouTube bağlantısını yapıştır.';
      return title.trim() ? null : 'Başlık yaz.';
    },
    save: (value, uploads) => onSave(value, uploads, back),
  });
  return frame(
    initial.file ? 'Videoyu düzenle' : 'Video ekle',
    <>
      <TextField
        label="YouTube bağlantısı"
        value={draft.link}
        inputMode="url"
        placeholder="https://youtu.be/..."
        hint="Liste dışı videolar çalışır, gizli videolar çalışmaz."
        onChange={(link) => set({ link })}
      />
      <TextField label="Başlık" value={draft.title} onChange={(title) => set({ title })} />
      <TextField label="Açıklama (istersen)" value={draft.body} multiline onChange={(body) => set({ body })} />
      <AudienceField file={initial.file} value={draft.audience} onChange={(audience) => set({ audience })} />
    </>
  );
}

export function PostForm({ initial, back, onSave, onDelete }: FormProps<PostInput>) {
  const { draft, set, images, setError, frame } = useForm(initial, {
    back,
    onDelete,
    check: ({ title, body }) => (!title.trim() ? 'Önce başlık yaz.' : body.trim() ? null : 'Yazın boş görünüyor.'),
    save: (value, uploads) => onSave(value, uploads, back),
  });
  return frame(
    initial.file ? 'Yazıyı düzenle' : 'Uzun yazı',
    <>
      <TextField label="Başlık" value={draft.title} onChange={(title) => set({ title })} />
      <WritingField
        label="Yazın"
        value={draft.body}
        images={images}
        onError={setError}
        onChange={(body) => set({ body })}
      />
      <TextField
        label="Kısa özet (istersen)"
        value={draft.summary}
        multiline
        hint="Yazı listesinde ve Google'da görünür."
        onChange={(summary) => set({ summary })}
      />
      <ImageField
        label="Kapak görseli (istersen)"
        value={draft.image}
        images={images}
        onError={setError}
        onChange={(image) => set({ image })}
      />
      <AudienceField file={initial.file} value={draft.audience} onChange={(audience) => set({ audience })} />
    </>
  );
}

const SOCIAL_LABELS = {
  instagram: 'Instagram',
  twitter: 'X (Twitter)',
  youtube: 'YouTube',
  facebook: 'Facebook',
  github: 'GitHub',
  linkedin: 'LinkedIn',
} as const;

const RESUME_SECTIONS = [
  { key: 'education', heading: 'Eğitim', name: 'okul', title: 'Okulun adı', place: 'Bölüm ya da alan' },
  { key: 'experience', heading: 'Deneyim', name: 'deneyim', title: 'Ne yaptın?', place: 'Nerede?' },
  { key: 'achievements', heading: 'Başarılar ve sertifikalar', name: 'başarı', title: 'Adı', place: 'Kimden, nereden?' },
] as const;

export function ProfileForm({ initial, back, onSave }: FormProps<SettingsInput>) {
  const { draft, set, images, setError, frame } = useForm(initial, {
    back,
    check: (value) => {
      const unnamed = RESUME_SECTIONS.find(({ key }) =>
        value[key].some(({ title, place, period, text }) => !title.trim() && (place + period + text).trim())
      );
      return unnamed ? `${unnamed.heading} bölümünde "${unnamed.title}" alanı boş kalmış.` : null;
    },
    save: (value, uploads) => onSave(value, uploads, back),
  });
  return frame(
    'Profilin',
    <>
      <p className="panel-hint">
        Bu sayfayı herkes görebilir; telefon, adres gibi bilgileri yazma. Boş bıraktığın bölümler sitede görünmez.
      </p>
      <ImageField
        label="Profil fotoğrafı"
        value={draft.avatar}
        images={images}
        onError={setError}
        onChange={(avatar) => set({ avatar })}
      />
      <TextField
        label="Seni anlatan tek cümle"
        value={draft.headline}
        hint="Adının hemen altında görünür."
        onChange={(headline) => set({ headline })}
      />
      <TextField label="Şehir" value={draft.location} onChange={(location) => set({ location })} />
      {RESUME_SECTIONS.map(({ key, heading, name, title, place }) => (
        <ResumeField
          key={key}
          heading={heading}
          name={name}
          titleLabel={title}
          placeLabel={place}
          entries={draft[key]}
          onChange={(entries) => set({ [key]: entries })}
        />
      ))}
      <h2>Kısa listeler</h2>
      <p className="panel-hint">Aralarına virgül koy.</p>
      <TextField label="Beceriler" value={draft.skills} onChange={(skills) => set({ skills })} />
      <TextField label="Diller" value={draft.languages} onChange={(languages) => set({ languages })} />
      <TextField label="İlgi alanları" value={draft.interests} onChange={(interests) => set({ interests })} />
      <h2>Hakkında</h2>
      <WritingField label="Kendini anlat" value={draft.bio} onChange={(bio) => set({ bio })} />
      <h2>Sosyal medya</h2>
      {(Object.keys(SOCIAL_LABELS) as (keyof typeof SOCIAL_LABELS)[]).map((name) => (
        <TextField
          key={name}
          label={SOCIAL_LABELS[name]}
          value={draft.social[name] ?? ''}
          inputMode="url"
          placeholder="Profil adresin"
          onChange={(value) => set({ social: { ...draft.social, [name]: value } })}
        />
      ))}
    </>
  );
}

export function SettingsForm({ initial, back, onSave }: FormProps<SettingsInput>) {
  const { draft, set, frame } = useForm(initial, {
    back,
    save: (value, uploads) => onSave(value, uploads, back),
  });
  return frame(
    'Ana sayfa',
    <>
      <p className="panel-hint">Boş bıraktığın bölümler sitede görünmez.</p>
      <h2>Hedefin</h2>
      <p className="panel-hint">Adının altında ve Hakkımda sekmesinde görünür.</p>
      <TextField label="Neyle uğraşıyorsun?" value={draft.focusTitle} onChange={(focusTitle) => set({ focusTitle })} />
      <TextField
        label="Kısa açıklama"
        value={draft.focusDescription}
        multiline
        onChange={(focusDescription) => set({ focusDescription })}
      />
      <ChoiceField
        label="Durum"
        options={FOCUS_STATUSES}
        value={draft.focusStatus}
        onSelect={(value) => set({ focusStatus: draft.focusStatus === value ? '' : value })}
      />
      <h2>Bir söz</h2>
      <TextField label="Söz" value={draft.quote} multiline onChange={(quote) => set({ quote })} />
      <TextField label="Kime ait?" value={draft.quoteBy} onChange={(quoteBy) => set({ quoteBy })} />
      <h2>Sayfanın en üstü</h2>
      <TextField label="Adın" value={draft.heroTitle} onChange={(heroTitle) => set({ heroTitle })} />
      <TextField
        label="Altındaki yazı"
        value={draft.heroDescription}
        hint="Profilinde seni anlatan tek cümle varsa onun yerine o görünür."
        multiline
        onChange={(heroDescription) => set({ heroDescription })}
      />
    </>
  );
}
