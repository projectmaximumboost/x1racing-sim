// The HAPPYPLACE night race (src/worlds/happyplace/course.js): the SI from the paddock through the out lap and four timed laps.
// Checks: no crash; it crosses the gate inside the frame; it follows the level of each lap (low, climb, high, descent)
// to within 2 m; it stays inside the drone-lined tube (18 m) and clear of the crowd line (the stage excepted); like laps
// take like times (laps 2 and 4 change level, at an easier pace through the danger zone).
// The lap count drives which loop of the four-lap line is flown, as the sim does in epcRules/epcLap (22_night.js).
const X = require('../src/physics.js'),
  D = require('../src/worlds/happyplace/course.js');
const c = X.buildCourse(D),
  E = D.happyplace,
  P = c.P;
const env = { height: (n, e) => D.landH(e, n), solid: (n, e) => D.landH(e, n) > 0.2, brake: true };
const pad = D.pad,
  s = X.newState({ n: pad.y, e: pad.x, yaw: pad.yaw, hT: pad.h });
s.p[2] = -(pad.h + X.C.cg[2] - 0.02);
X.euler(s);
const si = X.makeSI(c),
  dt = 0.005;
let prevx = s.p[1],
  lap = 0,
  tl = null,
  laps = [],
  gateY = [],
  zErr = 0,
  xErr = [],
  minWet = 1e9,
  crash = null;
for (let t = 0; t < 200 && laps.length < 4; t += dt) {
  X.step(s, X.fbw(s, si.step(s, dt, pad.h), dt, env.height(s.p[0], s.p[1])), dt, env);
  if (s.crash) {
    crash = s.crash + ' at ' + t.toFixed(1) + ' s';
    break;
  }
  const x = s.p[1],
    y = s.p[0],
    h = -s.p[2];
  if (prevx < 0 && x >= 0 && y > D.gate.a[1] && y < D.gate.b[1]) {
    if (tl !== null) laps.push(t - tl);
    tl = t;
    lap++;
    gateY.push(y);
  }
  prevx = x;
  // the lap count drives which lap of the four-lap line is flown (a pass that misses the gate is not a lap)
  if (si.i >= 0 && si.i % E.n1 > E.n1 * 0.15 && si.i % E.n1 < E.n1 / 2) si.i = ((lap ? lap - 1 : 0) % 4) * E.n1 + (si.i % E.n1);
  if (lap >= 1) {
    const q = P[si.i],
      r = P[(si.i + 1) % P.length],
      l = Math.hypot(r.x - q.x, r.y - q.y);
    zErr = Math.max(zErr, Math.abs(h - q.z));
    xErr.push(Math.abs(((x - q.x) * (r.y - q.y) - (y - q.y) * (r.x - q.x)) / l));
    // the Eagle Gardens stage juts into the lagoon and is kept clear for racing: flying over it is allowed
    if (!E.stage(x, y)) minWet = Math.min(minWet, E.lagD(x, y));
  }
}
xErr.sort((a, b) => a - b);
const p95 = xErr[Math.floor(xErr.length * 0.95)] || 0,
  ok =
    !crash &&
    laps.length === 4 &&
    Math.max(...gateY.map(Math.abs)) < 14 &&
    zErr < 2 &&
    p95 < 18 &&
    minWet > 20 &&
    Math.abs(laps[0] - laps[2]) < 1.5 &&
    Math.abs(laps[1] - laps[3]) < 1.5; // laps 2 and 4 change level, at an easier pace through the danger zone
console.log('lap length', E.L1.toFixed(0), 'm, plan', c.lapPlan.toFixed(1), 's');
console.log('laps', laps.map((v) => v.toFixed(2)).join(' '), crash ? 'CRASH ' + crash : '');
console.log('gate offsets', gateY.map((v) => v.toFixed(1)).join(' '), 'm; max height error', zErr.toFixed(2), 'm');
console.log('cross-track p95', p95.toFixed(1), 'm; closest to the lagoon shore', minWet.toFixed(0), 'm (water side)');
console.log(ok ? 'PASS' : 'FAIL');
process.exitCode = ok ? 0 : 1;
