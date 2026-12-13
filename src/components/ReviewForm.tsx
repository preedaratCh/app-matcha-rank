'use client';

import { useState } from 'react';
import { DRINKS, GRADES, MILKS, SCORE_KEYS, SCORE_LABEL, SWEETS, TIERS, TIER_COLOR, type Drink, type ScoreKey, type Tier } from '@/lib/constants';
import { createReview, fetchReview, shrinkPhoto } from '@/lib/data';
import { celebrate } from '@/lib/celebrate';
import { f1, scoreOf } from '@/lib/format';
import { useApp } from './app';
import { TagInput, withTag } from './TagInput';
import { Dialog, Icon, Seg } from './ui';

type Kind = 'cafe' | 'powder';
const initialScores = (): Record<ScoreKey | 'vibe', number> => ({ umami: 4, strong: 4, aroma: 4, color: 4, value: 4, vibe: 4 });

export function ReviewForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} header={<h2>เขียนรีวิวมัทฉะ</h2>} keepOpen>
      <Form onDone={onClose} />
    </Dialog>
  );
}

function Form({ onDone }: { onDone: () => void }) {
  const { me, toast, refresh, share } = useApp();
  const [kind, setKind] = useState<Kind>('cafe');
  const [name, setName] = useState('');
  const [menu, setMenu] = useState('');
  const [drink, setDrink] = useState<Drink>('latte');
  const [price, setPrice] = useState('');
  const [grade, setGrade] = useState('Premium');
  const [sweet, setSweet] = useState(25);
  const [milk, setMilk] = useState(MILKS[0]);
  const [scores, setScores] = useState(initialScores);
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [link, setLink] = useState('');
  const [body, setBody] = useState('');
  const [tier, setTier] = useState<Tier | null>('A');
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const powder = kind === 'powder';

  const pickKind = (k: Kind) => {
    setKind(k);
    if (k === 'powder') setDrink('powder');
    else if (drink === 'powder') setDrink('latte');
  };

  async function onPhoto(f: File | undefined) {
    if (!f) return;
    try {
      const blob = await shrinkPhoto(f);
      if (photo) URL.revokeObjectURL(photo.url);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      toast('อ่านรูปนี้ไม่ได้');
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!me || busy) return;
    setBusy(true);
    setErr('');
    let url = link.trim();
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
    try {
      const id = await createReview(
        {
          kind,
          name: name.trim(),
          menu: menu.trim(),
          drink,
          price: price ? Math.max(0, Math.round(Number(price))) : null,
          link: url || null,
          umami: scores.umami,
          strong: scores.strong,
          aroma: scores.aroma,
          color: scores.color,
          value: scores.value,
          vibe: powder ? null : scores.vibe,
          sweet,
          milk,
          grade: powder ? grade : '',
          // Include a tag that was typed but not added yet.
          tags: withTag(tags, tagDraft),
          body: body.trim(),
          tier,
        },
        photo?.blob ?? null,
      );
      refresh();
      onDone();
      celebrate();
      const r = await fetchReview(id);
      if (r) share({ type: 'review', review: r, title: 'โพสต์แล้ว แชร์ไปอวดเลย' });
    } catch (x) {
      setErr('บันทึกไม่สำเร็จ: ' + (x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const keys = [...SCORE_KEYS, ...(powder ? [] : (['vibe'] as const))];
  return (
    <form className="db" onSubmit={submit}>
      <Seg
        value={kind}
        options={[
          ['cafe', 'ร้าน / เมนู'],
          ['powder', 'ผงมัทฉะ (ชงเอง)'],
        ]}
        onChange={pickKind}
      />
      <div className="fs">
        <div className="step">
          <h3>
            <i>1</i>
            {powder ? 'ผงตัวไหน' : 'ร้านไหน เมนูอะไร'}
          </h3>
          <label className="drop">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo.url} alt="รูปที่เลือก" />
            ) : (
              <span>
                <span className="ic">
                  <Icon name="camera" />
                </span>
                <b>แตะเพื่อเพิ่มรูปแก้วของคุณ</b>
                <br />
                <small>ไม่มีรูปก็ได้ เราวาดแก้วให้</small>
              </span>
            )}
            <input type="file" accept="image/*" onChange={(e) => onPhoto(e.target.files?.[0])} />
          </label>
          <div className="g2">
            <label>
              {powder ? 'ชื่อผง / แบรนด์' : 'ชื่อร้าน'}
              <input className="in" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={powder ? 'เช่น Midori Ceremonial No.1' : 'เช่น Kumo Matcha Bar'} />
            </label>
            <label>
              {powder ? 'ขนาด / ที่ซื้อ' : 'เมนูที่สั่ง'}
              <input className="in" maxLength={80} value={menu} onChange={(e) => setMenu(e.target.value)} placeholder={powder ? 'เช่น 30 g' : 'เช่น Iced matcha latte'} />
            </label>
          </div>
          <div className="g2 pair">
            <label>
              ประเภท
              <select className="in" value={drink} onChange={(e) => setDrink(e.target.value as Drink)}>
                {Object.entries(DRINKS).filter(([k]) => powder || k !== 'powder').map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              ราคา (บาท)
              <input className="in" type="number" min={0} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="120" />
            </label>
          </div>
        </div>
        <div className="step">
          <h3>
            <i>2</i>
            รายละเอียด
          </h3>
          {powder && (
            <div className="lb">
              เกรดผง
              <div className="pick">
                {GRADES.map((g) => (
                  <button key={g} type="button" className={grade === g ? 'on' : ''} onClick={() => setGrade(g)}>
                    {g}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="g2">
            <div className="lb">
              ความหวาน
              <div className="pick">
                {SWEETS.map((s) => (
                  <button key={s} type="button" className={sweet === s ? 'on' : ''} onClick={() => setSweet(s)}>
                    {s}%
                  </button>
                ))}
              </div>
            </div>
            <label>
              นมที่ใช้
              <select className="in" value={milk} onChange={(e) => setMilk(e.target.value)}>
                {MILKS.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="step">
          <h3>
            <i>3</i>
            ให้คะแนน
          </h3>
          <div className="fs" style={{ margin: 0 }}>
            {keys.map((k) => (
              <div className="sl" key={k}>
                <label htmlFor={`s-${k}`}>{SCORE_LABEL[k]}</label>
                <input id={`s-${k}`} type="range" min={1} max={5} step={0.5} style={{ ['--v' as string]: `${(scores[k] - 1) * 25}%` }} value={scores[k]} onChange={(e) => setScores({ ...scores, [k]: Number(e.target.value) })} />
                <output>{scores[k]}</output>
              </div>
            ))}
          </div>
        </div>
        <div className="step">
          <h3>
            <i>4</i>
            เล่าให้ฟังหน่อย
          </h3>
          <TagInput tags={tags} onTags={setTags} draft={tagDraft} onDraft={setTagDraft} />
          <label>
            ลิงก์ร้านหรือที่ซื้อ (Google Maps, IG, TikTok, Shopee…)
            <input className="in" inputMode="url" autoCapitalize="none" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
          </label>
          <label>
            รีวิวสั้นๆ
            <textarea className="in" maxLength={240} value={body} onChange={(e) => setBody(e.target.value)} placeholder="ฟองนุ่มไหม ขมแค่ไหน คุ้มหรือเปล่า" />
          </label>
          <div className="lb">
            จัดเข้า tier ไหนของคุณ
            <div className="pick tsel">
              {[...TIERS, null].map((t) => (
                <button
                  key={t ?? 'none'}
                  type="button"
                  className={`${tier === t ? 'on' : ''} ${t ? '' : 'none'}`}
                  style={t ? { background: TIER_COLOR[t] } : undefined}
                  onClick={() => setTier(t)}
                >
                  {t ?? 'ยังไม่จัด'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="submit">
        {err && <p className="err">{err}</p>}
        <span className="avg">
          <small>คะแนนรวม</small>
          <b>{f1(scoreOf(scores))}</b>
        </span>
        <button className="btn pri lg" type="submit" disabled={busy}>
          {busy ? 'กำลังโพสต์…' : 'โพสต์แล้วไปแชร์'}
          {!busy && <Icon name="arrow" />}
        </button>
      </div>
    </form>
  );
}
