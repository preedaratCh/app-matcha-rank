'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { inLine } from '@/lib/browser';
import { f1, siteUrl } from '@/lib/format';
import { makeCard, type CardFormat, type CardInput, type CardTheme } from '@/lib/shareCard';
import { useApp } from './app';
import { useT } from './i18n';
import { Dialog, Icon, Seg } from './ui';

export type ShareTarget = CardInput & { title?: string };

const FORMATS: CardFormat[] = ['story', 'lemon8', 'post'];
const THEMES: [CardTheme, string][] = [
  ['oat', '#f6f1e4'],
  ['matcha', '#62803a'],
  ['berry', '#f8d3db'],
];

const dataUrl = (blob: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });

export function ShareDialog({ target, onClose }: { target: ShareTarget | null; onClose: () => void }) {
  const { t } = useT();
  return (
    <Dialog open={!!target} onClose={onClose} header={<h2>{target?.title ?? t.share.title}</h2>}>
      {target && <ShareBody target={target} />}
    </Dialog>
  );
}

function ShareBody({ target }: { target: ShareTarget }) {
  const { toast } = useApp();
  const { t } = useT();
  const [fmt, setFmt] = useState<CardFormat>('story');
  const [theme, setTheme] = useState<CardTheme>('oat');
  const [img, setImg] = useState<{ blob: Blob; url: string; key: string } | null>(null);
  const linkBox = useRef<HTMLInputElement>(null);
  const key = `${fmt}-${theme}`;
  const busy = img?.key !== key;

  const link = useMemo(() => {
    const base = siteUrl();
    if (target.type === 'review') return `${base}/r/${target.review.id}`;
    return `${base}/u/${target.handle}`;
  }, [target]);
  const message =
    target.type === 'review'
      ? t.share.reviewMsg(target.review.name, f1(target.review.score))
      : t.share.listMsg(target.type === 'top' ? t.share.topN(target.n) : t.share.tierList);

  useEffect(() => {
    let live = true;
    let made: string | null = null;
    makeCard(target, fmt, theme, t)
      .then(async (blob) => {
        // Inside LINE people save by long-pressing; a data: address can be read by the app, a blob: one may not.
        const url = inLine() ? await dataUrl(blob) : URL.createObjectURL(blob);
        if (url.startsWith('blob:')) made = url;
        if (!live) return made ? URL.revokeObjectURL(made) : undefined;
        setImg({ blob, url, key: `${fmt}-${theme}` });
      })
      .catch(() => live && toast(t.share.makeFailed));
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [target, fmt, theme, toast, t]);

  const file = img ? new File([img.blob], `matcha-rank-${fmt}.png`, { type: 'image/png' }) : null;
  const canShareFile = !!file && typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [file] });

  async function nativeShare() {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text: `${message} ${link}` });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast(t.share.shareFailed);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast(t.share.copied);
    } catch {
      // Embedded browsers may refuse the clipboard API; the older way still works in most.
      linkBox.current?.select();
      toast(document.execCommand('copy') ? t.share.copied : t.share.copyFailed);
    }
  }

  const e = encodeURIComponent;
  const socials: [string, string, string][] = [
    ['LINE', '#06c755', `https://social-plugins.line.me/lineit/share?url=${e(link)}`],
    ['X', '#111', `https://twitter.com/intent/tweet?text=${e(message)}&url=${e(link)}`],
    ['Facebook', '#1877f2', `https://www.facebook.com/sharer/sharer.php?u=${e(link)}`],
    ['Threads', '#111', `https://www.threads.net/intent/post?text=${e(`${message} ${link}`)}`],
  ];

  return (
    <div className="db share">
      <div>
        <Seg value={fmt} options={FORMATS.map((f) => [f, t.share.formats[f]])} onChange={setFmt} />
        <div className="prev" style={{ opacity: busy && img ? 0.5 : 1 }}>
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={img.url} src={img.url} alt={t.share.card} />
          ) : (
            <span className="spin" role="status" aria-label={t.share.making} />
          )}
        </div>
      </div>
      <div>
        {canShareFile ? (
          <button className="btn pri lg big" type="button" onClick={nativeShare} disabled={busy}>
            <Icon name="share" />
            {t.share.toApps}
          </button>
        ) : inLine() ? (
          <p className="hold">{t.share.hold}</p>
        ) : (
          img && (
            <a className="btn pri lg big" href={img.url} download={`matcha-rank-${fmt}.png`}>
              <Icon name="arrow" />
              {t.share.saveImage}
            </a>
          )
        )}
        <div className="lb" style={{ marginBottom: 6 }}>
          {t.share.theme}
        </div>
        <Seg
          value={theme}
          options={THEMES.map(([th, dot]) => [
            th,
            <>
              <span className="dot" style={{ background: dot }} />
              {t.share.themes[th]}
            </>,
          ])}
          onChange={setTheme}
        />
        <div className="lb" style={{ marginBottom: 6 }}>
          {t.share.shareLink}
        </div>
        <div className="copy">
          <input ref={linkBox} readOnly value={link} tabIndex={-1} aria-hidden />
          <button className="btn ghost" type="button" onClick={copy}>
            <Icon name="link" />
            {t.share.copyLink}
          </button>
        </div>
        <div className="soc">
          {socials.map(([n, c, h]) => (
            <a key={n} href={h} target="_blank" rel="noopener noreferrer">
              <i style={{ background: c }}>{n[0]}</i>
              {n}
            </a>
          ))}
        </div>
        <p className="note">{t.share.note(canShareFile)}</p>
      </div>
    </div>
  );
}
