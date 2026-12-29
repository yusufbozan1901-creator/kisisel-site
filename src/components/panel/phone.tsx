'use client';

import * as React from 'react';
import { isApp, isIos, readPushState, testPush, turnOffPush, turnOnPush, useInstall, type PushState } from './push';

interface Device {
  readonly isApp: boolean;
  readonly isIos: boolean;
  readonly push: PushState;
}

const UNKNOWN: Device = { isApp: false, isIos: false, push: 'loading' };

function useDevice() {
  const [device, setDevice] = React.useState(UNKNOWN);
  const read = React.useCallback(
    () => readPushState().then((push) => setDevice({ isApp: isApp(), isIos: isIos(), push })),
    []
  );
  React.useEffect(() => void read(), [read]);
  return { device, read };
}

/** Shown on the start screen of the app until notifications are on. */
export function PushOffer({ href }: { readonly href: string }) {
  const { device } = useDevice();
  if (!device.isApp || device.push !== 'off') return null;
  return (
    <a href={href} className="panel-quote">
      <b className="panel-row-text">Yorum ve isteklerden haberin olsun</b>
      <span className="panel-link">Bildirimleri aç</span>
    </a>
  );
}

function InstallHelp({ isIos: isApple }: { readonly isIos: boolean }) {
  const install = useInstall();
  if (install) {
    return (
      <button type="button" className="panel-primary" onClick={install}>
        Uygulamayı kur
      </button>
    );
  }
  return (
    <ol className="panel-steps">
      {isApple ? (
        <>
          <li>Bu sayfayı Safari’de aç.</li>
          <li>Paylaş düğmesine bas (kareden çıkan ok).</li>
          <li>Ana Ekrana Ekle’yi seç, sonra Ekle’ye bas.</li>
          <li>Yeni simgeden aç, şifreni bir kez daha gir.</li>
        </>
      ) : (
        <>
          <li>Bu sayfayı telefonunda Chrome ile aç.</li>
          <li>Sağ üstteki üç noktaya bas.</li>
          <li>Ana ekrana ekle ya da Uygulamayı yükle’yi seç.</li>
          <li>Yeni simgeden aç.</li>
        </>
      )}
    </ol>
  );
}

const PUSH_TEXT: Record<PushState, string> = {
  loading: '',
  unsupported: 'Bu tarayıcı bildirim gösteremiyor.',
  'needs-app': 'iPhone bildirimleri ancak uygulama kurulunca açar. Önce yukarıdaki adımları yap.',
  blocked: 'Bildirimlere izin verilmemiş. Telefonunun ayarlarından Panel için bildirimleri aç, sonra buraya dön.',
  off: 'Biri yorum yazınca, bir paylaşımını beğenince ya da arkadaşlık isteği gönderince telefonuna haber gelir.',
  on: 'Açık. Yorum, beğeni ve arkadaşlık isteği gelince haberin olur.',
};

interface PhoneScreenProps {
  /** Empty when the site cannot send notifications */
  readonly pushKey: string;
  readonly back: string;
}

export function PhoneScreen({ pushKey, back }: PhoneScreenProps) {
  const { device, read } = useDevice();
  const [message, setMessage] = React.useState({ text: '', isError: false });
  const [isBusy, setBusy] = React.useState(false);

  const run = async (work: () => Promise<string>, done: string) => {
    setBusy(true);
    setMessage({ text: '', isError: false });
    const error = await work();
    setMessage({ text: error || done, isError: error !== '' });
    await read();
    setBusy(false);
  };

  return (
    <>
      <a href={back} className="panel-link">
        ← Geri
      </a>
      <h1>Telefonun</h1>
      <h2>Uygulama</h2>
      {device.isApp ? (
        <p>Kurulu. Paneli uygulamadan kullanıyorsun.</p>
      ) : (
        <>
          <p className="panel-hint">Panel telefonunda kendi simgesiyle, tam ekran açılır.</p>
          <InstallHelp isIos={device.isIos} />
        </>
      )}
      <h2>Bildirimler</h2>
      {pushKey ? <p>{PUSH_TEXT[device.push]}</p> : <p>Bildirimler şu an hazırlanamadı. Biraz sonra yeniden dene.</p>}
      {pushKey && device.push === 'off' && (
        <button
          type="button"
          className="panel-primary"
          disabled={isBusy}
          onClick={() => run(() => turnOnPush(pushKey), 'Bildirimler açıldı.')}
        >
          {isBusy ? 'Açılıyor...' : 'Bildirimleri aç'}
        </button>
      )}
      {pushKey && device.push === 'on' && (
        <div className="panel-meta panel-now">
          <button type="button" className="panel-button" disabled={isBusy} onClick={() => run(testPush, 'Gönderildi. Birkaç saniye içinde görünür.')}>
            Deneme bildirimi gönder
          </button>
          <button type="button" className="panel-link" disabled={isBusy} onClick={() => run(turnOffPush, 'Bildirimler kapatıldı.')}>
            Bildirimleri kapat
          </button>
        </div>
      )}
      <p role="status" className={message.isError ? 'panel-error' : 'panel-hint'}>
        {message.text}
      </p>
    </>
  );
}
