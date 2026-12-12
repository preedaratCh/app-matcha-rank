'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { fetchFollowing, fetchMyLikes, setFollow, setLike } from '@/lib/data';
import type { FeedReview, Profile } from '@/lib/types';
import { Icon, Logo } from './ui';
import { ReviewForm } from './ReviewForm';
import { ReviewDialog } from './ReviewDetail';
import { ShareDialog, type ShareTarget } from './ShareDialog';

type App = {
  ready: boolean;
  session: Session | null;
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
  compose: () => void;
  openReview: (id: string, focusComments?: boolean) => void;
  share: (t: ShareTarget) => void;
  reloadMe: () => Promise<void>;
};

const Ctx = createContext<App | null>(null);
export const useApp = () => {
  const c = use(Ctx);
  if (!c) throw new Error('useApp outside AppProvider');
  return c;
};

export function AppProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<Profile | null>(null);
  const [likes, setLikes] = useState<Set<string>>(new Set());
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [version, setVersion] = useState(0);
  const [msg, setMsg] = useState<{ text: string; n: number } | null>(null);
  const [composing, setComposing] = useState(false);
  const [detail, setDetail] = useState<{ id: string; comments: boolean } | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const toastRef = useRef<HTMLDivElement>(null);
  const toast = useCallback((text: string) => {
    // Re-showing the popover puts it above any dialog opened since the last toast.
    const el = toastRef.current;
    if (el?.matches(':popover-open')) el.hidePopover();
    el?.showPopover();
    setMsg((m) => ({ text, n: (m?.n ?? 0) + 1 }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2400);
  }, []);

  const loadUser = useCallback(async (s: Session | null) => {
    if (!s) {
      setMe(null);
      setLikes(new Set());
      setFollowing(new Set());
      return;
    }
    const uid = s.user.id;
    const [{ data: p }, l, f] = await Promise.all([
      supabase().from('profiles').select('id, handle, display_name, bio, hue').eq('id', uid).maybeSingle(),
      fetchMyLikes(uid).catch(() => new Set<string>()),
      fetchFollowing(uid).catch(() => []),
    ]);
    setMe(p as Profile | null);
    setLikes(l);
    setFollowing(new Set(f));
  }, []);

  useEffect(() => {
    const sb = supabase();
    sb.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadUser(data.session);
      setReady(true);
    });
    const { data: sub } = sb.auth.onAuthStateChange((event, s) => {
      if (event === 'INITIAL_SESSION') return;
      setSession(s);
      loadUser(s).then(() => setVersion((v) => v + 1));
    });
    return () => sub.subscription.unsubscribe();
  }, [loadUser]);

  const requireAuth = useCallback(() => {
    if (session) return true;
    toast('เข้าสู่ระบบก่อนนะ');
    router.push('/login');
    return false;
  }, [session, router, toast]);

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
        await setLike(me.id, r.id, next);
      } catch {
        toast('กดถูกใจไม่สำเร็จ ลองใหม่อีกครั้ง');
        setLikes((s) => {
          const n = new Set(s);
          if (next) n.delete(r.id);
          else n.add(r.id);
          return n;
        });
      }
    },
    [likes, me, requireAuth, toast],
  );

  const toggleFollow = useCallback(
    async (userId: string) => {
      if (!requireAuth() || !me) return;
      const next = !following.has(userId);
      try {
        await setFollow(me.id, userId, next);
        setFollowing((s) => {
          const n = new Set(s);
          if (next) n.add(userId);
          else n.delete(userId);
          return n;
        });
        toast(next ? 'ติดตามแล้ว' : 'เลิกติดตามแล้ว');
        setVersion((v) => v + 1);
      } catch {
        toast('ทำรายการไม่สำเร็จ');
      }
    },
    [following, me, requireAuth, toast],
  );

  const value = useMemo<App>(
    () => ({
      ready,
      session,
      me,
      likes,
      following,
      version,
      refresh: () => setVersion((v) => v + 1),
      toast,
      requireAuth,
      toggleLike,
      toggleFollow,
      compose: () => {
        if (requireAuth()) setComposing(true);
      },
      openReview: (id, comments = false) => setDetail({ id, comments }),
      share: (t) => setShareTarget(t),
      reloadMe: () => loadUser(session),
    }),
    [ready, session, me, likes, following, version, toast, requireAuth, toggleLike, toggleFollow, loadUser],
  );

  return (
    <Ctx value={value}>
      {children}
      <ReviewForm open={composing} onClose={() => setComposing(false)} />
      <ReviewDialog target={detail} onClose={() => setDetail(null)} />
      <ShareDialog target={shareTarget} onClose={() => setShareTarget(null)} />
      <div ref={toastRef} popover="manual" className={`toast ${msg ? 'on' : ''}`} role="status">
        {msg?.text}
      </div>
    </Ctx>
  );
}

const NAV = [
  { href: '/', label: 'ฟีด', short: 'ฟีด', icon: 'home' as const },
  { href: '/ranking', label: 'อันดับรวม', short: 'อันดับ', icon: 'trophy' as const },
  { href: '/lists', label: 'ลิสต์ของฉัน', short: 'ลิสต์', icon: 'list' as const },
];

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { me, compose, session } = useApp();
  const meHref = me ? `/u/${me.handle}` : '/login';
  const on = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  const meOn = me ? path === `/u/${me.handle}` : path === '/login';
  return (
    <>
      <header className="top">
        <div className="wrap">
          <Link className="logo" href="/">
            <Logo />
          </Link>
          <nav className="tn">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className={on(n.href) ? 'on' : ''}>
                {n.label}
              </Link>
            ))}
            <Link href={meHref} className={meOn ? 'on' : ''}>
              {session ? 'โปรไฟล์' : 'เข้าสู่ระบบ'}
            </Link>
          </nav>
          <button className="btn pri newb" type="button" onClick={compose}>
            <Icon name="plus" />
            เขียนรีวิว
          </button>
        </div>
      </header>
      <main className="wrap">{children}</main>
      <footer>
        <div className="wrap">Matcha Rank · รีวิว จัดอันดับ และแชร์มัทฉะแก้วโปรดของคุณ</div>
      </footer>
      <nav className="bnav" aria-label="เมนูหลัก">
        {NAV.slice(0, 2).map((n) => (
          <Link key={n.href} href={n.href} className={on(n.href) ? 'on' : ''}>
            <Icon name={n.icon} />
            {n.short}
          </Link>
        ))}
        <button type="button" className="plus" onClick={compose} aria-label="เขียนรีวิว">
          <span>
            <Icon name="plus" />
          </span>
        </button>
        <Link href="/lists" className={on('/lists') ? 'on' : ''}>
          <Icon name="list" />
          ลิสต์
        </Link>
        <Link href={meHref} className={meOn ? 'on' : ''}>
          <Icon name="user" />
          {session ? 'ฉัน' : 'เข้าระบบ'}
        </Link>
      </nav>
    </>
  );
}
