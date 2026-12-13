'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BADGES } from '@/lib/badges';
import { celebrate } from '@/lib/celebrate';
import { MEDAL } from '@/lib/constants';
import { fetchProfileByHandle, fetchStats, fetchTopList, fetchUserReviews, signOut, updateProfile } from '@/lib/data';
import { f1 } from '@/lib/format';
import { rememberSignedOut } from '@/lib/liff';
import type { FeedReview, Profile, ProfileStats } from '@/lib/types';
import { useApp } from './app';
import { useT } from './i18n';
import { InviteButton } from './Invite';
import { Avatar, CountUp, Icon, Leaf, Page, SkRows, Star, Visual, bgOf, hueVars, stagger } from './ui';

export function ProfileView({ handle }: { handle: string }) {
  const { me, following, toggleFollow, openReview, share, version, toast, reloadMe } = useApp();
  const { t } = useT();
  const router = useRouter();
  const [p, setP] = useState<Profile | null | undefined>(undefined);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [rs, setRs] = useState<FeedReview[]>([]);
  const [top3, setTop3] = useState<FeedReview[]>([]);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ handle: '', display_name: '', bio: '' });

  useEffect(() => {
    let live = true;
    (async () => {
      const prof = await fetchProfileByHandle(handle);
      if (!live) return;
      setP(prof);
      if (!prof) return;
      const [st, reviews, t3] = await Promise.all([fetchStats(prof.id), fetchUserReviews(prof.id), fetchTopList(prof.id, 3)]);
      if (!live) return;
      setStats(st);
      setRs(reviews);
      const byId = new Map(reviews.map((r) => [r.id, r]));
      const pinned = t3.map((id) => (id ? byId.get(id) : undefined)).filter((r): r is FeedReview => !!r);
      setTop3(pinned.length ? pinned : [...reviews].sort((a, b) => b.score - a.score).slice(0, 3));
    })().catch(() => live && setP(null));
    return () => {
      live = false;
    };
  }, [handle, version]);

  // Cheer when the owner sees a badge they did not have on their last visit.
  const mine = !!p && me?.id === p.id && rs.length > 0;
  const earnedKey = mine ? BADGES.filter((b) => b.earned(rs, stats)).map((b) => b.id).join('|') : '';
  useEffect(() => {
    if (!mine || !p) return;
    const key = `matcha-badge-ids:${p.id}`;
    const seen = localStorage.getItem(key);
    localStorage.setItem(key, earnedKey);
    if (seen === null) return;
    const fresh = earnedKey.split('|').filter((n) => n && !seen.split('|').includes(n));
    if (!fresh.length) return;
    const id = setTimeout(() => {
      celebrate();
      toast(t.profile.newBadge(fresh.map((b) => t.badges[b]?.[0] ?? b).join(', ')));
    }, 500);
    return () => clearTimeout(id);
  }, [mine, earnedKey, p, toast, t]);

  if (p === undefined)
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <SkRows n={1} h={260} />
        <SkRows n={2} h={120} />
      </div>
    );
  if (p === null)
    return (
      <div className="empty rise">
        <b>{t.profile.notFound(handle)}</b>
        <span>{t.profile.notFoundHint}</span>
      </div>
    );

  const isMe = me?.id === p.id;
  const followed = following.has(p.id);
  const badges = BADGES.map((b) => ({ ...b, ok: b.earned(rs, stats) })).filter((b) => b.ok || isMe);

  async function leave() {
    try {
      await signOut();
      rememberSignedOut();
      await reloadMe();
      router.push('/');
      toast(t.profile.signedOut);
    } catch {
      toast(t.profile.signOutFailed);
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!me) return;
    try {
      const next = { handle: form.handle.trim().toLowerCase(), display_name: form.display_name.trim() || me.display_name, bio: form.bio.trim() };
      await updateProfile(next);
      setP({ ...p!, ...next });
      setEditing(false);
      toast(t.profile.saved);
      if (next.handle !== p!.handle) router.replace(`/u/${next.handle}`);
      await reloadMe();
    } catch (x) {
      toast((x as Error).message);
    }
  }

  return (
    <Page className="pf">
      <div className="pfh rise" style={hueVars(p.hue)}>
        <div className="cover" />
        <div className="body">
          <Avatar name={p.display_name} hue={p.hue} size={104} />
          {editing ? (
            <form className="fs" onSubmit={saveProfile} style={{ marginBottom: 0, gridColumn: '1 / -1', width: '100%', textAlign: 'left' }}>
              <div className="g2">
                <label>
                  {t.profile.displayName}
                  <input className="in" maxLength={40} value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
                </label>
                <label>
                  {t.profile.handle}
                  <input
                    className="in"
                    required
                    pattern="[a-zA-Z0-9._]{3,24}"
                    title={t.profile.handleRule}
                    value={form.handle}
                    onChange={(e) => setForm({ ...form, handle: e.target.value })}
                    autoCapitalize="none"
                  />
                </label>
              </div>
              <label>
                {t.profile.bio}
                <input className="in" maxLength={120} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder={t.profile.bioPlaceholder} />
              </label>
              <div className="pfa" style={{ justifyContent: 'flex-start' }}>
                <button className="btn pri" type="submit">
                  <Icon name="check" />
                  {t.common.save}
                </button>
                <button className="btn ghost" type="button" onClick={() => setEditing(false)}>
                  {t.common.cancel}
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="id">
                <h1>{p.display_name}</h1>
                <p className="h">@{p.handle}</p>
              </div>
              <div className="pfa">
                {isMe ? (
                  <>
                    <button className="btn pri" type="button" disabled={!top3.length} onClick={() => share({ type: 'top', handle: p.handle, n: 3, items: top3, title: t.profile.shareTop3Title })}>
                      <Icon name="share" />
                      {t.profile.shareTop3}
                    </button>
                    <button
                      className="btn outline"
                      type="button"
                      onClick={() => {
                        setForm({ handle: p.handle, display_name: p.display_name, bio: p.bio });
                        setEditing(true);
                      }}
                    >
                      <Icon name="edit" />
                      {t.profile.edit}
                    </button>
                    <InviteButton />
                  </>
                ) : (
                  <button className={`btn ${followed ? 'outline' : 'pri'}`} type="button" onClick={() => toggleFollow(p.id)}>
                    {followed ? (
                      <>
                        <Icon name="check" />
                        {t.common.following}
                      </>
                    ) : (
                      <>
                        <Icon name="plus" />
                        {t.common.follow}
                      </>
                    )}
                  </button>
                )}
              </div>
              {p.bio && <p className="bio">{p.bio}</p>}
              <div className="pst">
                <span>
                  <b>
                    <CountUp value={stats?.review_count ?? rs.length} />
                  </b>{' '}
                  {t.stats.reviews}
                </span>
                <span>
                  <b>
                    <CountUp value={stats?.follower_count ?? 0} />
                  </b>{' '}
                  {t.stats.followers}
                </span>
                <span>
                  <b>
                    <CountUp value={stats?.following_count ?? 0} />
                  </b>{' '}
                  {t.stats.following}
                </span>
                <span>
                  <b>
                    <CountUp value={stats?.like_count ?? 0} />
                  </b>{' '}
                  {t.stats.likes}
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      <h2>
        <Icon name="medal" />
        {isMe ? t.profile.top3Mine : t.profile.top3Of(p.display_name)}
      </h2>
      {top3.length ? (
        <div className="pin">
          {top3.map((r, i) => (
            <button key={r.id} className="pc rise" style={stagger(i)} type="button" onClick={(e) => openReview(r.id, false, { review: r, el: e.currentTarget.querySelector('.pv') })}>
              <span className="pv" style={{ background: bgOf(r.drink) }}>
                <Visual r={r} />
                <em className="md" style={{ background: MEDAL[i] }}>
                  {i + 1}
                </em>
              </span>
              <b>{r.name}</b>
              <small>
                <Star />
                {f1(r.score)}
              </small>
            </button>
          ))}
        </div>
      ) : (
        <p className="hint">{t.profile.noTop3}</p>
      )}

      <h2>
        <Icon name="sparkle" />
        {t.profile.badges}
        <span className="sub">
          {t.profile.earned(badges.filter((b) => b.ok).length, BADGES.length)}
        </span>
      </h2>
      <div className="bdg">
        {badges.length === 0 && <p className="hint">{t.profile.noBadges}</p>}
        {badges.map((b) => (
          <span key={b.id} className={`bd ${b.ok ? '' : 'off'}`}>
            <span>
              <Leaf />
            </span>
            <span>
              <b>{t.badges[b.id][0]}</b>
              <small>{t.badges[b.id][1]}</small>
            </span>
          </span>
        ))}
      </div>

      <h2>
        <Icon name="grid" />
        {t.profile.allReviews}
        <span className="sub">{t.profile.cups(rs.length)}</span>
      </h2>
      {rs.length === 0 ? (
        <p className="hint">{t.profile.noReviews}</p>
      ) : (
        <div className="pg">
          {rs.map((r, i) => (
            <button key={r.id} className="gi rise" type="button" style={{ background: bgOf(r.drink), ...stagger(i) }} data-name={r.name} onClick={(e) => openReview(r.id, false, { review: r, el: e.currentTarget })} aria-label={r.name}>
              <Visual r={r} />
              <span className="gs">{f1(r.score)}</span>
            </button>
          ))}
        </div>
      )}
      {isMe && (
        <button className="btn outline leave" type="button" onClick={leave}>
          <Icon name="logout" />
          {t.profile.signOut}
        </button>
      )}
    </Page>
  );
}
