export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <svg aria-hidden="true" viewBox="0 0 40 40" className="brand-mark">
        <rect x="1" y="1" width="38" height="38" rx="10" fill="var(--accent-surface)" stroke="var(--accent-border)" />
        <path d="m14 14-6 6 6 6m12-12 6 6-6 6m-4-15-4 18" fill="none" stroke="var(--accent-bright)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" />
      </svg>
      <span className={compact ? 'brand-word brand-word-compact' : 'brand-word'}>Sessio<span> IDE</span></span>
    </span>
  );
}
