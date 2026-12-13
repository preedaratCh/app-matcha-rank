import 'server-only';
import { cookies } from 'next/headers';
import { LANG_COOKIE, asLang, dict } from './i18n';

/** The visitor's language from their cookie; English when they have not picked one. */
export async function serverLang() {
  const lang = asLang((await cookies()).get(LANG_COOKIE)?.value);
  return { lang, t: dict(lang) };
}
