'use client';

import { useApp } from './app';
import { AuthScreen, Splash } from './AuthScreen';
import { Feed } from './Feed';

/** The feed when signed in, otherwise the sign-in screen. */
export function Home() {
  const { ready, me } = useApp();
  if (!ready) return <Splash />;
  return me ? <Feed /> : <AuthScreen />;
}
