// The loading screen's boost needle, run with a fake clock at 60 fps: it must take at least 1.5 s to reach full boost
// however fast the load is, hold full boost 0.5 s, then wait for a click to enter; on a slow load it follows the load. It moves like the jet racer game's needle: up to idle
// at once, and a buzz against the stop at full boost. The word
// under the gauge beats PROJECT, MAXIMUM, BOOST.
//   node tests/loader_needle.js
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../src/shell.html'), 'utf8');
const src = html.match(/<script>\s*(\/\* ---------- loading screen[\s\S]*?)<\/script>/)[1];

function run(progressAt, clickAfter = 0.3) {
  let now = 0;
  const cbs = [],
    words = [];
  const el = () => ({ style: {}, hidden: false, textContent: '', classList: { add: (...c) => cls.push(...c) }, addEventListener() {} });
  const cls = [];
  const els = {
    ldGauge: Object.assign(el(), { width: 560, height: 330, getContext: () => new Proxy({}, { get: () => () => {} }) }),
    ldStage: el(),
    ldBg: el(),
    loading: el(),
    ldMsg: el(),
    ldWord: el(),
    ldEnter: el(),
    ldBoost: Object.assign(el(), { hidden: true }),
  };
  const win = {};
  const sandbox = {
    window: win,
    document: { getElementById: (id) => els[id] },
    performance: { now: () => now },
    requestAnimationFrame: (f) => cbs.push(f),
    addEventListener() {},
    navigator: {},
    localStorage: { getItem: () => null, setItem() {} },
    matchMedia: () => ({ matches: false }),
    console,
  };
  new Function(...Object.keys(sandbox), src)(...Object.values(sandbox));
  const L = win.X1L,
    out = [];
  let revealed = null,
    readyAt = null;
  L.onReveal = () => (revealed = now / 1000);
  for (let f = 0; f < 60 * 15 && !els.loading.hidden; f++) {
    now += 1000 / 60;
    for (const [t, p] of progressAt) if (now / 1000 >= t) L.p(p);
    const q = cbs.splice(0);
    q.forEach((c) => c(now));
    if (L.ready && readyAt == null) readyAt = now / 1000;
    if (readyAt != null && now / 1000 >= readyAt + clickAfter) L.enter(); // the click
    out.push([now / 1000, L.x, L.nx - L.x]);
    if (words[words.length - 1] !== els.ldWord.textContent) words.push(els.ldWord.textContent);
  }
  return { L, out, words, cls, boostImg: !els.ldBoost.hidden && els.ldWord.hidden, readyAt, enter: els.ldEnter.textContent, revealed, hidden: els.loading.hidden ? now / 1000 : null };
}
let bad = 0;
const ok = (c, m, d) => {
  console.log((c ? '  ok    ' : '  FAIL  ') + m + (d ? '  [' + d + ']' : ''));
  if (!c) bad++;
};
const fast = run([
  [0.05, 0.4],
  [0.1, 0.6],
  [0.15, 0.9],
  [0.2, 1],
]);
const firstMax = fast.out.find(([, x]) => x > 0.97);
ok(
  firstMax && firstMax[0] >= 1.5,
  'instant load: full boost not before 1.5 s',
  'first at ' + (firstMax && firstMax[0].toFixed(2)) + ' s',
);
ok(
  fast.readyAt && Math.abs(fast.readyAt - fast.L.full - 0.5) < 0.05 && fast.enter === 'CLICK TO ENTER',
  'holds full boost 0.5 s, then CLICK TO ENTER',
  'full ' + fast.L.full.toFixed(2) + ' s, ready ' + fast.readyAt.toFixed(2) + ' s',
);
ok(
  Math.abs(fast.revealed - fast.readyAt - 0.3) < 0.05 && fast.cls.includes('out') && [1, 2, 3].includes(fast.L.move),
  'it waits for the click, then goes out by one of the three moves',
  'click at ' + fast.revealed.toFixed(2) + ' s, move ' + fast.L.move,
);
{
  const wait = run([[0.2, 1]], 6);
  ok(wait.revealed > 8 && !wait.cls.slice(0, wait.cls.indexOf('out')).includes('out'), 'no click, no entry: still waiting 6 s on', 'opened at ' + wait.revealed.toFixed(2) + ' s');
}
ok(
  fast.hidden && fast.hidden - fast.revealed > 1.2 && fast.hidden - fast.revealed < 1.4,
  'the way out takes 1.3 s',
  (fast.hidden - fast.revealed).toFixed(2) + ' s',
);
// smooth climb: no jumps, and it rises over the first 1.5 s
let maxJump = 0;
for (let i = 1; i < fast.out.length; i++) maxJump = Math.max(maxJump, Math.abs(fast.out[i][1] - fast.out[i - 1][1]));
ok(maxJump < 0.06, 'the needle moves smoothly', 'largest step ' + maxJump.toFixed(3) + ' a frame');
const at = (r, t) => r.out.find(([s]) => s >= t)[1];
ok(
  at(fast, 0.3) < at(fast, 0.8) && at(fast, 0.8) < at(fast, 1.4),
  'it climbs through the boost',
  [0.3, 0.8, 1.4].map((t) => at(fast, t).toFixed(2)).join(', '),
);
ok(
  fast.words.join(' ') === 'PROJECT MAXIMUM BOOST',
  'the word beats PROJECT, MAXIMUM, BOOST',
  fast.words.join(' '),
);
ok(fast.boostImg, 'BOOST is the wordmark image, not type');
ok(at(fast, 0.15) > 0.05 && at(fast, 0.15) < 0.25, 'it springs up to idle at once', 'at 0.15 s ' + at(fast, 0.15).toFixed(2));
{
  // at full boost the drawn needle buzzes against the stop; before that it does not
  const hold = fast.out.filter(([t]) => t > fast.L.full + 0.1 && t < fast.revealed).map((o) => o[2]),
    early = fast.out.filter(([t]) => t < 1.2).map((o) => o[2]),
    span = Math.max(...hold) - Math.min(...hold);
  ok(span > 0.01 && span < 0.06 && early.every((b) => b === 0), 'at full boost the needle buzzes against the stop', 'swing ' + span.toFixed(3));
}
const slow = run([
  [0.5, 0.4],
  [1.5, 0.5],
  [2, 0.6],
  [5, 0.9],
  [7, 1],
]);
ok(
  at(slow, 4.5) < 0.65 && at(slow, 4.5) > 0.45,
  'slow load: the needle waits with the load',
  'at 4.5 s ' + at(slow, 4.5).toFixed(2),
);
ok(
  slow.L.full > 7 && slow.L.full < 8.5 && Math.abs(slow.readyAt - slow.L.full - 0.5) < 0.05,
  'and goes to full boost once loaded',
  'full ' + slow.L.full.toFixed(2) + ' s',
);
console.log(bad ? bad + ' FAILED' : 'all passed');
process.exitCode = bad ? 1 : 0;
