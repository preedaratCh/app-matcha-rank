'use client';

import { DRINKS, DRINK_BG, MEDAL, SCORE_KEYS, TIERS, TIER_COLOR, type Tier } from './constants';
import { cupDataUrl } from './cup';
import { f1, greenFor, photoUrl } from './format';
import type { FeedReview } from './types';

export type CardFormat = 'story' | 'lemon8' | 'post';
export type CardTheme = 'oat' | 'matcha' | 'berry';
export const FORMAT_HEIGHT: Record<CardFormat, number> = { story: 1920, lemon8: 1440, post: 1350 };

type Item = Pick<FeedReview, 'id' | 'name' | 'menu' | 'drink' | 'color' | 'photo_path' | 'score' | 'tier'>;
export type CardInput =
  | { type: 'review'; review: FeedReview; url: string }
  | { type: 'tier'; handle: string; items: Item[]; url: string }
  | { type: 'top'; handle: string; n: 3 | 5; items: (Item | null)[]; url: string };

const THEMES = {
  oat: { bg: '#f6f1e4', bg2: '#efe5d0', ink: '#2e2a20', sub: '#756d5c', row: '#ebe1cb', bar: '#e0d5bd', fill: '#7f9b45', chip: '#e6dcc4', chipInk: '#2e2a20', pill: '#5d7b2f', pillInk: '#fffdf7', score: '#5d7b2f' },
  matcha: { bg: '#6a8a3e', bg2: '#506d2b', ink: '#fffdf5', sub: '#e3ecc9', row: 'rgba(255,253,245,.12)', bar: 'rgba(255,253,245,.22)', fill: '#f5e3a3', chip: 'rgba(255,253,245,.18)', chipInk: '#fffdf5', pill: '#f5e3a3', pillInk: '#2e2a20', score: '#f5e3a3' },
  berry: { bg: '#f9dbe2', bg2: '#f4c3cf', ink: '#3a2328', sub: '#7d5660', row: 'rgba(255,255,255,.5)', bar: 'rgba(58,35,40,.12)', fill: '#7f9b45', chip: 'rgba(255,255,255,.6)', chipInk: '#3a2328', pill: '#3a2328', pillInk: '#fff', score: '#5d7b2f' },
};
const LABEL = { umami: 'อูมามิ', strong: 'ความเข้ม', aroma: 'กลิ่นหอม', color: 'สีสวย', value: 'ความคุ้ม', vibe: 'บรรยากาศ' } as const;
const HF = 'Mali, sans-serif';
const BF = '"IBM Plex Sans Thai", sans-serif';

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = src;
  });
const visual = (r: Item) => loadImg(photoUrl(r.photo_path) ?? cupDataUrl(r.drink, greenFor(r.color)));

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

/** Wraps Thai text at word boundaries (Intl.Segmenter), adding … when it runs out of lines. Returns the next baseline. */
function wrap(c: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines: number) {
  const segs = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? [...new Intl.Segmenter('th', { granularity: 'word' }).segment(text)].map((s) => s.segment) : [...text];
  let line = '';
  let n = 0;
  for (const s of segs) {
    if (c.measureText(line + s).width > maxW && line) {
      if (n === maxLines - 1) {
        c.fillText(line.trim() + '…', x, y);
        return y + lh;
      }
      c.fillText(line.trim(), x, y);
      y += lh;
      n++;
      line = s.trimStart();
    } else line += s;
  }
  if (line) c.fillText(line.trim(), x, y);
  return y + lh;
}

function drawVisual(c: CanvasRenderingContext2D, im: HTMLImageElement, r: Item, x: number, y: number, w: number, h: number, rad: number) {
  c.save();
  rr(c, x, y, w, h, rad);
  c.clip();
  c.fillStyle = DRINK_BG[r.drink] ?? '#e3ead0';
  c.fillRect(x, y, w, h);
  if (r.photo_path) {
    const s = Math.max(w / im.width, h / im.height);
    c.drawImage(im, x + w / 2 - (im.width * s) / 2, y + h / 2 - (im.height * s) / 2, im.width * s, im.height * s);
  } else {
    const s = Math.min(w, h) * 0.84;
    c.drawImage(im, x + (w - s) / 2, y + (h - s) / 2, s, s);
  }
  c.restore();
}

let fontsReady: Promise<unknown> | null = null;

/** Draws a 1080-wide share card for Stories, Lemon8 or a feed post and returns it as a PNG blob. */
export async function makeCard(input: CardInput, fmt: CardFormat, theme: CardTheme): Promise<Blob> {
  fontsReady ??= Promise.all(['700 60px Mali', '400 40px "IBM Plex Sans Thai"', '500 40px "IBM Plex Sans Thai"'].map((f) => document.fonts.load(f, 'ก').catch(() => null)));
  await fontsReady;
  const T = THEMES[theme];
  const W = 1080;
  const H = FORMAT_HEIGHT[fmt];
  const story = fmt === 'story';
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  const host = new URL(input.url).host;

  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, T.bg);
  g.addColorStop(1, T.bg2);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const mark = await loadImg(theme === 'matcha' ? '/brand/wordmark-dark.png' : '/brand/wordmark.png');
  c.drawImage(mark, 80, 66, (68 * mark.width) / mark.height, 68);
  c.textBaseline = 'middle';
  c.textAlign = 'right';
  c.font = `400 30px ${BF}`;
  c.fillStyle = T.sub;
  c.fillText('@' + (input.type === 'review' ? input.review.handle : input.handle), W - 80, 102);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';

  const pill = (t: string) => {
    c.fillStyle = T.pill;
    rr(c, 80, H - 140, 920, 84, 42);
    c.fill();
    c.fillStyle = T.pillInk;
    c.font = `500 30px ${BF}`;
    c.textAlign = 'center';
    let s = t;
    while (c.measureText(s).width > 860 && s.length > 10) s = s.slice(0, -2);
    c.fillText(s === t ? t : s + '…', 540, H - 87);
    c.textAlign = 'left';
  };
  let y = 0;
  const room = (h: number) => y + h < H - 170;

  if (input.type === 'review') {
    const r = input.review;
    const ph = story ? 800 : fmt === 'lemon8' ? 600 : 500;
    const py = 165;
    drawVisual(c, await visual(r), r, 80, py, 920, ph, 48);
    if (r.tier) {
      c.fillStyle = TIER_COLOR[r.tier];
      rr(c, 110, py + 30, 104, 104, 30);
      c.fill();
      c.fillStyle = '#2e2a20';
      c.font = `700 66px ${HF}`;
      c.textAlign = 'center';
      c.fillText(r.tier, 162, py + 106);
      c.textAlign = 'left';
    }
    c.save();
    c.translate(880, py + ph - 10);
    c.rotate(-0.14);
    c.beginPath();
    c.arc(0, 0, 100, 0, 7);
    c.fillStyle = '#fffdf7';
    c.fill();
    c.lineWidth = 9;
    c.strokeStyle = '#5d7b2f';
    c.stroke();
    c.fillStyle = '#5d7b2f';
    c.textAlign = 'center';
    c.font = `700 70px ${HF}`;
    c.fillText(f1(r.score), 0, 16);
    c.font = `400 24px ${BF}`;
    c.fillStyle = '#756d5c';
    c.fillText('จาก 5', 0, 54);
    c.restore();
    c.textAlign = 'left';

    y = py + ph + (story ? 100 : 84);
    c.fillStyle = T.ink;
    c.font = `700 ${story ? 68 : 58}px ${HF}`;
    y = wrap(c, r.name, 80, y, 690, story ? 78 : 66, 2);
    const info = [r.menu || DRINKS[r.drink], r.price ? `${r.price} บาท` : '', r.sweet != null ? `หวาน ${r.sweet}%` : '', r.milk].filter(Boolean).join(' · ');
    c.fillStyle = T.sub;
    c.font = `400 ${story ? 34 : 30}px ${BF}`;
    y = wrap(c, info, 80, y - (story ? 16 : 14), 920, 44, 1) + (story ? 24 : 10);

    const keys = [...SCORE_KEYS, ...(r.vibe != null ? (['vibe'] as const) : [])];
    const cols = story ? 1 : 2;
    const rh = story ? 58 : 50;
    const rows = Math.ceil(keys.length / cols);
    if (room(rows * rh)) {
      keys.forEach((k, i) => {
        const col = cols === 2 ? i % 2 : 0;
        const row = cols === 2 ? Math.floor(i / 2) : i;
        const x = 80 + col * 470;
        const yy = y + row * rh;
        const v = Number(k === 'vibe' ? r.vibe : r[k]);
        c.fillStyle = T.ink;
        c.font = `400 ${story ? 30 : 26}px ${BF}`;
        c.fillText(LABEL[k], x, yy);
        const bx = x + (story ? 170 : 140);
        const bw = story ? 620 : 250;
        c.fillStyle = T.bar;
        rr(c, bx, yy - 17, bw, 16, 8);
        c.fill();
        c.fillStyle = k === 'vibe' ? '#f2a7b8' : T.fill;
        rr(c, bx, yy - 17, (bw * v) / 5, 16, 8);
        c.fill();
        c.fillStyle = T.ink;
        c.font = `600 ${story ? 30 : 26}px ${HF}`;
        c.fillText(String(v), bx + bw + 16, yy);
      });
      y += rows * rh + (story ? 20 : 10);
    }
    if (r.tags.length && room(56)) {
      let x = 80;
      c.font = `500 ${story ? 30 : 26}px ${BF}`;
      for (const t of r.tags) {
        const w = c.measureText('#' + t).width + 40;
        if (x + w > 1000) break;
        c.fillStyle = T.chip;
        rr(c, x, y - 38, w, 54, 27);
        c.fill();
        c.fillStyle = T.chipInk;
        c.fillText('#' + t, x + 20, y);
        x += w + 12;
      }
      y += story ? 80 : 66;
    }
    if (r.body) {
      const lh = story ? 56 : 44;
      const n = Math.min(story ? 3 : 2, Math.floor((H - 180 - y) / lh));
      if (n > 0) {
        c.fillStyle = T.ink;
        c.font = `400 ${story ? 40 : 32}px ${BF}`;
        wrap(c, '“' + r.body + '”', 80, y, 920, lh, n);
      }
    }
    pill(`รีวิวโดย @${r.handle} · ${host}`);
  } else if (input.type === 'top') {
    const { n, items } = input;
    c.fillStyle = T.ink;
    c.font = `700 ${story ? 84 : 68}px ${HF}`;
    c.fillText(`Top ${n} มัทฉะของฉัน`, 80, story ? 280 : 240);
    const top = story ? 350 : 290;
    const gap = 16;
    const rh = (H - 180 - top - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) {
      const r = items[i];
      const yy = top + i * (rh + gap);
      const nb = Math.min(rh - 40, n === 3 ? 140 : 100);
      c.fillStyle = T.row;
      rr(c, 80, yy, 920, rh, 36);
      c.fill();
      c.fillStyle = MEDAL[i];
      c.beginPath();
      c.arc(104 + nb / 2, yy + rh / 2, nb / 2, 0, 7);
      c.fill();
      c.fillStyle = '#2e2a20';
      c.font = `700 ${Math.round(nb * 0.55)}px ${HF}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(i + 1), 104 + nb / 2, yy + rh / 2 + 4);
      c.textBaseline = 'alphabetic';
      c.textAlign = 'left';
      const ix = 104 + nb + 26;
      if (!r) {
        c.fillStyle = T.sub;
        c.font = `400 34px ${BF}`;
        c.fillText('ยังว่าง', ix, yy + rh / 2 + 12);
        continue;
      }
      const sz = Math.min(rh - 36, n === 3 ? (story ? 290 : 220) : story ? 200 : 150);
      drawVisual(c, await visual(r), r, ix, yy + (rh - sz) / 2, sz, sz, 28);
      const tx = ix + sz + 30;
      const tw = 1000 - 24 - tx;
      const fs = n === 3 ? (story ? 54 : 46) : story ? 44 : 36;
      c.fillStyle = T.ink;
      c.font = `700 ${fs}px ${HF}`;
      const ty = wrap(c, r.name, tx, yy + rh / 2 - fs * 0.4, tw, fs * 1.1, 2);
      c.fillStyle = T.sub;
      c.font = `400 ${Math.round(fs * 0.6)}px ${BF}`;
      wrap(c, r.menu || DRINKS[r.drink], tx, ty - fs * 0.35, tw, fs * 0.7, 1);
      c.fillStyle = theme === 'matcha' ? '#f5e3a3' : '#5d7b2f';
      c.font = `700 ${Math.round(fs * 0.85)}px ${HF}`;
      c.fillText(f1(r.score) + '/5', tx, ty + fs * 0.6);
    }
    pill(`ของคุณล่ะ? จัดเองที่ ${host}`);
  } else {
    c.fillStyle = T.ink;
    c.font = `700 ${story ? 78 : 64}px ${HF}`;
    c.fillText('Tier list มัทฉะของฉัน', 80, story ? 270 : 236);
    const top = story ? 340 : 290;
    const rh = (H - 180 - top) / 5 - 14;
    const imgs = new Map(await Promise.all(input.items.map(async (r) => [r.id, await visual(r)] as const)));
    TIERS.forEach((t: Tier, i) => {
      const yy = top + i * (rh + 14);
      c.fillStyle = T.row;
      rr(c, 80, yy, 920, rh, 30);
      c.fill();
      c.fillStyle = TIER_COLOR[t];
      rr(c, 80, yy, 130, rh, 30);
      c.fill();
      c.fillStyle = '#2e2a20';
      c.font = `700 72px ${HF}`;
      c.textAlign = 'center';
      c.fillText(t, 145, yy + rh / 2 + 26);
      const its = input.items.filter((r) => r.tier === t).slice(0, 4);
      const cw = 190;
      const sz = Math.min(rh - 70, 130);
      its.forEach((r, j) => {
        const cx = 240 + j * cw + cw / 2;
        drawVisual(c, imgs.get(r.id)!, r, cx - sz / 2, yy + 14, sz, sz, 22);
        c.fillStyle = T.ink;
        c.font = `400 24px ${BF}`;
        let nm = r.name;
        while (c.measureText(nm).width > cw - 16 && nm.length > 2) nm = nm.slice(0, -2);
        if (nm !== r.name) nm = nm.trimEnd() + '…';
        c.fillText(nm, cx, yy + sz + 46);
      });
      c.textAlign = 'left';
    });
    pill(`จัดของคุณเองที่ ${host}`);
  }
  return new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('encode'))), 'image/png'));
}
