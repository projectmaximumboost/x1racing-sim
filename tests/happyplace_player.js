// The HAPPYPLACE night race flown through the player's controls: a virtual pilot works the sticks the way a good player
// would, and everything from the stick down (auto-thrust, the stick-to-command mixing of the sim loop, the flight
// computer) is the game's own code. The SI flies the out lap; at the first gate crossing the virtual pilot takes over:
//   right stick sideways  = the bank the line needs, as a share of the bank the flight computer gives at full stick
//   right stick fore/aft  = the speed control: forward to go faster than the plan's speed ahead, back to slow, centred
//                           to hold (auto-thrust latches the speed it is let go at)
//   left stick fore/aft   = climb, to follow the level of each lap (two low, two high, the danger zone between)
//   boost                 = held while well under the planned speed, or when the stick is at full bank
// Prints the four lap times, the average power and how well the line, the height and the gate were held.
// X1PHYS=path flies another copy of the flight model (to compare control laws); the plan is always from this one.
const X = require(process.env.X1PHYS || '../src/physics.js'),
  XP = require('../src/physics.js'),
  D = require('../src/worlds/happyplace/course.js');
const c = XP.buildCourse(D),
  E = D.happyplace,
  P = c.P,
  n = P.length;
const env = { height: (a, b) => D.landH(b, a), solid: (a, b) => D.landH(b, a) > 0.2, brake: true };
const pad = D.pad,
  s = X.newState({ n: pad.y, e: pad.x, yaw: pad.yaw, hT: pad.h });
s.p[2] = -(pad.h + X.C.cg[2] - 0.02);
X.euler(s);
const si = X.makeSI(c),
  at = X.makeAutoThrust(),
  dt = 0.005,
  D2R = Math.PI / 180,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
let prevx = s.p[1],
  lap = 0,
  tl = null,
  laps = [],
  gateY = [],
  zErr = 0,
  xErr = [],
  minWet = 1e9,
  crash = null,
  pw = 0,
  pn = 0;
for (let t = 0; t < 260 && laps.length < 4; t += dt) {
  const grd = env.height(s.p[0], s.p[1]),
    sc = si.step(s, dt, pad.h); // the SI: the out lap, and the intent (bank, height) once the pilot has it
  let cmd = sc;
  if (lap >= 1) {
    const V = Math.hypot(s.v[0], s.v[1]),
      sf = clamp((V - 10) / 25, 0, 1),
      nb = X.nAvail(s.V, s.nB || 0), // (an older flight model ignores the boost argument)
      phiMax = Math.min((22 + 50 * sf) * D2R, Math.acos(1 / nb));
    const roll = clamp(sc.phiC / phiMax, -1, 1),
      vr = P[(si.i + Math.round((Math.max(V, 10) * 0.9) / c.S)) % n].v,
      e = vr - V,
      pitch = e > 1 ? clamp(e / 3, 0.3, 1) : e < -1 ? -clamp(-e / 3, 0.3, 1) : 0,
      boost = (e > 2 || Math.abs(roll) > 0.95 || sc.altTarget - s.hT > 1.5 || sc.altTarget - -s.p[2] > 2) && s.soc > 0.15,
      climb = clamp((sc.altTarget - s.hT) / 2, -1, 1);
    // the sim loop's mixing (src/game/12_simloop.js): auto-thrust from the speed stick, then the command
    const a = at.step(s, pitch, boost, dt, s.hT, Math.abs(roll));
    cmd = {
      roll,
      pitch: 0,
      yaw: 0,
      climb,
      throttle: a.throttle,
      thetaOff: a.thetaOff,
      noPushTilt: a.noPushTilt,
      boost: a.boost,
      boostBank: true,
      altHold: true,
    };
    pw += s.P;
    pn++;
  }
  X.step(s, X.fbw(s, cmd, dt, grd), dt, env);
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
  if (si.i >= 0 && si.i % E.n1 > E.n1 * 0.15 && si.i % E.n1 < E.n1 / 2) si.i = ((lap ? lap - 1 : 0) % 4) * E.n1 + (si.i % E.n1);
  if (lap >= 1) {
    const q = P[si.i],
      r = P[(si.i + 1) % n],
      l = Math.hypot(r.x - q.x, r.y - q.y);
    zErr = Math.max(zErr, Math.abs(h - q.z));
    xErr.push(Math.abs(((x - q.x) * (r.y - q.y) - (y - q.y) * (r.x - q.x)) / l));
    if (!E.stage(x, y)) minWet = Math.min(minWet, E.lagD(x, y));
  }
}
xErr.sort((a, b) => a - b);
const p95 = xErr[Math.floor(xErr.length * 0.95)] || 0,
  ok = !crash && laps.length === 4 && Math.max(...gateY.map(Math.abs)) < 14 && zErr < 4 && p95 < 18 && minWet > 20;
console.log('laps', laps.map((v) => v.toFixed(2)).join(' '), crash ? 'CRASH ' + crash : '', 'average power', (pw / Math.max(pn, 1)).toFixed(0), 'hp');
console.log('gate offsets', gateY.map((v) => v.toFixed(1)).join(' '), 'm; max height error', zErr.toFixed(2), 'm');
console.log('cross-track p95', p95.toFixed(1), 'm; closest to the lagoon shore', minWet.toFixed(0), 'm (water side)');
console.log(ok ? 'PASS' : 'FAIL');
process.exitCode = ok ? 0 : 1;
