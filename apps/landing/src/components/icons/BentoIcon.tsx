import type { SVGProps } from 'react';

/** Une boîte bento à trois cases : l'app web « Mon Bento Pop ». */
export function BentoIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect x="3" y="4" width="18" height="16" rx="4" />
      <path d="M3 12h18M13 4v8" />
    </svg>
  );
}
