'use client';

import Link from 'next/link';
import { Brand } from '@/components/ui/brand';

export default function RouteError({ reset }: { reset: () => void }) {
  return (
    <main className="route-message">
      <Brand />
      <h1>Sessio couldn’t load this page</h1>
      <div><Link href="/" className="button">Return home</Link><button type="button" className="button button-primary" onClick={reset}>Try again</button></div>
    </main>
  );
}
