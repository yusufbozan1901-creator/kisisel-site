import type { Metadata } from 'next';
import { PageBand } from '@/components/common/page-band';
import { NewPasswordForm } from '@/components/members/member-forms';
import { Container } from '@/components/ui/container';

export const metadata: Metadata = {
  title: 'Yeni şifre',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function NewPasswordPage() {
  return (
    <>
      <PageBand title="Yeni şifre" />
      <Container className="py-9 sm:py-12">
        <NewPasswordForm />
      </Container>
    </>
  );
}
