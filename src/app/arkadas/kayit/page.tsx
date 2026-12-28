import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PageBand } from '@/components/common/page-band';
import { RegisterForm } from '@/components/members/member-forms';
import { Container } from '@/components/ui/container';
import { isMembersEnabled } from '@/lib/members/db';
import { getCurrentMember } from '@/lib/members/session';

export const metadata: Metadata = {
  title: 'Arkadaş isteği',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function RegisterPage() {
  if (!isMembersEnabled() || (await getCurrentMember())) redirect('/arkadas');

  return (
    <>
      <PageBand title="Arkadaş isteği" text="İsteğini onayladığımda özel paylaşımlarımı görebilirsin." />
      <Container className="py-9 sm:py-12">
        <RegisterForm />
        <p className="mt-7 max-w-md text-[0.9375rem] text-muted-foreground">
          Burada yazdıkların yalnızca seni tanıyıp onaylamam için saklanır. Yorum yazarsan adını ve yorumunu
          onayladığım diğer arkadaşlarım da görür. Neleri beğendiğini yalnızca ben görürüm. Şifreni ben de göremem.
          Hesabını istediğin zaman kendin silebilirsin.
        </p>
        <p className="mt-4">
          Hesabın var mı?{' '}
          <Link href="/arkadas" className="font-semibold underline underline-offset-4">
            Giriş yap
          </Link>
        </p>
      </Container>
    </>
  );
}
