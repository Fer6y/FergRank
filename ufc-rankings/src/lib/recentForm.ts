// The last-five strip, assembled once for every surface that shows it (division
// rows, the champion line, the fighter hero) so they cannot disagree. A pure read
// of the Elo trace plus the title-fight ledger. Display only.
import type { FightTrace } from './eloEngine';
import { isTitleFight } from './titleFights';
import type { RecentFight } from './types';

export function recentForm(fighterName: string, history: FightTrace[]): RecentFight[] {
  return history.slice(0, 5).map((f) => ({
    result: f.result,
    date: f.date.slice(0, 10),
    opponentName: f.opponentName,
    method: f.method,
    round: f.round,
    isTitle: isTitleFight(fighterName, f.opponentName, f.date, f.weightClass),
  }));
}
