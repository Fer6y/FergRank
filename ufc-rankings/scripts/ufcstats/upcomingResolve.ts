// Pure helpers for buildUpcomingFromUfcCom's fighter-id resolution, split out so
// they can be unit-tested (the builder module runs main() on import).
import type { Fighter } from '../../src/lib/types';

// Sanity guard on a name match: a men's-division bout must not resolve to a
// women's-roster fighter (or vice versa) — an absurd match is worse than none.
//
// The roster's Gender is only EVIDENCE when the row also carries a Weight_Class.
// The scrape that built Fighters_Stats.csv leaves Weight_Class blank for a
// fighter whose bouts were all catch/open weight and then defaults Gender to
// "Male" — a placeholder, not a fact. Reading it as fact dropped Regina Tarin
// (blank class, "Male", one catch-weight women's bout) from the 2026-09-12 Noche
// UFC card: her name resolved, the guard threw the id away, and /upcoming
// rendered no model read. loadData now places such rows from the fight record
// where it can; for the rows it can't (the 1994–99 open-weight era), the gender
// is unknown and the guard must stay silent rather than trust the default.
export function crossGenderMismatch(fighter: Fighter | undefined, boutWeightClass: string): boolean {
  if (!fighter || !fighter.gender || !fighter.weightClass) return false;
  const womensBout = /women/i.test(boutWeightClass);
  return (fighter.gender === 'Female') !== womensBout;
}
