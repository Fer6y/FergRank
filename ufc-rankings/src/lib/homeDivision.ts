// ─────────────────────────────────────────────────────────────────────────
//  homeDivision.ts — which ONE division a fighter belongs to.
//
//  Fighters_Stats.csv assigns a division once, when the file is built. A fighter
//  who moved after that was dropped from the old division (latest fight elsewhere)
//  and never added to the new one (CSV class didn't match): 16 ranked-calibre
//  fighters were on no list on 2027-01-01. So the class is re-derived at load:
//
//    1. a manual divisionOverrides entry;
//    2. the division the UFC ranks them in, when it ranks them in exactly one;
//    3. the division of their latest named-division bout inside the recency window.
//       If the UFC lists them in several, the latest bout picks among those;
//    4. otherwise the CSV class stands (long-retired fighters keep their career home).
//
//  loadData writes the result to fighter.weightClass, so rankings, profiles, search
//  and prospects all read one answer and nobody is ranked twice.
//
//  Delete step 3 if Fighters_Stats.csv is ever rebuilt with every ingest.
// ─────────────────────────────────────────────────────────────────────────

import { RANKING_CONFIG } from './rankingConfig';
import { ALL_DIVISIONS, type Fight, type Fighter, type OfficialRankingsMap } from './types';
import { buildNameIndex, resolveNameToId } from './nameResolver';
import { getRegistry } from './registry';

export function monthsBetween(d1: Date, d2: Date): number {
  return (d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24 * 30.44);
}

export function isBeyondCutoff(fightDate: Date | null, now: Date): boolean {
  if (!fightDate) return true;
  return monthsBetween(fightDate, now) > RANKING_CONFIG.recencyCutoffMonths;
}

const DIVISION_SET: ReadonlySet<string> = new Set(ALL_DIVISIONS);

// A bout's division, "Interim " stripped; null for catch/open weight and tournaments.
export function namedDivision(wc: string): string | null {
  const w = (wc || '').trim().replace(/^Interim\s+/i, '');
  return DIVISION_SET.has(w) ? w : null;
}

export function latestDivision(fights: Fight[], now: Date): string | null {
  let best: { division: string; time: number } | null = null;
  for (const f of fights) {
    if (!f.eventDate || isBeyondCutoff(f.eventDate, now)) continue;
    const division = namedDivision(f.weightClass);
    const time = f.eventDate.getTime();
    if (division && (!best || time > best.time)) best = { division, time };
  }
  return best?.division ?? null;
}

// `official` = every division the UFC currently ranks the fighter in, best rank first.
export function placeFighter(csvDivision: string, latest: string | null, official: string[]): string {
  if (official.length === 1) return official[0];
  if (official.length > 1) return latest && official.includes(latest) ? latest : official[0];
  return latest ?? csvDivision;
}

// UFC.com names → our ids: the curated registry first, then the fuzzy matcher.
export function officialNameResolver(fighters: Fighter[]): (name: string) => string | null {
  const nameIndex = buildNameIndex(fighters);
  const registry = getRegistry();
  return (name) => registry.resolve(name) ?? resolveNameToId(name, nameIndex);
}

// fighterId → the division(s) the UFC ranks them in, best rank first. A manual
// override replaces whatever the UFC lists.
export function officialDivisionsById(
  rankings: OfficialRankingsMap,
  resolve: (name: string) => string | null,
): Map<string, string[]> {
  const listed = new Map<string, { division: string; rank: number }[]>();
  for (const [division, rows] of Object.entries(rankings)) {
    if (!DIVISION_SET.has(division)) continue;
    for (const row of rows) {
      const id = resolve(row.name);
      if (!id) continue;
      const rank = row.rank === 'C' ? 0 : Number(row.rank);
      listed.set(id, [...(listed.get(id) ?? []), { division, rank }]);
    }
  }
  const out = new Map<string, string[]>();
  for (const [id, rows] of listed) {
    out.set(id, [...new Set(rows.sort((a, b) => a.rank - b.rank).map((r) => r.division))]);
  }
  for (const [name, override] of Object.entries(RANKING_CONFIG.divisionOverrides)) {
    const id = resolve(name);
    if (id) out.set(id, [override.division]);
  }
  return out;
}
