'use client';

import { useState } from 'react';
import { DRINKS, GRADES, MILKS, SCORE_KEYS, SWEETS, TIERS, TIER_COLOR, type Drink, type ScoreKey, type Tier } from '@/lib/constants';
import { createReview, fetchReview, shrinkPhoto } from '@/lib/data';
import { celebrate } from '@/lib/celebrate';
import { f1, scoreOf } from '@/lib/format';
import { milkLabel } from '@/lib/i18n';
import { useApp } from './app';
import { useT } from './i18n';
import { TagInput, withTag } from './TagInput';
import { Dialog, Icon, Seg } from './ui';

type Kind = 'cafe' | 'powder';
const initialScores = (): Record<ScoreKey | 'vibe', number> => ({ umami: 4, strong: 4, aroma: 4, color: 4, value: 4, vibe: 4 });

export type ComposePreset = { kind: Kind; name: string };

export function ReviewForm({ open, n, preset, onClose }: { open: boolean; /** Changes on every opening, so the form starts fresh. */ n: number; preset?: ComposePreset; onClose: () => void }) {
  const { t } = useT();
  return (
    <Dialog open={open} onClose={onClose} header={<h2>{t.form.title}</h2>} keepOpen>
      <Form key={n} preset={preset} onDone={onClose} />
    </Dialog>
  );
}

function Form({ preset, onDone }: { preset?: ComposePreset; onDone: () => void }) {
  const { me, toast, refresh, share } = useApp();
  const { t } = useT();
  const [kind, setKind] = useState<Kind>(preset?.kind ?? 'cafe');
  const [name, setName] = useState(preset?.name ?? '');
  const [menu, setMenu] = useState('');
  const [drink, setDrink] = useState<Drink>(preset?.kind === 'powder' ? 'powder' : 'latte');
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
      toast(t.form.badPhoto);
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
      if (r) share({ type: 'review', review: r, title: t.form.posted });
    } catch (x) {
      setErr(t.form.failed((x as Error).message));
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
          ['cafe', t.form.kindCafe],
          ['powder', t.form.kindPowder],
        ]}
        onChange={pickKind}
      />
      <div className="fs">
        <div className="step">
          <h3>
            <i>1</i>
            {powder ? t.form.step1Powder : t.form.step1Cafe}
          </h3>
          <label className="drop">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo.url} alt={t.form.chosenPhoto} />
            ) : (
              <span>
                <span className="ic">
                  <Icon name="camera" />
                </span>
                <b>{t.form.addPhoto}</b>
                <br />
                <small>{t.form.noPhoto}</small>
              </span>
            )}
            <input type="file" accept="image/*" onChange={(e) => onPhoto(e.target.files?.[0])} />
          </label>
          <div className="g2">
            <label>
              {powder ? t.form.powderName : t.form.cafeName}
              <input className="in" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={powder ? t.form.powderNamePh : t.form.cafeNamePh} />
            </label>
            <label>
              {powder ? t.form.size : t.form.menu}
              <input className="in" maxLength={80} value={menu} onChange={(e) => setMenu(e.target.value)} placeholder={powder ? t.form.sizePh : t.form.menuPh} />
            </label>
          </div>
          <div className="g2 pair">
            <label>
              {t.form.drinkType}
              <select className="in" value={drink} onChange={(e) => setDrink(e.target.value as Drink)}>
                {DRINKS.filter((k) => powder || k !== 'powder').map((k) => (
                  <option key={k} value={k}>
                    {t.drinks[k]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t.form.price}
              <input className="in" type="number" min={0} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="120" />
            </label>
          </div>
        </div>
        <div className="step">
          <h3>
            <i>2</i>
            {t.form.step2}
          </h3>
          {powder && (
            <div className="lb">
              {t.form.grade}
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
              {t.form.sweetness}
              <div className="pick">
                {SWEETS.map((s) => (
                  <button key={s} type="button" className={sweet === s ? 'on' : ''} onClick={() => setSweet(s)}>
                    {s}%
                  </button>
                ))}
              </div>
            </div>
            <label>
              {t.form.milk}
              <select className="in" value={milk} onChange={(e) => setMilk(e.target.value)}>
                {MILKS.map((m) => (
                  <option key={m} value={m}>
                    {milkLabel(t, m)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="step">
          <h3>
            <i>3</i>
            {t.form.step3}
          </h3>
          <div className="fs" style={{ margin: 0 }}>
            {keys.map((k) => (
              <div className="sl" key={k}>
                <label htmlFor={`s-${k}`}>{t.scores[k]}</label>
                <input id={`s-${k}`} type="range" min={1} max={5} step={0.5} style={{ ['--v' as string]: `${(scores[k] - 1) * 25}%` }} value={scores[k]} onChange={(e) => setScores({ ...scores, [k]: Number(e.target.value) })} />
                <output>{scores[k]}</output>
              </div>
            ))}
          </div>
        </div>
        <div className="step">
          <h3>
            <i>4</i>
            {t.form.step4}
          </h3>
          <TagInput tags={tags} onTags={setTags} draft={tagDraft} onDraft={setTagDraft} />
          <label>
            {t.form.link}
            <input className="in" inputMode="url" autoCapitalize="none" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
          </label>
          <label>
            {t.form.body}
            <textarea className="in" maxLength={240} value={body} onChange={(e) => setBody(e.target.value)} placeholder={t.form.bodyPh} />
          </label>
          <div className="lb">
            {t.form.tier}
            <div className="pick tsel">
              {[...TIERS, null].map((tr) => (
                <button
                  key={tr ?? 'none'}
                  type="button"
                  className={`${tier === tr ? 'on' : ''} ${tr ? '' : 'none'}`}
                  style={tr ? { background: TIER_COLOR[tr] } : undefined}
                  onClick={() => setTier(tr)}
                >
                  {tr ?? t.form.noTier}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="submit">
        {err && <p className="err">{err}</p>}
        <span className="avg">
          <small>{t.form.overall}</small>
          <b>{f1(scoreOf(scores))}</b>
        </span>
        <button className="btn pri lg" type="submit" disabled={busy}>
          {busy ? t.form.posting : t.form.post}
          {!busy && <Icon name="arrow" />}
        </button>
      </div>
    </form>
  );
}
