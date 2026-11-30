import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/geist/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import './globals.css';

const description = 'A lightweight, mobile-first code editor with temporary workspaces. Code anywhere. Keep what matters.';
const deploymentHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;

export const metadata: Metadata = {
  metadataBase: new URL(deploymentHost ? `https://${deploymentHost}` : 'http://localhost:3000'),
  title: { default: 'Sessio IDE', template: '%s · Sessio IDE' },
  description,
  applicationName: 'Sessio IDE',
  openGraph: { type: 'website', title: 'Sessio IDE · Public Alpha', siteName: 'Sessio IDE', description },
  twitter: { card: 'summary_large_image', title: 'Sessio IDE · Public Alpha', description, images: ['/opengraph-image'] },
};

export const viewport: Viewport = {
  themeColor: '#101218',
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
