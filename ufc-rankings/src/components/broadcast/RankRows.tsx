import Link from 'next/link';
import type { RankedFighter } from '@/lib/types';
import { getInactivity, officialNumber, rankGap, shortRecord } from '@/lib/fighterDisplay';
import DistinctionDecals from '@/components/DistinctionDecals';
import { fighterHref } from './DivisionStage';
import { Headshot } from './Photo';
import { FormStrip, GapChip } from './marks';

const pct = (v: number) => `${Math.min(100, Math.round(v * 100))}%`;

// The ranking itself. Each row is one link, so the whole slab is the target.
export default function RankRows({
  division,
  champion,
  contenders,
}: {
  division: string;
  champion?: RankedFighter;
  contenders: RankedFighter[];
}) {
  return (
    <>
      <div className="fr-row fr-row-head" aria-hidden>
        <span>Rank</span>
        <span className="l">Fighter</span>
        <span className="m c">Last five</span>
        <span className="m">Finish</span>
        <span className="m">Accuracy</span>
        <span className="m">Schedule</span>
        <span>Score</span>
        <span className="s">UFC</span>
        <span>vs UFC</span>
      </div>
      <ol className="fr-rows">
        {champion && <Row f={champion} rank={null} division={division} />}
        {contenders.map((f, i) => (
          <Row key={f.fighterId} f={f} rank={i + 1} division={division} />
        ))}
      </ol>
    </>
  );
}

function Row({ f, rank, division }: { f: RankedFighter; rank: number | null; division: string }) {
  const inactive = getInactivity(f);
  const ufc = officialNumber(f.officialRank);
  // The champion is already marked by the gold C, so that decal would repeat it.
  const decals = (f.distinctions ?? []).filter((d) => d.kind !== 'champion');
  return (
    <li className={rank == null ? 'champ' : rank === 15 ? 'cut15' : undefined}>
      <Link className="fr-row" href={fighterHref(f.fighterId, division)}>
        <span className="rk">{rank ?? 'C'}</span>
        <Headshot src={f.avatarUrl} name={f.fullName} />
        <span className="who">
          <b title={f.nickname ? `“${f.nickname}”` : undefined}>{f.fullName}</b>
          <span className="sub">
            <span title={`${f.fightCount} UFC fights`}>{shortRecord(f.record)}</span>
            {f.flag && <span title={f.nationality}>{f.flag}</span>}
            {decals.length > 0 && <DistinctionDecals distinctions={decals} max={2} size={13} />}
            {inactive && <em title={inactive.title}>Inactive</em>}
            {f.fightCount <= 3 && (
              <em title={`Only ${f.fightCount} UFC fights. Ranked on merit, but on a thin sample.`}>Prospect</em>
            )}
          </span>
        </span>
        <span className="m">{f.recentForm && <FormStrip fights={f.recentForm} />}</span>
        <span className="m">{parseInt(f.record, 10) > 0 ? pct(f.finishRate) : '–'}</span>
        <span className="m">{f.sigStrikeAccuracy > 0 ? pct(f.sigStrikeAccuracy) : '–'}</span>
        <span className="m">{Math.round(f.strengthOfSchedule)}</span>
        <span className="sc">{f.rankScore.toFixed(1)}</span>
        <span className="s of">{ufc ?? ''}</span>
        <span className="gp">{rank == null ? <span className="fr-gap nr">Champion</span> : <GapChip gap={rankGap(f.officialRank, rank)} />}</span>
      </Link>
    </li>
  );
}
