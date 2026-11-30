import { ImageResponse } from 'next/og';

export const alt = 'Sessio IDE. Code anywhere. Keep what matters.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', width: '100%', height: '100%', padding: 88, background: '#101218', color: '#f8fafc' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 22, fontSize: 38 }}>
        <svg width="72" height="72" viewBox="0 0 40 40">
          <rect x="1" y="1" width="38" height="38" rx="10" fill="#211b35" stroke="#49366a" />
          <path d="m14 14-6 6 6 6m12-12 6 6-6 6m-4-15-4 18" fill="none" stroke="#c4b0ff" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" />
        </svg>
        Sessio IDE
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 38, fontSize: 78, fontWeight: 700 }}>
        <span>Code anywhere.</span>
        <span style={{ color: '#a78bfa' }}>Keep what matters.</span>
      </div>
      <span style={{ marginTop: 38, color: '#94a3b8', fontSize: 26 }}>Public Alpha · v0.1.0-alpha</span>
    </div>,
    size,
  );
}
