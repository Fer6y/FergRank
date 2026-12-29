import type { Row, SampleData } from './data';
import { Cutout, DIVS, Head, NAV, Slope, Steps, method, signed, year } from './parts';
import './broadcast.css';

type P = { data: SampleData; view: 'division' | 'fighter' };

function Gap({ r }: { r: Row }) {
  if (r.ufc === null) return <span className="gap nr">Unranked</span>;
  const g = r.gap!;
  return <span className={`gap ${g > 0 ? 'up' : g < 0 ? 'dn' : 'eq'}`}>{g === 0 ? 'Same' : signed(g)}</span>;
}
const Form = ({ f }: { f: string[] }) => (
  <span className="form" aria-label={`Last five, oldest first: ${f.join(' ')}`}>{f.map((x, i) => <i key={i} className={`r-${x}`}>{x}</i>)}</span>
);

export function Broadcast({ data, view }: P) {
  return (
    <div className="bc">
      <header className="bc-top">
        <strong>FERGRANK</strong>
        <nav>{NAV.map((n, i) => <a key={n} aria-current={i === 0 ? 'page' : undefined}>{n}</a>)}</nav>
        <a className="find">Find a fighter</a>
      </header>
      <nav className="bc-div">{DIVS.map(([c, n]) => <a key={c} title={n} aria-current={c === 'LW' ? 'page' : undefined}>{c}</a>)}</nav>
      {view === 'division' ? <Division data={data} /> : <Fighter data={data} />}
    </div>
  );
}

function Division({ data }: { data: SampleData }) {
  const { champ, contenders, splits } = data;
  return (
    <main>
      <section className="bc-stage">
        <a className="lead" href="?s=a&view=fighter">
          <span className="lbs" aria-hidden>{data.limit}</span>
          <Cutout row={champ} className="cut" px={460} priority />
          <span className="l3">
            <b className="gold">Champion</b>
            <b className="nm">{champ.name}</b>
            <b className="mt">{champ.record} in the UFC, beat Topuria by KO in June</b>
          </span>
        </a>
        <div className="chase">
          {contenders.slice(0, 4).map((r) => (
            <a key={r.id}>
              <Cutout row={r} className="cut" px={240} priority />
              <span className="tag"><b>{r.rank}</b><span>{r.last}<small>{r.record}</small></span></span>
            </a>
          ))}
        </div>
      </section>

      <section className="bc-split">
        <h2>Where we split from the UFC</h2>
        {splits.slice(0, 4).map((r) => (
          <a key={r.id} href="?s=a&view=fighter">
            <Head row={r} className="hd" />
            <span className="who">{r.name}</span>
            <span className="vs"><b>{r.rank}</b> us <b>{r.ufc}</b> UFC</span>
            <Gap r={r} />
          </a>
        ))}
      </section>

      <div className="bc-main">
      <section className="bc-tbl">
        <div className="hdr">
          <h1>Lightweight</h1>
          <a>House algorithm</a><a>Pure Elo</a><a>Tune weights</a>
        </div>
        <table>
          <thead><tr><th>Rank</th><th className="l" colSpan={2}>Fighter</th><th className="m">Last five</th><th className="m">Finish</th><th className="m">Accuracy</th><th className="m">Schedule</th><th>Score</th><th className="s">UFC</th><th>vs UFC</th></tr></thead>
          <tbody>
            {contenders.map((r) => (
              <tr key={r.id} className={r.rank === 15 ? 'cut15' : ''}>
                <td className="rk">{r.rank}</td>
                <td className="ph"><Head row={r} className="hd" /></td>
                <td className="nm"><b>{r.name}</b><small>{r.record}</small></td>
                <td className="m"><Form f={r.form} /></td>
                <td className="m">{r.finish}%</td><td className="m">{r.acc}%</td><td className="m">{r.sos}</td>
                <td className="sc">{r.score.toFixed(1)}</td>
                <td className="s of">{r.ufc ?? ''}</td>
                <td className="gp"><Gap r={r} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="foot">Ranked on fight results only. The UFC ranks 15 per division; we rank 40. Not in our 40: {data.missing.map((m) => `${m.name} (UFC ${m.ufc})`).join(', ')}.</p>
      </section>
      <aside>
        <h2>Our order against theirs</h2>
        <p>Green: we rate them three or more places higher. Orange: three or more lower.</p>
        <div className="sl-h"><span>FergRank</span><span>UFC</span></div>
        <Slope data={data} />
      </aside>
      </div>
    </main>
  );
}

function Fighter({ data }: { data: SampleData }) {
  const r = data.subject, f = data.fighter;
  return (
    <main>
      <section className="bc-fhero">
        <span className="lbs" aria-hidden>{r.rank}</span>
        <Cutout row={r} className="cut" px={460} priority />
        <div className="id">
          <h1><small>{r.first}</small>{r.last}</h1>
          <p>Lightweight, {r.record} in the UFC, {f.age} years old, {f.height}, {f.stance.toLowerCase()}</p>
          <div className="duel">
            <span className="us"><b>{r.rank}</b>FergRank</span>
            <span className="them"><b>{r.ufc}</b>UFC</span>
            <span className="diff"><b>{signed(r.gap!)}</b>We rate higher</span>
          </div>
          <Form f={r.form} />
        </div>
      </section>
      <section className="bc-why">
        <h2>Why sixth</h2>
        {f.parts.map(([l, v], i) => <div key={l}><b>{i ? signed(+v.toFixed(1)) : Math.round(v)}</b>{l}</div>)}
        <div className="tot"><b>{Math.round(f.final)}</b>Final rating</div>
      </section>
      <div className="bc-two">
        <section>
          <h2>Rating, fight by fight</h2>
          <Steps pts={f.points} labels={['Leonardo Santos', 'King Green', 'Manuel Torres', 'Nurullo Aliev']} />
          <h2 className="mt">Against the division</h2>
          <Bars data={data} />
        </section>
        <section>
          <h2>Fight log</h2>
          <table className="log"><tbody>
            {f.log.slice(0, 12).map((x) => (
              <tr key={x.date}><td><i className={`res r-${x.res}`}>{x.res}</i></td><td><b>{x.opp}</b><small>{method(x.method, x.round)}, {year(x.date)}</small></td><td className="num">{signed(x.d)}</td></tr>
            ))}
          </tbody></table>
        </section>
      </div>
    </main>
  );
}

export function Bars({ data }: { data: SampleData }) {
  const f = data.fighter, m = f.med;
  const rows: [string, number, number | null, string][] = [
    ['Strikes landed per 15 min', f.landed, m?.landed ?? null, ''],
    ['Strikes absorbed per 15 min', f.absorbed, m?.absorbed ?? null, ''],
    ['Takedowns per 15 min', f.td, m?.tdPer15 ?? null, ''],
    ['Time in control', f.ctrl, m?.ctrlSharePct ?? null, '%'],
  ];
  return (
    <div className="bars">
      {rows.map(([l, v, med, u]) => {
        const top = Math.max(v, med ?? 0) * 1.08;
        return (
          <div key={l}><span>{l}</span><i><u style={{ width: `${(v / top) * 100}%` }} />{med !== null && <s style={{ left: `${(med / top) * 100}%` }} />}</i><b>{v}{u}</b><small>{med === null ? '' : `${med}${u} median`}</small></div>
        );
      })}
    </div>
  );
}
