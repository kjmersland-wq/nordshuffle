/** Nordshuffle-merket: en N av fire søyler, der diagonalen er et shuffle-slag (høyt – lavt). Samme som public/brand. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="8 8 48 48" className={className} aria-hidden="true" focusable="false">
      <rect x="8" y="8" width="12" height="48" fill="currentColor" />
      <rect x="22" y="8" width="9" height="26" fill="var(--primary)" />
      <rect x="33" y="30" width="9" height="26" fill="var(--accent)" />
      <rect x="44" y="8" width="12" height="48" fill="currentColor" />
    </svg>
  );
}
