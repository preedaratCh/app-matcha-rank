export const MAX_TAG_LENGTH = 30;

/** A typed tag as it is stored: no #, commas or repeated spaces. */
export const cleanTag = (s: string) =>
  s
    .normalize('NFC')
    .replace(/[​⁠﻿]/g, '')
    .replace(/[\s,#＃]+/g, ' ')
    .trim();

/** Tags with the same key are one tag: letter case and spaces do not matter. */
export const tagKey = (s: string) => cleanTag(s).toLowerCase().replace(/ /g, '');

/** Also ignores Thai tone marks, hyphens and the like, to find tags that are probably meant to be the same. */
const looseKey = (s: string) => tagKey(s).replace(/[็-๎\-_.]/g, '');

/** The known tags that match what is being typed: the closest first, then in the order given (most used). */
export function suggestTags(typed: string, known: string[], max = 8): string[] {
  const key = looseKey(typed);
  if (!key) return known.slice(0, max);
  const rank = (t: string) => {
    const k = looseKey(t);
    return k === key ? 0 : k.startsWith(key) ? 1 : k.includes(key) ? 2 : key.includes(k) ? 3 : 4;
  };
  return known
    .map((t) => [t, rank(t)] as const)
    .filter(([, r]) => r < 4)
    .sort((a, b) => a[1] - b[1])
    .slice(0, max)
    .map(([t]) => t);
}
