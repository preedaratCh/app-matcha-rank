'use client';

import { useRouter } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { useApp } from '@/components/app';
import { AuthScreen, Splash } from '@/components/AuthScreen';

export default function LoginPage() {
  const router = useRouter();
  const { me } = useApp();

  useEffect(() => {
    if (me) router.replace('/');
  }, [me, router]);

  return <Suspense fallback={<Splash />}>{me ? <Splash /> : <AuthScreen />}</Suspense>;
}
