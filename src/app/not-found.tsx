import Link from 'next/link';
import { Brand } from '@/components/ui/brand';

export default function NotFound() {
  return (
    <main className="route-message">
      <Brand />
      <h1>Page not found</h1>
      <p>Check the address or open a new local workspace.</p>
      <div><Link href="/" className="button">Return home</Link><Link href="/workspace/new" className="button button-primary" prefetch={false}>Open Workspace</Link></div>
    </main>
  );
}
