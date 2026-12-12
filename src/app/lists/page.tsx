'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '@/components/app';
import { Visual, bgOf } from '@/components/ui';
import { DRINKS, MEDAL, TIERS, TIER_COLOR, type Tier } from '@/lib/constants';
import { fetchTopList, fetchUserReviews, saveTopList, setTier } from '@/lib/data';
import { f1 } from '@/lib/format';
import type { FeedReview } from '@/lib/types';

type Mode = 'tier' | 3 | 5;

export default function ListsPage() {
  const { me, ready, version, toast, share, refresh } = useApp();
  const [mode, setMode] = useState<Mode>('tier');
  const [mine, setMine] = useState<FeedReview[] | null>(null);
  const [tops, setTops] = useState<Record<3 | 5, (string | null)[]>>({ 3: [], 5: [] });
  const [sel, setSel] = useState<string | null>(null);
  const [hotRow, setHotRow] = useState<string | null>(null);
  const drag = useRef<{ id: string; el: HTMLElement; x: number; y: number; on: boolean; ghost?: HTMLElement; dx?: number; dy?: number; row?: HTMLElement | null } | null>(null);

  useEffect(() => {
    if (!me) return;
    let live = true;
    Promise.all([fetchUserReviews(me.id), fetchTopList(me.id, 3), fetchTopList(me.id, 5)])
      .then(([rs, t3, t5]) => {
        if (!live) return;
        setMine(rs);
        setTops({ 3: t3, 5: t5 });
      })
      .catch(() => toast('โหลดลิสต์ไม่สำเร็จ'));
    return () => {
      live = false;
    };
  }, [me, version, toast]);

  if (ready && !me)
    return (
      <div className="empty">
        เข้าสู่ระบบเพื่อจัด Tier list และ Top 3 ของคุณ
        <br />
        <Link className="btn pri" href="/login">
          เข้าสู่ระบบ
        </Link>
      </div>
    );
  if (!mine) return <p className="hint">กำลังโหลด…</p>;

  const n = mode === 'tier' ? 3 : mode;
  const slots = Array.from({ length: n }, (_, i) => tops[n][i] ?? null);

  /** Moves a review into a tier row, a top-list slot, or back to the pool. */
  async function place(id: string, target: string) {
    setSel(null);
    if (mode === 'tier') {
      const tier = (target || null) as Tier | null;
      const prev = mine!;
      setMine(prev.map((r) => (r.id === id ? { ...r, tier } : r)));
      try {
        await setTier(id, tier);
        if (tier) toast(`ย้ายไป tier ${tier} แล้ว`);
        refresh();
      } catch {
        setMine(prev);
        toast('บันทึกไม่สำเร็จ');
      }
      return;
    }
    const L = [...slots];
    const from = L.indexOf(id);
    if (target === '') {
      if (from > -1) L[from] = null;
    } else {
      const i = Number(target);
      if (from > -1) L[from] = L[i];
      L[i] = id;
    }
    const prev = tops;
    setTops({ ...tops, [n]: L });
    try {
      await saveTopList(me!.id, n as 3 | 5, L);
      toast(target === '' ? 'เอาออกจากลิสต์แล้ว' : `วางไว้อันดับ ${Number(target) + 1} แล้ว`);
    } catch {
      setTops(prev);
      toast('บันทึกไม่สำเร็จ');
    }
  }

  const rowKey = (el: Element | null) => (el as HTMLElement | null)?.closest<HTMLElement>('[data-row]');

  function onDown(e: React.PointerEvent, id: string) {
    drag.current = { id, el: e.currentTarget as HTMLElement, x: e.clientX, y: e.clientY, on: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    if (!d.on) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
      d.on = true;
      const r = d.el.getBoundingClientRect();
      d.ghost = d.el.cloneNode(true) as HTMLElement;
      d.ghost.classList.add('ghost-i');
      d.ghost.style.width = r.width + 'px';
      d.dx = d.x - r.left;
      d.dy = d.y - r.top;
      document.body.append(d.ghost);
      d.el.style.opacity = '.3';
    }
    d.ghost!.style.left = e.clientX - d.dx! + 'px';
    d.ghost!.style.top = e.clientY - d.dy! + 'px';
    d.row = rowKey(document.elementFromPoint(e.clientX, e.clientY));
    setHotRow(d.row?.dataset.row ?? null);
  }
  function onUp(e: React.PointerEvent) {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.on) {
      d.ghost?.remove();
      d.el.style.opacity = '';
      setHotRow(null);
      if (d.row && e.type === 'pointerup') place(d.id, d.row.dataset.row!);
    } else if (e.type === 'pointerup') {
      setSel(sel === d.id ? null : d.id);
      if (sel !== d.id) toast('แตะแถวที่จะย้ายไป');
    }
  }

  const item = (r: FeedReview) => (
    <div key={r.id} className={`ti ${sel === r.id ? 'sel' : ''}`} style={{ background: bgOf(r.drink) }} onPointerDown={(e) => onDown(e, r.id)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <Visual r={r} />
      <span>{r.name}</span>
    </div>
  );
  const row = (key: string, label: React.ReactNode, bg: string | null, body: React.ReactNode, pool = false) => (
    <div
      key={key}
      data-row={key}
      className={`tr ${pool ? 'pool' : ''} ${hotRow === key ? 'hot' : ''}`}
      onClick={(e) => {
        if (sel && !(e.target as HTMLElement).closest('.ti')) place(sel, key);
      }}
    >
      <b style={bg ? { background: bg } : undefined}>{label}</b>
      <div className="dz">{body}</div>
    </div>
  );

  const byId = new Map(mine.map((r) => [r.id, r]));
  const title = mode === 'tier' ? 'Tier list ของฉัน' : `Top ${mode} ของฉัน`;

  function shareList() {
    if (!me) return;
    if (mode === 'tier') share({ type: 'tier', handle: me.handle, items: mine!, title: 'แชร์ Tier list ของฉัน' });
    else share({ type: 'top', handle: me.handle, n: mode, items: slots.map((id) => (id ? byId.get(id) ?? null : null)), title: `แชร์ Top ${mode} ของฉัน` });
  }

  return (
    <section>
      <div className="head">
        <h2>{title}</h2>
        <button className="btn pri" type="button" onClick={shareList} disabled={mine.length === 0}>
          แชร์เป็นรูป
        </button>
      </div>
      <div className="seg modes">
        {(['tier', 3, 5] as Mode[]).map((m) => (
          <button key={m} type="button" className={mode === m ? 'on' : ''} onClick={() => (setMode(m), setSel(null))}>
            {m === 'tier' ? 'Tier S–D' : `Top ${m}`}
          </button>
        ))}
      </div>
      {mine.length === 0 ? (
        <div className="empty">รีวิวแก้วแรกก่อน แล้วค่อยมาจัดอันดับกัน</div>
      ) : (
        <>
          <p className="hint">
            {mode === 'tier'
              ? 'ลากแก้วไปวางในแถว หรือแตะแก้วหนึ่งครั้งแล้วแตะแถวที่ต้องการ'
              : 'ลากแก้วไปวางที่อันดับ วางทับแก้วเดิมจะสลับที่กัน ลากกลับลงตัวเลือกเพื่อเอาออก'}
          </p>
          <div className="tier">
            {mode === 'tier'
              ? [
                  ...TIERS.map((t) => row(t, t, TIER_COLOR[t], mine.filter((r) => r.tier === t).map(item))),
                  row('', 'ยังไม่จัด', null, mine.filter((r) => !r.tier).map(item), true),
                ]
              : [
                  ...slots.map((id, i) => {
                    const r = id ? byId.get(id) : undefined;
                    return row(
                      String(i),
                      i + 1,
                      MEDAL[i],
                      r ? (
                        <>
                          {item(r)}
                          <div className="sv">
                            <b>{r.name}</b>
                            <span>
                              {r.menu || DRINKS[r.drink]} · {f1(r.score)}/5
                            </span>
                          </div>
                        </>
                      ) : (
                        <span className="hint" style={{ margin: 8 }}>
                          ลากแก้วมาวางตรงนี้
                        </span>
                      ),
                    );
                  }),
                  row('', 'ตัวเลือก', null, mine.filter((r) => !slots.includes(r.id)).map(item), true),
                ]}
          </div>
        </>
      )}
    </section>
  );
}
