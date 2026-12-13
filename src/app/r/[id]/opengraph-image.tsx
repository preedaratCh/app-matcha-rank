import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { DRINK_BG } from '@/lib/constants';
import { cupDataUrl } from '@/lib/cup';
import { f1, greenFor } from '@/lib/format';
import { DICTS } from '@/lib/i18n';
import { getPublicReview } from '@/lib/server';
import { getPhoto } from '@/server/reviews';

export const alt = 'A matcha review on Matcha Rank';

// Link previews are fetched by apps without the visitor's cookie, so they use the default language.
const t = DICTS.en;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// TTF copies of the fontsource WOFF files (satori ignored the WOFFs). OFL licensed.
const font = (file: string) => readFile(join(process.cwd(), 'src/assets/og-fonts', file));

/** Link preview for a shared review: the cup or photo on the left, name and score on the right. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [r, wordmark, maliThai, maliLatin, plexThai, plexLatin] = await Promise.all([
    getPublicReview(id),
    readFile(join(process.cwd(), 'public/brand/wordmark.png'), 'base64'),
    font('mali-thai-700.ttf'),
    font('mali-latin-700.ttf'),
    font('plex-thai-500.ttf'),
    font('plex-latin-500.ttf'),
  ]);
  const fonts = [
    { name: 'Mali', data: maliThai, weight: 700 as const, style: 'normal' as const },
    { name: 'MaliLatin', data: maliLatin, weight: 700 as const, style: 'normal' as const },
    { name: 'Plex', data: plexThai, weight: 500 as const, style: 'normal' as const },
    { name: 'PlexLatin', data: plexLatin, weight: 500 as const, style: 'normal' as const },
  ];

  const bg = r ? DRINK_BG[r.drink] : '#e3ead0';
  const photo = r?.photo_id ? await getPhoto(r.photo_id) : null;
  const pic = photo ? `data:image/jpeg;base64,${photo.toString('base64')}` : r ? cupDataUrl(r.drink, greenFor(r.color)) : cupDataUrl('latte');
  const isPhoto = !!photo;

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#f6f1e4', padding: 48, gap: 48, fontFamily: 'PlexLatin, Plex', fontWeight: 500, color: '#2e2a20' }}>
        <div style={{ width: 534, height: 534, borderRadius: 44, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative' }}>
          <img alt="" src={pic} width={isPhoto ? 534 : 430} height={isPhoto ? 534 : 430} style={{ objectFit: 'cover' }} />
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <img alt="" src={`data:image/png;base64,${wordmark}`} width={344} height={64} />
          {r ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontFamily: 'MaliLatin, Mali', fontWeight: 700, fontSize: 60, lineHeight: 1.1 }}>{r.name}</div>
              <div style={{ fontSize: 30, color: '#756d5c' }}>{r.menu || t.drinks[r.drink]}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 12 }}>
                <span style={{ fontFamily: 'MaliLatin, Mali', fontWeight: 700, fontSize: 110, color: '#5d7b2f', lineHeight: 1 }}>{f1(r.score)}</span>
                <span style={{ fontSize: 34, color: '#756d5c' }}>/ 5</span>
              </div>
            </div>
          ) : (
            <div style={{ fontFamily: 'MaliLatin, Mali', fontWeight: 700, fontSize: 60 }}>Matcha reviews</div>
          )}
          <div style={{ display: 'flex', background: '#5d7b2f', color: '#fffdf7', borderRadius: 40, padding: '16px 28px', fontSize: 28 }}>
            {r ? t.card.by(r.handle) : 'Rank your matcha'}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
