import type { Metadata } from 'next';
import Link from 'next/link';
import { PageBand } from '@/components/common/page-band';
import { DeleteAccountForm, MemberLoginForm } from '@/components/members/member-forms';
import { Container } from '@/components/ui/container';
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

  return (
    <>
      <PageBand title={`Hoş geldin, ${member.name}`} />
      <Container className="py-9 sm:py-12">
        <p className="text-lg">Arkadaşlarıma özel paylaşımlarım burada görünecek. Henüz bir şey paylaşmadım.</p>
        <Account member={member} />
      </Container>
    </>
  );
}
