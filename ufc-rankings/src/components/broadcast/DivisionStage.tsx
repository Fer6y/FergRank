import Link from 'next/link';
import { WEIGHT_LIMIT } from '@/lib/divisions';
import { shortRecord, surname } from '@/lib/fighterDisplay';
import type { RankedFighter, RecentFight } from '@/lib/types';
import { Cutout } from './Photo';
import { monthYear } from './marks';

export const fighterHref = (id: string, division: string) => `/fighter/${id}?d=${encodeURIComponent(division)}`;

function lastFightLine(f?: RecentFight): string {
  if (!f) return '';
  const verb = f.result === 'W' ? 'beat' : f.result === 'L' ? 'lost to' : 'drew with';
  const how = f.method === 'KO/TKO' ? ' by KO/TKO' : f.method === 'SUB' ? ' by submission' : f.method.endsWith('DEC') ? ' by decision' : '';
  return `. Last fight: ${verb} ${f.opponentName}${how}, ${monthYear(f.date)}`;
}

// The opening shot: the champion at full size, the next four behind.
export default function DivisionStage({
  division,
  champion,
  contenders,
}: {
  division: string;
  champion?: RankedFighter;
  contenders: RankedFighter[];
}) {
  return (
    <section className="fr-stage" aria-label="Champion and top contenders">
      {champion ? (
        <Link className="lead" href={fighterHref(champion.fighterId, division)}>
          <span className="fr-num" aria-hidden>{WEIGHT_LIMIT[division]}</span>
          <Cutout key={champion.fighterId} body={champion.fullBodyUrl} head={champion.avatarUrl} name={champion.fullName} px={460} preload />
          <span className="l3">
            <b className="gold">Champion</b>
            <b className="nm">{champion.fullName}</b>
            <span className="mt">
              {shortRecord(champion.record)} in the UFC{lastFightLine(champion.recentForm?.[0])}
            </span>
          </span>
        </Link>
      ) : (
        <div className="lead">
          <span className="fr-num" aria-hidden>{WEIGHT_LIMIT[division]}</span>
          <span className="l3"><b className="nm">No reigning champion</b></span>
        </div>
      )}
      <div className="chase">
        {contenders.slice(0, 4).map((f, i) => (
          <Link key={f.fighterId} href={fighterHref(f.fighterId, division)}>
            <Cutout body={f.fullBodyUrl} head={f.avatarUrl} name={f.fullName} px={260} />
            <span className="tag">
              <b>{i + 1}</b>
              <span>
                {surname(f.fullName)}
                <small>{shortRecord(f.record)}</small>
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
