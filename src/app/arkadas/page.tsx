import type { Metadata } from 'next';
import Link from 'next/link';
import { RememberFriend } from '@/components/comments/friend';
import { PageBand } from '@/components/common/page-band';
import { DeleteAccountForm, MemberLoginForm } from '@/components/members/member-forms';
import { ImageLightbox } from '@/components/mdx/image-lightbox';
import { StreamList } from '@/components/stream/stream-list';
import { Container } from '@/components/ui/container';
import { getFriendStream } from '@/lib/friends/content';
import { isMembersEnabled } from '@/lib/members/db';
import type { Member } from '@/lib/members/members';
import { getCurrentMember } from '@/lib/members/session';
import { memberLogoutAction } from './actions';

export const metadata: Metadata = {
  title: 'Arkadaşlar',
  robots: { index: false, follow: false },
};

// Always made for the visitor asking, never stored
export const dynamic = 'force-dynamic';

function Account({ member }: { readonly member: Member }) {
  return (
    <section className="mt-12 max-w-[640px] border-t border-border pt-6">
      <h2 className="font-semibold">Hesabın</h2>
      <p className="text-muted-foreground">Kullanıcı adın: {member.username}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-6">
        <form action={memberLogoutAction}>
          <button type="submit" className="min-h-11 underline-offset-4 hover:underline">
            Çıkış yap
          </button>
        </form>
        <DeleteAccountForm />
      </div>
    </section>
  );
}

export default async function FriendsPage({ searchParams }: { readonly searchParams: Promise<{ sifre?: string }> }) {
  if (!isMembersEnabled()) {
    return <PageBand title="Arkadaşlar" text="Arkadaş girişi henüz açılmadı." />;
  }

  const member = await getCurrentMember();

  if (!member) {
    const { sifre } = await searchParams;
    return (
      <>
        <PageBand title="Arkadaşlar" text="Yalnızca onayladığım arkadaşlarımın gördüğü alan." />
        <RememberFriend isFriend={false} />
        <Container className="py-9 sm:py-12">
          {sifre === 'yenilendi' && <p className="mb-6 font-medium">Şifren yenilendi. Şimdi yeni şifrenle girebilirsin.</p>}
          <MemberLoginForm />
          <p className="mt-7">
            Hesabın yok mu?{' '}
            <Link href="/arkadas/kayit" className="font-semibold underline underline-offset-4">
              İstek gönder
            </Link>
          </p>
          <p className="mt-2 text-muted-foreground">Şifreni unuttuysan bana haber ver, sana yeni şifre bağlantısı gönderirim.</p>
        </Container>
      </>
    );
  }

  if (member.status !== 'approved') {
    return (
      <>
        <PageBand title="İsteğin bana ulaştı" text={`Teşekkürler ${member.name}. Onayladığımda bu sayfa sana açılacak.`} />
        <Container className="pb-12">
          <Account member={member} />
        </Container>
      </>
    );
  }

  const stream = await getFriendStream();

  return (
    <>
      <PageBand title={`Hoş geldin, ${member.name}`} text="Burada yalnızca arkadaşlarımla paylaştıklarım var. Akış'taki ve Raf'taki paylaşımlarıma da yorum yazabilirsin." />
      <RememberFriend isFriend />
      <ImageLightbox />
      <Container className="pb-12 pt-5">
        <div className="max-w-[640px]">
          {stream.length > 0 ? (
            <StreamList entries={stream} isPrivate />
          ) : (
            <p className="py-4 text-lg">Arkadaşlarıma özel paylaşımlarım burada görünecek. Henüz bir şey paylaşmadım.</p>
          )}
        </div>
        <Account member={member} />
      </Container>
    </>
  );
}
