import type { Row, SampleData } from './data';
import { Cutout, DIVS, Head, NAV, Steps, method, signed, year } from './parts';
import { Bars } from './Broadcast';
import './cover.css';

type P = { data: SampleData; view: 'division' | 'fighter' };

const verdict = (r: Row) =>
  r.ufc === null ? 'UFC leaves them out' : r.gap === 0 ? 'UFC agrees' : `UFC has ${r.ufc}`;

export function Cover({ data, view }: P) {
  return (
    <div className="cv">
      {view === 'division' ? <Division data={data} /> : <Fighter data={data} />}
    </div>
  );
}
const Top = () => (
  <header><strong>FergRank</strong><nav>{NAV.map((n, i) => <a key={n} aria-current={i === 0 ? 'page' : undefined}>{n}</a>)}</nav><a>Search</a></header>
);

function Division({ data }: { data: SampleData }) {
  const { champ, contenders, subject } = data;
  const five = contenders.slice(0, 5), rest = contenders.slice(5);
  return (
    <>
      <section className="cv-hero">
        <Top />
        <div className="in">
          <h1>The UFC ranks Grant Dawson 15th. We say 6th.</h1>
          <p>Thirteen UFC wins and a 65 percent control rate, against no opponent we rated elite on the night. <a href="?s=c&view=fighter">See the case</a></p>
          <Cutout row={subject} className="cut" px={560} priority />
        </div>
      </section>
      <main>
        <nav className="cv-div">{DIVS.map(([c, n]) => <a key={c} aria-current={c === 'LW' ? 'page' : undefined}>{n.replace("Women's ", 'W. ')}</a>)}</nav>
        <section className="cv-top">
          <a className="champ"><Cutout row={champ} className="cut" px={420} /><span><em>Champion</em><b>{champ.name}</b>{champ.record}, score {champ.score.toFixed(1)}</span></a>
          <ol>{five.map((r) => <li key={r.id}><b>{r.rank}</b><Head row={r} className="hd" /><span className="n">{r.name}<small>{r.record}, {r.finish}% finishes</small></span><span className={`v ${r.gap && r.gap > 0 ? 'up' : r.gap && r.gap < 0 ? 'dn' : ''}`}>{verdict(r)}</span><i>{r.score.toFixed(1)}</i></li>)}</ol>
        </section>
        <ol className="cv-rest">{rest.map((r) => <li key={r.id} className={r.id === subject.id ? 'on' : ''}><b>{r.rank}</b><span className="n">{r.name}<small>{r.record}</small></span><span className={`v ${r.gap && r.gap > 0 ? 'up' : r.gap && r.gap < 0 ? 'dn' : ''}`}>{r.ufc === null ? '' : verdict(r)}</span><i>{r.score.toFixed(1)}</i></li>)}</ol>
      </main>
    </>
  );
}

function Fighter({ data }: { data: SampleData }) {
  const r = data.subject, f = data.fighter;
  return (
    <>
      <section className="cv-hero f">
        <Top />
        <div className="in">
          <h1><span>{r.first}</span><span>{r.last}</span></h1>
          <Cutout row={r} className="cut" px={560} priority />
          <div className="nums"><p><b>{r.rank}</b>ours</p><p className="u"><b>{r.ufc}</b>UFC</p></div>
        </div>
      </section>
      <main className="cv-body">
        <div className="lede">
          <p>Nine places is the widest upward gap in the division. The rating is built on 13 wins from 16 fights and a grappling grade in the {f.grapple}th percentile at lightweight. Both losses were first-round knockouts.</p>
          <ul>{f.parts.map(([l, v], i) => <li key={l}><b>{i ? signed(+v.toFixed(1)) : Math.round(v)}</b>{l}</li>)}</ul>
        </div>
        <h2>Two knockouts, and a climb after each</h2>
        <Steps pts={f.points} labels={['Leonardo Santos', 'King Green', 'Manuel Torres', 'Nurullo Aliev']} />
        <div className="two">
          <section><h2>Against the ranked field</h2><Bars data={data} /></section>
          <section><h2>Every fight</h2><ol className="fl">{f.log.slice(0, 9).map((x) => <li key={x.date} className={`r-${x.res}`}><b>{x.res}</b><span>{x.opp}<small>{method(x.method, x.round)}, {year(x.date)}</small></span><i>{signed(x.d)}</i></li>)}</ol></section>
        </div>
      </main>
    </>
  );
}
