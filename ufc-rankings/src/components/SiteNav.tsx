'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// `also` lists the routes that live under an item without sharing its path.
const ITEMS: { href: string; label: string; also?: string[] }[] = [
  { href: '/', label: 'Rankings', also: ['/division', '/fighter'] },
  { href: '/upcoming', label: 'Upcoming' },
  { href: '/prospects', label: 'Prospects' },
  { href: '/contender-series', label: 'Contender Series' },
  { href: '/p4p', label: 'P4P' },
  { href: '/leaderboards', label: 'Leaderboards' },
  { href: '/compare', label: 'Compare' },
  { href: '/odds', label: 'Odds' },
];

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

export default function SiteNav() {
  const path = usePathname();
  return ITEMS.map(({ href, label, also = [] }) => {
    const active = (href === '/' ? path === '/' : under(path, href)) || also.some((b) => under(path, b));
    return (
      <Link key={href} href={href} aria-current={active ? 'page' : undefined}>
        {label}
      </Link>
    );
  });
}
