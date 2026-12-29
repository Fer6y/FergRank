// DESIGN SAMPLES — dev-only. Three visual directions rendered from live data so
// they can be compared honestly. Delete this folder once a direction is chosen.
import { notFound } from 'next/navigation';
import { Archivo, Barlow, Barlow_Condensed, Schibsted_Grotesk } from 'next/font/google';
import { buildSampleData } from './data';
import { Broadcast } from './Broadcast';
import { StatsDesk } from './StatsDesk';
import { Cover } from './Cover';
import './samples.css';

const barlow = Barlow({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--f-barlow' });
const barlowC = Barlow_Condensed({
  subsets: ['latin'], weight: ['500', '600', '700', '800'], style: ['normal', 'italic'], variable: '--f-barlow-c',
});
const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--f-archivo' });
const schibsted = Schibsted_Grotesk({ subsets: ['latin'], variable: '--f-schibsted' });

const DIRS = { a: Broadcast, b: StatsDesk, c: Cover } as const;
const NAMES = { a: 'A Broadcast', b: 'B Stats desk', c: 'C Cover' } as const;

export default async function SamplesPage({
  searchParams,
}: {
  searchParams: Promise<{ s?: string; view?: string }>;
}) {
  if (process.env.NODE_ENV === 'production') notFound();
  const q = await searchParams;
  const s = (q.s && q.s in DIRS ? q.s : 'a') as keyof typeof DIRS;
  const view = q.view === 'fighter' ? 'fighter' : 'division';
  const data = await buildSampleData();
  const Dir = DIRS[s];

  return (
    <div data-samples className={`${barlow.variable} ${barlowC.variable} ${archivo.variable} ${schibsted.variable}`}>
      <nav className="smp-switch" aria-label="Samples">
        <span>
          {(Object.keys(DIRS) as (keyof typeof DIRS)[]).map((k) => (
            <a key={k} href={`/samples?s=${k}&view=${view}`} aria-current={k === s ? 'page' : undefined}>
              {NAMES[k]}
            </a>
          ))}
        </span>
        <span>
          {(['division', 'fighter'] as const).map((v) => (
            <a key={v} href={`/samples?s=${s}&view=${v}`} aria-current={v === view ? 'page' : undefined}>
              {v === 'division' ? 'Division' : 'Fighter'}
            </a>
          ))}
        </span>
      </nav>
      <Dir data={data} view={view} />
    </div>
  );
}
