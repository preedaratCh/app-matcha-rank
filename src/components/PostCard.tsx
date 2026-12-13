'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { TIER_COLOR } from '@/lib/constants';
import { f1, hostOf, metaLine, placeHref, safeLink } from '@/lib/format';
import { ago } from '@/lib/i18n';
import type { FeedReview } from '@/lib/types';
import { useApp } from './app';
import { useT } from './i18n';
import { Avatar, Icon, Star, Visual, bgOf, stagger, tintOf } from './ui';

const BIG_HEART = (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d="M12 21s-8-5-8-11.5A4.5 4.5 0 0 1 12 6.6a4.5 4.5 0 0 1 8 2.9C20 16 12 21 12 21z" />
  </svg>
);

/** One review in the feed. `likeBase` is the like count without the viewer's own like. */
export function PostCard({ r, likeBase, onTag, i = 0 }: { r: FeedReview; likeBase: number; onTag: (t: string) => void; /** Place in the list, for the staggered entrance. */ i?: number }) {
  const { me, likes, following, toggleLike, toggleFollow, openReview, share } = useApp();
  const { t } = useT();
  const [burst, setBurst] = useState(0);
  const lastTap = useRef(0);
  const pic = useRef<HTMLDivElement>(null);
  const open = (comments = false) => openReview(r.id, comments, { review: r, el: pic.current });
  const liked = likes.has(r.id);
  const lk = safeLink(r.link);
  const mine = me?.id === r.user_id;

  // Double-tap (or double-click) the picture to like, as on Instagram.
  function onPicTap() {
    const now = Date.now();
    if (now - lastTap.current < 320) {
      lastTap.current = 0;
      toggleLike(r, true);
      setBurst((b) => b + 1);
    } else lastTap.current = now;
  }

  return (
    <article className="post rise" style={{ ...stagger(i), ...tintOf(r.drink) }}>
      <div className="ph">
        <Link className="who" href={`/u/${r.handle}`}>
          <Avatar name={r.display_name} hue={r.hue} />
          <span>
            <b>{r.display_name}</b>
            <small>
              @{r.handle} · {ago(t, r.created_at)}
            </small>
          </span>
        </Link>
        {!mine && !following.has(r.user_id) && (
          <button className="fol" type="button" onClick={() => toggleFollow(r.user_id)}>
            {t.common.follow}
          </button>
        )}
        <span className="kind">{r.kind === 'powder' ? t.common.homeBrew : t.common.cafe}</span>
      </div>
      <div ref={pic} className="pic live" style={{ background: bgOf(r.drink) }} onPointerUp={onPicTap}>
        <Visual r={r} />
        <span className="stk">
          <Star />
          <b>{f1(r.score)}</b>
          <small>/5</small>
        </span>
        {r.tier && (
          <span className="tb" style={{ background: TIER_COLOR[r.tier] }} title={t.post.tierBy(r.handle, r.tier)}>
            {r.tier}
          </span>
        )}
        {burst > 0 && (
          <div className="burst" key={burst}>
            {BIG_HEART}
          </div>
        )}
      </div>
      <div className="pb">
        <div className="acts">
          <button type="button" className={liked ? 'liked' : ''} aria-pressed={liked} aria-label={t.common.like} onClick={() => toggleLike(r)}>
            <Icon name="heart" />
            {likeBase + (liked ? 1 : 0)}
          </button>
          <button type="button" aria-label={t.common.comments} onClick={() => open(true)}>
            <Icon name="comment" />
            {r.comment_count}
          </button>
          <button type="button" className="sh" onClick={() => share({ type: 'review', review: r })}>
            <Icon name="share" />
            {t.common.share}
          </button>
        </div>
        <h3>
          <Link className="plink" href={placeHref(r.kind, r.name)}>
            {r.name}
          </Link>
        </h3>
        <p className="meta">{metaLine(t, r)}</p>
        {r.tags.length > 0 && (
          <div className="tags">
            {r.tags.map((tg) => (
              <button key={tg} type="button" className="tag" onClick={() => onTag(tg)}>
                #{tg}
              </button>
            ))}
          </div>
        )}
        {r.body && <p className="tx">{r.body}</p>}
        {lk && (
          <a className="lk" href={lk} target="_blank" rel="noopener noreferrer">
            <Icon name="link" />
            <span>{hostOf(lk)}</span>
          </a>
        )}
        <button className="more" type="button" onClick={() => open()}>
          {t.post.details(r.comment_count)}
          <Icon name="arrow" />
        </button>
      </div>
    </article>
  );
}
