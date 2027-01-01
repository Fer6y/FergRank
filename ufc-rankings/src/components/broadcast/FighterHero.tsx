import type { FighterProfile } from '@/lib/fighterProfile';
import { getInactivity, rankGap, shortRecord, signed, surname } from '@/lib/fighterDisplay';
import { recentForm } from '@/lib/recentForm';
import DistinctionDecals from '@/components/DistinctionDecals';
import { Cutout } from './Photo';
import { FormStrip } from './marks';

// Display type is sized by surname length so "Zaleski dos Santos" fits the slab
// that "Dawson" fills.
const sizeOf = (name: string) => (name.length <= 9 ? 's' : name.length <= 13 ? 'm' : 'l');

export default function FighterHero({ p }: { p: FighterProfile }) {
  const last = surname(p.fullName);
  const first = last === p.fullName ? '' : p.fullName.split(/\s+/)[0];
  const inactive = getInactivity(p);
  const numeral = p.isChampion ? 'C' : p.displayRank;

  return (
    <section className={`fr-hero${p.isChampion ? ' champ' : ''}`}>
      {numeral != null && <span className="fr-num" aria-hidden>{numeral}</span>}
      <Cutout body={p.fullBodyUrl} head={p.avatarUrl} name={p.fullName} px={460} preload />
      <div className="id">
        <h1 data-len={sizeOf(last)}>
          {first && <small>{first} </small>}
          {last}
        </h1>
        <p className="meta">
          {p.flag && <span title={p.nationality ?? undefined}>{p.flag}</span>}
          <span>
            {[
              p.nickname && `“${p.nickname}”`,
              p.division || p.weightClass,
              `${shortRecord(p.record)} in the UFC`,
              p.age != null && `${p.ageApproximate ? 'about ' : ''}${p.age} years old`,
              p.height,
              p.stance && `${p.stance.toLowerCase()} stance`,
            ]
              .filter(Boolean)
              .join(', ')}
          </span>
          {p.distinctions.length > 0 && <DistinctionDecals distinctions={p.distinctions} size={18} />}
          {inactive && <em title={inactive.title}>{inactive.label.replace('⏸ INACTIVE', 'Inactive').replace(/(\d+)Y$/, '$1+ years')}</em>}
        </p>
        <div className="foot">
          <Duel p={p} />
          <FormStrip fights={recentForm(p.fullName, p.history)} showYears />
        </div>
      </div>
    </section>
  );
}

// Our rank against the UFC's: the one number the whole site is about.
function Duel({ p }: { p: FighterProfile }) {
  if (p.isChampion) return <div className="fr-duel"><span className="gold">Champion</span></div>;
  if (p.displayRank == null) return <div className="fr-duel"><span className="them">Not ranked</span></div>;
  const gap = rankGap(p.ranked?.officialRank ?? null, p.displayRank);
  return (
    <div className="fr-duel">
      <span className="us"><b>{p.displayRank}</b>FergRank</span>
      {gap == null ? (
        <span className="them">Not ranked by the UFC</span>
      ) : (
        <>
          <span className="them"><b>{p.displayRank + gap}</b>UFC</span>
          {gap === 0 ? (
            <span className="eq">Same rank</span>
          ) : (
            <span className={gap > 0 ? 'up' : 'dn'}><b>{signed(gap)}</b>We rate {gap > 0 ? 'higher' : 'lower'}</span>
          )}
        </>
      )}
    </div>
  );
}
