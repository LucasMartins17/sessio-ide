import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/geist/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Sessio IDE', template: '%s · Sessio IDE' },
  description: 'A lightweight, mobile-first code editor with temporary workspaces. Code anywhere. Keep what matters.',
  applicationName: 'Sessio IDE',
};

export const viewport: Viewport = {
  themeColor: '#101218',
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
