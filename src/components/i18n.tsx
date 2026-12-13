'use client';

import { useRouter } from 'next/navigation';
import { createContext, use, useCallback, useMemo, useState, type ReactNode } from 'react';
import { LANG_COOKIE, dict, type Dict, type Lang } from '@/lib/i18n';

type I18n = { lang: Lang; t: Dict; setLang: (l: Lang) => void };
const Ctx = createContext<I18n | null>(null);

/** The words for the current language. */
export const useT = () => {
  const c = use(Ctx);
  if (!c) throw new Error('useT outside LangProvider');
  return c;
};

/** `lang` comes from the cookie, read by the root layout so the first paint is already right. */
export function LangProvider({ lang: initial, children }: { lang: Lang; children: ReactNode }) {
  const router = useRouter();
  const [lang, setState] = useState(initial);
  // A new value from the server (after a refresh) wins over the one picked here.
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setState(initial);
  }

  const setLang = useCallback(
    (l: Lang) => {
      document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = l;
      setState(l);
      // Page titles and other server-made text follow on the next render.
      router.refresh();
    },
    [router],
  );

  const value = useMemo(() => ({ lang, t: dict(lang), setLang }), [lang, setLang]);
  return <Ctx value={value}>{children}</Ctx>;
}

/** A small EN / ไทย button. */
export function LangSwitch({ className = '' }: { className?: string }) {
  const { lang, t, setLang } = useT();
  return (
    <button type="button" className={`langsw ${className}`} onClick={() => setLang(lang === 'en' ? 'th' : 'en')} aria-label={t.common.switchToLabel} title={t.common.switchToLabel}>
      <svg className="i" viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </svg>
      {t.common.switchTo}
    </button>
  );
}
