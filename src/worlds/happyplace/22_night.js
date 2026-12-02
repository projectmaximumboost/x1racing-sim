/* ---------- HAPPYPLACE: night, the opening shots, and the race rules for two levels (in place of twilight) ----------
   It is always night here: a dark sky with stars and a moon over the lagoon, the glow of Orlando low on the horizon,
   moonlight on the water. O (or the Twilight button, renamed) switches the fireworks over the lagoon on and off.

   Race rules, on top of the usual lap timing:
   - The track goes with the lap: laps 1-2 lower (30 m), 3-4 upper (90 m), 5-6 lower, and so on. The change of track is
     in the danger zone at the end of lap 2 (climb) and lap 4 (descend); the path ribbon's chevrons point the way, the
     track chip under the timing says which track this lap is on, and a cue below it calls the change: from 400 m out,
     CHANGE TO UPPER (or LOWER) TRACK with the distance, then CLIMB (or DESCEND) with the height, through the zone.
   - Track limits: more than 0.8 s outside the lined tube (5 m past the drones, or 9 m above or below the level) is +2 s.
   - Wrong level at a turn marker voids the lap.
   - Crowd line: over the promenade, or within 20 m of the lagoon's shore, during a lap voids it (the islands and the
     Eagle Gardens stage are kept clear: flying over them is fine).
   - Structures (SPACEBALL, the pavilions' towers, the torii) are solid: hitting one is a reset, like a ship strike. */
const TWI = {
  on: true, // the shared code reads this as "the lights are on" (ship lights, the launch-site tint)
  KEY: 'x1-skyracer-happyplace-fw-v1',
};
const MOON = new THREE.Vector3(0.25, 0.42, 0.87).normalize(); // high in the south, over the far end of the lagoon
const nightSky = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  uniforms: { moon: { value: MOON }, t: { value: 0 } },
  vertexShader: `varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec3 d;uniform vec3 moon;uniform float t;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 void main(){vec3 v=normalize(d);float y=max(v.y,0.);
 vec3 c=mix(vec3(.10,.085,.10),vec3(.012,.02,.055),pow(y,.35));
 c+=vec3(.20,.11,.06)*exp(-y*16.);
 vec2 g=v.xz/(v.y+.35)*180.;vec2 cell=floor(g);float s=h(cell);
 float st=step(.985,s)*smoothstep(.04,.3,y)*(.6+.4*sin(t*3.+s*90.));st*=smoothstep(.5,.0,length(fract(g)-.5));
 c+=vec3(.8,.85,1.)*st*.9;
 float cl=smoothstep(.55,.8,n(v.xz/(v.y+.2)*2.+t*.003))*smoothstep(.02,.25,y);c=mix(c,vec3(.05,.05,.075),cl*.6);
 float m=dot(v,moon);c+=vec3(1.,.97,.9)*smoothstep(.99955,.9997,m)*1.2+vec3(.5,.55,.7)*pow(max(m,0.),300.)*.25+vec3(.12,.14,.2)*pow(max(m,0.),12.)*.12;
 gl_FragColor=vec4(pow(c,vec3(2.2)),1.);}`,
});
function twiApply() {
  SUN.copy(MOON); // the water's highlight is the moon's glint
  sunL.position.copy(MOON).multiplyScalar(100);
  sunL.color.set(0x8fa4d8);
  sunL.intensity = 0.4;
  hemi.color.set(0x2c3c66);
  hemi.groundColor.set(0x0c0c12);
  hemi.intensity = 0.5;
  renderer.toneMappingExposure = 1.15;
  scene.fog.color.setRGB(0.012, 0.015, 0.032);
  scene.fog.near = 500;
  scene.fog.far = 4800;
  sky.material = nightSky;
  envPS.children[0].material = nightSky;
  waterU.tw.value = 1;
  waterU.nt.value = 1;
  rebuildEnv();
  $('bTw').classList.toggle('on', FWK.on);
}
function twiT(v) {
  FWK.on = v === undefined ? !FWK.on : !!v;
  twiApply();
  banner(FWK.on ? 'FIREWORKS' : 'FIREWORKS OFF', 'Press O to switch', 1200);
  try {
    localStorage.setItem(TWI.KEY, FWK.on ? '1' : '0');
  } catch (e) {}
}
$('bTw').textContent = 'Fireworks';
$('bTw').title = 'Fireworks over the lagoon (O)';
$('bDetail').hidden = true; // no cruise ships to add here
$('bTw').onclick = (e) => {
  twiT();
  e.target.blur();
};
addEventListener('keydown', (e) => {
  if (
    e.code === 'KeyO' &&
    !e.repeat &&
    $('help').hidden &&
    $('lb').hidden &&
    $('share').hidden &&
    !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')
  )
    twiT();
});
try {
  if (localStorage.getItem(TWI.KEY) === '0') FWK.on = false;
} catch (e) {}
twiApply();
/* ---------- the SkyRacer's own lights, on the fuselage ----------
   Positions are in the airframe model's own frame (x to the left, y up, z forward, metres), from its fuselage
   ('Body': 1.44 m wide, 5.5 m long): a white position light on the tail; a white strobe on the spine behind the canopy and a red beacon under the belly,
   both flashing; and a landing light in the nose. They ride with the model (inner), so they fold and bank with it.
   The red and green position lights are on the lift fans (navFans, below). */
{
  const lights = [
    { at: [0, 0.92, -2.78], c: [1, 1, 1], sz: 0.6, k: 5 }, // tail: white
    { at: [0, 1.19, -1.1], c: [1, 1, 1], sz: 1.4, k: 6 }, // spine: white strobe
    { at: [0, 0.15, 0.1], c: [1, 0.12, 0.08], sz: 1.1, k: 7 }, // belly: red beacon
    { at: [0, 0.56, 2.78], c: [1, 0.95, 0.85], sz: 0.9, k: 5 }, // nose: landing light
  ];
  // droneCloud takes course coordinates (x east, y north, z up) and turns them into three's (x, z, -y): so feed it
  // the model's (x, y, z) as (x, -z, y)
  const pts = droneCloud(lights.map((l) => ({ x: l.at[0], y: -l.at[2], z: l.at[1], c: l.c, k: l.k, sz: l.sz, ph: Math.random() })));
  // on the craft, offset as the model is (inner), not in inner itself: the dash screen waits for the model to arrive
  // in inner, and anything else there would fool it
  pts.position.copy(inner.position);
  craft.add(pts);
  const pl = new THREE.PointLight(0xffe2c8, 1.6, 28, 2);
  pl.position.set(0, 3, 1);
  craft.add(pl);
  EPK.craftL = pl;
}
/* ---------- red and green: light strips on the fan housings ----------
   The position lights are strips round the outside of all four lift fans' housings (the shrouds, 1.28 m across),
   on the outboard third of each: red on the left fans, front and rear, green on the right, each a band of light round 120 degrees of the
   shroud's outer wall centred on its outboard side, with a row of glow points along it so it reads at a distance. They
   are children of the ducts, so they fold, tilt and bank with them. Built once the model has loaded. */
const NAVF = { done: false };
function navFans() {
  if (NAVF.done) return;
  const ducts = ['Duct_FL', 'Duct_FR', 'Duct_RL', 'Duct_RR'].map((n) => inner.getObjectByName(n));
  if (ducts.some((d) => !d)) return;
  NAVF.done = true;
  const R = 0.6383 + 0.008, // just proud of the shroud's outer wall
    H = 0.07, // the strip's height, round the middle of the 0.3 m deep shroud
    ARC = (2 * Math.PI) / 3; // the outboard third
  for (const [d, out, c] of ducts.map((d, i) =>
    // the left fans (model x to the left): their outboard side is +x; the right fans' is -x
    i % 2 === 0 ? [d, 1, [1, 0.1, 0.06]] : [d, -1, [0.08, 1, 0.32]],
  )) {
    // CylinderGeometry's angle runs from +z towards +x: the outboard side is at a quarter turn (left) or three
    const mid = out > 0 ? Math.PI / 2 : (3 * Math.PI) / 2;
    const g = new THREE.CylinderGeometry(R, R, H, 40, 1, true, mid - ARC / 2, ARC);
    const band = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(c[0], c[1], c[2]),
        side: THREE.DoubleSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    band.renderOrder = 3;
    band.frustumCulled = false;
    d.add(band);
    // glow points along the strip, in the duct's frame (droneCloud takes (x, y, z) up-z and gives three's (x, z, -y))
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const th = mid - ARC / 2 + (ARC * k) / 8,
        x = (R + 0.01) * Math.sin(th),
        z = (R + 0.01) * Math.cos(th);
      pts.push({ x, y: -z, z: 0, c, k: 5, sz: 0.32, ph: Math.random() });
    }
    d.add(droneCloud(pts));
  }
}
/* ---------- shooting stars ----------
   Meteors across the night sky, several a second at times: each a short streak, bright at its head and fading to
   nothing along its tail, that flies a second or less and burns out. Drawn 1.6-2.4 km from the camera (beyond the
   park, under the fog's far edge), 15 to 75 degrees up, mostly falling. One line set of 60 streaks, no fog. */
const MET = (() => {
  const N = 60,
    pos = new Float32Array(N * 6),
    col = new Float32Array(N * 6),
    g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const ln = new THREE.LineSegments(
    g,
    new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }),
  );
  ln.frustumCulled = false;
  ln.renderOrder = -1;
  scene.add(ln);
  const m = [];
  for (let i = 0; i < N; i++) m.push({ life: 0, T: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), len: 0, c: [1, 1, 1] });
  return { N, pos, col, g, ln, m, next: 0, wave: 0 };
})();
function meteorsTick(dt, at) {
  const M = MET;
  // a steady fall of them, with bursts (a "shower" every 20-40 s: a few seconds of several a second)
  M.wave -= dt;
  if (M.wave < -4) M.wave = 20 + Math.random() * 20;
  const rate = M.wave < 0 ? 6 : 1.2; // a second
  M.next -= dt;
  while (M.next <= 0) {
    M.next += (-Math.log(1 - Math.random()) / rate) || 0.5;
    const k = M.m.find((q) => q.life <= 0);
    if (!k) break;
    const az = Math.random() * 6.283,
      el = (15 + Math.random() * 60) * D2R,
      r = 1600 + Math.random() * 800;
    k.p.set(Math.cos(az) * Math.cos(el) * r, Math.sin(el) * r, Math.sin(az) * Math.cos(el) * r).add(at);
    // across the sky, mostly downward
    const d = Math.random() * 6.283,
      sp = 500 + Math.random() * 700;
    k.v.set(Math.cos(d), -0.35 - Math.random() * 0.9, Math.sin(d)).normalize().multiplyScalar(sp);
    k.T = k.life = 0.4 + Math.random() * 0.8;
    k.len = 0.07 + Math.random() * 0.1; // the tail, in seconds of flight
    const w = Math.random();
    k.c = w < 0.7 ? [1, 0.97, 0.9] : w < 0.85 ? [0.7, 0.85, 1] : [1, 0.8, 0.5];
  }
  for (let i = 0; i < M.N; i++) {
    const k = M.m[i],
      o = i * 6;
    if (k.life <= 0) {
      M.col.fill(0, o, o + 6);
      continue;
    }
    k.life -= dt;
    k.p.addScaledVector(k.v, dt);
    const u = 1 - k.life / k.T,
      f = Math.max(0, Math.min(1, u * 6, (1 - u) * 2.5)) * 1.4; // flares in, burns out
    M.pos[o] = k.p.x;
    M.pos[o + 1] = k.p.y;
    M.pos[o + 2] = k.p.z;
    M.pos[o + 3] = k.p.x - k.v.x * k.len;
    M.pos[o + 4] = k.p.y - k.v.y * k.len;
    M.pos[o + 5] = k.p.z - k.v.z * k.len;
    M.col[o] = k.c[0] * f;
    M.col[o + 1] = k.c[1] * f;
    M.col[o + 2] = k.c[2] * f;
    M.col[o + 3] = M.col[o + 4] = M.col[o + 5] = 0; // the tail fades to nothing
  }
  M.g.attributes.position.needsUpdate = true;
  M.g.attributes.color.needsUpdate = true;
}
/* ---------- the lane chip (under the timing) and the lane-change cue ----------
   The chip says which track this lap is on. The cue, below it, comes up 400 m before the danger zone on a lap that
   changes lane: CHANGE TO UPPER LANE (or LOWER) with the distance to the zone, then, in the zone, CLIMB (or DESCEND)
   with the height to make and where you are; on a lap that stays on its track it says HOLD through the zone, as the
   others are changing lane around you. */
const LVL = document.createElement('div');
LVL.style.cssText =
  'position:fixed;left:50%;top:64px;transform:translateX(-50%);padding:5px 14px;border-radius:14px;font:700 15px "Barlow Condensed",Arial,sans-serif;letter-spacing:.06em;color:#fff;background:rgba(10,14,20,.55);border:1px solid rgba(255,255,255,.18);pointer-events:none;z-index:5;white-space:nowrap';
document.body.append(LVL);
const CUE = document.createElement('div');
CUE.style.cssText =
  'position:fixed;left:50%;top:100px;transform:translateX(-50%);padding:7px 18px 6px;border-radius:10px;font:800 24px/1.05 "Barlow Condensed",Arial,sans-serif;letter-spacing:.05em;text-align:center;color:#111;pointer-events:none;z-index:5;white-space:nowrap;box-shadow:0 2px 14px rgba(0,0,0,.45)';
CUE.hidden = true;
document.body.append(CUE);
const CUEsub = document.createElement('div');
CUEsub.style.cssText = 'font:700 15px "Barlow Condensed",Arial,sans-serif;letter-spacing:.06em;margin-top:2px';
// the cue for this frame: [main text, second line, background] or null
function epcCue() {
  if (!G.running || G.intro) return null;
  const k = (G.lap - 1) % 4,
    sl = (G.idx % EPE.n1) * course.S,
    h = -G.s.p[2],
    toZone = EPE.m0 - sl,
    inZone = sl >= EPE.m0 && sl <= EPE.m1 + 20,
    up = k === 1,
    change = k === 1 || k === 3;
  if (change && toZone > 0 && toZone < 400)
    return [(up ? '▲ CHANGE TO UPPER LANE' : '▼ CHANGE TO LOWER LANE'), 'DANGER ZONE IN ' + Math.round(toZone * 3.28084) + ' FT', '#ffb000'];
  if (change && inZone) {
    const tgt = up ? EPE.HIGH : EPE.LOW;
    return [(up ? '▲ CLIMB TO UPPER LANE' : '▼ DESCEND TO LOWER LANE'), 'DANGER ZONE  ·  ' + Math.round(h * 3.28084) + ' FT → ' + Math.round(tgt * 3.28084) + ' FT', '#ff5a1f'];
  }
  if (!change && inZone) return ['DANGER ZONE', 'HOLD ' + (EPE.level(G.lap) ? 'UPPER' : 'LOWER') + ' LANE  ·  TRAFFIC CHANGING LANE', '#ffb000'];
  return null;
}
/* ---------- the race rules ---------- */
const ER = { out: 0, flag: false, next: 0, cue: false, txt: '' };
function epcRules(x, y, h) {
  const s = G.s;
  if (parkHit(x, y, h)) {
    s.crash = 'park';
    return;
  }
  // keep the line's four-lap cycle on the lap being flown: a pass that misses the gate (so is not a lap) must not move
  // the SI or the guide line on to the next lap's track. Done between 15 % and 50 % of a lap only, clear of the gate,
  // where the line runs on from one lap of the cycle into the next by itself.
  {
    const n1 = EPE.n1,
      k = G.running ? (G.lap - 1) % 4 : 0,
      fix = (i) => (i % n1 > n1 * 0.15 && i % n1 < n1 / 2 ? k * n1 + (i % n1) : i);
    if (G.si && G.si.i >= 0) G.si.i = fix(G.si.i);
    G.idx = fix(G.idx);
  }
  if (!G.running) return;
  const i = G.idx,
    p = P[i],
    q = P[(i + 1) % N],
    l = Math.hypot(q.x - p.x, q.y - p.y) || 1,
    ex = ((x - p.x) * (q.y - p.y) - (y - p.y) * (q.x - p.x)) / l,
    ez = h - p.z;
  const out = ex > TUBE + 5 || ex < -(TUBE_IN + 5) || Math.abs(ez) > 9; // ex > 0: right of the line (outside)
  ER.out = out ? ER.out + DT : 0;
  if (ER.out > 0.8 && !ER.flag) {
    ER.flag = true;
    G.pen += 2;
    sfx('buzz');
    banner('TRACK LIMITS', 'Outside the drone lines: +2 s', 1300, '#ffc53d');
  }
  if (!out) ER.flag = false;
  if (!G.void && EPE.lagD(x, y) < 20 && !EPE.stage(x, y)) {
    G.void = true;
    G.voidWhy = 'Crossed the crowd line';
    sfx('buzz');
    banner('CROWD LINE', 'Too close to the promenade. Lap void.', 1700, '#ff3b3b');
  }
  if (G.next !== ER.next) {
    ER.next = G.next;
    if (G.next > 0 && !G.void && Math.abs(ez) > 12) {
      G.void = true;
      G.voidWhy = 'Wrong lane at turn ' + G.next;
      sfx('buzz');
      banner('WRONG LANE', 'Turn ' + G.next + ' is on the ' + (EPE.level(G.lap) ? 'upper' : 'lower') + ' lane. Lap void.', 1700, '#ff3b3b');
    }
  }
  // the danger zone coming up on a lap that changes level
  const k = (G.lap - 1) % 4,
    sl = (i % EPE.n1) * course.S;
  if ((k === 1 || k === 3) && sl > EPE.m0 - 160 && sl < EPE.m0 && !ER.cue) {
    ER.cue = true;
    banner('DANGER ZONE', k === 1 ? 'Change to the upper lane' : 'Change to the lower lane', 1600, '#ff9a1f');
  }
}
// a lap started or finished (G.lap is the lap now being flown): keep the line's cycle in step with the lap count
function epcLap() {
  G.voidWhy = null;
  ER.cue = false;
  ER.next = 0;
  fwGate(EPE.level(G.lap));
}
// the same for the copy of the SI flying the opening's race clip
const ECS = { prev: null, lap: 0 };
function epcClipStep(s, si) {
  const x = s.p[1],
    y = s.p[0];
  if (ECS.prev !== null && ECS.prev < 0 && x >= 0 && y > DEF.gate.a[1] && y < DEF.gate.b[1]) ECS.lap++;
  ECS.prev = x;
  if (si.i >= 0 && si.i % EPE.n1 > EPE.n1 * 0.15 && si.i % EPE.n1 < EPE.n1 / 2) si.i = ((ECS.lap ? ECS.lap - 1 : 0) % 4) * EPE.n1 + (si.i % EPE.n1);
}
// the opening's race clip: the SI climbing through the danger zone at the end of its lap 2, from the cockpit
const EPC_CLIP = (() => {
  const s = EPE.m0 + 0.7 * (EPE.m1 - EPE.m0),
    p = EPE.loop[Math.round((s / EPE.L1) * EPE.n1) % EPE.n1];
  return { from: 85.5, to: 107.5, pt: { x: p[0], y: p[1] } }; // the SI passes it about 101.5 s after leaving the pad
})();
/* ---------- the opening shots ---------- */
const EPC_SHOTS = [
  {
    T: 9,
    cap: () => ['HAPPYPLACE NIGHT RACE', 'X1 SkyRacer over Martiansville Lagoon'],
    f(u, cm) {
      const c = INTRO.c.copy(L(SEU, SEV, 30)),
        a = -1.9 + u * 0.9;
      cm.position.set(c.x + Math.cos(a) * 95, 22 + 14 * u, c.z + Math.sin(a) * 95);
      cm.lookAt(c);
      cm.fov = 55;
    },
  },
  {
    T: 7,
    cap: () => ['SPACEBALL', 'The geodesic sphere, and the crystal sculpture in front of it'],
    f(u, cm) {
      cm.position.copy(L(SEU + 6 - 12 * u, SEV + 74 - 6 * u, 2.2));
      cm.lookAt(INTRO.c.copy(L(SEU, SEV, 24)));
      cm.fov = 62;
    },
  },
  {
    T: 9,
    course: 1,
    cap: () => ['TWO LANES, ONE LAGOON', 'Lower lane ' + Math.round(EPE.LOW * 3.28084) + ' ft, upper lane ' + Math.round(EPE.HIGH * 3.28084) + ' ft. Change lane every two laps'],
    f(u, cm) {
      const b = -0.5 + u * 0.6,
        R = 430,
        H = 230;
      cm.position.copy(L(Math.sin(b) * R, -Math.cos(b) * R, H));
      cm.lookAt(INTRO.c.copy(L(0, 0, 20)));
      cm.fov = Math.max(48, Math.min(72, 50 / Math.min(1, cm.aspect / 1.6)));
    },
  },
  {
    T: 9,
    unfold: 1,
    cap: () => ['THE X1 SKYRACER', 'Unfolding in the paddock'],
    f(u, cm, pos, hdg) {
      const sd = INTRO.v.set(-hdg.z, 0, hdg.x),
        e = smooth(u);
      cm.position
        .copy(pos)
        .addScaledVector(hdg, -(13 - 4.5 * e))
        .addScaledVector(sd, 3.5 - 7 * e);
      cm.position.y = pos.y + 3.4;
      cm.lookAt(INTRO.c.copy(pos).addScaledVector(hdg, 6).setY(pos.y + 1.2));
      cm.fov = 55;
    },
  },
  {
    T: 8,
    cap: () => ['INTO THE LAGOON', 'From the paddock, over the waterway, along the inlet and over the footbridge'],
    f(u, cm) {
      const m = EPE.NEI;
      cm.position.copy(L(m[0][0] - 50 + 10 * u, m[0][1] - 55 + 10 * u, 10 + 5 * u));
      cm.lookAt(INTRO.c.copy(L(m[2][0], m[2][1], 10)));
      cm.fov = 48;
    },
  },
  {
    T: 6,
    fly: 1,
    cap: () => ['THE DANGER ZONE', 'Climbing to the upper lane, from the cockpit'],
    f(u, cm) {
      if (!CLIP.ready) {
        // the clip is still being flown: up the danger zone's drones meanwhile
        const p = EPC_CLIP.pt;
        cm.position.copy(toW(p.x - 40, p.y + 50, 8 + 30 * smooth(u)));
        cm.lookAt(INTRO.c.copy(toW(p.x, p.y, 30)));
        cm.fov = 60;
        return;
      }
      craft.updateMatrixWorld(true);
      cm.position.copy(EYE).add(inner.position).applyMatrix4(craft.matrixWorld);
      cm.up.set(0, 1, 0).applyQuaternion(craft.quaternion);
      cm.lookAt(INTRO.c.set(0, 0, 1).applyQuaternion(craft.quaternion).add(cm.position));
      cm.fov = 74;
    },
  },
  {
    T: 7,
    cap: () => ['START / FINISH', 'One gate, on the lower loop. The upper loop is timed right above it'],
    f(u, cm) {
      cm.position.copy(toW(-70 + 30 * u, -60, 10 + 6 * u));
      cm.lookAt(INTRO.c.copy(toW(0, 0, 26)));
      cm.fov = 52;
    },
    go: () => fwGate(0),
  },
  {
    T: 8,
    cap: () => ['DRONE LANE MARKERS', ''],
    go: () => {
      for (let i = 0; i < 3; i++) fwShell();
    },
    f(u, cm) {
      const th = 1.2 + u * 0.5,
        p = EPE.se(th),
        q = EPE.se(th + 0.25);
      cm.position.copy(L(p[0] * 1.12, p[1] * 1.12, 8));
      cm.lookAt(INTRO.c.copy(L(q[0], q[1], 22)));
      cm.fov = 58;
    },
  },
];
/* ---------- per frame ---------- */
function epcFrame(dt, t) {
  if (!(dt > 0)) dt = 0; // the first frame's time can come in just before the last one (a small negative dt)
  if (!ER.nan && !Number.isFinite(G.s.p[0] + G.s.p[1] + G.s.p[2])) {
    ER.nan = true;
    EPERR.add('the SkyRacer state is not a number (lap ' + G.lap + ', mode ' + G.mode + ')');
  }
  nightSky.uniforms.t.value = t;
  dronesTick(dt, t, cam);
  parkTick(dt, t);
  navFans();
  meteorsTick(dt, XR() ? rig.position : cam.position);
  const k = (G.lap - 1) % 4;
  let txt = '';
  if (!G.intro) {
    if (!G.running) txt = 'TO THE LOWER LANE · ' + Math.round(EPE.LOW * 3.28084) + ' FT';
    else {
      const lv = EPE.level(G.lap);
      txt =
        (lv ? 'UPPER LANE · ' + Math.round(EPE.HIGH * 3.28084) : 'LOWER LANE · ' + Math.round(EPE.LOW * 3.28084)) +
        ' FT  ·  LAP ' +
        G.lap +
        (k === 1 ? '  ·  NEXT: UPPER ▲' : k === 3 ? '  ·  NEXT: LOWER ▼' : '');
    }
  }
  const cue = epcCue(),
    ck = cue ? cue.join('|') : '';
  if (ck !== ER.cueTxt) {
    ER.cueTxt = ck;
    CUE.hidden = !cue;
    if (cue) {
      CUE.textContent = cue[0];
      CUEsub.textContent = cue[1];
      CUE.append(CUEsub);
      CUE.style.background = cue[2];
    }
  }
  CUE.style.opacity = cue && cue[2] === '#ff5a1f' ? 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(t * 9)) : 1; // pulses in the zone
  if (txt !== ER.txt) {
    ER.txt = txt;
    LVL.textContent = txt;
    LVL.hidden = !txt;
  }
}
