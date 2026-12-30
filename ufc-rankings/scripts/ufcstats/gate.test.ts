// Offline tests for the ufcstats gate + events-list parsing (inline fixtures, no network).
//   node_modules/.bin/jiti scripts/ufcstats/gate.test.ts
import assert from 'assert';
import crypto from 'crypto';
import { parseChallenge, solvePow } from './fetchUfcStats';
import { parseEventsList, discoveryStart } from './parseUfcStats';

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

// The window reaches back over missed weeks; 8 days is the floor, --days wins.
const held = ['2026-11-14', '2026-11-21', 'garbage', '2027-05-01'];
assert.strictEqual(discoveryStart(held, '2027-01-03', null), '2026-11-21');
assert.strictEqual(discoveryStart(['2027-01-02'], '2027-01-03', null), '2026-12-26');
assert.strictEqual(discoveryStart([], '2027-01-03', null), '2026-12-26');
assert.strictEqual(discoveryStart(held, '2027-01-03', 3), '2026-12-31');

console.log('✅ ufcstats gate + events-list tests passed');
