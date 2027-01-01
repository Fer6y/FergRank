'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { shortDivision } from '@/lib/divisions';
import { ALL_DIVISIONS } from '@/lib/types';

// Every weight class in one row. These are real links, so a division has its own
// URL. `onPick` may claim the click (return true) to switch in place instead,
// which is how custom weights survive a change of division.
export default function DivisionStrip({ active, onPick }: { active: string; onPick: (division: string) => boolean }) {
  const ref = useRef<HTMLElement>(null);
  // On a phone the strip scrolls: bring the current division into view. Sets
  // scrollLeft rather than scrollIntoView, which would also move the page.
  useEffect(() => {
    const strip = ref.current;
    const current = strip?.querySelector<HTMLElement>('[aria-current]');
    if (strip && current) strip.scrollLeft = current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2;
  }, [active]);

  return (
    <nav className="fr-divs" aria-label="Divisions" ref={ref}>
      {ALL_DIVISIONS.map((d) => (
        <Link
          key={d}
          href={`/division/${encodeURIComponent(d)}`}
          title={d}
          aria-current={d === active ? 'page' : undefined}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            if (onPick(d)) e.preventDefault();
          }}
        >
          <span className="long">{d}</span>
          <span className="short" aria-hidden>{shortDivision(d)}</span>
        </Link>
      ))}
    </nav>
  );
}
