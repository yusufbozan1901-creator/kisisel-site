import { ImageResponse } from 'next/og';
import { getPostBySlug } from '@/lib/posts';

export const runtime = 'nodejs';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  const title = post?.title || 'Yusuf Bozan';
  const description = post?.description || 'Kişisel Düşünceler ve Notlar';

  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '70px 80px',
          backgroundColor: '#b6231b',
          color: '#fafafa',
          fontFamily: 'sans-serif',
          border: '0 solid #b6231b',
        }}
      >
        {/* Üst Bar: YB Monogramı ve Site Adresi */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                backgroundColor: '#ffffff',
                color: '#b6231b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
                fontWeight: 900,
                letterSpacing: '-0.05em',
              }}
            >
              YB
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '20px', fontWeight: 700, color: '#ffffff' }}>
                Yusuf Bozan
              </span>
              <span style={{ fontSize: '14px', color: '#ffffff', fontFamily: 'monospace' }}>
                yusufbozan.com.tr
              </span>
            </div>
          </div>

          <div
            style={{
              padding: '8px 16px',
              borderRadius: '9999px',
              border: '1px solid #ffffff80',
              backgroundColor: '#b6231b',
              fontSize: '14px',
              color: '#ffffff',
            }}
          >
            Makale & Not
          </div>
        </div>

        {/* Orta Alan: Başlık ve Açıklama */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '1000px' }}>
          <div
            style={{
              fontSize: title.length > 50 ? '48px' : '58px',
              fontWeight: 800,
              lineHeight: 1.15,
              color: '#ffffff',
              letterSpacing: '-0.03em',
            }}
          >
            {title}
          </div>
          {description && (
            <div
              style={{
                fontSize: '24px',
                lineHeight: 1.45,
                color: '#ffffff',
                maxHeight: '100px',
                overflow: 'hidden',
              }}
            >
              {description}
            </div>
          )}
        </div>

        {/* Alt Bar: İmza */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid #ffffff80',
            paddingTop: '28px',
          }}
        >
          <span style={{ fontSize: '18px', color: '#ffffff', fontWeight: 500 }}>
            Yusuf Bozan | yusufbozan.com.tr
          </span>
          <span style={{ fontSize: '16px', color: '#ffffff', fontFamily: 'monospace' }}>
            Kişisel Not Defteri
          </span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}

