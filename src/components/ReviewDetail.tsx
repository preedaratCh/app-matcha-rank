'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { SCORE_KEYS } from '@/lib/constants';
import { addComment, deleteComment, deleteReview, fetchComments, fetchReview } from '@/lib/data';
import { f1, hostOf, placeHref, safeLink } from '@/lib/format';
import { ago, milkLabel } from '@/lib/i18n';
import type { Comment, FeedReview } from '@/lib/types';
import { useApp } from './app';
import { useT } from './i18n';
import { Avatar, Dialog, Icon, SkRows, Star, Visual, bgOf, tintOf } from './ui';

export function ReviewDialog({ target, onClose }: { target: { id: string; comments: boolean; seed?: FeedReview } | null; onClose: () => void }) {
  const { t } = useT();
  return (
    <Dialog open={!!target} onClose={onClose} header={<h2>{t.detail.title}</h2>}>
      {target && <ReviewDetail id={target.id} focusComments={target.comments} seed={target.seed} onClose={onClose} />}
    </Dialog>
  );
}

/** Full review with all scores, facts and comments. Used in the dialog and on /r/[id]. */
export function ReviewDetail({ id, focusComments = false, seed, onClose }: { id: string; focusComments?: boolean; /** Shown at once while the full review loads. */ seed?: FeedReview; onClose?: () => void }) {
  const { me, likes, toggleLike, share, toast, requireAuth, refresh, version } = useApp();
  const { t } = useT();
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
  if (r === null) return <div className="db hint">{t.detail.notFound}</div>;

  const liked = likes.has(r.id);
  const likeCount = likeBase + (liked ? 1 : 0);
  const lk = safeLink(r.link);
  const facts: [string, string][] = [
    [t.detail.price, r.price ? t.detail.baht(r.price) : '–'],
    [t.detail.sweetness, r.sweet != null ? `${r.sweet}%` : '–'],
    [t.detail.milk, r.milk ? milkLabel(t, r.milk) : '–'],
    r.kind === 'powder' ? [t.detail.grade, r.grade || '–'] : [t.detail.drink, t.drinks[r.drink]],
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
      toast(t.detail.sendFailed);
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
      toast(t.detail.deleteCommentFailed);
    }
  }

  async function removeReview() {
    if (!window.confirm(t.detail.confirmDelete)) return;
    try {
      await deleteReview(r!.id);
      toast(t.detail.deleted);
      refresh();
      onClose?.();
    } catch {
      toast(t.detail.deleteFailed);
    }
  }

  return (
    <div className="db">
      <Link className="who" href={`/u/${r.handle}`} onClick={onClose} style={{ marginBottom: 12 }}>
        <Avatar name={r.display_name} hue={r.hue} />
        <span>
          <b>{r.display_name}</b>
          <small>
            @{r.handle} · {ago(t, r.created_at)}
          </small>
        </span>
      </Link>
      <div className="dv pic live" style={{ background: bgOf(r.drink), ...tintOf(r.drink), viewTransitionName: 'hero' }}>
        <Visual r={r} />
        <span className="stk">
          <Star />
          <b>{f1(r.score)}</b>
          <small>/5</small>
        </span>
      </div>
      <div className="dtitle">
        <div>
          <h2>
            <Link className="plink" href={placeHref(r.kind, r.name)} onClick={onClose}>
              {r.name}
            </Link>
          </h2>
          <p className="meta">{r.menu || t.drinks[r.drink]}</p>
        </div>
        <span className="kind">{r.kind === 'powder' ? t.common.homeBrew : t.common.cafe}</span>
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
              <span>{t.scores[k]}</span>
              <i style={{ ['--w' as string]: `${v * 20}%` }} />
              <b>{v}</b>
            </div>
          );
        })}
      </div>
      {r.tags.length > 0 && (
        <div className="tags">
          {r.tags.map((tg) => (
            <Link key={tg} className="tag" href={`/?tag=${encodeURIComponent(tg)}`} onClick={onClose}>
              #{tg}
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
        <button type="button" className={liked ? 'liked' : ''} aria-pressed={liked} aria-label={t.common.like} onClick={() => toggleLike(r)}>
          <Icon name="heart" />
          {likeCount}
        </button>
        {me?.id === r.user_id && (
          <button type="button" onClick={removeReview}>
            <Icon name="x" />
            {t.detail.deleteReview}
          </button>
        )}
        <button type="button" className="sh" onClick={() => share({ type: 'review', review: r })}>
          <Icon name="share" />
          {t.common.share}
        </button>
      </div>
      <h3 className="cmh">{t.detail.commentsN(cs.length)}</h3>
      <div className="cm">
        {cs.length === 0 && <p className="hint">{t.detail.noComments}</p>}
        {cs.map((c) => (
          <div key={c.id}>
            <Avatar name={c.profiles?.display_name ?? '?'} hue={c.profiles?.hue ?? 120} />
            <div>
              <p>
                <b>{c.profiles?.display_name}</b> {c.body}
              </p>
              <small>
                {ago(t, c.created_at)}
                {me?.id === c.user_id && (
                  <>
                    {' · '}
                    <button type="button" className="more" style={{ minHeight: 0, padding: 0, fontSize: 13 }} onClick={() => removeComment(c.id)}>
                      {t.common.delete}
                    </button>
                  </>
                )}
              </small>
            </div>
          </div>
        ))}
      </div>
      <form className="cf" onSubmit={send}>
        <input ref={input} className="in" value={text} onChange={(e) => setText(e.target.value)} placeholder={me ? t.detail.writeComment : t.detail.signInToComment} maxLength={200} aria-label={t.common.comments} />
        <button className="btn pri" type="submit" disabled={busy || !text.trim()} aria-label={t.detail.send}>
          <Icon name="arrow" />
        </button>
      </form>
    </div>
  );
}
