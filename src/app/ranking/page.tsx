'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useApp } from '@/components/app';
import { useT } from '@/components/i18n';
import { CountUp, Cup, Page, PageHead, Seg, SkRows, bgOf, stagger, tintOf } from '@/components/ui';
import { MEDAL } from '@/lib/constants';
import { fetchRankings } from '@/lib/data';
import { f1, hostOf, placeHref, safeLink } from '@/lib/format';
import type { PlaceRanking } from '@/lib/types';

const KINDS = ['all', 'cafe', 'powder'] as const;

export default function RankingPage() {
  const { version } = useApp();
  const { t } = useT();
  const [kind, setKind] = useState<(typeof KINDS)[number]>('all');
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
    <Page>
      <PageHead eyebrow={t.ranking.eyebrow} icon="trophy" title={t.ranking.title} sub={t.ranking.sub} />
      {podium.length > 0 && (
        <div className="pod">
          <span className="podtitle">{t.ranking.top3}</span>
          {podium.map(([g, p]) => (
            <div key={g.name + g.kind} className="live" style={tintOf(g.drink)}>
              <Cup className="c" drink={g.drink} color={g.color} />
              <div className="st">
                <em className="md" style={{ background: MEDAL[p] }}>
                  {p + 1}
                </em>
                <b>
                  <CountUp value={g.score} decimals={1} />
                </b>
                <span>
                  <Link className="stretch" href={placeHref(g.kind, g.name)}>
                    {g.name}
                  </Link>
                </span>
                <small>{t.common.nReviews(g.review_count)}</small>
              </div>
            </div>
          ))}
        </div>
      )}
      <Seg className="inline" value={kind} options={KINDS.map((k) => [k, t.ranking.kinds[k]])} onChange={setKind} />
      <div className="rows" style={{ marginTop: 16 }}>
        {rows === null && <SkRows />}
        {rows?.length === 0 && (
          <div className="empty rise">
            <b>{t.ranking.empty}</b>
            <span>{t.ranking.emptyHint}</span>
          </div>
        )}
        {rows?.map((g, i) => {
          const lk = safeLink(g.link);
          return (
            <div className="row rise" key={kind + g.name + g.kind} style={stagger(i)}>
              {i < 3 ? (
                <span className="n medal">
                  <em className="md" style={{ background: MEDAL[i] }}>
                    {i + 1}
                  </em>
                </span>
              ) : (
                <span className="n">{i + 1}</span>
              )}
              <span className="cv" style={{ background: bgOf(g.drink) }}>
                <Cup drink={g.drink} color={g.color} />
              </span>
              <div>
                <h3>
                  <Link className="stretch" href={placeHref(g.kind, g.name)}>
                    {g.name}
                  </Link>
                </h3>
                <p>
                  <span>{g.kind === 'powder' ? t.common.homeBrew : t.common.cafe}</span>
                  <span>·</span>
                  <span>{t.common.nReviews(g.review_count)}</span>
                  {lk && (
                    <>
                      <span className="dotsep">·</span>
                      <a className="lk" href={lk} target="_blank" rel="noopener noreferrer">
                        <span>{hostOf(lk)}</span>
                      </a>
                    </>
                  )}
                </p>
                <div className="b">
                  <i style={{ width: `${g.score * 20}%`, ...stagger(i) }} />
                </div>
              </div>
              <span className="v">
                <CountUp value={g.score} decimals={1} ms={900} />
                {g.vibe != null && <small>{t.ranking.vibe(f1(g.vibe))}</small>}
              </span>
            </div>
          );
        })}
      </div>
    </Page>
  );
}
