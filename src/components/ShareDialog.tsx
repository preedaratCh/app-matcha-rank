'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { inLine } from '@/lib/browser';
import { f1, siteUrl } from '@/lib/format';
import { makeCard, type CardFormat, type CardInput, type CardTheme } from '@/lib/shareCard';
import { useApp } from './app';
import { Dialog } from './ui';

type Dist<T> = T extends unknown ? Omit<T, 'url'> : never;
export type ShareTarget = Dist<CardInput> & { title?: string };

const FORMATS: [CardFormat, string][] = [
  ['story', 'Story 9:16'],
  ['lemon8', 'Lemon8 3:4'],
  ['post', 'โพสต์ 4:5'],
];
const THEMES: [CardTheme, string, string][] = [
  ['oat', 'โอ๊ต', '#f6f1e4'],
  ['matcha', 'มัทฉะ', '#62803a'],
  ['berry', 'เบอร์รี่', '#f8d3db'],
];

const dataUrl = (blob: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });

export function ShareDialog({ target, onClose }: { target: ShareTarget | null; onClose: () => void }) {
  return (
    <Dialog open={!!target} onClose={onClose} header={<h2>{target?.title ?? 'แชร์ไปอวด'}</h2>}>
      {target && <ShareBody target={target} />}
    </Dialog>
  );
}

function ShareBody({ target }: { target: ShareTarget }) {
  const { toast } = useApp();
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
      ? `${target.review.name} ได้ ${f1(target.review.score)}/5 จากฉัน #MatchaRank`
      : `${target.type === 'top' ? `Top ${target.n}` : 'Tier list'} มัทฉะของฉัน ใครเห็นด้วยบ้าง #MatchaRank`;

  useEffect(() => {
    let live = true;
    let made: string | null = null;
    makeCard({ ...target, url: link } as CardInput, fmt, theme)
      .then(async (blob) => {
        // Inside LINE people save by long-pressing; a data: address can be read by the app, a blob: one may not.
        const url = inLine() ? await dataUrl(blob) : URL.createObjectURL(blob);
        if (url.startsWith('blob:')) made = url;
        if (!live) return made ? URL.revokeObjectURL(made) : undefined;
        setImg({ blob, url, key: `${fmt}-${theme}` });
      })
      .catch(() => live && toast('สร้างรูปไม่สำเร็จ'));
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [target, fmt, theme, link, toast]);

  const file = img ? new File([img.blob], `matcha-rank-${fmt}.png`, { type: 'image/png' }) : null;
  const canShareFile = !!file && typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [file] });

  async function nativeShare() {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text: `${message} ${link}` });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('แชร์ไม่สำเร็จ ลองบันทึกรูปแทน');
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast('คัดลอกลิงก์แล้ว');
    } catch {
      // Embedded browsers may refuse the clipboard API; the older way still works in most.
      linkBox.current?.select();
      toast(document.execCommand('copy') ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกไม่ได้ กดค้างที่ลิงก์เพื่อคัดลอกเอง');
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
        <div className="seg">
          {FORMATS.map(([f, label]) => (
            <button key={f} type="button" className={fmt === f ? 'on' : ''} onClick={() => setFmt(f)}>
              {label}
            </button>
          ))}
        </div>
        <div className="prev" style={{ opacity: busy ? 0.5 : 1 }}>
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img.url} alt="การ์ดสำหรับแชร์" />
          ) : (
            <span className="hint">กำลังสร้างรูป…</span>
          )}
        </div>
      </div>
      <div>
        {canShareFile ? (
          <button className="btn pri big" type="button" onClick={nativeShare} disabled={busy}>
            แชร์รูปไป IG / LINE / Lemon8
          </button>
        ) : inLine() ? (
          <p className="hold">กดค้างที่รูปเพื่อบันทึกหรือส่งต่อ</p>
        ) : (
          img && (
            <a className="btn pri big" href={img.url} download={`matcha-rank-${fmt}.png`}>
              บันทึกรูป
            </a>
          )
        )}
        <div className="lb" style={{ marginBottom: 6 }}>
          ธีมการ์ด
        </div>
        <div className="seg">
          {THEMES.map(([t, label, dot]) => (
            <button key={t} type="button" className={theme === t ? 'on' : ''} onClick={() => setTheme(t)}>
              <span className="dot" style={{ background: dot }} />
              {label}
            </button>
          ))}
        </div>
        <div className="lb" style={{ marginBottom: 6 }}>
          ลิงก์
        </div>
        <div className="copy">
          <input ref={linkBox} className="in" readOnly value={link} aria-label="ลิงก์" />
          <button className="btn ghost" type="button" onClick={copy}>
            คัดลอก
          </button>
        </div>
        <div className="lb" style={{ marginBottom: 6 }}>
          แชร์ลิงก์ไปที่
        </div>
        <div className="soc">
          {socials.map(([n, c, h]) => (
            <a key={n} href={h} target="_blank" rel="noopener noreferrer">
              <i style={{ background: c }}>{n[0]}</i>
              {n}
            </a>
          ))}
        </div>
        <p className="note">IG Story, TikTok และ Lemon8 ไม่มีลิงก์แชร์จากเว็บ {canShareFile ? 'ใช้ปุ่มด้านบนเพื่อส่งรูปเข้าแอป หรือ' : ''}บันทึกรูปแล้วอัปโหลดในแอปได้เลย</p>
      </div>
    </div>
  );
}
