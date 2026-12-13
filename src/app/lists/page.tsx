'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '@/components/app';
import { Icon, Page, PageHead, Seg, SkRows, Visual, bgOf } from '@/components/ui';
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
  const drag = useRef<{
    id: string;
    el: HTMLElement;
    /** Where the press began, and where the pointer is now. */
    x: number;
    y: number;
    cx: number;
    cy: number;
    on: boolean;
    moved?: boolean;
    hold?: ReturnType<typeof setTimeout>;
    scroll?: ReturnType<typeof setInterval>;
    ghost?: HTMLElement;
    dx?: number;
    dy?: number;
    row?: HTMLElement | null;
  } | null>(null);

  // Once a cup is lifted the page must stay still under the finger. React's own touch handlers cannot stop scrolling.
  useEffect(() => {
    const still = (e: TouchEvent) => {
      if (drag.current?.on) e.preventDefault();
    };
    document.addEventListener('touchmove', still, { passive: false });
    return () => {
      document.removeEventListener('touchmove', still);
      const d = drag.current;
      clearTimeout(d?.hold);
      clearInterval(d?.scroll);
      d?.ghost?.remove();
    };
  }, []);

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
      <Page>
        <div className="empty rise">
          <b>จัด Tier list และ Top 3 ของคุณ</b>
          <span>เข้าสู่ระบบเพื่อเริ่มจัดอันดับแก้วที่คุณรีวิวไว้</span>
          <Link className="btn pri" href="/login">
            เข้าสู่ระบบ
          </Link>
        </div>
      </Page>
    );
  if (!mine)
    return (
      <div className="tier">
        <SkRows n={6} h={112} />
      </div>
    );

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
      await saveTopList(n as 3 | 5, L);
      toast(target === '' ? 'เอาออกจากลิสต์แล้ว' : `วางไว้อันดับ ${Number(target) + 1} แล้ว`);
    } catch {
      setTops(prev);
      toast('บันทึกไม่สำเร็จ');
    }
  }

  const rowKey = (el: Element | null) => (el as HTMLElement | null)?.closest<HTMLElement>('[data-row]');

  /** Lifts the cup: a copy follows the pointer until it is dropped. */
  function lift() {
    const d = drag.current;
    if (!d || d.on) return;
    d.on = true;
    const r = d.el.getBoundingClientRect();
    d.ghost = d.el.cloneNode(true) as HTMLElement;
    d.ghost.classList.add('ghost-i');
    d.ghost.style.width = r.width + 'px';
    d.dx = d.x - r.left;
    d.dy = d.y - r.top;
    document.body.append(d.ghost);
    d.el.style.opacity = '.3';
    follow();
    // The board is taller than a phone: scroll while the cup is held near the top or bottom.
    d.scroll = setInterval(() => {
      const by = d.cy < 80 ? -9 : d.cy > window.innerHeight - 120 ? 9 : 0;
      if (by) {
        window.scrollBy(0, by);
        follow();
      }
    }, 16);
  }
  function follow() {
    const d = drag.current;
    if (!d?.ghost) return;
    d.ghost.style.left = d.cx - d.dx! + 'px';
    d.ghost.style.top = d.cy - d.dy! + 'px';
    d.row = rowKey(document.elementFromPoint(d.cx, d.cy));
    setHotRow(d.row?.dataset.row ?? null);
  }
  function onDown(e: React.PointerEvent, id: string) {
    if (drag.current) return;
    const el = e.currentTarget as HTMLElement;
    drag.current = { id, el, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, on: false };
    // A finger must hold still first, so that swiping over the cups scrolls the page.
    if (e.pointerType === 'touch') drag.current.hold = setTimeout(lift, 220);
    else el.setPointerCapture(e.pointerId);
  }
  function onMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    d.cx = e.clientX;
    d.cy = e.clientY;
    if (!d.on) {
      if (Math.hypot(d.cx - d.x, d.cy - d.y) < 6) return;
      if (e.pointerType === 'touch') {
        clearTimeout(d.hold);
        drag.current = null;
        return;
      }
      lift();
    }
    d.moved = true;
    follow();
  }
  function onUp(e: React.PointerEvent) {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    clearTimeout(d.hold);
    clearInterval(d.scroll);
    if (d.on) {
      d.ghost?.remove();
      d.el.style.opacity = '';
      setHotRow(null);
    }
    if (e.type !== 'pointerup') return;
    if (d.moved) {
      if (d.row && d.row !== rowKey(d.el)) place(d.id, d.row.dataset.row!);
      return;
    }
    // Tapping a cup in another row counts as tapping that row: full rows have little empty space.
    const to = rowKey(d.el)?.dataset.row;
    if (sel && sel !== d.id && to !== undefined && to !== rowOf(sel)) return void place(sel, to);
    setSel(sel === d.id ? null : d.id);
    if (sel !== d.id) toast('แตะแถวที่จะย้ายไป');
  }
  function rowOf(id: string) {
    if (mode === 'tier') return mine!.find((r) => r.id === id)?.tier ?? '';
    const i = slots.indexOf(id);
    return i < 0 ? '' : String(i);
  }

  const item = (r: FeedReview) => (
    <div key={r.id} className={`ti ${sel === r.id ? 'sel' : ''}`} style={{ background: bgOf(r.drink) }} onPointerDown={(e) => onDown(e, r.id)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onContextMenu={(e) => e.preventDefault()}>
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
    <Page>
      <PageHead eyebrow="My lists" icon="list" title={title} sub="จัดแก้วที่คุณรีวิวไว้ แล้วแชร์เป็นการ์ดสวยๆ ไปอวดเพื่อน">
        <button className="btn pri" type="button" onClick={shareList} disabled={mine.length === 0}>
          <Icon name="share" />
          แชร์เป็นรูป
        </button>
      </PageHead>
      <Seg
        className="modes"
        value={mode}
        options={(['tier', 3, 5] as Mode[]).map((m) => [m, m === 'tier' ? 'Tier S–D' : `Top ${m}`])}
        onChange={(m) => (setMode(m), setSel(null))}
      />
      {mine.length === 0 ? (
        <div className="empty rise">
          <b>ยังไม่มีแก้วให้จัด</b>
          <span>รีวิวแก้วแรกก่อน แล้วค่อยมาจัดอันดับกัน</span>
        </div>
      ) : (
        <>
          <p className="tip">
            <Icon name="hand" />
            {mode === 'tier'
              ? 'แตะแก้วแล้วแตะแถวที่จะวาง หรือกดค้างแล้วลาก'
              : 'แตะแก้วแล้วแตะอันดับที่จะวาง หรือกดค้างแล้วลาก วางทับแก้วเดิมจะสลับที่กัน'}
          </p>
          <div className={`tier ${sel ? 'picking' : ''}`}>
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
                        <span className="slot">วางแก้วอันดับ {i + 1} ตรงนี้</span>
                      ),
                    );
                  }),
                  row('', 'ตัวเลือก', null, mine.filter((r) => !slots.includes(r.id)).map(item), true),
                ]}
          </div>
        </>
      )}
    </Page>
  );
}
