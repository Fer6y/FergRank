// ─────────────────────────────────────────────────────────────────────────
//  divisionView.ts — everything the division page shows on top of a ranking.
//
//  The server-rendered page and /api/rankings both go through this, so the first
//  paint and a re-ranked view always carry the same fields. Display only: it
//  reads the finished ranking and never touches scoring.
// ─────────────────────────────────────────────────────────────────────────

import { attachDistinctions } from './distinctions';
import { getFighterHistory } from './eloEngine';
import { fetchOfficialRankings, getOfficialRankingsForDivision } from './fetchOfficialRankings';
import { officialNumber } from './fighterDisplay';
import { attachMedia } from './fighterMedia';
import type { LoadedData } from './loadData';
import { buildNameIndex, resolveNameToId } from './nameResolver';
import { recentForm } from './recentForm';
import { getRegistry } from './registry';
import type { DivisionRankings } from './types';

export async function buildDivisionView(
  rankings: DivisionRankings,
  data: LoadedData
): Promise<DivisionRankings> {
  const { fighters } = rankings;
  attachMedia(fighters);
  attachDistinctions(data, fighters);
  for (const f of fighters) f.recentForm = recentForm(f.fullName, getFighterHistory(data, f.fighterId));

  // Contenders the UFC ranks that we don't. Stated on the page, never dropped
  // silently. Matched by id (same resolution order as the engine), so two
  // fighters sharing a UFC rank can't hide each other.
  const ours = new Set(fighters.map((f) => f.fighterId));
  const index = buildNameIndex(data.fighters);
  const registry = getRegistry();
  const notInOurList = getOfficialRankingsForDivision(await fetchOfficialRankings(), rankings.division).flatMap((o) => {
    const ufcRank = officialNumber(o.rank);
    if (ufcRank == null) return [];
    const id = registry.resolve(o.name) ?? resolveNameToId(o.name, index);
    if (id && ours.has(id)) return [];
    const home = id ? data.fighterMap.get(id)?.weightClass : undefined;
    return [{ ufcRank, name: o.name, listedIn: home && home !== rankings.division ? home : undefined }];
  });

  return { ...rankings, notInOurList };
}
