// Thrust and power map of the X1 SkyRacer flight model (src/physics.js), flown through the flight computer at 300 m
// with the height held. Prints three tables:
//   1. straight and level: power to cruise at each speed, and the best acceleration with the pushers full and the nose
//      pitched down (the lift fans tilt forward and add thrust), without losing more than 1.5 m in 1.5 s; how much of the
//      forward force comes from the lift fans and how much from the pushers. Without and with boost.
//   2. level turns: the steepest bank that can be held for 5 s with the speed and the height held and the power governor
//      not shorting the lift fans, at each speed, without and with boost; the load factor, the lateral g and the radius.
//   3. what the throttle and the nose do to the speed in a 40 degree bank (the canted rear lift fans push forward).
// The flight computer's own bank limit is lifted for the map (nAvail patched to allow any bank).
// node tests/thrust_map.js            (about a minute)
const fs = require('fs'),
  path = require('path');
const src = fs
  .readFileSync(path.join(__dirname, '../src/physics.js'), 'utf8')
  .replace(/const nAvail = \(V, b = 0\) =>[\s\S]*?;\n/, 'const nAvail = () => 4;\n');
if (!/const nAvail = \(\) => 4;/.test(src)) throw new Error('nAvail not found in src/physics.js');
const X = new Function('module', src + '\nreturn X1P;')({});
const env = { height: () => 0, solid: () => false },
  D2R = Math.PI / 180,
  DT = 0.005,
  G = 9.80665;
function init(V) {
  const s = X.newState({ alt: 300, hT: 300 });
  s.v = [V, 0, 0];
  const th = X.thetaTrim(V) * D2R;
  s.q = [Math.cos(th / 2), 0, Math.sin(th / 2), 0];
  X.euler(s);
  s.spool.fill(0.6);
  return s;
}
// fly for secs: speed V held by a PI on the throttle and the nose (unless free() gives the command), bank phi (deg)
function fly(s, V, secs, o = {}) {
  let I = 0;
  for (let t = 0; t < secs; t += DT) {
    const e = V - Math.hypot(...s.v);
    I = X.clamp(I + e * 0.4 * DT, -1, 1);
    const u = X.clamp(0.5 * e + I, -1, 1),
      phi = o.phi ? Math.min(o.phi, (t / 3) * o.phi) * D2R : 0;
    const cmd = o.free
      ? Object.assign({ altHold: true, altTarget: 300, phiC: phi, boost: o.boost || 0, noPushTilt: true }, o.free)
      : {
          altHold: true,
          altTarget: 300,
          phiC: phi,
          throttle: u > 0 ? Math.min(1, 0.15 + u) : 0.1,
          thetaOff: (u > 0 ? -u * 6 : -u * 10) * D2R + (o.pull || 0) * D2R,
          boost: o.boost || 0,
          noPushTilt: true,
        };
    X.step(s, X.fbw(s, cmd, DT, 0), DT, env);
    if (o.each) o.each(s, t);
  }
}
const along = (s, r, nrm, T) => {
  const v = Math.hypot(...s.v),
    f = X.rotV(s.q, nrm);
  return ((f[0] * s.v[0] + f[1] * s.v[1] + f[2] * s.v[2]) / v) * T;
};
console.log('1. STRAIGHT AND LEVEL (height held)');
console.log(' boost  V m/s  cruise hp | best accel m/s2  nose-down deg  power hp  forward N: lift fans  pushers');
for (const boost of [0, 1])
  for (let V = 10; V <= 85; V += 5) {
    const c = init(V);
    fly(c, V, 12);
    let best = null;
    for (let nd = 0; nd <= 26; nd += 2) {
      const s = init(V);
      fly(s, V, 6, { boost });
      const v0 = Math.hypot(...s.v),
        h0 = -s.p[2];
      let P = 0,
        fan = 0,
        pus = 0,
        k = 0;
      fly(s, V, 1.5, {
        boost,
        free: { throttle: 1, thetaOff: -nd * D2R },
        each: (s) => {
          for (let i = 0; i < 4; i++) fan += along(s, 0, X.DUCTS[i].n, s.ductT[i]);
          for (let i = 0; i < 2; i++) pus += along(s, 0, X.PUSH[i].n, s.pushT[i]);
          P += s.P;
          k++;
        },
      });
      const a = (Math.hypot(...s.v) - v0) / 1.5;
      if (-s.p[2] - h0 > -1.5 && (!best || a > best.a)) best = { nd, a, P: P / k, fan: fan / k, pus: pus / k };
    }
    console.log(
      `   ${boost}     ${String(V).padStart(2)}      ${c.P.toFixed(0).padStart(4)}   |      ${best.a.toFixed(2).padStart(5)}          ${String(best.nd).padStart(2)}         ${best.P.toFixed(0).padStart(4)}          ${best.fan.toFixed(0).padStart(5)}    ${best.pus.toFixed(0).padStart(5)}`,
    );
  }
console.log('\n2. SUSTAINED LEVEL TURNS (speed and height held, no lift shortfall; nose 6 deg up with the bank)');
console.log(' boost  V m/s  bank deg  load factor  lateral m/s2  radius m  power hp');
for (const boost of [0, 1])
  for (const V of [20, 25, 30, 35, 40, 45, 50, 60, 70]) {
    let best = null;
    for (let phi = 24; phi <= 64; phi += 2) {
      const s = init(V);
      let P = 0,
        k = 0,
        dv = 0,
        dh = 0,
        cut = 0,
        ph = 0;
      fly(s, V, 14, {
        phi,
        boost,
        pull: 6,
        each: (s, t) => {
          if (t < 9) return;
          P += s.P;
          k++;
          dv = Math.max(dv, Math.abs(V - Math.hypot(...s.v)));
          dh = Math.max(dh, Math.abs(-s.p[2] - 300));
          cut += s.liftCut;
          ph += Math.abs(s.phi);
        },
      });
      if (dv < 1.2 && dh < 1.5 && cut / k < 0.03 && Math.abs(ph / k / D2R - phi) < 2) best = { phi, P: P / k };
    }
    if (!best) {
      console.log(`   ${boost}     ${V}      -`);
      continue;
    }
    const n = 1 / Math.cos(best.phi * D2R),
      a = G * Math.tan(best.phi * D2R);
    console.log(
      `   ${boost}     ${String(V).padStart(2)}      ${best.phi}         ${n.toFixed(2)}        ${a.toFixed(1).padStart(4)}       ${((V * V) / a).toFixed(0).padStart(4)}      ${best.P.toFixed(0)}`,
    );
  }
console.log('\n3. SPEED CHANGE IN A 40 DEGREE BANK AT 30 m/s (m/s2, over 4 s, height held)');
for (const [thr, th] of [
  [0, 0],
  [0, 4],
  [0, 8],
  [0, 14],
  [1, 0],
]) {
  const s = init(30);
  fly(s, 30, 10, { phi: 40 });
  const v0 = Math.hypot(...s.v);
  fly(s, 30, 4, { phi: 40, free: { throttle: thr, thetaOff: th * D2R, phiC: 40 * D2R } });
  console.log(`   pushers ${thr ? 'full' : 'idle'}, nose ${th} deg up: ${((Math.hypot(...s.v) - v0) / 4).toFixed(2)}`);
}
