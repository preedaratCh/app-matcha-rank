import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { DRINK_BG } from '@/lib/constants';
import { cupDataUrl } from '@/lib/cup';
import { decodeParam, f1, greenFor } from '@/lib/format';
import { DICTS } from '@/lib/i18n';
import { getPublicPlace } from '@/lib/server';
import { getPhoto } from '@/server/reviews';

export const alt = 'Matcha scores and reviews on Matcha Rank';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Link previews are fetched by apps without the visitor's cookie, so they use the default language.
const t = DICTS.en;

// TTF copies of the fontsource WOFF files (satori ignored the WOFFs). OFL licensed.
const font = (file: string) => readFile(join(process.cwd(), 'src/assets/og-fonts', file));

/** Link preview for a café or powder: its picture on the left, name, rank and average score on the right. */
export default async function Image({ params }: { params: Promise<{ kind: string; name: string }> }) {
  const { kind, name } = await params;
  const [p, wordmark, maliThai, maliLatin, plexThai, plexLatin] = await Promise.all([
    getPublicPlace(kind, decodeParam(name)),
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

  const photo = p?.photo_id ? await getPhoto(p.photo_id) : null;
  const pic = photo ? `data:image/jpeg;base64,${photo.toString('base64')}` : cupDataUrl(p?.drink ?? 'latte', p ? greenFor(p.color) : undefined);
  const nameSize = fitName(p?.name ?? '');
  const facts = p ? [p.kind === 'powder' ? t.common.homeBrew : t.common.cafe, t.common.nReviews(p.review_count), p.price ? t.place.avgPrice(p.price) : ''].filter(Boolean).join(' · ') : '';

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#f6f1e4', padding: 48, gap: 48, fontFamily: 'PlexLatin, Plex', fontWeight: 500, color: '#2e2a20' }}>
        <div style={{ width: 534, height: 534, borderRadius: 44, background: p ? DRINK_BG[p.drink] : '#e3ead0', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          <img alt="" src={pic} width={photo ? 534 : 430} height={photo ? 534 : 430} style={{ objectFit: 'cover' }} />
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <img alt="" src={`data:image/png;base64,${wordmark}`} width={344} height={64} />
          {p ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {p.rank && (
                <div style={{ display: 'flex' }}>
                  <div style={{ background: '#f6dc8c', color: '#4a3a0c', borderRadius: 30, padding: '6px 18px', fontSize: 24 }}>{t.place.rank(p.rank)}</div>
                </div>
              )}
              <div style={{ fontFamily: 'MaliLatin, Mali', fontWeight: 700, fontSize: nameSize, lineHeight: 1.15, maxHeight: nameSize * 2.4, overflow: 'hidden' }}>{p.name}</div>
              <div style={{ fontSize: 28, color: '#756d5c' }}>{facts}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 6 }}>
                <span style={{ fontFamily: 'MaliLatin, Mali', fontWeight: 700, fontSize: 104, color: '#5d7b2f', lineHeight: 1 }}>{f1(p.score)}</span>
                <span style={{ fontSize: 34, color: '#756d5c' }}>/ 5</span>
              </div>
            </div>
          ) : (
            <div style={{ fontFamily: 'MaliLatin, Mali', fontWeight: 700, fontSize: 60 }}>Matcha reviews</div>
          )}
          <div style={{ display: 'flex', background: '#5d7b2f', color: '#fffdf7', borderRadius: 40, padding: '16px 28px', fontSize: 28 }}>
            {p ? t.place.readAll(p.review_count) : 'Rank your matcha'}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}

/**
 * Font size for the name. Names with spaces wrap onto a second line; Thai names often have none,
 * so they shrink to fit one line instead of being cut off. Thai vowel and tone marks take no width.
 */
function fitName(name: string) {
  const letters = [...name.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '')].length;
  if (/\s/.test(name.trim())) return letters > 20 ? 46 : 60;
  return Math.max(30, Math.min(60, Math.floor(500 / (letters * 0.66))));
}
