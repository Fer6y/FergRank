import { getData } from '@/lib/dataCache';
import { generateDivisionRankings } from '@/lib/scoringEngine';
import { getFighterHistory } from '@/lib/eloEngine';
import { getFighterMedia } from '@/lib/fighterMedia';
import { getFighterProfile } from '@/lib/fighterProfile';
import { fetchOfficialRankings } from '@/lib/fetchOfficialRankings';
import type { RankedFighter } from '@/lib/types';

export interface Row {
  id: string; name: string; first: string; last: string; record: string;
  rank: number | null;        // contender rank; null = champion
  ufc: number | null;         // official contender rank; null = unranked (or champion)
  gap: number | null;         // + = we rank higher than the UFC does
  score: number; finish: number; acc: number; sos: number;
  heat: { score: number; finish: number; acc: number; sos: number }; // 0–1 within the 40
  form: string[]; head?: string; body?: string; nat?: string;
}

const DIVISION = 'Lightweight';
const SUBJECT = 'Grant Dawson';

const isChamp = (f: RankedFighter) => f.officialRank === 'C' || f.belt;

export async function buildSampleData() {
  const data = getData();
  const { fighters } = await generateDivisionRankings(DIVISION, data);

  const pct = (key: (f: RankedFighter) => number) => {
    const sorted = fighters.map(key).sort((a, b) => a - b);
    return (f: RankedFighter) => sorted.filter((v) => v < key(f)).length / (sorted.length - 1);
  };
  const h = {
    score: pct((f) => f.rankScore), finish: pct((f) => f.finishRate),
    acc: pct((f) => f.sigStrikeAccuracy), sos: pct((f) => f.strengthOfSchedule),
  };

  let n = 0;
  const rows: Row[] = fighters.map((f) => {
    const champ = isChamp(f);
    const rank = champ ? null : ++n;
    const ufc = !champ && f.officialRank ? Number(f.officialRank) : null;
    const [first, ...rest] = f.fullName.split(' ');
    const m = getFighterMedia(f.fighterId);
    return {
      id: f.fighterId, name: f.fullName, first, last: rest.join(' ') || first,
      record: f.record.replace(/-0$/, ''), rank, ufc,
      gap: rank !== null && ufc !== null ? ufc - rank : null,
      score: f.rankScore, finish: Math.min(100, Math.round(f.finishRate * 100)),
      acc: Math.round(f.sigStrikeAccuracy * 100), sos: Math.round(f.strengthOfSchedule),
      heat: { score: h.score(f), finish: h.finish(f), acc: h.acc(f), sos: h.sos(f) },
      form: getFighterHistory(data, f.fighterId).slice(0, 5).map((x) => x.result).reverse(),
      head: m?.avatarUrl || undefined, body: m?.fullBodyUrl || undefined, nat: m?.nationality || undefined,
    };
  });

  const champ = rows.find((r) => r.rank === null)!;
  const contenders = rows.filter((r) => r.rank !== null);

  // UFC-ranked names that our 40 doesn't contain (stated, never guessed).
  const official = (await fetchOfficialRankings())[DIVISION] ?? [];
  const have = new Set(contenders.map((r) => r.ufc));
  const missing = official
    .filter((o) => o.rank !== 'C' && !have.has(Number(o.rank)))
    .map((o) => ({ ufc: Number(o.rank), name: o.name }));

  const splits = contenders.filter((r) => r.gap).sort((a, b) => Math.abs(b.gap!) - Math.abs(a.gap!));

  const subject = contenders.find((r) => r.name === SUBJECT)!;
  const p = (await getFighterProfile(subject.id, DIVISION))!;
  const career = p.advanced!.career;

  return {
    division: DIVISION, limit: 155, champ, contenders, missing, splits, subject,
    fighter: {
      age: p.age, height: p.height, stance: p.stance, fights: p.fightCount,
      elo: Math.round(p.eloRating), peak: Math.round(p.eloPeak),
      champElo: p.gauntlet?.champElo ?? null,
      points: p.gauntlet!.points.map((g) => ({
        t: Date.parse(g.date), date: g.date, opp: g.opponentName, res: g.result, y: g.inCageElo, d: g.delta,
      })),
      log: p.history.map((x) => ({
        date: x.date.slice(0, 10), res: x.result, opp: x.opponentName, oppElo: Math.round(x.opponentRating),
        method: x.method, round: x.round, d: Math.round(x.delta),
      })),
      parts: [
        ['Base rating', p.ranked!.eloRating], ['Fight metrics', p.ranked!.metricsBonus],
        ['Schedule', p.ranked!.sosNudge], ['UFC seed', p.ranked!.officialBonus],
      ] as [string, number][],
      final: p.ranked!.finalRating,
      grapple: p.grapple?.percentile ?? null,
      careerSos: p.careerSos,
      landed: career.landedPer15, absorbed: career.absorbedPer15, td: career.tdPer15,
      ctrl: career.ctrlSharePct, subRate: Math.round(p.stats.subRate * 100), koRate: Math.round(p.stats.koRate * 100),
      ratio: p.advanced!.ratioCareer, ratioMed: p.divisionBenchmark?.ratio ?? null,
      med: p.divisionBenchmark ? { landed: p.divisionBenchmark.landedPer15, absorbed: p.divisionBenchmark.absorbedPer15, ...p.divisionBenchmark.pace } : null,
    },
  };
}
export type SampleData = Awaited<ReturnType<typeof buildSampleData>>;
