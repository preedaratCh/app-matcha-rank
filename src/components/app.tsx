'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { fetchMe, setFollow, setLike } from '@/lib/data';
import { liffLinkSettled, signInWithLiff, startLiff } from '@/lib/liff';
import type { FeedReview, Profile } from '@/lib/types';
import { LangSwitch, useT } from './i18n';
import { Avatar, Icon, Logo, useSlidingPill } from './ui';
import { ReviewForm, type ComposePreset } from './ReviewForm';
import { ReviewDialog } from './ReviewDetail';
import { ShareDialog, type ShareTarget } from './ShareDialog';

type App = {
  ready: boolean;
  me: Profile | null;
  likes: Set<string>;
  following: Set<string>;
  /** Bumped after any change, so pages refetch. */
  version: number;
  refresh: () => void;
  toast: (msg: string) => void;
  /** Returns false (and goes to sign-in) when nobody is signed in. */
  requireAuth: () => boolean;
  toggleLike: (r: Pick<FeedReview, 'id'>, on?: boolean) => Promise<void>;
  toggleFollow: (userId: string) => Promise<void>;
  /** Opens the review form, with the place filled in when one is given. */
  compose: (preset?: ComposePreset) => void;
  /** `from` is the review already on screen and its picture, which then grows into the dialog. */
  openReview: (id: string, focusComments?: boolean, from?: { review: FeedReview; el: Element | null }) => void;
  share: (t: ShareTarget) => void;
  /** Call after signing in or out, or editing the profile. */
  reloadMe: () => Promise<void>;
};

const Ctx = createContext<App | null>(null);
export const useApp = () => {
  const c = use(Ctx);
  if (!c) throw new Error('useApp outside AppProvider');
  return c;
};

export function AppProvider({ children }: { children: ReactNode }) {
  const { t } = useT();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Profile | null>(null);
  const [likes, setLikes] = useState<Set<string>>(new Set());
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [version, setVersion] = useState(0);
  // `on` is false while the toast slides away, so its text stays until it is gone.
  const [msg, setMsg] = useState<{ text: string; n: number; on: boolean } | null>(null);
  // `n` gives each opening a fresh form.
  const [composing, setComposing] = useState<{ n: number; preset?: ComposePreset } | null>(null);
  const [detail, setDetail] = useState<{ id: string; comments: boolean; seed?: FeedReview } | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const toastRef = useRef<HTMLDivElement>(null);
  const toast = useCallback((text: string) => {
    // Re-showing the popover puts it above any dialog opened since the last toast.
    const el = toastRef.current;
    if (el?.matches(':popover-open')) el.hidePopover();
    el?.showPopover();
    setMsg((m) => ({ text, n: (m?.n ?? 0) + 1, on: true }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg((m) => m && { ...m, on: false }), 2400);
  }, []);

  const reloadMe = useCallback(async () => {
    const d = await fetchMe();
    setMe(d?.profile ?? null);
    setLikes(new Set(d?.likes));
    setFollowing(new Set(d?.following));
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    void startLiff();
    (async () => {
      const d = await fetchMe();
      // Inside LINE we already know who this is, so they never see the sign-in screen.
      const signedIn = d ? d : (await signInWithLiff().catch(() => false)) ? await fetchMe() : null;
      await liffLinkSettled();
      return signedIn;
    })()
      .then((d) => {
        setMe(d?.profile ?? null);
        setLikes(new Set(d?.likes));
        setFollowing(new Set(d?.following));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const requireAuth = useCallback(() => {
    if (me) return true;
    toast(t.common.signInFirst);
    router.push('/login');
    return false;
  }, [me, router, toast, t]);

  const toggleLike = useCallback(
    async (r: Pick<FeedReview, 'id'>, on?: boolean) => {
      if (!requireAuth() || !me) return;
      const next = on ?? !likes.has(r.id);
      if (next === likes.has(r.id)) return;
      setLikes((s) => {
        const n = new Set(s);
        if (next) n.add(r.id);
        else n.delete(r.id);
        return n;
      });
      try {
        await setLike(r.id, next);
      } catch {
        toast(t.toast.likeFailed);
        setLikes((s) => {
          const n = new Set(s);
          if (next) n.delete(r.id);
          else n.add(r.id);
          return n;
        });
      }
    },
    [likes, me, requireAuth, toast, t],
  );

  const toggleFollow = useCallback(
    async (userId: string) => {
      if (!requireAuth() || !me) return;
      const next = !following.has(userId);
      try {
        await setFollow(userId, next);
        setFollowing((s) => {
          const n = new Set(s);
          if (next) n.add(userId);
          else n.delete(userId);
          return n;
        });
        toast(next ? t.toast.followed : t.toast.unfollowed);
        setVersion((v) => v + 1);
      } catch {
        toast(t.toast.actionFailed);
      }
    },
    [following, me, requireAuth, toast, t],
  );

  /** Opens the review; where the browser can, the tapped picture morphs into the dialog's picture. */
  const openWithMorph = useCallback((next: { id: string; comments: boolean; seed?: FeedReview }, el: Element | null) => {
    const src = el as HTMLElement | null;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!src || !next.seed || !document.startViewTransition || reduce) return setDetail(next);
    const html = document.documentElement;
    src.style.viewTransitionName = 'hero';
    html.dataset.morph = '';
    const vt = document.startViewTransition(() => {
      src.style.viewTransitionName = '';
      flushSync(() => setDetail(next));
    });
    vt.finished.finally(() => delete html.dataset.morph);
  }, []);

  const value = useMemo<App>(
    () => ({
      ready,
      me,
      likes,
      following,
      version,
      refresh: () => setVersion((v) => v + 1),
      toast,
      requireAuth,
      toggleLike,
      toggleFollow,
      compose: (preset) => {
        if (requireAuth()) setComposing((c) => ({ n: (c?.n ?? 0) + 1, preset }));
      },
      openReview: (id, comments = false, from) => openWithMorph({ id, comments, seed: from?.review }, from?.el ?? null),
      share: (t) => setShareTarget(t),
      reloadMe,
    }),
    [ready, me, likes, following, version, toast, requireAuth, toggleLike, toggleFollow, reloadMe, openWithMorph],
  );

  return (
    <Ctx value={value}>
      {children}
      <ReviewForm open={!!composing} n={composing?.n ?? 0} preset={composing?.preset} onClose={() => setComposing(null)} />
      <ReviewDialog target={detail} onClose={() => setDetail(null)} />
      <ShareDialog target={shareTarget} onClose={() => setShareTarget(null)} />
      <div ref={toastRef} popover="manual" className={`toast ${msg?.on ? 'on' : ''}`} role="status">
        <span className="tic" aria-hidden>
          <Icon name="leaf" />
        </span>
        {msg?.text}
      </div>
    </Ctx>
  );
}

const NAV = [
  { href: '/', key: 'feed', icon: 'home' },
  { href: '/ranking', key: 'ranking', icon: 'trophy' },
  { href: '/lists', key: 'lists', icon: 'list' },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { me, compose } = useApp();
  const { t } = useT();
  const meHref = me ? `/u/${me.handle}` : '/login';
  const on = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  const meOn = me ? path === `/u/${me.handle}` : path === '/login';
  const [nav, pill] = useSlidingPill<HTMLElement>(path);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Sign-in fills the screen, without the app's menus.
  if (path === '/login' || (path === '/' && !me)) return <main className="full">{children}</main>;
  return (
    <>
      <header className={`top ${scrolled ? 'scrolled' : ''}`}>
        <div className="wrap">
          <Link className="logo" href="/" aria-label={t.nav.home}>
            <Logo />
          </Link>
          <nav className="tn" ref={nav}>
            <span className="pill" style={pill} aria-hidden />
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className={on(n.href) ? 'on' : ''}>
                <Icon name={n.icon} />
                {t.nav[n.key]}
              </Link>
            ))}
          </nav>
          <div className="tright">
            <LangSwitch />
            {me ? (
              <>
                <button className="btn pri newb" type="button" onClick={() => compose()}>
                  <Icon name="plus" />
                  {t.common.writeReview}
                </button>
                <Link href={meHref} className={`me-link ${meOn ? 'on' : ''}`} aria-label={t.nav.myProfile}>
                  <Avatar name={me.display_name} hue={me.hue} size={38} />
                </Link>
              </>
            ) : (
              <Link className="btn pri" href="/login">
                {t.common.signIn}
              </Link>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">{children}</main>
      <footer>
        <div className="wrap">
          <div className="brand">
            <Logo />
            <span>{t.nav.tagline}</span>
          </div>
          <nav>
            {NAV.map((n) => (
              <Link key={n.href} href={n.href}>
                {t.nav[n.key]}
              </Link>
            ))}
            <LangSwitch className="foot" />
          </nav>
          <span>© {new Date().getFullYear()} Matcha Rank</span>
        </div>
      </footer>
      <nav className="bnav" aria-label={t.nav.main}>
        {NAV.slice(0, 2).map((n) => (
          <Link key={n.href} href={n.href} className={on(n.href) ? 'on' : ''}>
            <Icon name={n.icon} />
            {t.nav[n.key]}
          </Link>
        ))}
        <button type="button" className="plus" onClick={() => compose()} aria-label={t.common.writeReview}>
          <span>
            <Icon name="plus" />
          </span>
        </button>
        <Link href="/lists" className={on('/lists') ? 'on' : ''}>
          <Icon name="list" />
          {t.nav.listsShort}
        </Link>
        <Link href={meHref} className={meOn ? 'on' : ''}>
          <Icon name="user" />
          {me ? t.nav.me : t.common.signIn}
        </Link>
      </nav>
    </>
  );
}
