import { Suspense } from 'react';
import { Splash } from '@/components/AuthScreen';
import { Home } from '@/components/Home';

export default function HomePage() {
  return (
    <Suspense fallback={<Splash />}>
      <Home />
    </Suspense>
  );
}
