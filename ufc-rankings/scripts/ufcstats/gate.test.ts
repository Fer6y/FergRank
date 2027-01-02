// Offline tests for the ufcstats gate + events-list parsing (inline fixtures, no network).
//   node_modules/.bin/jiti scripts/ufcstats/gate.test.ts
import assert from 'assert';
import crypto from 'crypto';
import { parseChallenge, solvePow } from './fetchUfcStats';
import { parseEventsList, parseEventPage, discoveryStart } from './parseUfcStats';

// 2026-11+ page: literal target. This form broke five weekly ingests.
const literal = `<p>Checking your browser…</p><script>var nonce="5d976e4324af8833",
    target="00";
var n=0;while(sha256(nonce+':'+n).slice(0,target.length)!==target){n++;}</script>`;
assert.deepStrictEqual(parseChallenge(literal), { nonce: '5d976e4324af8833', zeros: 2 });

// Pre-2026-11 page: computed target.
assert.deepStrictEqual(
  parseChallenge(`<script>var nonce="abc123";var t=new Array(2+1).join('0');</script>`),
  { nonce: 'abc123', zeros: 2 },
);

// Anything else must stop, not guess.
assert.throws(() => parseChallenge('<p>Checking your browser…</p><div class="captcha"></div>'), /could not parse/);
assert.throws(() => parseChallenge('var nonce="a",target="00000000";'), /implausible difficulty/);

// The proof satisfies the page's own condition, and is the first n that does.
const n = solvePow('5d976e4324af8833', 2);
const digest = (i: number) => crypto.createHash('sha256').update(`5d976e4324af8833:${i}`).digest('hex');
assert.ok(digest(n).startsWith('00'));
for (let i = 0; i < n; i++) assert.ok(!digest(i).startsWith('00'));

// Event links parse on the bare host, the www host, and as relative paths.
for (const host of ['http://ufcstats.com', 'https://www.ufcstats.com', '']) {
  const html = `<a href="${host}/event-details/cbf69fa846c7e3ee" class="b-link">
    UFC Fight Night: A vs. B </a> <span class="b-statistics__date"> December 05, 2026 </span>`;
  const [e] = parseEventsList(html);
  assert.deepStrictEqual([e?.eventId, e?.date], ['cbf69fa846c7e3ee', '2026-12-05'], `host "${host}"`);
}

// Bout rows parse in the old form (data-link, absolute URLs) and the 2026-11+ form
// (data-href, relative). Missing the rename lost two December cards without an error.
const td = (...v: string[]) => `<td class="c">${v.map((x) => `<p class="b-fight-details__table-text">${x}</p>`).join('')}</td>`;
for (const [attr, host] of [['data-link', 'http://ufcstats.com'], ['data-href', '']]) {
  const html = `<tr class="b-fight-details__table-row"><th>W/L</th></tr>
    <tr class="b-fight-details__table-row b-fight-details__table-row__hover" ${attr}="${host}/fight-details/7de3df8199eafe71">
    ${td('<i class="b-flag__text">Win<i></i></i>')}
    ${td(`<a href="${host}/fighter-details/b4b4" class="b">Navajo Stirling</a>`, `<a href="${host}/fighter-details/0093" class="b">Jiri Prochazka</a>`)}
    ${td('1', '0')}${td('48', '23')}${td('0', '2')}${td('0', '1')}${td('Light Heavyweight')}${td('KO/TKO', 'Punch')}${td('2')}${td('3:10')}</tr>`;
  assert.deepStrictEqual(parseEventPage(html), [{
    fightId: '7de3df8199eafe71',
    fighter1UfcId: 'b4b4', fighter1Name: 'Navajo Stirling', fighter2UfcId: '0093', fighter2Name: 'Jiri Prochazka',
    result1: 'W', result2: 'L', kd1: 1, kd2: 0, str1: 48, str2: 23, td1: 0, td2: 2, sub1: 0, sub2: 1,
    weightClass: 'Light Heavyweight', method: 'KO/TKO', round: 2,
  }], attr);
}

// Escaped apostrophes decode: "Women&#x27;s Strawweight" read as a division of its own and
// dropped Shanelle Dyer from her list (2027-01-01).
for (const esc of ['&#x27;', '&#39;', '’']) {
  const [b] = parseEventPage(`<tr class="b-fight-details__table-row" data-href="/fight-details/aa11">
    ${td('<i class="b-flag__text">Win</i>')}
    ${td('<a href="/fighter-details/c1">A One</a>', `<a href="/fighter-details/c2">Sean O${esc}Malley</a>`)}
    ${td('0', '0')}${td('1', '1')}${td('0', '0')}${td('0', '0')}${td(`Women${esc}s Strawweight`)}${td('U-DEC')}${td('3')}${td('5:00')}</tr>`);
  assert.deepStrictEqual([b?.weightClass, b?.fighter2Name], ["Women's Strawweight", "Sean O'Malley"], esc);
}

// The window reaches back over missed weeks; 8 days is the floor, --days wins.
const held = ['2026-11-14', '2026-11-21', 'garbage', '2027-05-01'];
assert.strictEqual(discoveryStart(held, '2027-01-03', null), '2026-11-21');
assert.strictEqual(discoveryStart(['2027-01-02'], '2027-01-03', null), '2026-12-26');
assert.strictEqual(discoveryStart([], '2027-01-03', null), '2026-12-26');
assert.strictEqual(discoveryStart(held, '2027-01-03', 3), '2026-12-31');

console.log('✅ ufcstats gate + events-list tests passed');
