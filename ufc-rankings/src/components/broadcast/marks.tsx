// Small marks shared by the division and fighter pages. No hooks, so they render
// in server and client components alike.
import type { RecentFight } from '@/lib/types';
import { methodLabel, signed } from '@/lib/fighterDisplay';

// Our rank against the UFC's. `gap` comes from rankGap(); null = the UFC does not
// rank them, which is stated rather than left blank.
export function GapChip({ gap }: { gap: number | null }) {
  if (gap == null) return <span className="fr-gap nr" title="The UFC does not rank them">Unranked</span>;
  const places = `${Math.abs(gap)} place${Math.abs(gap) === 1 ? '' : 's'}`;
  const title = gap === 0 ? 'Same as the UFC' : `We rank them ${places} ${gap > 0 ? 'higher' : 'lower'} than the UFC`;
  return (
    <span className={`fr-gap ${gap > 0 ? 'up' : gap < 0 ? 'dn' : 'eq'}`} title={title}>
      {gap === 0 ? 'Same' : signed(gap)}
    </span>
  );
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Formatted from the string, not a Date, so server and browser time zones can't disagree.
export const monthYear = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1] ?? ''} ${iso.slice(0, 4)}`.trim();

// Last five results, newest first (the same order as /upcoming). A gold rule
// marks a title fight.
export function FormStrip({ fights, showYears = false }: { fights: RecentFight[]; showYears?: boolean }) {
  if (fights.length === 0) return null;
  const first = fights[0].date.slice(0, 4);
  const last = fights[fights.length - 1].date.slice(0, 4);
  return (
    <span className="fr-form">
      <span role="img" aria-label={`Last ${fights.length} fights, newest first: ${fights.map((f) => f.result).join(' ')}`}>
        {fights.map((f, i) => (
          <i
            key={i}
            className={`r-${f.result}${f.isTitle ? ' title' : ''}`}
            title={`${f.result} vs ${f.opponentName}, ${methodLabel(f.method, f.round)}, ${monthYear(f.date)}${f.isTitle ? ', title fight' : ''}`}
          >
            {f.result}
          </i>
        ))}
      </span>
      {showYears && (
        <small>
          <span>{first}</span>
          {fights.length > 1 && <span>{last}</span>}
        </small>
      )}
    </span>
  );
}
