'use client';

import { useEffect, useState } from 'react';
import { useApp } from '@/components/app';
import { Cup, bgOf } from '@/components/ui';
import { MEDAL } from '@/lib/constants';
import { fetchRankings } from '@/lib/data';
import { f1, hostOf, safeLink } from '@/lib/format';
import type { PlaceRanking } from '@/lib/types';

const KINDS = [
  ['all', 'ทั้งหมด'],
  ['cafe', 'ร้าน'],
  ['powder', 'ผงชงเอง'],
] as const;

export default function RankingPage() {
  const { version } = useApp();
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>('all');
  const [rows, setRows] = useState<PlaceRanking[] | null>(null);
  const [top, setTop] = useState<PlaceRanking[]>([]);

  useEffect(() => {
    let live = true;
    fetchRankings(kind).then((r) => live && setRows(r)).catch(() => live && setRows([]));
    return () => {
      live = false;
    };
  }, [kind, version]);
  useEffect(() => {
    fetchRankings('all').then((r) => setTop(r.slice(0, 3))).catch(() => {});
  }, [version]);

  const podium = ([[top[1], 1], [top[0], 0], [top[2], 2]] as [PlaceRanking | undefined, number][]).filter((x): x is [PlaceRanking, number] => !!x[0]);

  return (
    <section>
      <div className="head">
        <h2>อันดับรวมจากทุกคน</h2>
      </div>
      {podium.length > 0 && (
        <div className="pod">
          {podium.map(([g, p]) => (
            <div key={g.name + g.kind}>
              <Cup className="c" drink={g.drink} color={g.color} />
              <div className="st">
                <em className="md" style={{ background: MEDAL[p] }}>
                  {p + 1}
                </em>
                <b>{f1(g.score)}</b>
                <span>{g.name}</span>
                <small>{g.review_count} รีวิว</small>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="chips">
        {KINDS.map(([k, label]) => (
          <button key={k} type="button" className={`chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>
            {label}
          </button>
        ))}
      </div>
      <div className="rows">
        {rows === null && <p className="hint">กำลังโหลด…</p>}
        {rows?.length === 0 && <div className="empty">ยังไม่มีรีวิวในหมวดนี้</div>}
        {rows?.map((g, i) => {
          const lk = safeLink(g.link);
          return (
            <div className="row" key={g.name + g.kind}>
              <span className="n">{i + 1}</span>
              <span className="cv" style={{ background: bgOf(g.drink) }}>
                <Cup drink={g.drink} color={g.color} />
              </span>
              <div>
                <h3>{g.name}</h3>
                <p>
                  {g.kind === 'powder' ? 'ผงชงเอง' : 'ร้าน'} · {g.review_count} รีวิว
                  {lk && (
                    <>
                      <span className="dotsep"> · </span>
                      <a className="lk" href={lk} target="_blank" rel="noopener noreferrer">
                        {hostOf(lk)}
                      </a>
                    </>
                  )}
                </p>
                <div className="b">
                  <i style={{ width: `${g.score * 20}%` }} />
                </div>
              </div>
              <span className="v">
                {f1(g.score)}
                {g.vibe != null && <small>บรรยากาศ {f1(g.vibe)}</small>}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
