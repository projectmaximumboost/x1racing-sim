/* ---------- HAPPYPLACE: the drone-lit course (in place of the spires on barges) ----------
   (The rings: the lower lane's run along the foot of the start/finish window, the upper lane's along its top.)
   Every marker on this course is a light-show drone (infinite battery for the purpose). Each level's loop is lined on
   both edges, red on the left (inside, every turn here is a left), 26 m from the racing line through the turn markers'
   drone columns, and green on the right, 18 m out, with a chase of gold (lower loop) or ice blue (upper loop) running round in the race direction. The danger zone
   (where the lanes change level) has amber hazard-striped edges running between the levels and a
   blinking DANGER ZONE sign in drones for the crowd, outboard along its first straight (the path ribbon's chevrons show the way up or down). Start/finish is one
   big checkered window of drones spanning both levels, divided between them by a single bar: the lower pane is the gate,
   the upper pane times the upper loop. The three turn markers are drone columns from the water to above the upper loop (keep them on your
   left). Drones near the SkyRacer flare white as it passes, and lights over the water throw rippling streaks on it. */
/* a problem report on the page itself: script errors and WebGL shader errors are listed in a box at the bottom left
   (first six), so a screenshot shows what went wrong without the browser's console */
const EPERR = (() => {
  const box = document.createElement('div');
  box.style.cssText =
    'position:fixed;left:8px;bottom:8px;max-width:72vw;max-height:40vh;overflow:auto;padding:8px 10px;border-radius:8px;background:rgba(120,0,0,.88);color:#fff;font:12px/1.35 ui-monospace,Menlo,monospace;z-index:99;white-space:pre-wrap;pointer-events:auto';
  box.hidden = true;
  const add = (m) => {
    if (box.childElementCount >= 6) return;
    if (!box.parentNode) document.body.append(box);
    const d = document.createElement('div');
    d.textContent = String(m).slice(0, 600);
    box.append(d);
    box.hidden = false;
  };
  addEventListener('error', (e) => add((e.message || 'error') + (e.lineno ? '  (line ' + e.lineno + ':' + e.colno + ')' : '') + (e.error && e.error.stack ? '\n' + String(e.error.stack).split('\n').slice(1, 4).join('\n') : '')));
  addEventListener('unhandledrejection', (e) => add('promise: ' + ((e.reason && e.reason.message) || e.reason)));
  const ce = console.error.bind(console);
  console.error = (...a) => {
    ce(...a);
    add(a.map((x) => (x && x.message) || String(x)).join(' '));
  };
  return { add };
})();
const EPD = { pts: null, streak: null, px: 800, mats: [], v2: new THREE.Vector2() };
// the drone rings: the lower lane's at the foot of the start/finish window (12 m under the racing line), the upper
// track's along its top (12 m over it)
const RING_LO = DEF.happyplace.LOW - 12,
  RING_HI = DEF.happyplace.HIGH + 12;
const TUBE = 18, // the lined lane: its outer (right, green) edge is 18 m from the racing line,
  TUBE_IN = 26; // and its inner (left, red) edge 26 m, which puts it through the turn markers' drone columns
const glowVS = `attribute vec3 col;attribute float ph,sz,kind,sc;uniform float t,px;uniform vec3 cp;varying vec3 vc;varying float va;
 void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
 float tw=.72+.28*sin(t*(5.+ph*4.)+ph*40.);
 float ch=kind<.5?pow(.5+.5*sin(sc*.045-t*5.5),10.):kind<1.5?pow(.5+.5*sin(sc*.045-t*5.5+2.),10.):0.;
 vec3 cc=kind<.5?vec3(1.,.78,.32):vec3(.45,.8,1.);
 float near=exp(-pow(distance(position,cp)/22.,2.));
 vec3 c=col*tw+cc*ch*1.3+vec3(1.)*near*1.6;
 float a=1.;
 if(kind>3.5&&kind<5.5){float w=.5+.5*sin(t*3.+sc*.6);c=mix(col,vec3(1.),w*.25);}
 if(kind>5.5){float f=kind<6.5?step(.9,fract(t*1.2+ph))*3.:.15+1.3*pow(.5+.5*sin(t*4.4+ph*6.),3.);c=col*f;} // 6: strobe, 7: beacon
 if(kind>1.5&&kind<2.5){c=col*(.25+1.4*step(.5,fract(sc*.06-t*1.6)));} // danger zone: hazard stripes running along it
 if(kind>7.5){c=col*(.55+.6*step(.4,fract(t*.9)));} // the DANGER ZONE sign, blinking
 vc=c;va=a;gl_PointSize=clamp(sz*px/-mv.z,1.6,90.);}`;
const glowFS = `varying vec3 vc;varying float va;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;
 float g=exp(-d*5.)+.9*exp(-d*40.);gl_FragColor=vec4(vc*g*va,1.);}`;
function glowMat() {
  const m = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, px: { value: 800 }, cp: { value: new THREE.Vector3() } },
    vertexShader: glowVS,
    fragmentShader: glowFS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  EPD.mats.push(m); // every drone cloud's uniforms are set once a frame (dronesTick)
  return m;
}
// kind: 0 lower loop edge, 1 upper loop edge, 2 danger-zone edge, 4 start/finish window,
// 5 a plain light (sparks, lamps), 6 a strobe, 7 a beacon
function droneCloud(list) {
  const n = list.length,
    pos = new Float32Array(n * 3),
    col = new Float32Array(n * 3),
    ph = new Float32Array(n),
    sz = new Float32Array(n),
    kind = new Float32Array(n),
    sc = new Float32Array(n);
  list.forEach((d, i) => {
    const w = toW(d.x, d.y, d.z);
    pos.set([w.x, w.y, w.z], i * 3);
    col.set(d.c, i * 3);
    ph[i] = d.ph !== undefined ? d.ph : Math.random();
    sz[i] = d.sz || 1.8;
    kind[i] = d.k;
    sc[i] = d.s || 0;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('col', new THREE.BufferAttribute(col, 3));
  g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  g.setAttribute('sz', new THREE.BufferAttribute(sz, 1));
  g.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
  g.setAttribute('sc', new THREE.BufferAttribute(sc, 1));
  const p = new THREE.Points(g, glowMat());
  p.frustumCulled = false;
  p.renderOrder = 6;
  return p;
}
const RED = [1, 0.13, 0.1],
  GRN = [0.1, 1, 0.42],
  AMB = [1, 0.5, 0.04],
  WHT = [1, 1, 1];
const EPL = (() => {
  // the loop's points with their left normals, every 8 m
  const E = DEF.happyplace,
    L = E.loop,
    n = L.length,
    out = [];
  for (let i = 0; i < n; i += 2) {
    const a = L[(i + n - 1) % n],
      b = L[(i + 1) % n],
      tx = b[0] - a[0],
      ty = b[1] - a[1],
      l = Math.hypot(tx, ty);
    out.push({ x: L[i][0], y: L[i][1], nx: -ty / l, ny: tx / l, s: (i / n) * E.L1 });
  }
  return out;
})();
/* the drone letters (4 x 7) */
const DFONT = {
  A: ['0110', '1001', '1001', '1111', '1001', '1001', '1001'],
  D: ['1110', '1001', '1001', '1001', '1001', '1001', '1110'],
  E: ['1111', '1000', '1000', '1110', '1000', '1000', '1111'],
  F: ['1111', '1000', '1000', '1110', '1000', '1000', '1000'],
  G: ['0111', '1000', '1000', '1011', '1001', '1001', '0111'],
  H: ['1001', '1001', '1001', '1111', '1001', '1001', '1001'],
  I: ['1110', '0100', '0100', '0100', '0100', '0100', '1110'],
  N: ['1001', '1101', '1101', '1011', '1011', '1001', '1001'],
  O: ['0110', '1001', '1001', '1001', '1001', '1001', '0110'],
  R: ['1110', '1001', '1001', '1110', '1010', '1001', '1001'],
  S: ['0111', '1000', '1000', '0110', '0001', '0001', '1110'],
  T: ['1110', '0100', '0100', '0100', '0100', '0100', '0100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'], // five wide, so the diagonal is one clean stroke
  ' ': ['0000', '0000', '0000', '0000', '0000', '0000', '0000'],
};
{
  const E = DEF.happyplace,
    D = [];
  for (const p of EPL) {
    const inM = p.s > E.m0 - 4 && p.s < E.m1 + 4;
    for (const [lvl, z] of [
      [0, RING_LO],
      [1, RING_HI],
    ])
      for (const sd of [1, -1])
        D.push({ x: p.x + p.nx * (sd > 0 ? TUBE_IN : TUBE) * sd, y: p.y + p.ny * (sd > 0 ? TUBE_IN : TUBE) * sd, z, c: sd > 0 ? RED : GRN, k: lvl, s: p.s });
    // the danger zone (where the lanes change level): amber hazard-striped edges along the ramp, between the levels
    if (inM) {
      // the ramp's edges run from the lower lane's rings up to the upper lane's, as the line climbs
      const z = RING_LO + ((E.zAt(1, p.s) - E.LOW) / (E.HIGH - E.LOW)) * (RING_HI - RING_LO);
      if (z > RING_LO + 1.5 && z < RING_HI - 1.5)
        for (const sd of [1, -1]) D.push({ x: p.x + p.nx * (sd > 0 ? TUBE_IN : TUBE) * sd, y: p.y + p.ny * (sd > 0 ? TUBE_IN : TUBE) * sd, z, c: AMB, k: 2, s: p.s });
    }
  }
  // start/finish: one big window of drones across both levels at x = 0, its sides on the lanes' edges, divided by a
  // single bar between the levels: the lower pane is the gate, the upper pane times the upper loop. Checkered all round.
  const ga = DEF.gate.a[1],
    gb = DEF.gate.b[1],
    z0 = RING_LO,
    z1 = RING_HI,
    zm = (E.LOW + E.HIGH) / 2,
    step = 2;
  let j = 0;
  const dot = (y, z) => D.push({ x: 0, y, z, c: j % 2 ? WHT : [0.08, 0.08, 0.1], k: 4, s: j++, sz: 2.2 });
  for (let y = ga; y <= gb + 0.01; y += step) for (const z of [z0, zm, z1]) dot(y, z);
  for (let z = z0 + step; z < z1 - 0.01; z += step) if (Math.abs(z - zm) > 0.5) for (const y of [ga, gb]) dot(y, z);
  /* the danger zone box: a second drone window like the start/finish one, across both lanes where the danger zone
     begins (the south-west corner: the second half of the west turn, opposite the start/finish window's corner of the
     loop), checkered amber and black; the danger zone runs from this box to the start/finish window */
  {
    const i0 = Math.round((E.m0 / E.L1) * E.n1) % E.n1,
      q = E.loop[i0],
      r = E.loop[(i0 + 2) % E.n1],
      l = Math.hypot(r[0] - q[0], r[1] - q[1]),
      nx = -(r[1] - q[1]) / l,
      ny = (r[0] - q[0]) / l; // left of travel: inboard
    let k = 0;
    const dot = (o, z) =>
      D.push({ x: q[0] + nx * o, y: q[1] + ny * o, z, c: k % 2 ? AMB : [0.08, 0.08, 0.1], k: 4, s: k++, sz: 2.2 });
    for (let o = -TUBE; o <= TUBE_IN + 0.01; o += step) for (const z of [z0, zm, z1]) dot(o, z);
    for (let z = z0 + step; z < z1 - 0.01; z += step) if (Math.abs(z - zm) > 0.5) for (const o of [-TUBE, TUBE_IN]) dot(o, z);
  }
  /* START FINISH in drone letters, stacked one above another, standing outboard of the start/finish window from its foot
     to its top, facing the crowd on the south shore and reading for them (letters 5.6 m tall) */
  {
    const txt = 'START FINISH',
      pitch = 0.8,
      slot = 9 * pitch, // 7 rows and 2 of space a letter
      x0 = 0,
      yS = DEF.gate.a[1] - 12, // outboard of the window's outer post
      ztop = z1 + 4;
    [...txt].forEach((ch, li) => {
      const g = DFONT[ch];
      g.forEach((row, ri) =>
        [...row].forEach((on, ci) => {
          // a fan facing the lagoon from the south shore looks north: right is east (+x), the way the letters run
          if (on === '1')
            D.push({ x: x0 + (ci - (row.length - 1) / 2) * pitch, y: yS, z: ztop - li * slot - ri * pitch, c: WHT, k: 5, sz: 1.5 });
        }),
      );
    });
  }
  /* the DANGER ZONE sign, for the crowd: drone letters along the danger zone, round the south-west corner into the
     south straight, 26 m outboard of the racing line (8 m outside the lanes, 20 m and more off the shore), standing
     halfway between the two levels and reading left to right from inside the loop, as the racers pass it off their
     right side (from the shore it reads mirrored). Letters 17 m tall, the words 130 m long, blinking. */
  {
    const F = DFONT;
    const txt = 'DANGER ZONE',
      pitch = 2.4,
      OUT = 26, // outboard of the racing line (the lane's outer edge is TUBE, 18 m)
      zc = (E.LOW + E.HIGH) / 2,
      cols = [];
    for (const ch of txt) {
      const g = F[ch];
      for (let c = 0; c < g[0].length; c++) cols.push(g.map((row) => row[c]));
      cols.push(['0', '0', '0', '0', '0', '0', '0']);
    }
    cols.pop();
    // centred 85 m into the zone: from the corner's middle to the start of the straight, where the shore allows it
    const ic = Math.round(((E.m0 + 85) / E.L1) * E.n1) % E.n1;
    // along the line from there, by distance: seen from inside the loop the direction of travel is on the left, so the
    // text runs against the racers, its first letter furthest along the line
    const at = (d) => {
      let i = ic,
        acc = 0,
        dir = Math.sign(d);
      while (Math.abs(acc) < Math.abs(d)) {
        const j = (i + dir + E.n1) % E.n1;
        acc += dir * Math.hypot(E.loop[j][0] - E.loop[i][0], E.loop[j][1] - E.loop[i][1]);
        i = j;
      }
      const q = E.loop[i],
        r = E.loop[(i + 1) % E.n1],
        l = Math.hypot(r[0] - q[0], r[1] - q[1]);
      return [q[0] + ((r[1] - q[1]) / l) * OUT, q[1] - ((r[0] - q[0]) / l) * OUT]; // right of travel: outboard
    };
    const w = (cols.length - 1) * pitch;
    cols.forEach((col, ci) => {
      const p = at(w / 2 - ci * pitch);
      col.forEach((on, ri) => {
        if (on === '1') D.push({ x: p[0], y: p[1], z: zc + (3 - ri) * pitch, c: [1, 0.12, 0.05], k: 8, s: ci, sz: 3.4 });
      });
    });
  }
  EPD.pts = droneCloud(D);
  scene.add(EPD.pts);
  EPD.list = D;
}
/* the turn markers: drone columns, with a lamp on top that pulses for the next one (13_render.js drives it) */
const spireObjs = [],
  spireTexs = [];
function addSpire(x, y, kind, label, idx) {
  const G = new THREE.Group();
  G.position.copy(toW(x, y, 0));
  const inner = new THREE.Group();
  G.add(inner);
  const D = [];
  for (let z = 3; z <= DEF.happyplace.HIGH + 14; z += 2.4) {
    D.push({ x: 0, y: 0, z, c: kind === 'G' ? WHT : RED, k: 1, s: z * 3, sz: 2.4 });
    // a ring of four every 12 m, so it reads as a column and not a line
    if (Math.round(z / 2.4) % 5 === 0)
      for (let a = 0; a < 4; a++) D.push({ x: Math.cos(a * 1.57) * 2.4, y: Math.sin(a * 1.57) * 2.4, z, c: WHT, k: 1, s: z, sz: 2.4 });
  }
  const pts = droneCloud(D);
  inner.add(pts);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(1.4, 14, 10),
    new THREE.MeshBasicMaterial({ color: kind === 'G' ? 0xffffff : 0xff3030, toneMapped: false }),
  );
  lamp.position.y = DEF.happyplace.HIGH + 16;
  inner.add(lamp);
  scene.add(G);
  const o = { G, inner, lamp, x, y, kind, wob: 0, ph: Math.random() * 6, idx, noHit: true, pts };
  spireObjs.push(o);
  return o;
}
SP.forEach((s, i) => {
  s.obj = addSpire(s.x, s.y, s.side, String(i + 1), i);
});
// the gate's two posts are drawn by the frame above; these stand-ins (no drones) keep its position for the cameras
const gateA = { G: new THREE.Group(), x: 0, y: DEF.gate.a[1] },
  gateB = { G: new THREE.Group(), x: 0, y: DEF.gate.b[1] };
gateA.G.position.copy(toW(0, DEF.gate.a[1], 0));
gateB.G.position.copy(toW(0, DEF.gate.b[1], 0));
/* ---------- reflections: a rippling streak on the water under each light over it ---------- */
const streakVS = `attribute vec3 ip,ic;attribute float ih;uniform vec3 cam;uniform float t;varying vec3 vc;varying vec2 vq;varying float vf;
 void main(){vec2 f=ip.xz;vec2 d=cam.xz-f;float D=max(length(d),1.);d/=D;
 float H=max(cam.y,.5),k=ih/(ih+H);vec2 c=f+d*D*k;float len=3.+ih*.35+D*.035,wid=.8+D*.006+ih*.02;
 vec2 side=vec2(-d.y,d.x);vec2 p=c+d*position.y*len+side*position.x*wid;
 vq=position.xy;vf=.55+.45*sin(t*3.+ip.x*.7+ip.z*.3);vc=ic;
 gl_Position=projectionMatrix*viewMatrix*vec4(p.x,.08,p.y,1.);}`;
const streakFS = `uniform float t;varying vec3 vc;varying vec2 vq;varying float vf;
 float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){float a=(1.-abs(vq.x))*(1.-abs(vq.y));a*=a;float rip=.55+.45*sin(vq.y*22.+t*6.+vq.x*3.);
 gl_FragColor=vec4(vc*a*rip*vf*.55,1.);}`;
function streaks(lights) {
  // lights: [{x, y, z, c}] in course coordinates, only those over water
  const L = lights.filter((l) => DEF.happyplace.wet(l.x, l.y) > 1),
    n = L.length,
    base = new THREE.PlaneGeometry(2, 2, 1, 1),
    g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.attributes.position);
  const ip = new Float32Array(n * 3),
    ic = new Float32Array(n * 3),
    ih = new Float32Array(n);
  L.forEach((l, i) => {
    const w = toW(l.x, l.y, 0);
    ip.set([w.x, 0, w.z], i * 3);
    ic.set(l.c, i * 3);
    ih[i] = l.z;
  });
  g.setAttribute('ip', new THREE.InstancedBufferAttribute(ip, 3));
  g.setAttribute('ic', new THREE.InstancedBufferAttribute(ic, 3));
  g.setAttribute('ih', new THREE.InstancedBufferAttribute(ih, 1));
  g.instanceCount = n;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { cam: { value: new THREE.Vector3() }, t: { value: 0 } },
      vertexShader: streakVS,
      fragmentShader: streakFS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 4;
  scene.add(m);
  return m;
}
EPD.streak = streaks(EPD.list.filter((d, i) => d.k < 2 && i % 3 === 0).concat(EPD.list.filter((d) => d.k === 4 && d.s % 3 === 0)));
EPD.streaks = [EPD.streak];
/* ---------- fireworks ----------
   One pool of sparks. Shells from the barge at the middle of the lagoon burst well above the upper loop (150-260 m) every
   few seconds; the gate frame bursts when a lap is completed. */
const FWK = (() => {
  const N = 12000,
    pos = new Float32Array(N * 3),
    vel = new Float32Array(N * 3),
    col = new Float32Array(N * 3),
    life = new Float32Array(N),
    ph = new Float32Array(N),
    sz = new Float32Array(N),
    kind = new Float32Array(N).fill(5),
    sc = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3 + 1] = -500;
    ph[i] = Math.random();
    sz[i] = 2.4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('col', new THREE.BufferAttribute(col, 3));
  g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  g.setAttribute('sz', new THREE.BufferAttribute(sz, 1));
  g.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
  g.setAttribute('sc', new THREE.BufferAttribute(sc, 1));
  const m = glowMat();
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 7;
  scene.add(p);
  return { N, pos, vel, col, life, sz, g, p, m, k: 0, base: new Float32Array(N * 3), drag: new Float32Array(N), shells: [], next: 2, on: true };
})();
const FWPAL = [
  [1, 0.25, 0.2],
  [1, 0.75, 0.25],
  [0.35, 0.7, 1],
  [0.7, 0.35, 1],
  [0.3, 1, 0.5],
  [1, 1, 1],
  [1, 0.45, 0.8],
];
// a burst at three point p: n sparks at speed v, colour c, kind 'peony' | 'ring' | 'willow'
function fwBurst(p, n, v, c, kind) {
  const F = FWK,
    up = new THREE.Vector3(Math.random() - 0.5, 1, Math.random() - 0.5).normalize();
  for (let j = 0; j < n; j++) {
    const i = F.k;
    F.k = (F.k + 1) % F.N;
    let dx, dy, dz;
    if (kind === 'ring') {
      const a = (j / n) * 6.283,
        r = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).applyAxisAngle(new THREE.Vector3(1, 0, 0), up.x * 2).applyAxisAngle(new THREE.Vector3(0, 0, 1), up.z * 2);
      dx = r.x;
      dy = r.y;
      dz = r.z;
    } else {
      const u = Math.random() * 2 - 1,
        a = Math.random() * 6.283,
        q = Math.sqrt(1 - u * u);
      dx = q * Math.cos(a);
      dy = u;
      dz = q * Math.sin(a);
    }
    const sp = v * (kind === 'ring' ? 1 : 0.75 + Math.random() * 0.25);
    F.pos.set([p.x, p.y, p.z], i * 3);
    F.vel.set([dx * sp, dy * sp, dz * sp], i * 3);
    const cc = Math.random() < 0.15 ? WHT : c;
    F.base.set(cc, i * 3);
    F.life[i] = kind === 'willow' ? 3.2 + Math.random() : 1.6 + Math.random() * 0.8;
    F.drag[i] = kind === 'willow' ? 1.6 : 1.1;
    F.sz[i] = kind === 'willow' ? 2.2 : 3;
  }
}
/* the show: while the Fireworks button is on, shells go up all race long from the launch barges in the middle of the
   lagoon (inside the loop, 100 m and more from either track), bursting 140 to 230 m up, over the upper lane: a volley
   of one to three every one to two seconds, and every 20 to 30 s a salvo of eight */
const FWB = [
  [0, 0],
  [-16, 6],
  [16, -6],
];
function fwShell(hi) {
  const E = DEF.happyplace,
    b = FWB[(Math.random() * FWB.length) | 0],
    from = toW(E.CX + b[0] + (Math.random() - 0.5) * 6, E.CY + b[1] + (Math.random() - 0.5) * 6, 2),
    v0 = Math.sqrt(2 * 9.8 * (hi ? 200 + Math.random() * 30 : 140 + Math.random() * 80) + 36);
  FWK.shells.push({ p: from, v: new THREE.Vector3((Math.random() - 0.5) * 7, v0, (Math.random() - 0.5) * 7), t: 0 });
}
// the launch barges: low dark hulls with their mortar racks, a few work lights
{
  const E = DEF.happyplace,
    hull = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.8 }),
    rack = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.6, metalness: 0.4 }),
    lamps = [];
  for (const b of FWB) {
    const g = new THREE.Group(),
      h = new THREE.Mesh(new THREE.BoxGeometry(12, 1.4, 7), hull),
      r = new THREE.Mesh(new THREE.BoxGeometry(8, 1.6, 4), rack);
    h.position.y = 0.4;
    r.position.y = 1.9;
    g.add(h, r);
    g.position.copy(toW(E.CX + b[0], E.CY + b[1], 0));
    scene.add(g);
    for (const [dx, dy] of [
      [6, 3.5],
      [-6, 3.5],
      [6, -3.5],
      [-6, -3.5],
    ])
      lamps.push({ x: E.CX + b[0] + dx, y: E.CY + b[1] + dy, z: 1.6, c: [1, 0.55, 0.2], k: 5, sz: 0.9 });
  }
  scene.add(droneCloud(lamps));
}
function fwTick(dt) {
  const F = FWK;
  if (F.on) {
    F.next -= dt;
    if (F.next <= 0) {
      const n = 1 + ((Math.random() * 3) | 0);
      for (let k = 0; k < n; k++) fwShell();
      F.next = 0.9 + Math.random() * 1.2;
    }
    F.sal = (F.sal ?? 12) - dt;
    if (F.sal <= 0) {
      for (let k = 0; k < 8; k++) fwShell(true);
      F.sal = 20 + Math.random() * 10;
    }
  }
  for (let i = F.shells.length - 1; i >= 0; i--) {
    const s = F.shells[i];
    s.t += dt;
    s.v.y -= 9.8 * dt;
    s.p.addScaledVector(s.v, dt);
    // the rising shell's tail
    if (Math.random() < 0.7) {
      const j = F.k;
      F.k = (F.k + 1) % F.N;
      F.pos.set([s.p.x, s.p.y, s.p.z], j * 3);
      F.vel.set([0, -2, 0], j * 3);
      F.base.set([1, 0.7, 0.35], j * 3);
      F.life[j] = 0.5;
      F.drag[j] = 2;
      F.sz[j] = 1.8;
    }
    if (s.v.y < 6) {
      const k = Math.random(),
        c = FWPAL[(Math.random() * FWPAL.length) | 0];
      fwBurst(s.p, k < 0.25 ? 140 : 220, 26 + Math.random() * 14, c, k < 0.25 ? 'ring' : k < 0.55 ? 'willow' : 'peony');
      F.shells.splice(i, 1);
    }
  }
  for (let i = 0; i < F.N; i++) {
    if (F.life[i] <= 0) continue;
    F.life[i] -= dt;
    const d = Math.exp(-F.drag[i] * dt);
    F.vel[i * 3] *= d;
    F.vel[i * 3 + 1] = F.vel[i * 3 + 1] * d - 6 * dt;
    F.vel[i * 3 + 2] *= d;
    F.pos[i * 3] += F.vel[i * 3] * dt;
    F.pos[i * 3 + 1] += F.vel[i * 3 + 1] * dt;
    F.pos[i * 3 + 2] += F.vel[i * 3 + 2] * dt;
    const f = Math.min(1, F.life[i] / 0.8) * (0.7 + 0.3 * Math.random());
    F.col[i * 3] = F.base[i * 3] * f;
    F.col[i * 3 + 1] = F.base[i * 3 + 1] * f;
    F.col[i * 3 + 2] = F.base[i * 3 + 2] * f;
    if (F.life[i] <= 0) F.pos[i * 3 + 1] = -500;
  }
  F.g.attributes.position.needsUpdate = true;
  F.g.attributes.col.needsUpdate = true;
  F.g.attributes.sz.needsUpdate = true;
}
// the gate frame celebrates a completed lap: a crown of bursts along its top bar
function fwGate(level) {
  const z = level ? DEF.happyplace.HIGH + 9 : DEF.happyplace.LOW + 10;
  for (let k = 0; k < 5; k++) {
    const y = lerp(DEF.gate.a[1], DEF.gate.b[1], k / 4);
    fwBurst(toW(0, y, z + 2), 60, 9, k % 2 ? [1, 0.8, 0.3] : WHT, 'peony');
  }
}
// per frame: time, the pixel scale for the sprites, the craft's position for the flare, the sparks
function dronesTick(dt, t, camera) {
  const h = renderer.getDrawingBufferSize(EPD.v2).y,
    px = h / (2 * Math.tan(((camera.fov || 60) * D2R) / 2)),
    cp = craft.position;
  const set = (m) => {
    m.uniforms.t.value = t;
    m.uniforms.px.value = px;
    m.uniforms.cp.value.copy(cp);
  };
  for (const m of EPD.mats) set(m);
  for (const s of EPD.streaks) {
    s.material.uniforms.t.value = t;
    s.material.uniforms.cam.value.copy(camera.position);
  }
  fwTick(dt);
}
