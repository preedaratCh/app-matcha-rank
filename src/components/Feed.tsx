'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { fetchFeed, fetchRankings, fetchStats, type FeedQuery } from '@/lib/data';
import { f1, placeHref } from '@/lib/format';
import type { FeedReview, PlaceRanking, ProfileStats } from '@/lib/types';
import { useApp } from './app';
import { useT } from './i18n';
import { InviteButton } from './Invite';
import { PostCard } from './PostCard';
import { Avatar, CountUp, Cup, Icon, Page, SkPosts, Star, Visual, bgOf, hueVars, tintOf } from './ui';

const FILTERS: FeedQuery['filter'][] = ['all', 'follow', 'cafe', 'powder', 'mine'];

export function Feed() {
  const { me, ready, following, likes, version, compose, toast } = useApp();
  const { t } = useT();
  const router = useRouter();
  const params = useSearchParams();
  const tag = params.get('tag');
  const [filter, setFilter] = useState<FeedQuery['filter']>('all');
  const [sort, setSort] = useState<FeedQuery['sort']>('new');
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [rows, setRows] = useState<{ r: FeedReview; likeBase: number }[] | null>(null);
  const [latest, setLatest] = useState<FeedReview[]>([]);
  const [hot, setHot] = useState<PlaceRanking[]>([]);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const followingKey = [...following].sort().join(',');

  useEffect(() => {
    const id = setTimeout(() => setTerm(q), 300);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    if (!ready) return;
    let live = true;
    fetchFeed({ filter, sort, q: term, tag })
      .then((rs) => live && setRows(rs.map((r) => ({ r, likeBase: r.like_count - (likes.has(r.id) ? 1 : 0) }))))
      .catch(() => {
        if (live) {
          setRows([]);
          toast(t.feed.loadFailed);
        }
      });
    return () => {
      live = false;
    };
    // Likes are read at fetch time only; the card adds the viewer's like itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, filter, sort, term, tag, me?.id, followingKey, version]);

  useEffect(() => {
    let live = true;
    fetchFeed({ filter: 'all', sort: 'new', q: '', tag: null }, 60).then((rs) => live && setLatest(rs)).catch(() => {});
    fetchRankings('all').then((rs) => live && setHot(rs.slice(0, 5))).catch(() => {});
    return () => {
      live = false;
    };
  }, [version]);

  useEffect(() => {
    if (me) fetchStats(me.id).then(setStats).catch(() => {});
  }, [me, version]);

  // Stories: each other person's newest cup, people you follow first.
  const stories = useMemo(() => {
    const seen = new Map<string, FeedReview>();
    for (const r of latest) if (r.user_id !== me?.id && !seen.has(r.user_id)) seen.set(r.user_id, r);
    return [...seen.values()].sort((a, b) => Number(following.has(b.user_id)) - Number(following.has(a.user_id)));
  }, [latest, me?.id, following]);

  const popularTags = useMemo(() => {
    const c = new Map<string, number>();
    for (const r of latest) for (const tg of r.tags) c.set(tg, (c.get(tg) ?? 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [latest]);

  const setTag = (tg: string | null) => router.push(tg ? `/?tag=${encodeURIComponent(tg)}` : '/', { scroll: true });
  const hour = new Date().getHours();
  const greet = t.feed.greet(hour);

  return (
    <Page className="cols">
      <div>
        <div className="hello">
          <div>
            <h1>
              {greet}
              {me ? `, ${me.display_name}` : ''}
            </h1>
            <p>{t.feed.sub}</p>
          </div>
        </div>
        {hot[0] && !tag && <Spotlight g={hot[0]} />}
        <div className="stories">
          <button className="sto" type="button" onClick={() => compose()}>
            <span className="ring seen">
              <span className="add">
                <Icon name="plus" />
              </span>
            </span>
            <em>{t.feed.newReview}</em>
          </button>
          {stories.map((r) => (
            <Link key={r.user_id} className="sto" href={`/u/${r.handle}`}>
              <span className={`ring ${following.has(r.user_id) ? '' : 'seen'}`}>
                <span style={{ background: bgOf(r.drink) }}>
                  <Visual r={r} />
                </span>
              </span>
              <em>{r.handle}</em>
            </Link>
          ))}
        </div>
        <div className="tools">
          <label className="search">
            <Icon name="search" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.feed.search} aria-label={t.feed.search} />
          </label>
          <select className="chip" value={sort} onChange={(e) => setSort(e.target.value as FeedQuery['sort'])} aria-label={t.feed.sortBy}>
            <option value="new">{t.feed.sort.new}</option>
            <option value="top">{t.feed.sort.top}</option>
            <option value="hot">{t.feed.sort.hot}</option>
          </select>
        </div>
        <div className="chips">
          {tag && (
            <button type="button" className="chip on" onClick={() => setTag(null)}>
              #{tag}
              <Icon name="x" />
            </button>
          )}
          {FILTERS.filter((k) => me || (k !== 'mine' && k !== 'follow')).map((k) => (
            <button key={k} type="button" className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>
              {t.feed.filter[k]}
            </button>
          ))}
        </div>
        <div className="feed">
          {rows === null && <SkPosts />}
          {rows?.length === 0 && (
            <div className="empty rise">
              <b>{filter === 'follow' ? t.feed.emptyFollow : filter === 'mine' ? t.feed.emptyMine : t.feed.emptyAll}</b>
              <span>{t.feed.emptyHint}</span>
              <button className="btn pri" type="button" onClick={() => compose()}>
                <Icon name="plus" />
                {t.common.writeReview}
              </button>
            </div>
          )}
          {rows?.map(({ r, likeBase }, i) => (
            <PostCard key={r.id} r={r} likeBase={likeBase} onTag={setTag} i={i} />
          ))}
        </div>
      </div>
      <aside>
        {me && (
          <div className="box mecard" style={hueVars(me.hue)}>
            <div className="cover" />
            <div className="inner">
              <Avatar name={me.display_name} hue={me.hue} size={56} />
              <Link className="me" href={`/u/${me.handle}`}>
                <b>{me.display_name}</b>
                <span>@{me.handle}{me.bio ? ` · ${me.bio}` : ''}</span>
              </Link>
              <div className="stats">
                <div>
                  <b>{stats?.review_count ?? '–'}</b>
                  <span>{t.stats.reviews}</span>
                </div>
                <div>
                  <b>{stats?.follower_count ?? '–'}</b>
                  <span>{t.stats.followers}</span>
                </div>
                <div>
                  <b>{stats?.like_count ?? '–'}</b>
                  <span>{t.stats.likes}</span>
                </div>
              </div>
              <Link className="btn pri" href="/lists">
                <Icon name="list" />
                {t.feed.arrange}
              </Link>
              <InviteButton className="btn ghost" />
            </div>
          </div>
        )}
        <div className="box">
          <h3>
            <Icon name="flame" />
            {t.feed.trending}
          </h3>
          <div className="hot">
            {hot.map((g, i) => (
              <Link key={g.name + g.kind} href={placeHref(g.kind, g.name)}>
                <em>{i + 1}</em>
                <span className="cv" style={{ background: bgOf(g.drink) }}>
                  <Cup drink={g.drink} color={g.color} />
                </span>
                <b>{g.name}</b>
                <span className="v">{f1(g.score)}</span>
              </Link>
            ))}
          </div>
        </div>
        {popularTags.length > 0 && (
          <div className="box">
            <h3>
              <Icon name="sparkle" />
              {t.feed.popularTags}
            </h3>
            <div className="tags">
              {popularTags.map(([tg, n]) => (
                <button key={tg} type="button" className="tag" onClick={() => setTag(tg)}>
                  #{tg} <span className="sub">{n}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>
    </Page>
  );
}

/** The cup at the top of the ranking, shown big above the feed. */
function Spotlight({ g }: { g: PlaceRanking }) {
  const { t } = useT();
  return (
    <Link className="spot" href={placeHref(g.kind, g.name)} style={tintOf(g.drink)}>
      <div>
        <span className="eyebrow">
          <Icon name="trophy" />
          {t.feed.spotlight}
        </span>
        <h2>{g.name}</h2>
        <p>
          {g.kind === 'powder' ? t.common.homeBrew : t.common.cafe} · {t.feed.fromReviews(g.review_count)}
        </p>
        <div className="score">
          <Star />
          <b>
            <CountUp value={g.score} decimals={1} />
          </b>
          <small>/5</small>
        </div>
        <span className="go">
          {t.feed.seePlace}
          <Icon name="arrow" />
        </span>
      </div>
      <div className="art live" aria-hidden>
        <Cup drink={g.drink} color={g.color} />
        <span className="crown" />
      </div>
    </Link>
  );
}
