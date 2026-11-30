/** The LetterLens mark: same drawing as public/favicon.svg (envelope + lens), in the current text colour. */
export default function Logo({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden focusable="false">
      <rect x="2" y="6" width="22" height="16" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M3.5 8 13 15l9.5-7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="21.5" cy="20.5" r="6" fill="var(--marker)" stroke="currentColor" strokeWidth="3" />
      <path d="m26 25 4 4" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}
