import type { CSSProperties } from 'react';
import type { Row, SampleData } from './data';
import { DIVS, Head, NAV, Slope, Steps, method, signed, year } from './parts';
import { Bars } from './Broadcast';
import './statsdesk.css';

type P = { data: SampleData; view: 'division' | 'fighter' };
const heat = (v: number) => ({ '--h': v.toFixed(2) }) as CSSProperties;

// Diverging bar: right = we rate the fighter higher than the UFC does.
function Diff({ r, max }: { r: Row; max: number }) {
  if (r.ufc === null) return <span className="diff none">not ranked</span>;
  const g = r.gap!, w = (Math.min(Math.abs(g), max) / max) * 50;
  return (
    <span className={`diff ${g > 0 ? 'hi' : 'lo'}`}>
      <i style={g >= 0 ? { left: '50%', width: `${w}%` } : { right: '50%', width: `${w}%` }} />
      <b style={g >= 0 ? { left: `calc(50% + ${w}% + 5px)` } : { right: `calc(50% + ${w}% + 5px)` }}>{g === 0 ? 'same' : signed(g)}</b>
    </span>
  );
}

export function StatsDesk({ data, view }: P) {
  return (
    <div className="sd">
      <header><strong>FergRank</strong><nav>{NAV.map((n, i) => <a key={n} aria-current={i === 0 ? 'page' : undefined}>{n}</a>)}</nav><a className="find">Find a fighter</a></header>
      {view === 'division' ? <Division data={data} /> : <Fighter data={data} />}
    </div>
  );
}

function Division({ data }: { data: SampleData }) {
  const rows = [data.champ, ...data.contenders];
  return (
    <main className="sd-grid">
      <section>
        <div className="sd-head">
          <h1>Lightweight</h1>
          <nav>{DIVS.map(([c, n]) => <a key={c} title={n} aria-current={c === 'LW' ? 'page' : undefined}>{c}</a>)}</nav>
        </div>
        <table>
          <thead><tr><th>#</th><th className="l">Fighter</th><th className="m">Record</th><th className="m">Last 5</th><th className="m">Finish %</th><th className="m">Accuracy %</th><th>Schedule</th><th>Score</th><th className="d">Against the UFC</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={r.rank === null ? 'champ' : r.rank === 15 ? 'line' : ''}>
                <td className="rk">{r.rank ?? 'C'}</td>
                <td className="nm"><Head row={r} className="hd" /><span>{r.name}</span></td>
                <td className="m">{r.record}</td>
                <td className="m fm">{r.form.map((x, i) => <i key={i} className={`r-${x}`} title={x} />)}</td>
                <td className="m h" style={heat(r.heat.finish)}>{r.finish}</td>
                <td className="m h" style={heat(r.heat.acc)}>{r.acc}</td>
                <td className="h" style={heat(r.heat.sos)}>{r.sos}</td>
                <td className="h sc" style={heat(r.heat.score)}>{r.score.toFixed(1)}</td>
                <td className="d">{r.rank === null ? <span className="diff none">champion</span> : <Diff r={r} max={24} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <aside>
        <h2>Our order against theirs</h2>
        <p>Amber lines are fighters we rate at least three places higher. Blue lines, at least three lower.</p>
        <div className="sl-h"><span>FergRank</span><span>UFC</span></div>
        <Slope data={data} />
      </aside>
    </main>
  );
}

function Fighter({ data }: { data: SampleData }) {
  const r = data.subject, f = data.fighter;
  const near = data.contenders.filter((x) => Math.abs(x.rank! - r.rank!) <= 3);
  return (
    <main className="sd-f">
      <div className="sd-id">
        <Head row={r} className="big" />
        <div><h1>{r.name}</h1><p>Lightweight, {r.record}, {f.age} years old, {f.height}, {f.stance.toLowerCase()}</p></div>
        <dl>
          <div className="us"><dt>FergRank</dt><dd>{r.rank}</dd></div><div><dt>UFC</dt><dd>{r.ufc}</dd></div>
          <div><dt>Rating</dt><dd>{f.elo}</dd></div><div><dt>Peak</dt><dd>{f.peak}</dd></div><div><dt>Grappling</dt><dd>{f.grapple}<small>th pct</small></dd></div>
        </dl>
      </div>
      <div className="sd-cols">
        <section>
          <h2>Rating after each fight</h2>
          <Steps pts={f.points} labels={['Leonardo Santos', 'King Green', 'Manuel Torres', 'Nurullo Aliev']} />
          <h2>Against the ranked median</h2>
          <Bars data={data} />
        </section>
        <section>
          <h2>What builds the rating</h2>
          <table className="kv"><tbody>{f.parts.map(([l, v], i) => <tr key={l}><td>{l}</td><td>{i ? signed(+v.toFixed(1)) : v.toFixed(1)}</td></tr>)}<tr className="t"><td>Final rating</td><td>{f.final.toFixed(1)}</td></tr></tbody></table>
          <h2>Neighbours</h2>
          <table className="kv"><tbody>{near.map((x) => <tr key={x.id} className={x.id === r.id ? 't' : ''}><td>{x.rank}. {x.name}</td><td>{x.score.toFixed(1)}</td></tr>)}</tbody></table>
        </section>
        <section>
          <h2>Fight log</h2>
          <table className="kv log2"><tbody>{f.log.map((x) => <tr key={x.date}><td><i className={`r-${x.res}`}>{x.res}</i>{x.opp}<small>{method(x.method, x.round)}, {year(x.date)}</small></td><td>{x.oppElo}</td><td>{signed(x.d)}</td></tr>)}</tbody></table>
        </section>
      </div>
    </main>
  );
}
