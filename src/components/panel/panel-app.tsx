'use client';

import * as React from 'react';
import Link from 'next/link';
import { deleteAction, logoutAction, photoAction, refreshAction, saveAction } from '@/app/panel/actions';
import { setOwner } from '@/components/visitor/visitor';
import type { Member } from '@/lib/members/members';
import {
  isPrivatePath,
  type EntryInput,
  type NoteInput,
  type PanelData,
  type PanelResult,
  type PostInput,
  type Saved,
  type ShelfInput,
  type VideoInput,
} from '@/lib/panel/types';
import type { PhotoPost } from '@/lib/friends/photo-types';
import { formatAge, normalizeForMatch } from '@/lib/utils';
import { CommentsScreen } from './comments';
import { FriendsContext, TextField, Thumb } from './fields';
import {
  EpisodeForm,
  NoteForm,
  PostForm,
  ProfileForm,
  SettingsForm,
  ShelfForm,
  VideoForm,
  type SaveEntry,
  type ShareOption,
} from './forms';
import { MemberRequests, MembersScreen, type MembersState } from './members';
import { LikesScreen } from './likes';
import { EditPhotoForm, NewPhotoForm, PhotoRow, type RunPhotoOperation } from './photos';
import { goTo, hasUnsaved, setUnsaved, useScreen } from './navigation';
import { PhoneScreen, PushOffer } from './phone';
import { renewPush, showCount, startWorker, turnOffPush } from './push';
import { Tabs } from './tabs';

type Work = Saved<ShelfInput>;
type AnyEntry = Work | Saved<NoteInput> | Saved<VideoInput> | Saved<PostInput>;

const HOME = '#/';
const linkTo = (...parts: string[]) => `#/${parts.map(encodeURIComponent).join('/')}`;
const openLink = (entry: AnyEntry) => linkTo('ac', entry.file.path);
const editLink = (entry: AnyEntry) => linkTo('duzenle', entry.file.path);

const slugOf = (entry: AnyEntry) => entry.file.path.replace(/\.md$/, '');
const quoteLink = (ref: string) => linkTo('yeni', 'not', ref);

const isActive = (work: Work) => work.status === 'İzleniyor' || work.status === 'Okunuyor';
const isPaused = (work: Work) => work.status === 'Yarım kaldı';
const formatRating = (value: number) => (value === 10 ? '10' : value.toFixed(1));

function formatDay(date: string): string {
  if (!date) return '';
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', timeZone: 'Europe/Istanbul' }).format(
    new Date(date)
  );
}

function emptyWork(type: ShelfInput['type']): ShelfInput {
  return {
    kind: 'shelf',
    file: null,
    audience: 'everyone',
    title: '',
    type,
    status: type === 'Film' ? 'Tamamlandı' : type === 'Dizi' ? 'İzleniyor' : 'Okunuyor',
    rating: null,
    poster: '',
    progress: '',
    pages: '',
    categories: [],
    year: '',
    finishedAt: '',
    feed: true,
    episodes: [],
    body: '',
  };
}

/** Everything shared, newest first. */
function listShares(data: PanelData): ShareOption[] {
  const shares: (ShareOption & { date: string })[] = [
    ...data.notes.map((note) => ({
      ref: slugOf(note),
      title: noteText(note.body),
      detail: `Not · ${formatDay(note.date)}`,
      date: note.date,
    })),
    ...data.shelf.flatMap((work) => [
      { ref: slugOf(work), title: work.title, detail: work.type, date: work.date },
      ...work.episodes.map((episode) => ({
        ref: `${slugOf(work)}#${episode.season}x${episode.episode}`,
        title: [work.title, episode.note].filter(Boolean).join(': '),
        detail: `${episode.season}. sezon ${episode.episode}. bölüm`,
        date: episode.date ? new Date(episode.date).toISOString() : work.date,
      })),
    ]),
    ...data.videos.map((video) => ({ ref: slugOf(video), title: video.title, detail: 'Video', date: video.date })),
    ...data.posts.map((post) => ({ ref: slugOf(post), title: post.title, detail: 'Uzun yazı', date: post.date })),
  ];
  return shares.sort((a, b) => b.date.localeCompare(a.date));
}

/** Shows the first few rows and the rest on request. */
function Rows<T extends AnyEntry | PhotoPost>({
  title,
  entries,
  limit = 4,
  render,
}: {
  readonly title: string;
  readonly entries: readonly T[];
  readonly limit?: number;
  readonly render: (entry: T) => React.ReactNode;
}) {
  const [showAll, setShowAll] = React.useState(false);
  if (entries.length === 0) return null;
  const visible = showAll ? entries : entries.slice(0, limit);
  return (
    <section>
      <h2>{title}</h2>
      {visible.map((entry) => (
        <div key={'file' in entry ? entry.file.path : entry.id} className="panel-row">
          {render(entry)}
        </div>
      ))}
      {visible.length < entries.length && (
        <button type="button" className="panel-link" onClick={() => setShowAll(true)}>
          Hepsini göster ({entries.length})
        </button>
      )}
    </section>
  );
}

function WorkRow({ work }: { readonly work: Work }) {
  const details = [
    work.audience === 'friends' && 'Arkadaşlara özel',
    work.type,
    work.rating !== null && `${formatRating(work.rating)} puan`,
    work.episodes.length > 0 ? `${work.episodes.length} bölüm notu` : isActive(work) && work.progress,
  ];
  return (
    <>
      <Thumb src={work.poster} name={work.title} />
      <div className="panel-row-text">
        <b>{work.title}</b>
        <span className="panel-hint">{details.filter(Boolean).join(' · ')}</span>
      </div>
      <a className="panel-button" href={openLink(work)} aria-label={`${work.title}: aç`}>
        {work.type === 'Dizi' ? 'Bölümler' : 'Aç'}
      </a>
    </>
  );
}

interface TextRowProps {
  readonly text: string;
  readonly date: string;
  readonly entry: AnyEntry;
}

function TextRow({ text, date, entry }: TextRowProps) {
  return (
    <>
      <div className="panel-row-text">
        <span className="panel-clamp">{text}</span>
        <span className="panel-meta">
          <span className="panel-hint">{formatDay(date)}</span>
          {entry.audience === 'friends' ? (
            <span className="panel-hint">Arkadaşlara özel</span>
          ) : (
            <a className="panel-link" href={quoteLink(slugOf(entry))} aria-label={`Alıntıla: ${text.slice(0, 60)}`}>
              Alıntıla
            </a>
          )}
        </span>
      </div>
      <a className="panel-button" href={openLink(entry)} aria-label={`Aç: ${text.slice(0, 60)}`}>
        Aç
      </a>
    </>
  );
}

const noteText = (body: string) => body.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/[*#>]/g, '').trim() || 'Fotoğraf';

/** A phone that is signed out must not go on showing what friends write. */
async function signOut(): Promise<void> {
  await turnOffPush();
  setOwner(false);
  await logoutAction();
}

interface HomeScreenProps {
  readonly data: PanelData;
  readonly members: MembersState;
  readonly onMembersChange: (members: readonly Member[]) => void;
}

function HomeScreen({ data, members, onMembersChange }: HomeScreenProps) {
  const [query, setQuery] = React.useState('');
  const wanted = normalizeForMatch(query);
  const works = data.shelf.filter((work) => normalizeForMatch(work.title).includes(wanted));

  return (
    <>
      <div className="panel-top">
        <Link href="/" className="panel-link">
          Siteye git
        </Link>
        <form action={signOut}>
          <button type="submit" className="panel-link">
            Çıkış yap
          </button>
        </form>
      </div>
      {members.kind === 'on' && <MemberRequests members={members.members} onChange={onMembersChange} />}
      <PushOffer href={linkTo('telefon')} />
      <h1>Ne eklemek istersin?</h1>
      <nav className="panel-add" aria-label="Ekle">
        <a href={linkTo('yeni', 'film')}>Film</a>
        <a href={linkTo('yeni', 'dizi')}>Dizi</a>
        <a href={linkTo('yeni', 'kitap')}>Kitap</a>
        <a href={linkTo('yeni', 'not')}>Kısa not</a>
        <a href={linkTo('yeni', 'video')}>Video</a>
        <a href={linkTo('yeni', 'yazi')}>Uzun yazı</a>
        {data.photos.isEnabled && (
          <>
            <a href={linkTo('yeni', 'foto')}>Fotoğraf</a>
            <a href={linkTo('yeni', 'hikaye')}>Hikaye</a>
          </>
        )}
      </nav>

      {data.shelf.length > 8 && <TextField label="Rafında ara" value={query} onChange={setQuery} />}
      <Rows
        title="Şu an izlediklerin ve okudukların"
        entries={works.filter(isActive)}
        limit={8}
        render={(work) => <WorkRow work={work} />}
      />
      {!wanted && (
        <div className="panel-now">
          <a href={linkTo('yeni', 'dizi', 'simdi')} className="panel-button">
            + İzlediğim dizi
          </a>
          <a href={linkTo('yeni', 'film', 'simdi')} className="panel-button">
            + İzlediğim film
          </a>
          <a href={linkTo('yeni', 'kitap', 'simdi')} className="panel-button">
            + Okuduğum kitap
          </a>
        </div>
      )}
      <Rows
        title="Bitirdiklerin"
        entries={works.filter((work) => !isActive(work) && !isPaused(work))}
        render={(work) => <WorkRow work={work} />}
      />
      <Rows title="Yarım kalanlar" entries={works.filter(isPaused)} render={(work) => <WorkRow work={work} />} />
      {wanted && works.length === 0 && <p className="panel-hint">Rafında böyle bir şey yok.</p>}
      <Rows
        title="Hikayelerin"
        entries={data.photos.stories}
        render={(post) => <PhotoRow post={post} detail={`${formatAge(post.date)}, 24 saat dolunca kaybolur`} href={linkTo('foto', post.id)} />}
      />
      <Rows
        title="Fotoğrafların"
        entries={data.photos.posts}
        limit={3}
        render={(post) => <PhotoRow post={post} detail={formatDay(post.date)} href={linkTo('foto', post.id)} />}
      />
      <Rows
        title="Notların"
        entries={data.notes}
        limit={3}
        render={(note) => <TextRow text={noteText(note.body)} date={note.date} entry={note} />}
      />
      <Rows
        title="Videoların"
        entries={data.videos}
        limit={3}
        render={(video) => <TextRow text={video.title} date={video.date} entry={video} />}
      />
      <Rows
        title="Uzun yazıların"
        entries={data.posts}
        limit={3}
        render={(post) => <TextRow text={post.title} date={post.date} entry={post} />}
      />

      <h2>Sitenin geneli</h2>
      {members.kind === 'error' && <p className="panel-error">Arkadaş listesi şu an okunamadı. Sayfayı biraz sonra yenile.</p>}
      <div className="panel-row">
        <div className="panel-row-text">
          <b>Profilin</b>
          <span className="panel-hint">Fotoğraf, eğitim, deneyim, beceriler, sosyal medya</span>
        </div>
        <a className="panel-button" href={linkTo('profil')} aria-label="Profilin: düzenle">
          Düzenle
        </a>
      </div>
      <div className="panel-row">
        <div className="panel-row-text">
          <b>Ana sayfa</b>
          <span className="panel-hint">Hedefin, bir söz, giriş yazısı</span>
        </div>
        <a className="panel-button" href={linkTo('ayarlar')} aria-label="Ana sayfa: düzenle">
          Düzenle
        </a>
      </div>
      <div className="panel-row">
        <div className="panel-row-text">
          <b>Telefonun</b>
          <span className="panel-hint">Uygulamayı kur, bildirimleri aç</span>
        </div>
        <a className="panel-button" href={linkTo('telefon')} aria-label="Telefonun: aç">
          Aç
        </a>
      </div>
    </>
  );
}

function SeriesScreen({ series }: { readonly series: Work }) {
  const episodes = series.episodes
    .map((episode, index) => ({ ...episode, index }))
    .sort((a, b) => b.season - a.season || b.episode - a.episode);
  return (
    <>
      <a href={HOME} className="panel-link">
        ← Geri
      </a>
      <h1>{series.title}</h1>
      {series.audience === 'friends' && <p className="panel-hint">Arkadaşlara özel</p>}
      <a href={linkTo('bolum', series.file.path, 'yeni')} className="panel-primary" style={{ marginTop: 0 }}>
        Bölüm notu ekle
      </a>
      <h2>Bölüm notların</h2>
      {episodes.length === 0 && <p className="panel-hint">Henüz bölüm notu yok. İlkini yukarıdan ekle.</p>}
      {episodes.map((episode) => (
        <div key={episode.index} className="panel-row">
          <div className="panel-row-text">
            <b>
              {episode.season}. sezon {episode.episode}. bölüm
            </b>
            <span className="panel-hint panel-clamp">
              {[episode.rating !== null && `${formatRating(episode.rating)} puan`, episode.note]
                .filter(Boolean)
                .join(' · ')}
            </span>
            {series.audience === 'everyone' && (
              <a
                className="panel-link"
                href={quoteLink(`${slugOf(series)}#${episode.season}x${episode.episode}`)}
                aria-label={`${episode.season}. sezon ${episode.episode}. bölüm: alıntıla`}
              >
                Alıntıla
              </a>
            )}
          </div>
          <a
            className="panel-button"
            href={linkTo('bolum', series.file.path, String(episode.index))}
            aria-label={`${episode.season}. sezon ${episode.episode}. bölüm: aç`}
          >
            Aç
          </a>
        </div>
      ))}
      <h2>Dizinin geneli</h2>
      <div className="panel-row">
        <div className="panel-row-text">
          <b>{series.status}</b>
          <span className="panel-hint">Ad, durum, puan, afiş ve genel yorumun</span>
        </div>
        <a className="panel-button" href={editLink(series)} aria-label="Dizinin geneli: düzenle">
          Düzenle
        </a>
      </div>
    </>
  );
}

const WORK_TYPES: Record<string, ShelfInput['type']> = { film: 'Film', dizi: 'Dizi', kitap: 'Kitap' };

interface PanelAppProps {
  readonly initialData: PanelData;
  readonly initialMembers: MembersState;
  /** Empty when notifications cannot be offered */
  readonly pushKey: string;
}

/** Coming back to the panel after this long loads everything again */
const STALE_MS = 60_000;

const TAB_SCREENS = ['', 'yorumlar', 'begeniler', 'arkadaslar'];

export function PanelApp({ initialData, initialMembers, pushKey }: PanelAppProps) {
  const [members, setMembers] = React.useState(initialMembers);
  const [data, setData] = React.useState(initialData);
  const [toast, setToast] = React.useState('');
  const [screen = '', target = '', extra = ''] = useScreen();
  const key = [screen, target, extra].join('/');
  const newComments = data.comments.filter(({ isNew }) => isNew).length;
  const newLikes = data.likes.filter(({ isNew }) => isNew).length;
  const requests = members.kind === 'on' ? members.members.filter(({ status }) => status === 'pending').length : 0;

  // How often everything was loaded again; the lists then start over to mark what is new
  const [loads, setLoads] = React.useState(0);
  const loadedAt = React.useRef(0);

  const refresh = React.useEffectEvent(async () => {
    if (hasUnsaved()) return;
    loadedAt.current = Date.now();
    const fresh = await refreshAction().catch(() => null);
    if (hasUnsaved()) return;
    if (fresh?.kind === 'signed-out') window.location.reload();
    if (fresh?.kind !== 'fresh') return;
    // Something saved meanwhile is newer than this
    setData((current) => (current === data ? fresh.data : current));
    setMembers((current) => (current === members ? fresh.members : current));
    setLoads((count) => count + 1);
  });

  React.useEffect(() => {
    loadedAt.current = Date.now();
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - loadedAt.current > STALE_MS) void refresh();
    };
    // Sent by panel-sw.js when a notification is tapped while the panel is open
    const onMessage = (event: MessageEvent) => {
      const hash: unknown = event.data?.hash;
      if (typeof hash !== 'string') return;
      goTo(hash || HOME);
      // After the screen has changed, and the question about unsaved text is answered
      setTimeout(() => void refresh(), 100);
    };
    document.addEventListener('visibilitychange', onVisible);
    navigator.serviceWorker?.addEventListener('message', onMessage);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      navigator.serviceWorker?.removeEventListener('message', onMessage);
    };
  }, []);

  // The public pages then show the owner's buttons and what friends see
  React.useEffect(() => setOwner(true), []);

  React.useEffect(() => {
    // The panel works without these
    startWorker()
      .then(() => renewPush(pushKey))
      .catch(() => undefined);
  }, [pushKey]);

  const newCount = newComments + newLikes + requests;
  React.useEffect(() => {
    showCount(newCount).catch(() => undefined);
  }, [newCount, loads]);

  React.useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const changeMembers = (list: readonly Member[]) => setMembers({ kind: 'on', members: list });

  const finish = (result: PanelResult, message: string, next: string): string | null => {
    if (!result.ok) return result.error;
    setUnsaved(false);
    setData(result.data);
    setToast(message);
    goTo(next);
    return null;
  };

  const save: SaveEntry = async (input: EntryInput, images, next) =>
    finish(
      await saveAction(input, images),
      input.kind !== 'settings' && input.audience === 'friends'
        ? 'Kaydedildi. Onayladığın arkadaşların şimdi görebilir.'
        : 'Kaydedildi. Birkaç dakika içinde sitende görünür.',
      next
    );

  const removeEntry = (entry: AnyEntry) => async () =>
    finish(
      await deleteAction(entry.file),
      entry.audience === 'friends' ? 'Silindi. Arkadaşların artık göremez.' : 'Silindi. Birkaç dakika içinde sitenden kalkar.',
      HOME
    );

  const allShares = listShares(data);
  // A quote must not reveal what only friends see
  const runPhotoOperation: RunPhotoOperation = async (operation, message) => {
    const result = await photoAction(operation);
    if (!result.ok) return result.error;
    const deleted = operation.kind === 'delete' ? `ozel/foto/${operation.id}` : '';
    setUnsaved(false);
    setData((current) => ({
      ...current,
      photos: result.photos,
      comments: current.comments.filter(({ target }) => target !== deleted),
      likes: current.likes.filter(({ target }) => target !== deleted),
    }));
    setToast(message);
    goTo(HOME);
    return null;
  };

  const shares = allShares.filter(({ ref }) => !isPrivatePath(ref));
  const titleOf = (wanted: string) => {
    const share = allShares.find(({ ref }) => ref === wanted);
    if (!share) {
      const post = data.photos.posts.find(({ id }) => wanted === `ozel/foto/${id}`);
      return post ? post.caption.slice(0, 80) || 'Fotoğraf' : '';
    }
    return [share.title.slice(0, 80), wanted.includes('#') && share.detail].filter(Boolean).join(', ');
  };

  const editForm = (entry: AnyEntry) => {
    const shared = { onSave: save, onDelete: removeEntry(entry) };
    switch (entry.kind) {
      case 'shelf':
        return <ShelfForm key={key} initial={entry} back={entry.type === 'Dizi' ? openLink(entry) : HOME} {...shared} />;
      case 'note':
        return <NoteForm key={key} initial={entry} back={HOME} shares={shares.filter(({ ref }) => ref !== slugOf(entry))} {...shared} />;
      case 'video':
        return <VideoForm key={key} initial={entry} back={HOME} {...shared} />;
      case 'post':
        return <PostForm key={key} initial={entry} back={HOME} {...shared} />;
    }
  };

  const content = () => {
    if (screen === 'foto') {
      const isStory = data.photos.stories.some(({ id }) => id === target);
      const post = [...data.photos.posts, ...data.photos.stories].find(({ id }) => id === target);
      if (post) return <EditPhotoForm key={key} post={post} isStory={isStory} back={HOME} onRun={runPhotoOperation} />;
    }
    if (screen === 'yeni' && data.photos.isEnabled && (target === 'foto' || target === 'hikaye')) {
      return <NewPhotoForm key={key} kind={target === 'foto' ? 'photo' : 'story'} back={HOME} onRun={runPhotoOperation} />;
    }
    if (screen === 'yeni') {
      const shared = { back: HOME, onSave: save };
      const type = WORK_TYPES[target];
      if (type) {
        const work = emptyWork(type);
        const initial = extra === 'simdi' && type === 'Film' ? { ...work, status: 'İzleniyor' as const } : work;
        return <ShelfForm key={key} initial={initial} {...shared} />;
      }
      if (target === 'not') {
        const quote = { ref: extra, text: '', source: '', link: '' };
        const initial: NoteInput = { kind: 'note', file: null, audience: 'everyone', body: '', image: '', quote };
        return <NoteForm key={key} initial={initial} shares={shares} {...shared} />;
      }
      if (target === 'video') {
        return <VideoForm key={key} initial={{ kind: 'video', file: null, audience: 'everyone', title: '', link: '', body: '' }} {...shared} />;
      }
      if (target === 'yazi') {
        const initial: PostInput = { kind: 'post', file: null, audience: 'everyone', title: '', summary: '', image: '', body: '' };
        return <PostForm key={key} initial={initial} {...shared} />;
      }
    }
    if (screen === 'arkadaslar' && members.kind === 'on') {
      return <MembersScreen members={members.members} onChange={changeMembers} />;
    }
    if (screen === 'yorumlar' && members.kind === 'on') {
      const changeComments = (comments: PanelData['comments']) => setData((current) => ({ ...current, comments }));
      return <CommentsScreen key={loads} comments={data.comments} onChange={changeComments} titleOf={titleOf} />;
    }
    if (screen === 'begeniler' && members.kind === 'on') {
      const changeLikes = (likes: PanelData['likes']) => setData((current) => ({ ...current, likes }));
      return <LikesScreen key={loads} likes={data.likes} onChange={changeLikes} titleOf={titleOf} />;
    }
    if (screen === 'telefon') return <PhoneScreen pushKey={pushKey} back={HOME} />;
    if (screen === 'profil') return <ProfileForm key={key} initial={data.settings} back={HOME} onSave={save} />;
    if (screen === 'ayarlar') return <SettingsForm key={key} initial={data.settings} back={HOME} onSave={save} />;

    const entry = [...data.shelf, ...data.notes, ...data.videos, ...data.posts].find(({ file }) => file.path === target);
    if (entry && screen === 'duzenle') return editForm(entry);
    if (entry && screen === 'ac') {
      return entry.kind === 'shelf' && entry.type === 'Dizi' ? <SeriesScreen series={entry} /> : editForm(entry);
    }
    if (entry?.kind === 'shelf' && screen === 'bolum') {
      const index = extra === 'yeni' ? null : Number(extra);
      return <EpisodeForm key={key} series={entry} index={index} back={openLink(entry)} onSave={save} />;
    }
    return <HomeScreen data={data} members={members} onMembersChange={changeMembers} />;
  };

  return (
    <div className="panel">
      <FriendsContext.Provider value={members.kind === 'on'}>
        <div className="panel-main">{content()}</div>
      </FriendsContext.Provider>
      {members.kind === 'on' && TAB_SCREENS.includes(screen) && (
        <Tabs current={screen} newComments={newComments} newLikes={newLikes} requests={requests} />
      )}
      <div role="status">{toast && <div className="panel-toast">{toast}</div>}</div>
    </div>
  );
}
