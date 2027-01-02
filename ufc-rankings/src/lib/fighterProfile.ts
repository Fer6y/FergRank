import { getData } from './dataCache';
import { generateDivisionRankings } from './scoringEngine';
import { buildEloRatings, getElo, getFighterHistory, getTracedRecordString, eloToDisplayScore, type FightTrace } from './eloEngine';
import { computeRadarAxes } from './fighterRadar';
import { grappleGradient, type GrappleGradient } from './grappleGradient';
import { careerSos, type CareerSos } from './careerSos';
import { getFighterMedia } from './fighterMedia';
import { getNextFight, type NextFight } from './loadUpcoming';
import { getFighterAge } from './fighterAges';
import { buildDistinctions, type Distinction } from './distinctions';
import {
  getAdvancedStats,
  buildTrendRead,
  buildGauntlet,
  buildScheduleContext,
  findComparable,
  divisionRatioBenchmark,
  type AdvancedStats,
  type TrendInsight,
  type RatioBenchmark,
  type Gauntlet,
  type ScheduleContext,
} from './advancedStats';
import { ALL_DIVISIONS, adjacentDivisions } from './types';
import type { RankedFighter } from './types';
import type { Fighter } from './types';

export interface FighterProfile {
  // Base identity (always present if the fighter exists in the dataset).
  fighterId: string;
  fullName: string;
  nickname: string;
  record: string;
  weightClass: string;
  gender: string;
  height: string;
  stance: string;
  fightCount: number;
  // From the DOB pipeline (fighterAges.ts) — display + trend-read context only.
  age: number | null;
  ageApproximate: boolean;   // true when the DOB is year/month precision

  // Presentation media (fighterMedia.ts; display only — never feeds the algorithm).
  avatarUrl: string | null;    // head-framed photo for the hero avatar
  fullBodyUrl: string | null;  // UFC transparent full-body (if available)
  nationality: string | null;
  flag: string | null;         // emoji flag

  // Next scheduled bout (loadUpcoming.ts; display-only, never feeds the algorithm).
  // null when the fighter has no booked fight in data/upcoming_fights.csv.
  nextFight: NextFight | null;

  // Ranking context. `ranked` is the full RankedFighter (score decomposition,
  // SoS, official rank…) when the fighter is ranked in a division; null if not.
  division: string | null;
  displayRank: number | null;   // rank among contenders (champions excluded)
  isChampion: boolean;
  ranked: RankedFighter | null;

  // Small "decal" badges next to the name (champion, title fights/wins, streaks,
  // main events…). Pre-sorted by priority. Display-only — see lib/distinctions.ts.
  distinctions: Distinction[];

  // Current core Elo even when unranked (for a minimal profile).
  eloRating: number;
  eloPeak: number;
  eloDisplay: number;

  // Headline stats + normalized radar axes (0–1) for the profile visuals.
  sos: number | null;             // 0–100 strength of schedule, null if unranked
  monthsSinceLastFight: number;
  stats: {
    finishRate: number;
    koRate: number;
    subRate: number;
    sigStrikeAccuracy: number;
  };
  radar: {
    strike: number;
    grappling: number;
    finishing: number;
    activity: number;
    oppQuality: number;
  };
  // Grappling proficiency on the grey→blue ramp, ranked against the fighter's
  // own-division 3+-fight pool (grappleGradient.ts). Display-only. Null if the
  // grappling axis can't be built.
  grapple: GrappleGradient | null;

  // ALL-TIME strength of schedule: mean fight-time opponent Elo across the whole
  // career, as a percentile of the all-era pool (careerSos.ts). Distinct from
  // `sos` above, which is the recency-WINDOWED schedule that feeds the ranking.
  // Display-only. Null below careerSos.minFights traced fights.
  careerSos: CareerSos | null;

  history: FightTrace[];

  // Deep, display-only analytics (advancedStats.ts): pace-normalized rates,
  // form timeline, durability, finish anatomy. Never feeds the algorithm.
  advanced: AdvancedStats | null;
  // Cautious plain-English macro read of the numbers (mileage/opposition-aware).
  trendRead: TrendInsight[];
  // Median ratio among this division's ranked fighters — the peer yardstick.
  divisionBenchmark: RatioBenchmark | null;
  // Opponent-quality / style / adjusted-absorption context for the Last-N pace
  // window — makes the raw drift numbers readable. Display-only. Null if no
  // recent window (fewer than 3 charted fights).
  scheduleContext: ScheduleContext | null;
  // Career-story chart data: every fight at the opponent's Elo + own trajectory
  // + overperformance. Derived from the Elo trace; display-only. Null if <2
  // fights against rated opponents.
  gauntlet: Gauntlet | null;
}

function isChampion(f: RankedFighter): boolean {
  return f.officialRank === 'C' || f.belt;
}

// Which division to rank this fighter in: their home division. The caller's hint (the
// page they were clicked from) only helps when there is none, so an old link to a
// division they have left still finds their rank.
function resolveDivision(fighter: Fighter, hint?: string | null): string | null {
  const isDivision = (d?: string | null) => ALL_DIVISIONS.includes(d as (typeof ALL_DIVISIONS)[number]);
  if (isDivision(fighter.weightClass)) return fighter.weightClass;
  return hint && isDivision(hint) ? hint : null;
}

export async function getFighterProfile(
  fighterId: string,
  divisionHint?: string | null
): Promise<FighterProfile | null> {
  const data = getData();
  const fighter = data.fighterMap.get(fighterId);
  if (!fighter) return null;

  const elo = getElo(buildEloRatings(data), fighterId);
  const history = getFighterHistory(data, fighterId);

  const division = resolveDivision(fighter, divisionHint);

  let ranked: RankedFighter | null = null;
  let displayRank: number | null = null;
  let champion = false;
  let rankedIds: string[] = [];
  // Division reference Elos for the Gauntlet (raw core-Elo scale). Null when the
  // fighter isn't ranked in a division (no pool to compare against).
  let divMedianElo: number | null = null;
  let champElo: number | null = null;

  if (division) {
    const rankings = await generateDivisionRankings(division, data);
    rankedIds = rankings.fighters.map((f) => f.fighterId);
    const contenders = rankings.fighters.filter((f) => !isChampion(f));
    const found = rankings.fighters.find((f) => f.fighterId === fighterId);
    if (found) {
      ranked = found;
      champion = isChampion(found);
      if (!champion) {
        displayRank = contenders.findIndex((f) => f.fighterId === fighterId) + 1 || null;
      }
    }
    // Median core Elo of the ranked pool + the champion's core Elo — reference
    // lines drawn across the Gauntlet so the fighter's trajectory reads against
    // the division. Uses raw eloRating to match the chart's ownElo scale.
    const sortedElos = rankings.fighters.map((f) => f.eloRating).sort((a, b) => a - b);
    if (sortedElos.length) {
      const mid = Math.floor(sortedElos.length / 2);
      divMedianElo = Math.round(
        sortedElos.length % 2 ? sortedElos[mid] : (sortedElos[mid - 1] + sortedElos[mid]) / 2
      );
    }
    const champ = rankings.fighters.find((f) => isChampion(f));
    if (champ) champElo = Math.round(champ.eloRating);
  }

  const monthsSince = ranked?.monthsSinceLastFight
    ?? (history[0] ? (Date.now() - new Date(history[0].date).getTime()) / (1000 * 60 * 60 * 24 * 30.44) : 999);
  const finishRate = fighter.koRate + fighter.subRate;
  const sos = ranked?.strengthOfSchedule ?? null;
  const eloDisplay = eloToDisplayScore(elo.rating);
  const media = getFighterMedia(fighterId);

  // Radar axes are rebuilt from the same recency-weighted per-fight signals the
  // ranking metrics use (see fighterRadar.ts) — display only, never feeds Elo.
  // Sampled across ALL weight classes (division = null): the radar is a STYLE
  // portrait, so a recent division-mover (e.g. Topuria) keeps the striking
  // signature of their fights at the old weight instead of being judged on a
  // thin 1–2 fight sample in the new division.
  // Deep analytics + the cautious macro read. Real age (DOB pipeline) leads;
  // UFC tenure is the fallback aging proxy where no DOB resolved.
  // Benchmark = median ratio of the division's ranked pool.
  const advanced = getAdvancedStats(data, fighterId);
  const ageInfo = getFighterAge(fighterId);
  const tenureYears = history.length
    ? (Date.now() - new Date(history[history.length - 1].date).getTime()) / (1000 * 60 * 60 * 24 * 365.25)
    : 0;
  const divisionBenchmark = division && rankedIds.length
    ? divisionRatioBenchmark(data, division, rankedIds)
    : null;
  const scheduleContext = advanced ? buildScheduleContext(data, advanced, history) : null;
  const ratings = buildEloRatings(data);
  // "Plays like" comparable pool: the subject's division plus the one weight
  // class up and one down (same-gender ladder) — some cross-division variance,
  // without silly reaches. findComparable also caps how far UP it can reach.
  let comparablePool = rankedIds;
  if (division && advanced && rankedIds.length) {
    for (const nd of adjacentDivisions(division)) {
      const nr = await generateDivisionRankings(nd, data);
      comparablePool = comparablePool.concat(nr.fighters.map((f) => f.fighterId));
    }
  }
  const comparable = advanced && comparablePool.length
    ? findComparable(data, fighterId, advanced, comparablePool, (id) => getElo(ratings, id).rating)
    : null;
  const trendRead = advanced
    ? buildTrendRead(advanced, {
        age: ageInfo?.age ?? null,
        tenureYears,
        monthsSinceLastFight: monthsSince,
        eloRating: elo.rating,
        eloPeak: elo.peakRating,
        history,
        scheduleContext,
        comparable,
      })
    : [];

  const radar = computeRadarAxes(data, fighterId, null, {
    sos,
    eloDisplay,
    monthsSinceLastFight: monthsSince,
    careerFinishRate: finishRate,
    careerSigAccuracy: fighter.sigStrikeAccuracy,
    careerGroundPct: fighter.groundPct,
  });

  return {
    fighterId,
    fullName: fighter.fullName,
    nickname: fighter.nickname,
    record: getTracedRecordString(data, fighterId, fighter),
    weightClass: fighter.weightClass,
    gender: fighter.gender,
    height: fighter.height,
    stance: fighter.stance,
    fightCount: (data.fighterFights.get(fighterId) || []).length,
    age: ageInfo?.age ?? null,
    ageApproximate: ageInfo?.approximate ?? false,
    avatarUrl: media?.avatarUrl || null,
    fullBodyUrl: media?.fullBodyUrl || null,
    nationality: media?.nationality || null,
    flag: media?.flag || null,
    nextFight: getNextFight(fighterId) ?? null,
    division: ranked ? division : null,
    displayRank,
    isChampion: champion,
    ranked,
    distinctions: buildDistinctions({
      fighterName: fighter.fullName,
      isChampion: champion,
      history,
    }),
    eloRating: Math.round(elo.rating * 100) / 100,
    eloPeak: Math.round(elo.peakRating * 100) / 100,
    eloDisplay: Math.round(eloDisplay * 100) / 100,
    sos,
    monthsSinceLastFight: Math.round(monthsSince * 10) / 10,
    stats: {
      finishRate: Math.round(finishRate * 1000) / 1000,
      koRate: fighter.koRate,
      subRate: fighter.subRate,
      sigStrikeAccuracy: fighter.sigStrikeAccuracy,
    },
    radar,
    grapple: grappleGradient(data, fighterId, division, radar.grappling),
    careerSos: careerSos(data, fighterId),
    history,
    advanced,
    trendRead,
    divisionBenchmark,
    scheduleContext,
    gauntlet: (() => {
      const g = buildGauntlet(history, fighter.fullName);
      if (g) {
        g.divMedianElo = divMedianElo;
        g.champElo = champElo;
      }
      return g;
    })(),
  };
}
