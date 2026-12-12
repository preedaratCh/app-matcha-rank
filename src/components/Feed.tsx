'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { fetchFeed, fetchRankings, fetchStats, type FeedQuery } from '@/lib/data';
import { f1 } from '@/lib/format';
import type { FeedReview, PlaceRanking, ProfileStats } from '@/lib/types';
import { useApp } from './app';
import { PostCard } from './PostCard';
import { Avatar, Cup, Icon, Visual, bgOf } from './ui';

const FILTERS: [FeedQuery['filter'], string][] = [
  ['all', 'ทั้งหมด'],
  ['follow', 'กำลังติดตาม'],
  ['cafe', 'ร้าน / เมนู'],
  ['powder', 'ผงชงเอง'],
  ['mine', 'ของฉัน'],
];

export function Feed() {
  const { me, ready, following, likes, version, compose, toast } = useApp();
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
    const t = setTimeout(() => setTerm(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    if (!ready) return;
    let live = true;
    fetchFeed({ filter, sort, q: term, tag, me: me?.id ?? null, following: followingKey ? followingKey.split(',') : [] })
      .then((rs) => live && setRows(rs.map((r) => ({ r, likeBase: r.like_count - (likes.has(r.id) ? 1 : 0) }))))
      .catch(() => {
        if (live) {
          setRows([]);
          toast('โหลดฟีดไม่สำเร็จ');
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
    fetchFeed({ filter: 'all', sort: 'new', q: '', tag: null, me: null, following: [] }, 60).then((rs) => live && setLatest(rs)).catch(() => {});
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
    for (const r of latest) for (const t of r.tags) c.set(t, (c.get(t) ?? 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [latest]);

  const setTag = (t: string | null) => router.push(t ? `/?tag=${encodeURIComponent(t)}` : '/', { scroll: true });

  return (
    <div className="cols">
      <div>
        <div className="stories">
          <button className="sto" type="button" onClick={compose}>
            <span className="ring seen">
              <span className="add">
                <Icon name="plus" />
              </span>
            </span>
            <em>เพิ่มแก้ว</em>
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
          <input className="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาร้าน เมนู คน…" aria-label="ค้นหา" />
          <select className="chip" value={sort} onChange={(e) => setSort(e.target.value as FeedQuery['sort'])} aria-label="เรียงตาม">
            <option value="new">ล่าสุด</option>
            <option value="top">คะแนนสูง</option>
            <option value="hot">ฮอตสุด</option>
          </select>
        </div>
        <div className="chips">
          {tag && (
            <button type="button" className="chip on" onClick={() => setTag(null)}>
              #{tag} ×
            </button>
          )}
          {FILTERS.filter(([k]) => me || (k !== 'mine' && k !== 'follow')).map(([k, label]) => (
            <button key={k} type="button" className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>
              {label}
            </button>
          ))}
        </div>
        <div className="feed">
          {rows === null && <p className="hint">กำลังโหลด…</p>}
          {rows?.length === 0 && (
            <div className="empty">
              {filter === 'follow' ? 'ยังไม่มีรีวิวจากคนที่คุณติดตาม' : filter === 'mine' ? 'คุณยังไม่ได้รีวิวเลย' : 'ไม่เจอรีวิวที่ตรงกัน'}
              <br />
              <button className="btn pri" type="button" onClick={compose}>
                เขียนรีวิวแรก
              </button>
            </div>
          )}
          {rows?.map(({ r, likeBase }) => (
            <PostCard key={r.id} r={r} likeBase={likeBase} onTag={setTag} />
          ))}
        </div>
      </div>
      <aside>
        {me ? (
          <div className="box">
            <Link className="me" href={`/u/${me.handle}`}>
              <Avatar name={me.display_name} hue={me.hue} size={52} />
              <div>
                <h3 style={{ margin: 0 }}>@{me.handle}</h3>
                <span style={{ color: 'var(--mute)', fontSize: 14 }}>{me.bio || 'แตะเพื่อดูโปรไฟล์'}</span>
              </div>
            </Link>
            <div className="stats">
              <div>
                <b>{stats?.review_count ?? '–'}</b>
                <span>รีวิว</span>
              </div>
              <div>
                <b>{stats?.follower_count ?? '–'}</b>
                <span>ผู้ติดตาม</span>
              </div>
              <div>
                <b>{stats?.like_count ?? '–'}</b>
                <span>ไลก์</span>
              </div>
            </div>
            <Link className="btn pri" href="/lists">
              จัด Tier list / Top 3
            </Link>
          </div>
        ) : (
          <div className="box">
            <h3>มาอวดแก้วโปรดกัน</h3>
            <p className="hint">สมัครเพื่อรีวิว จัด tier list และแชร์การ์ดลง Story</p>
            <Link className="btn pri" href="/login">
              เข้าสู่ระบบ / สมัคร
            </Link>
          </div>
        )}
        <div className="box">
          <h3>ฮิตตอนนี้</h3>
          <div className="hot">
            {hot.map((g, i) => (
              <button key={g.name + g.kind} type="button" onClick={() => setQ(g.name)}>
                <em>{i + 1}</em>
                <span className="cv" style={{ background: bgOf(g.drink) }}>
                  <Cup drink={g.drink} color={g.color} />
                </span>
                <b>{g.name}</b>
                <span className="v">{f1(g.score)}</span>
              </button>
            ))}
          </div>
        </div>
        {popularTags.length > 0 && (
          <div className="box">
            <h3>แท็กยอดนิยม</h3>
            <div className="tags">
              {popularTags.map(([t, n]) => (
                <button key={t} type="button" className="tag" onClick={() => setTag(t)}>
                  #{t} <span className="sub">{n}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
