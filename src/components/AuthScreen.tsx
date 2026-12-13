'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { TIER_COLOR, type Drink, type Provider, type Tier } from '@/lib/constants';
import { inLine } from '@/lib/browser';
import { fetchProviders, signInDemo } from '@/lib/data';
import { signInWithLiff } from '@/lib/liff';
import { useApp } from './app';
import { LangSwitch, useT } from './i18n';
import { inviterHandle } from './Invite';
import Link from 'next/link';
import { Cup, Icon, bgOf, tintOf } from './ui';

const noSubscribe = () => () => {};

const CARDS: [Drink, Tier][] = [
  ['latte', 'A'],
  ['strawberry', 'S'],
  ['yuzu', 'B'],
];

const LOGO: Record<Provider, React.ReactNode> = {
  line: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="#fff" d="M12 3C6.5 3 2 6.6 2 11c0 4 3.6 7.3 8.4 7.9.3.1.8.2.9.5.1.3.1.7 0 1l-.1.8c0 .3-.2 1 .9.5 1.1-.4 5.9-3.5 8-5.9C21.5 14.2 22 12.7 22 11c0-4.4-4.5-8-10-8z" />
      <path fill="none" stroke="#06c755" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" d="M6 9v4h1.8M9.7 9v4M11.7 13V9l2.6 4V9M18.2 9h-2v4h2M16.2 11h1.8" />
    </svg>
  ),
  google: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285f4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34a853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#fbbc05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84z" />
      <path fill="#ea4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  ),
  facebook: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="#fff" d="M13.7 22v-8.2h2.8l.5-3.3h-3.3V8.4c0-.9.4-1.8 1.8-1.8H17V3.8S15.7 3.5 14.5 3.5c-2.5 0-4.2 1.5-4.2 4.3v2.7H7.4v3.3h2.9V22z" />
    </svg>
  ),
};

/** The wordmark for the green panel, which is dark in both colour schemes. */
const Mark = () => (
  // eslint-disable-next-line @next/next/no-img-element
  <img className="amark" src="/brand/wordmark-dark.png" alt="Matcha Rank" width={720} height={134} />
);

/** Shown on the home page until we know whether someone is signed in. */
export function Splash() {
  return (
    <div className="splash">
      <Mark />
    </div>
  );
}

/** Full-screen sign-in: the home page for anyone who is signed out, and /login. Needs a Suspense boundary. */
export function AuthScreen() {
  const { reloadMe, toast } = useApp();
  const { t } = useT();
  const problem = useSearchParams().get('error');
  const [options, setOptions] = useState<{ providers: Provider[]; demo: boolean; noGoogle: boolean } | null>(null);
  const [offline, setOffline] = useState(false);
  const [going, setGoing] = useState<Provider | null>(null);
  // Read after hydration: the server does not know about the cookie's invite note.
  const inviter = useSyncExternalStore(noSubscribe, inviterHandle, () => null);

  useEffect(() => {
    fetchProviders()
      .then((o) => {
        const noGoogle = inLine() && o.providers.includes('google');
        setOptions({ ...o, noGoogle, providers: noGoogle ? o.providers.filter((p) => p !== 'google') : o.providers });
      })
      .catch(() => setOffline(true));
    // Coming back with the browser's Back button restores the page as it was left.
    const back = () => setGoing(null);
    window.addEventListener('pageshow', back);
    return () => window.removeEventListener('pageshow', back);
  }, []);

  /** Inside LIFF the LINE button signs in on the spot; anywhere else the link goes to the provider. */
  async function go(e: React.MouseEvent<HTMLAnchorElement>, p: Provider) {
    if (going) return e.preventDefault();
    setGoing(p);
    if (p !== 'line' || !inLine()) return;
    const { href } = e.currentTarget;
    e.preventDefault();
    try {
      if (!(await signInWithLiff(true))) return location.assign(href);
      await reloadMe();
    } catch (x) {
      toast((x as Error).message);
      setGoing(null);
    }
  }

  async function demo() {
    try {
      await signInDemo();
      await reloadMe();
    } catch (e) {
      toast((e as Error).message);
    }
  }

  const message = offline
    ? t.auth.offline
    : options?.providers.length === 0 && !options.noGoogle
      ? t.auth.closed
      : problem && (t.auth.errors[problem as keyof typeof t.auth.errors] ?? t.auth.errors.failed);

  return (
    <div className="ascreen">
      <div className="aart">
        <Mark />
        <div className="afan" aria-hidden>
          {CARDS.map(([drink, tier]) => (
            <div key={drink} className="live" style={{ background: bgOf(drink), ...tintOf(drink) }}>
              <Cup drink={drink} color={5} />
              <b style={{ background: TIER_COLOR[tier] }}>{tier}</b>
            </div>
          ))}
        </div>
        <div className="afeat" aria-hidden>
          <span>
            <Icon name="sparkle" />
            {t.auth.feat1}
          </span>
          <span>
            <Icon name="list" />
            {t.auth.feat2}
          </span>
          <span>
            <Icon name="share" />
            {t.auth.feat3}
          </span>
        </div>
      </div>
      <div className="asheet">
        <LangSwitch className="alang" />
        <div>
          <span className="eyebrow">Matcha Rank</span>
          <h1>{t.auth.title}</h1>
          <p className="asub">{t.auth.sub}</p>
          {inviter && (
            <p className="invited">
              <Icon name="hand" />
              {t.invite.from(inviter)}
            </p>
          )}
          {message && (
            <p className="err" role="alert">
              {message}
            </p>
          )}
          <div className="aopts">
            {options?.providers.map((p) => (
              // A full page load, not a <Link>: the address redirects to the provider.
              <a key={p} className={`soc-${p}`} href={`/api/oauth/${p}${p === 'line' && problem === 'lost' ? '?stay=1' : ''}`} aria-disabled={going !== null} onClick={(e) => go(e, p)}>
                {LOGO[p]}
                {going === p ? t.auth.opening : t.auth.with(t.providers[p])}
              </a>
            ))}
          </div>
          {options?.noGoogle && <p className="note">{t.auth.noGoogle}</p>}
          <Link className="peek" href="/ranking">
            {t.auth.peek}
            <Icon name="arrow" />
          </Link>
          {options?.demo && (
            <button className="ademo" type="button" onClick={demo}>
              {t.auth.demo}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
