'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { SCORE_KEYS } from '@/lib/constants';
import { fetchPlace } from '@/lib/data';
import { f1, hostOf, photoUrl, placeHref, safeLink, siteUrl } from '@/lib/format';
import { shareOrCopy } from '@/lib/shareLink';
import type { PlaceDetail } from '@/lib/types';
import { useApp } from './app';
import { useT } from './i18n';
import { PostCard } from './PostCard';
import { CountUp, Cup, Icon, Star, tintOf } from './ui';

/** A café or powder: what everyone's reviews add up to, then the reviews themselves. */
export function PlaceView({ initial }: { initial: PlaceDetail }) {
  const { likes, version, compose, toast } = useApp();
  const { t } = useT();
  const router = useRouter();
  // Like counts without the viewer's own like, taken when the reviews load; the card adds it back.
  const withBases = (place: PlaceDetail) => ({ p: place, base: new Map(place.reviews.map((r) => [r.id, r.like_count - (likes.has(r.id) ? 1 : 0)])) });
  const [{ p, base }, setData] = useState(() => withBases(initial));
  const seen = useRef(version);

  // Fetch again after a review is posted or deleted anywhere in the app.
  useEffect(() => {
    if (version === seen.current) return;
    seen.current = version;
    let live = true;
    fetchPlace(initial.kind, initial.name)
      .then((next) => live && setData(withBases(next)))
      .catch(() => {});
    return () => {
      live = false;
    };
    // Likes are read at fetch time only, as in the feed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, initial.kind, initial.name]);

  const powder = p.kind === 'powder';
  const lk = safeLink(p.link);
  const photo = photoUrl(p.photo_id);
  const keys = [...SCORE_KEYS, ...(p.scores.vibe != null ? (['vibe'] as const) : [])];

  async function share() {
    const done = await shareOrCopy(t.place.shareText(p.name), siteUrl() + placeHref(p.kind, p.name));
    if (done === 'copied') toast(t.share.copied);
    if (done === 'failed') toast(t.share.copyFailed);
  }

  return (
    <>
      <section className="spot plh" style={tintOf(p.drink)}>
        <div>
          <span className="eyebrow">
            {p.rank ? <Icon name="trophy" /> : null}
            {p.rank ? t.place.rank(p.rank) : powder ? t.common.homeBrew : t.common.cafe}
          </span>
          <h1>{p.name}</h1>
          <p>
            {p.rank ? `${powder ? t.common.homeBrew : t.common.cafe} · ` : ''}
            {t.feed.fromReviews(p.review_count)}
            {p.price ? ` · ${t.place.avgPrice(p.price)}` : ''}
          </p>
          <div className="score">
            <Star />
            <b>
              <CountUp value={p.score} decimals={1} />
            </b>
            <small>/5</small>
          </div>
          <div className="plact">
            <button className="go" type="button" onClick={() => compose({ kind: p.kind, name: p.name })}>
              <Icon name="plus" />
              {powder ? t.place.reviewPowder : t.place.reviewCafe}
            </button>
            <button className="gl" type="button" onClick={share}>
              <Icon name="share" />
              {t.place.share}
            </button>
            {lk && (
              <a className="gl" href={lk} target="_blank" rel="noopener noreferrer">
                <Icon name="link" />
                {hostOf(lk)}
              </a>
            )}
          </div>
        </div>
        <div className="art live" aria-hidden>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="ph" src={photo} alt="" />
          ) : (
            <Cup drink={p.drink} color={p.color} />
          )}
          {p.rank === 1 && <span className="crown" />}
        </div>
      </section>

      <div className="plgrid">
        <div className="plside">
          <h2>
            <Icon name="sparkle" />
            {t.place.scores}
          </h2>
          <div className="bars">
            {keys.map((k) => {
              const v = Number(k === 'vibe' ? p.scores.vibe : p.scores[k]);
              return (
                <div key={k} className={k === 'vibe' ? 'vb' : ''}>
                  <span>{t.scores[k]}</span>
                  <i style={{ ['--w' as string]: `${v * 20}%` }} />
                  <b>{f1(v)}</b>
                </div>
              );
            })}
          </div>
          {p.menus.length > 0 && (
            <>
              <h2>
                <Icon name="list" />
                {powder ? t.place.ordersPowder : t.place.ordersCafe}
              </h2>
              <ul className="menus">
                {p.menus.map((m) => (
                  <li key={(m.menu ?? '') + m.drink}>
                    <span>{m.menu || t.drinks[m.drink]}</span>
                    <b>×{m.n}</b>
                  </li>
                ))}
              </ul>
            </>
          )}
          {p.tags.length > 0 && (
            <>
              <h2>
                <Icon name="comment" />
                {t.place.tags}
              </h2>
              <div className="tags">
                {p.tags.map((g) => (
                  <Link key={g.tag} className="tag" href={`/?tag=${encodeURIComponent(g.tag)}`}>
                    #{g.tag} <span className="sub">{g.n}</span>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
        <div>
          <h2>
            <Icon name="grid" />
            {t.place.reviews(p.review_count)}
          </h2>
          <div className="feed">
            {p.reviews.map((r, i) => (
              <PostCard key={r.id} r={r} likeBase={base.get(r.id) ?? r.like_count} onTag={(tg) => router.push(`/?tag=${encodeURIComponent(tg)}`)} i={i} />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
