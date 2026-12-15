import type { SVGProps } from 'react';

// Two pages with a shared fold. The first page and the sun form a lowercase i.
export default function BrandMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 36 36" fill="currentColor" aria-hidden="true" focusable="false" {...props}>
      <path d="M2 13C10.6 14.2 16.5 18.6 16.5 26.2V34C12.3 30.1 7 28.2 2 27.7Z" />
      <path d="M19.5 34V20.8C19.5 12 24.4 6.1 34 2V15.5C34 24.9 26 25.5 19.5 34Z" />
      <circle cx="10" cy="7.5" r="4.25" fill="var(--sun, #b88032)" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="inkWordmark">
      <BrandMark />
      <span>
        Ink<i>&amp;</i>Code
      </span>
    </span>
  );
}
