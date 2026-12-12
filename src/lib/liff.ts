'use client';

import { inLine } from './browser';
import { fetchProviders, signInLiff } from './data';

type Liff = (typeof import('@line/liff'))['default'];

/** LINE adds these to the address when it opens a LIFF link; the SDK uses them to reach the linked page. */
const opened = () => /[?&]liff\./.test(location.search);

let started: Promise<Liff | null> | undefined;

/**
 * Starts LINE's SDK when the site is open as a LIFF app, and gives null everywhere else.
 * The SDK is large, so it is only downloaded inside LINE. Never rejects.
 */
export function startLiff(): Promise<Liff | null> {
  return (started ??= Promise.race([run(), new Promise<null>((ok) => setTimeout(ok, 10_000, null))]).catch((e) => {
    console.warn('LIFF did not start:', (e as Error).message);
    return null;
  }));
}

async function run() {
  if (!inLine() && !opened()) return null;
  const { liffId } = await fetchProviders();
  if (!liffId) return null;
  const { default: liff } = await import('@line/liff');
  // LINE's ordinary in-app browser is not LIFF: nobody is signed in to the SDK there.
  if (!liff.isInClient() && !opened()) return null;
  await liff.init({ liffId });
  return liff.isInClient() ? liff : null;
}

/** Resolves once the SDK has had the chance to move to the linked page (/r/… rather than the home page). */
export const liffLinkSettled = async () => {
  if (opened()) await startLiff();
};

const LEFT = 'matcha-signed-out';

/** Signing out inside LINE would be undone by the next reload without this. It lasts until the window is closed. */
export function rememberSignedOut() {
  try {
    sessionStorage.setItem(LEFT, '1');
  } catch {}
}

/** Signs in as the LINE user who opened the LIFF app. False when this is not LIFF, or they just signed out. */
export async function signInWithLiff(asked = false): Promise<boolean> {
  const token = (await startLiff())?.getAccessToken();
  if (!token) return false;
  try {
    if (!asked && sessionStorage.getItem(LEFT)) return false;
    sessionStorage.removeItem(LEFT);
  } catch {}
  await signInLiff(token);
  return true;
}
