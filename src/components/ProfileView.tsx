'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BADGES } from '@/lib/badges';
import { MEDAL } from '@/lib/constants';
import { fetchProfileByHandle, fetchStats, fetchTopList, fetchUserReviews, signOut, updateProfile } from '@/lib/data';
import { f1 } from '@/lib/format';
import type { FeedReview, Profile, ProfileStats } from '@/lib/types';
import { useApp } from './app';
import { Avatar, Leaf, Visual, bgOf } from './ui';

export function ProfileView({ handle }: { handle: string }) {
  const { me, following, toggleFollow, openReview, share, version, toast, reloadMe } = useApp();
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

  if (p === undefined) return <p className="hint">กำลังโหลด…</p>;
  if (p === null) return <div className="empty">ไม่พบผู้ใช้ @{handle}</div>;

  const isMe = me?.id === p.id;
  const followed = following.has(p.id);
  const badges = BADGES.map((b) => ({ ...b, ok: b.earned(rs) })).filter((b) => b.ok || isMe);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!me) return;
    try {
      const next = { handle: form.handle.trim().toLowerCase(), display_name: form.display_name.trim() || me.display_name, bio: form.bio.trim() };
      await updateProfile(next);
      setP({ ...p!, ...next });
      setEditing(false);
      toast('บันทึกโปรไฟล์แล้ว');
      if (next.handle !== p!.handle) router.replace(`/u/${next.handle}`);
      await reloadMe();
    } catch (x) {
      toast((x as Error).message);
    }
  }

  return (
    <section className="pf">
      <div className="pfh">
        <Avatar name={p.display_name} hue={p.hue} size={96} />
        <div>
          {editing ? (
            <form className="fs" onSubmit={saveProfile} style={{ marginBottom: 0 }}>
              <label>
                ชื่อที่แสดง
                <input className="in" maxLength={40} value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
              </label>
              <label>
                ชื่อผู้ใช้ (@handle)
                <input
                  className="in"
                  required
                  pattern="[a-zA-Z0-9._]{3,24}"
                  title="ตัวอักษรอังกฤษ ตัวเลข จุด หรือขีดล่าง 3–24 ตัว"
                  value={form.handle}
                  onChange={(e) => setForm({ ...form, handle: e.target.value })}
                  autoCapitalize="none"
                />
              </label>
              <label>
                แนะนำตัว
                <input className="in" maxLength={120} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="เช่น สายลาเต้ หวาน 25%" />
              </label>
              <div className="pfa">
                <button className="btn pri" type="submit">
                  บันทึก
                </button>
                <button className="btn ghost" type="button" onClick={() => setEditing(false)}>
                  ยกเลิก
                </button>
              </div>
            </form>
          ) : (
            <>
              <h1>{p.display_name}</h1>
              <p className="h">@{p.handle}</p>
              {p.bio && <p>{p.bio}</p>}
              <div className="pst">
                <span>
                  <b>{stats?.review_count ?? rs.length}</b> รีวิว
                </span>
                <span>
                  <b>{(stats?.follower_count ?? 0).toLocaleString()}</b> ผู้ติดตาม
                </span>
                <span>
                  <b>{stats?.following_count ?? 0}</b> กำลังติดตาม
                </span>
              </div>
              <div className="pfa">
                {isMe ? (
                  <>
                    <button className="btn pri" type="button" disabled={!top3.length} onClick={() => share({ type: 'top', handle: p.handle, n: 3, items: top3, title: 'แชร์ Top 3 ของฉัน' })}>
                      แชร์ Top 3 ของฉัน
                    </button>
                    <button
                      className="btn ghost"
                      type="button"
                      onClick={() => {
                        setForm({ handle: p.handle, display_name: p.display_name, bio: p.bio });
                        setEditing(true);
                      }}
                    >
                      แก้ไขโปรไฟล์
                    </button>
                    <button
                      className="btn ghost"
                      type="button"
                      onClick={async () => {
                        try {
                          await signOut();
                          await reloadMe();
                          router.push('/');
                          toast('ออกจากระบบแล้ว');
                        } catch {
                          toast('ออกจากระบบไม่สำเร็จ');
                        }
                      }}
                    >
                      ออกจากระบบ
                    </button>
                  </>
                ) : (
                  <button className={`btn ${followed ? 'ghost' : 'pri'}`} type="button" onClick={() => toggleFollow(p.id)}>
                    {followed ? 'กำลังติดตาม' : 'ติดตาม'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <h2>Top 3 {isMe ? 'ของฉัน' : `ของ${p.display_name}`}</h2>
      {top3.length ? (
        <div className="pin">
          {top3.map((r, i) => (
            <button key={r.id} className="pc" type="button" onClick={() => openReview(r.id)}>
              <span className="pv" style={{ background: bgOf(r.drink) }}>
                <Visual r={r} />
                <em className="md" style={{ background: MEDAL[i] }}>
                  {i + 1}
                </em>
              </span>
              <b>{r.name}</b>
              <small>{f1(r.score)}/5</small>
            </button>
          ))}
        </div>
      ) : (
        <p className="hint">ยังไม่ได้จัด Top 3</p>
      )}

      <h2>Badge</h2>
      <div className="bdg">
        {badges.length === 0 && <p className="hint">ยังไม่มี badge</p>}
        {badges.map((b) => (
          <span key={b.name} className={`bd ${b.ok ? '' : 'off'}`}>
            <Leaf />
            <span>
              {b.name} <small>{b.goal}</small>
            </span>
          </span>
        ))}
      </div>

      <h2>รีวิวทั้งหมด</h2>
      {rs.length === 0 ? (
        <p className="hint">ยังไม่มีรีวิว</p>
      ) : (
        <div className="pg">
          {rs.map((r) => (
            <button key={r.id} className="gi" type="button" style={{ background: bgOf(r.drink) }} onClick={() => openReview(r.id)} aria-label={r.name}>
              <Visual r={r} />
              <span className="gs">{f1(r.score)}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
