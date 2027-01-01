import Link from 'next/link';
import SearchTrigger from './SearchTrigger';
import SiteNav from './SiteNav';
import AnalystNavButton from './AnalystNavButton';

// The red broadcast bar. One nav list: it sits inline beside the wordmark on
// wide screens and drops to its own scrollable row below that, so every page
// stays reachable on a phone.
export default function SiteHeader() {
  return (
    <header className="site-top">
      <Link href="/" className="site-mark">
        FERGRANK
      </Link>
      <nav className="site-nav" aria-label="Main">
        <SiteNav />
        <AnalystNavButton />
      </nav>
      <SearchTrigger />
    </header>
  );
}
