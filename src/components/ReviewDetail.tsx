'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { DRINKS, SCORE_KEYS, SCORE_LABEL } from '@/lib/constants';
import { addComment, deleteComment, deleteReview, fetchComments, fetchReview } from '@/lib/data';
import { ago, f1, hostOf, safeLink } from '@/lib/format';
import type { Comment, FeedReview } from '@/lib/types';
import { useApp } from './app';
import { Avatar, Dialog, Icon, SkRows, Star, Visual, bgOf, tilt, tintOf } from './ui';

export function ReviewDialog({ target, onClose }: { target: { id: string; comments: boolean; seed?: FeedReview } | null; onClose: () => void }) {
  return (
    <Dialog open={!!target} onClose={onClose} header={<h2>รีวิว</h2>}>
      {target && <ReviewDetail id={target.id} focusComments={target.comments} seed={target.seed} onClose={onClose} />}
    </Dialog>
  );
}

/** Full review with all scores, facts and comments. Used in the dialog and on /r/[id]. */
export function ReviewDetail({ id, focusComments = false, seed, onClose }: { id: string; focusComments?: boolean; /** Shown at once while the full review loads. */ seed?: FeedReview; onClose?: () => void }) {
  const { me, likes, toggleLike, share, toast, requireAuth, refresh, version } = useApp();
  const [r, setR] = useState<FeedReview | null | undefined>(seed?.id === id ? seed : undefined);
  const [cs, setCs] = useState<Comment[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [likeBase, setLikeBase] = useState(seed?.id === id ? seed.like_count - (likes.has(id) ? 1 : 0) : 0);

  useEffect(() => {
    let live = true;
    Promise.all([fetchReview(id), fetchComments(id)])
      .then(([rv, c]) => {
        if (!live) return;
        if (rv) setLikeBase(rv.like_count - (likes.has(id) ? 1 : 0));
        setR(rv);
        setCs(c);
      })
      .catch(() => live && setR(null));
    return () => {
      live = false;
    };
    // likes is read once per load on purpose: the count is adjusted below as it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, version]);

  useEffect(() => {
    if (focusComments && r) setTimeout(() => input.current?.focus(), 80);
  }, [focusComments, r]);

  if (r === undefined)
    return (
      <div className="db" style={{ display: 'grid', gap: 14 }}>
        <SkRows n={1} h={300} />
        <SkRows n={2} h={60} />
      </div>
    );
  if (r === null) return <div className="db hint">ไม่พบรีวิวนี้ อาจถูกลบไปแล้ว</div>;

  const liked = likes.has(r.id);
  const likeCount = likeBase + (liked ? 1 : 0);
  const lk = safeLink(r.link);
  const facts: [string, string][] = [
    ['ราคา', r.price ? `${r.price} บาท` : '-'],
    ['ความหวาน', r.sweet != null ? `${r.sweet}%` : '-'],
    ['นม', r.milk || '-'],
    r.kind === 'powder' ? ['เกรด', r.grade || '-'] : ['ประเภท', DRINKS[r.drink]],
  ];
  const keys = [...SCORE_KEYS, ...(r.vibe != null ? (['vibe'] as const) : [])];

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !requireAuth() || !me) return;
    setBusy(true);
    try {
      await addComment(id, body);
      setText('');
      setCs(await fetchComments(id));
      refresh();
    } catch {
      toast('ส่งคอมเมนต์ไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  async function removeComment(cid: string) {
    try {
      await deleteComment(cid);
      setCs(cs.filter((c) => c.id !== cid));
      refresh();
    } catch {
      toast('ลบคอมเมนต์ไม่สำเร็จ');
    }
  }

  async function removeReview() {
    if (!window.confirm('ลบรีวิวนี้? ลบแล้วกู้คืนไม่ได้')) return;
    try {
      await deleteReview(r!.id);
      toast('ลบรีวิวแล้ว');
      refresh();
      onClose?.();
    } catch {
      toast('ลบรีวิวไม่สำเร็จ');
    }
  }

  return (
    <div className="db">
      <Link className="who" href={`/u/${r.handle}`} onClick={onClose} style={{ marginBottom: 12 }}>
        <Avatar name={r.display_name} hue={r.hue} />
        <span>
          <b>{r.display_name}</b>
          <small>
            @{r.handle} · {ago(r.created_at)}
          </small>
        </span>
      </Link>
      <div className="dv pic live tilt" style={{ background: bgOf(r.drink), ...tintOf(r.drink), viewTransitionName: 'hero' }} {...tilt(5)}>
        <Visual r={r} />
        <span className="glare" aria-hidden />
        <span className="stk">
          <Star />
          <b>{f1(r.score)}</b>
          <small>/5</small>
        </span>
      </div>
      <div className="dtitle">
        <div>
          <h2>{r.name}</h2>
          <p className="meta">{r.menu || DRINKS[r.drink]}</p>
        </div>
        <span className="kind">{r.kind === 'powder' ? 'ผงชงเอง' : 'ร้าน'}</span>
      </div>
      <div className="facts">
        {facts.map(([a, b]) => (
          <div key={a}>
            <small>{a}</small>
            <b>{b}</b>
          </div>
        ))}
      </div>
      <div className="bars">
        {keys.map((k) => {
          const v = Number(k === 'vibe' ? r.vibe : r[k]);
          return (
            <div key={k} className={k === 'vibe' ? 'vb' : ''}>
              <span>{SCORE_LABEL[k]}</span>
              <i style={{ ['--w' as string]: `${v * 20}%` }} />
              <b>{v}</b>
            </div>
          );
        })}
      </div>
      {r.tags.length > 0 && (
        <div className="tags">
          {r.tags.map((t) => (
            <Link key={t} className="tag" href={`/?tag=${encodeURIComponent(t)}`} onClick={onClose}>
              #{t}
            </Link>
          ))}
        </div>
      )}
      {r.body && (
        <p className="tx" style={{ marginTop: 12 }}>
          {r.body}
        </p>
      )}
      {lk && (
        <p>
          <a className="lk" href={lk} target="_blank" rel="noopener noreferrer">
            <Icon name="link" />
            <span>{hostOf(lk)}</span>
          </a>
        </p>
      )}
      <div className="acts" style={{ margin: '8px 0 0 -10px' }}>
        <button type="button" className={liked ? 'liked' : ''} aria-pressed={liked} aria-label="ถูกใจ" onClick={() => toggleLike(r)}>
          <Icon name="heart" />
          {likeCount}
        </button>
        {me?.id === r.user_id && (
          <button type="button" onClick={removeReview}>
            <Icon name="x" />
            ลบรีวิว
          </button>
        )}
        <button type="button" className="sh" onClick={() => share({ type: 'review', review: r })}>
          <Icon name="share" />
          แชร์
        </button>
      </div>
      <h3 className="cmh">คอมเมนต์ {cs.length}</h3>
      <div className="cm">
        {cs.length === 0 && <p className="hint">ยังไม่มีคอมเมนต์ เป็นคนแรกเลย</p>}
        {cs.map((c) => (
          <div key={c.id}>
            <Avatar name={c.profiles?.display_name ?? '?'} hue={c.profiles?.hue ?? 120} />
            <div>
              <p>
                <b>{c.profiles?.display_name}</b> {c.body}
              </p>
              <small>
                {ago(c.created_at)}
                {me?.id === c.user_id && (
                  <>
                    {' · '}
                    <button type="button" className="more" style={{ minHeight: 0, padding: 0, fontSize: 13 }} onClick={() => removeComment(c.id)}>
                      ลบ
                    </button>
                  </>
                )}
              </small>
            </div>
          </div>
        ))}
      </div>
      <form className="cf" onSubmit={send}>
        <input ref={input} className="in" value={text} onChange={(e) => setText(e.target.value)} placeholder={me ? 'เขียนคอมเมนต์…' : 'เข้าสู่ระบบเพื่อคอมเมนต์'} maxLength={200} aria-label="คอมเมนต์" />
        <button className="btn pri" type="submit" disabled={busy || !text.trim()} aria-label="ส่งคอมเมนต์">
          <Icon name="arrow" />
        </button>
      </form>
    </div>
  );
}
