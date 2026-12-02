/* ---------- HAPPYPLACE: the park (in place of the shore, town and hauler park) ----------
   Laid out from satellite imagery (north up), to scale: Martiansville Lagoon's shoreline and its three islands are
   traced from it (course.js beside this file), and the pavilions stand round it where they are on the map, clockwise from the
   north-east: Pyramidia, Fjordheim, Dumplingtown, Bratwurstburg, Pastaland, the Eagle Adventure (with the Eagle Gardens stage out on the
   water), Origami Hills, Couscousia, Croissantville, the Interplanetary Gateway, the Teacup Kingdom and Mapleton, with Martiansville Plaza on the
   north shore. North of it the front of the park: SPACEBALL (a faceted geodesic sphere floating over the plaza,
   with the clear crystal sculpture in front of it), the central hub, the Lettuce Lab and the Daydream Dome to the west, the
   the Big Puddle, and Bumper Track, Mission: Spacey and the Cosmic Snackers show building to the east, with the monorail round it all.
   The perimeter waterway runs behind the pavilions; the paddock is east of the north-east pavilions.
   Shapes are simplified landmarks, lit for the night: facades take an uplight (emissive) rather than real lights.
   Local coordinates here are metres from the lagoon centre (u east, v north); L(u, v, z) gives the three position. */
const EPK = { col: [], lights: [], spinners: [], mono: null, se: null };
const EPE = DEF.happyplace;
const L = (u, v, z = 0) => toW(EPE.CX + u, EPE.CY + v, z);
// the lagoon's waterline along a ray from its centre, and the outward normal there (both in local u, v)
function shoreAt(th) {
  let a = 0,
    b = 420;
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2;
    EPE.lagD(EPE.CX + Math.cos(th) * m, EPE.CY + Math.sin(th) * m) > 0 ? (a = m) : (b = m);
  }
  const r = (a + b) / 2,
    u = Math.cos(th) * r,
    v = Math.sin(th) * r,
    e = 2,
    gx = EPE.lagD(EPE.CX + u - e, EPE.CY + v) - EPE.lagD(EPE.CX + u + e, EPE.CY + v),
    gy = EPE.lagD(EPE.CX + u, EPE.CY + v - e) - EPE.lagD(EPE.CX + u, EPE.CY + v + e),
    gl = Math.hypot(gx, gy) || 1;
  return { u, v, nx: gx / gl, ny: gy / gl };
}
// distance from the lagoon's waterline in metres (> 0 in the lagoon; its islands do not count)
const lagD = (u, v) => EPE.lagD(EPE.CX + u, EPE.CY + v);
/* ---------- materials ---------- */
// an uplight: bright at the foot of a wall, fading up it, with a few lit windows
const upT = tex(64, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, h, 0, 0);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.35, '#9a9a9a');
  gr.addColorStop(1, '#262626');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,240,200,.9)';
  for (let i = 0; i < 26; i++) if (Math.random() < 0.6) g.fillRect(4 + ((i * 13) % 56), 30 + ((i * 37) % 190), 5, 8);
});
const MATS = {};
function mat(color, emis, k = 1, opts = {}) {
  const key = [color, emis, k, JSON.stringify(opts)].join();
  if (MATS[key]) return MATS[key];
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.8,
    envMapIntensity: 0.2,
    emissive: emis || 0,
    emissiveIntensity: k,
    emissiveMap: emis && !opts.flat ? upT : null,
    ...(opts.std || {}),
  });
  return (MATS[key] = m);
}
const neon = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, fog: false });
/* ---------- the ground: lagoon, inlets and canal cut into the land, promenade and plazas in its colours ---------- */
{
  const W = 2000,
    n = 400,
    g = new THREE.PlaneGeometry(W, W, n, n).rotateX(-Math.PI / 2),
    p = g.attributes.position,
    col = new Float32Array(p.count * 3),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = -p.getZ(i) + 150,
      x = EPE.CX + u,
      y = EPE.CY + v,
      w = EPE.wet(x, y);
    const h = w > 0 ? -1.2 - Math.min(w, 25) * 0.1 : DEF.landH(x, y);
    p.setXYZ(i, x, h, -y);
    const ld = lagD(u, v),
      lot = u > 495 && u < 745 && v > 105 && v < 375,
      isl = ld > 0 && w < 0;
    if (w > -2.5) c.setRGB(0.16, 0.15, 0.13); // the bank
    else if (isl) c.setRGB(0.05, 0.08, 0.04); // the islands
    else if (lot || v > 880) c.setRGB(0.07, 0.07, 0.075); // the paddock lot, the guest parking north of the entrance
    else if (ld > -17 && ld < -2) c.setRGB(0.34, 0.31, 0.27); // the promenade
    else if ((v > 180 && Math.abs(u) < 150 && v < 290) || Math.hypot(u, v - 506) < 95 || Math.hypot(u, v - 690) < 80 || (Math.abs(u) < 14 && v > 290 && v < 800))
      c.setRGB(0.3, 0.29, 0.27); // Martiansville Plaza, the hub, round SPACEBALL, the walk between
    else {
      const r = Math.sin(x * 0.05) * 0.5 + Math.cos(y * 0.07) * 0.5;
      c.setRGB(0.05 + 0.012 * r, 0.085 + 0.015 * r, 0.045);
    }
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.15 })));
  // land beyond the park out to the horizon, sunk under the park's own ground
  const og = new THREE.PlaneGeometry(14000, 14000, 70, 70).rotateX(-Math.PI / 2),
    op = og.attributes.position;
  for (let i = 0; i < op.count; i++) {
    const x = op.getX(i),
      z = op.getZ(i),
      inPark = Math.abs(x) < 880 && Math.abs(-z - 150) < 880;
    op.setY(i, inPark ? -6 : EPE.LAND - 0.3);
  }
  og.translate(EPE.CX, 0, -EPE.CY);
  og.computeVertexNormals();
  scene.add(new THREE.Mesh(og, new THREE.MeshStandardMaterial({ color: 0x0b120b, roughness: 1, envMapIntensity: 0.1 })));
}
/* ---------- small helpers ---------- */
const box = (par, w, h, d, m, x, y, z, ry = 0) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y + h / 2, z);
  o.rotation.y = ry;
  par.add(o);
  return o;
};
const cyl = (par, rt, rb, h, m, x, y, z, seg = 16) => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  o.position.set(x, y + h / 2, z);
  par.add(o);
  return o;
};
const cone = (par, r, h, m, x, y, z, seg = 4, rot = Math.PI / 4) => {
  const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m);
  o.position.set(x, y + h / 2, z);
  o.rotation.y = rot;
  par.add(o);
  return o;
};
// a pavilion's frame: on the shore at angle th (degrees from east), set back `back` metres, its front (+z) to the lagoon
function pav(thDeg, back) {
  const s = shoreAt((thDeg * Math.PI) / 180),
    u = s.u + s.nx * back,
    v = s.v + s.ny * back,
    g = new THREE.Group();
  g.position.copy(L(u, v, EPE.LAND));
  const a = Math.atan2(-s.nx, s.ny);
  g.rotation.y = a;
  g.userData = { u, v, s, a };
  scene.add(g);
  return g;
}
// something solid for the craft: a vertical cylinder (course coordinates, from the ground up to h)
const solid = (g, x, z, r, h) => {
  // the group's local (x, z) turned by its yaw: three (x cos a + z sin a, -x sin a + z cos a), so course y is minus that
  const { u, v, a } = g.userData;
  EPK.col.push({ x: EPE.CX + u + x * Math.cos(a) + z * Math.sin(a), y: EPE.CY + v + x * Math.sin(a) - z * Math.cos(a), r, h: h + EPE.LAND });
};
// a light on the shore that reflects in the lagoon: course coordinates of its foot, height, colour
const shoreLight = (th, z, c) => {
  const s = shoreAt((th * Math.PI) / 180);
  EPK.lights.push({ x: EPE.CX + s.u - s.nx * 7, y: EPE.CY + s.v - s.ny * 7, z, c });
};
/* ---------- the pavilions, round the lagoon in order ---------- */
const WARM = 0xffa860,
  WHITEL = 0xfff0d8,
  stone = (e = WARM, k = 0.9) => mat(0x3a332c, e, k);
{
  // Pyramidia
  const g = pav(36, 58);
  const m = stone(0xff9a50, 1.1);
  [46, 38, 30, 22].forEach((w, i) => box(g, w, 5.5, w, m, 0, i * 5.5, 0));
  box(g, 12, 4.5, 10, mat(0x3a2a20, 0xff7030, 1.3), 0, 22, 0);
  box(g, 8, 22, 26, mat(0x2c2620, 0xffb070, 0.4), 0, 0, 8); // the stair
  box(g, 60, 8, 14, stone(), -38, 0, -6);
  solid(g, 0, 0, 26, 27);
  shoreLight(36, 18, [1, 0.6, 0.3]);
}
{
  // Fjordheim: the Fjordheim castle and the stave church
  const g = pav(21, 44);
  box(g, 40, 15, 16, stone(0xffcf9a, 0.7), 0, 0, 0);
  for (const x of [-20, 20]) {
    cyl(g, 4.5, 4.5, 22, stone(0xffcf9a, 0.8), x, 0, 0);
    cone(g, 5.5, 8, mat(0x1d2420, 0x203028, 0.3), x, 22, 0, 12, 0);
  }
  const ch = mat(0x2a1a10, 0xff8a40, 0.5);
  box(g, 10, 10, 12, ch, 30, 0, 14);
  [9, 7, 5].forEach((r, i) => cone(g, r, 5, ch, 30, 10 + i * 4, 14));
  solid(g, 0, 0, 24, 30);
  shoreLight(21, 14, [1, 0.8, 0.6]);
}
{
  // Dumplingtown: the Temple of Leftovers and its gate
  const g = pav(-9, 52);
  const red = mat(0x4a1010, 0xff3020, 0.9),
    blue = mat(0x10203a, 0x2a6aff, 1.2),
    gold = mat(0x403010, 0xffc040, 1.4, { flat: true });
  cyl(g, 15, 16, 2, stone(WHITEL, 0.6), 0, 0, 0, 32);
  cyl(g, 9, 9, 8, red, 0, 2, 0, 24);
  cone(g, 13, 5, blue, 0, 10, 0, 24, 0);
  cyl(g, 7, 7, 3, red, 0, 15, 0, 24);
  cone(g, 10, 4.5, blue, 0, 18, 0, 24, 0);
  cyl(g, 5, 5, 2.5, red, 0, 22.5, 0, 24);
  cone(g, 6.5, 4.5, blue, 0, 25, 0, 24, 0);
  const f = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), gold);
  f.position.set(0, 30, 0);
  g.add(f);
  // the gate on the promenade
  for (const x of [-8, 8]) box(g, 1.6, 9, 1.6, red, x, 0, 34);
  box(g, 22, 1.4, 4, blue, 0, 9, 34);
  box(g, 30, 9, 12, stone(), -30, 0, 4);
  solid(g, 0, 0, 16, 31);
  shoreLight(-9, 22, [0.4, 0.6, 1]);
}
{
  // Bratwurstburg: gabled houses round a square, and a clock tower
  const g = pav(-35, 40);
  const hs = [stone(0xffd090, 0.9), stone(0xffb878, 0.8), stone(0xffe2b0, 0.8)],
    roof = mat(0x2a1a14, 0x401810, 0.4);
  for (let i = 0; i < 7; i++) {
    const a = -1.2 + i * 0.4,
      x = Math.sin(a) * 24,
      z = -Math.cos(a) * 16;
    const b = box(g, 10, 10 + (i % 3) * 2, 9, hs[i % 3], x, 0, z, -a);
    const r = cone(g, 7.6, 6, roof, x, b.scale.y * 0 + 10 + (i % 3) * 2, z, 4, -a + Math.PI / 4);
    r.scale.set(1, 1, 0.75);
  }
  box(g, 6, 22, 6, stone(0xffe0b0, 1), -12, 0, -20);
  cone(g, 5, 6, roof, -12, 22, -20);
  solid(g, 0, -10, 28, 28);
  shoreLight(-35, 12, [1, 0.75, 0.45]);
}
{
  // Pastaland: the campanile, the Pizza Duke's palace and the two columns at the water
  const g = pav(-67, 46);
  const pk = stone(0xffc8a8, 1);
  box(g, 7, 30, 7, stone(0xffd8b0, 1), 18, 0, 6);
  cone(g, 5.2, 7, mat(0x203020, 0x208040, 0.5), 18, 30, 6);
  box(g, 34, 14, 12, pk, -12, 0, -4);
  box(g, 34, 2, 12.5, mat(0x30281e, 0xffe8c0, 0.9, { flat: true }), -12, 6, -4);
  for (const x of [-6, 6]) {
    cyl(g, 0.8, 0.9, 13, stone(WHITEL, 1.2), x, 0, 36, 10);
    const s = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 6), mat(0x403010, 0xffd060, 1.2, { flat: true }));
    s.position.set(x, 14, 36);
    g.add(s);
  }
  solid(g, 18, 6, 6, 37);
  solid(g, -12, -4, 20, 14);
  shoreLight(-67, 26, [1, 0.8, 0.6]);
}
{
  // the Eagle Adventure: the colonial hall and its cupola, at the far end of the lagoon from the plaza
  const g = pav(-90, 72);
  const brick = mat(0x3a1c14, 0xff8a60, 0.9);
  box(g, 54, 20, 30, brick, 0, 0, 0);
  box(g, 54.6, 1, 30.6, mat(0xd0d0d0, 0xffffff, 0.8, { flat: true }), 0, 20, 0);
  box(g, 12, 6, 12, mat(0xe0e0e0, 0xfff4e0, 0.9), 0, 21, 0);
  cyl(g, 3.2, 3.6, 6, mat(0xe0e0e0, 0xfff4e0, 1), 0, 27, 0, 12);
  const d = new THREE.Mesh(new THREE.SphereGeometry(3.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x506050, 0x60ffa0, 0.4));
  d.position.set(0, 33, 0);
  g.add(d);
  for (let i = 0; i < 6; i++) cyl(g, 0.6, 0.6, 14, mat(0xe8e8e8, 0xffffff, 1.1), -10 + i * 4, 0, 16, 10);
  box(g, 26, 3, 6, mat(0xe8e8e8, 0xffffff, 1), 0, 14, 17);
  cyl(g, 0.12, 0.12, 30, mat(0xcccccc, 0), 26, 0, 22, 6);
  solid(g, 0, 0, 30, 36);
  shoreLight(-90, 20, [1, 0.75, 0.6]);
}
{
  // Origami Hills: the pagoda, the castle, and the torii gate standing in the lagoon
  const g = pav(-117, 44);
  const red = mat(0x400c08, 0xff3018, 1),
    roof = mat(0x182030, 0x3050a0, 0.6);
  for (let i = 0; i < 5; i++) {
    const w = 10 - i * 1.1;
    box(g, w, 3.2, w, red, 22, i * 4.2, 0);
    box(g, w + 5, 0.7, w + 5, roof, 22, i * 4.2 + 3.2, 0);
  }
  cyl(g, 0.25, 0.4, 7, mat(0x403010, 0xffc040, 1.2, { flat: true }), 22, 21, 0, 8);
  box(g, 28, 12, 18, stone(WHITEL, 0.8), -14, 0, -6);
  box(g, 32, 1.2, 22, roof, -14, 12, -6);
  box(g, 16, 6, 12, stone(WHITEL, 0.8), -14, 13, -6);
  box(g, 20, 1, 16, roof, -14, 19, -6);
  solid(g, 22, 0, 9, 28);
  solid(g, -14, -6, 18, 21);
  // the torii, 18 m out in the lagoon (the racing line is 70 m from the shore)
  const s = g.userData.s,
    t = new THREE.Group();
  t.position.copy(L(s.u - s.nx * 18, s.v - s.ny * 18, 0));
  t.rotation.y = g.rotation.y;
  scene.add(t);
  for (const x of [-5, 5]) cyl(t, 0.55, 0.65, 11, red, x, 0, 0, 10);
  box(t, 16, 1, 1.2, red, 0, 11, 0);
  box(t, 12, 0.6, 0.8, red, 0, 9, 0);
  EPK.col.push({ x: EPE.CX + s.u - s.nx * 18, y: EPE.CY + s.v - s.ny * 18, r: 9, h: 12 });
  EPK.lights.push({ x: EPE.CX + s.u - s.nx * 18, y: EPE.CY + s.v - s.ny * 18, z: 9, c: [1, 0.25, 0.12] });
  shoreLight(-117, 16, [1, 0.4, 0.3]);
}
{
  // Couscousia: the minaret and the walls of the medina
  const g = pav(-146, 44);
  const sand = stone(0xffc890, 0.9);
  box(g, 6, 26, 6, sand, 12, 0, -4);
  box(g, 3.4, 5, 3.4, sand, 12, 26, -4);
  cone(g, 1.6, 2.6, mat(0x403010, 0xffd060, 1, { flat: true }), 12, 31, -4, 8, 0);
  box(g, 44, 9, 26, sand, -6, 0, -8);
  box(g, 12, 7, 2, mat(0x10302a, 0x30ffc0, 0.6), -6, 0, 5.5);
  solid(g, 12, -4, 5, 34);
  solid(g, -6, -8, 22, 9);
  shoreLight(-146, 14, [1, 0.7, 0.4]);
}
{
  // Croissantville: the boulevard and, behind it, the tenth-scale Eyeful Tower
  const g = pav(-171, 46);
  const fr = stone(0xffe2c0, 0.9),
    roof = mat(0x1c2026, 0x405070, 0.4);
  box(g, 46, 14, 18, fr, 0, 0, 0);
  box(g, 46, 5, 16, roof, 0, 14, 0);
  // the tower: four lattice legs drawn as one tapered square tube, glowing gold
  const latT = tex(64, 256, (c, w, h) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#ffd27a';
    c.lineWidth = 3;
    for (let y = 0; y < h; y += 16) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y + 16);
      c.moveTo(w, y);
      c.lineTo(0, y + 16);
      c.stroke();
    }
    c.lineWidth = 6;
    c.strokeRect(0, 0, w, h);
  });
  const lat = new THREE.MeshBasicMaterial({ map: latT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 6.5, 31, 4, 1, true), lat);
  tw.position.set(0, 15.5, -62);
  tw.rotation.y = Math.PI / 4;
  g.add(tw);
  box(g, 7.5, 0.8, 7.5, neon(0xffc860), 0, 7, -62, Math.PI / 4 * 0);
  cyl(g, 0.15, 0.3, 4, neon(0xfff0c0), 0, 31, -62, 6);
  solid(g, 0, -62, 7, 35);
  solid(g, 0, 0, 24, 19);
  shoreLight(-171, 12, [1, 0.85, 0.6]);
}
{
  // the Teacup Kingdom: a terrace of shopfronts, a Tudor hall and a clock tower
  const g = pav(159, 40);
  const ws = [stone(0xffd8a8, 0.9), stone(0xfff0d8, 0.8), stone(0xffc070, 0.8)];
  for (let i = 0; i < 6; i++) {
    const b = box(g, 9, 11 + (i % 2) * 3, 10, ws[i % 3], -24 + i * 9.5, 0, 0);
    cone(g, 7, 5, mat(0x1c1a1a, 0x301c18, 0.3), -24 + i * 9.5, 11 + (i % 2) * 3, 0);
  }
  box(g, 5, 20, 5, stone(0xffe8c0, 1), 30, 0, -6);
  cone(g, 4, 5, mat(0x1c1a1a, 0x301c18, 0.3), 30, 20, -6);
  solid(g, 0, 0, 30, 25);
  shoreLight(159, 12, [1, 0.8, 0.55]);
}
{
  // Mapleton: the château with its copper roofs, the Rockies with a waterfall, and totem poles
  const g = pav(131, 48);
  const ch = stone(0xffe0b8, 0.85),
    cu = mat(0x103a2a, 0x30d080, 0.6);
  box(g, 30, 18, 16, ch, -16, 0, 0);
  cone(g, 12, 9, cu, -16, 18, 0);
  for (const x of [-30, -2]) {
    cyl(g, 3, 3, 22, ch, x, 0, 8, 12);
    cone(g, 3.6, 7, cu, x, 22, 8, 12, 0);
  }
  const rk = new THREE.Mesh(new THREE.ConeGeometry(30, 26, 9, 3), mat(0x1e1e22, 0x404860, 0.25));
  {
    const q = rk.geometry.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const y = q.getY(i);
      if (y < 12.9) q.setXYZ(i, q.getX(i) * (0.85 + Math.random() * 0.3), y + Math.random() * 3, q.getZ(i) * (0.85 + Math.random() * 0.3));
    }
    rk.geometry.computeVertexNormals();
  }
  rk.position.set(26, 13, -10);
  g.add(rk);
  box(g, 3, 18, 0.6, neon(0x9fdcff), 22, 2, 10, -0.3); // the waterfall
  for (let i = 0; i < 3; i++) cyl(g, 0.7, 0.8, 11, mat(0x402010, [0xff4020, 0x30a0ff, 0xffc040][i], 0.9), -36 + i * 4, 0, 24, 8);
  solid(g, -16, 0, 18, 27);
  solid(g, 26, -10, 26, 26);
  shoreLight(131, 16, [1, 0.85, 0.65]);
}
{
  // Martiansville Plaza: the two Port of Entry buildings and the gazebo on the water
  const g = pav(90, 30);
  for (const x of [-48, 48]) box(g, 34, 9, 20, stone(0xfff0d8, 0.8), x, 0, -10);
  const gz = new THREE.Group();
  const s = g.userData.s;
  gz.position.copy(L(s.u + s.nx * 6, s.v + s.ny * 6, EPE.LAND));
  scene.add(gz);
  for (let i = 0; i < 6; i++) cyl(gz, 0.2, 0.2, 4, mat(0xdddddd, 0xffffff, 1), Math.cos(i) * 4, 0, Math.sin(i) * 4, 6);
  cone(gz, 5.5, 3, mat(0xdddddd, 0xfff0e0, 0.8), 0, 4, 0, 12, 0);
  shoreLight(90, 8, [1, 0.9, 0.75]);
}
/* ---------- the Eagle Gardens stage, out on the water in front of the Eagle Adventure ---------- */
{
  const s = shoreAt(-Math.PI / 2),
    g = new THREE.Group();
  g.position.copy(L(s.u + s.nx * 8, s.v + s.ny * 8, EPE.LAND));
  scene.add(g);
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(16, 28, 12, 0, Math.PI, 0, Math.PI / 2),
    mat(0xe8e8ec, 0xfff4e8, 0.55, { flat: true, std: { side: THREE.DoubleSide } }),
  );
  shell.scale.set(1, 0.75, 0.8);
  g.add(shell); // its open side faces the seats on the shore (south)
  box(g, 34, 1.2, 14, mat(0x4a4a50, 0x8090c0, 0.3), 0, 0, -6);
  EPK.col.push({ x: EPE.CX + s.u + s.nx * 8, y: EPE.CY + s.v + s.ny * 8, r: 16, h: 14 });
}
/* ---------- the footbridge at the mouth of the north-east inlet, and the Interplanetary Gateway ---------- */
function bridge(u, v, ang, len, wid) {
  const g = new THREE.Group();
  g.position.copy(L(u, v, 0));
  g.rotation.y = ang;
  scene.add(g);
  const deck = mat(0x5a544c, 0xfff0d0, 0.25, { flat: true });
  const d = new THREE.Mesh(new THREE.BoxGeometry(len, 1, wid), deck);
  d.position.y = 3.2;
  g.add(d);
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(len, 1, 0.2), mat(0x8a8274, 0xfff0d0, 0.5, { flat: true }));
    r.position.set(0, 4.2, (s * wid) / 2);
    g.add(r);
    for (let k = -2; k <= 2; k++) {
      const lp = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), neon(0xffe2a8));
      lp.position.set((k * len) / 5, 6, (s * wid) / 2);
      g.add(lp);
      const w = new THREE.Vector3((k * len) / 5, 0, (s * wid) / 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
      EPK.lights.push({ x: EPE.CX + u + w.x, y: EPE.CY + v - w.z, z: 6, c: [1, 0.85, 0.55] });
    }
  }
  return g;
}
// where a channel's centre line leaves the lagoon: the promenade crosses it there, on a footbridge across the channel
for (const pts of [EPE.NEI, EPE.IGW]) {
  let q = pts[0];
  for (let i = 0; i < 60; i++) {
    const t = i / 60,
      u = lerp(pts[0][0], pts[1][0], t),
      v = lerp(pts[0][1], pts[1][1], t);
    if (lagD(u, v) < -4) {
      q = [u, v];
      break;
    }
  }
  const du = pts[1][0] - pts[0][0],
    dv = pts[1][1] - pts[0][1];
  bridge(q[0], q[1], Math.atan2(du, -dv), EPE.INLET_W + 10, 9);
}
{
  // the Interplanetary Gateway: where its channel meets the perimeter waterway, an arch and the bridge on towards the
  // resort hotels
  const e = EPE.IGW[EPE.IGW.length - 1];
  bridge(e[0] - 2, e[1] - 26, Math.PI / 2, EPE.CW + 16, 10);
  const g = new THREE.Group();
  g.position.copy(L(e[0] + 30, e[1] - 10, EPE.LAND));
  scene.add(g);
  for (const z of [-7, 7]) box(g, 2, 9, 2, stone(WHITEL, 0.8), 0, 0, z);
  box(g, 2.4, 2, 16, stone(WHITEL, 1), 0, 9, 0);
}
/* ---------- SPACEBALL, its crystal sculpture, the front of the park and the monorail ---------- */
const SEU = 0,
  SEV = 661; // SPACEBALL, from the lagoon centre (north of the hub, just inside the entrance)
{
  /* The geodesic sphere: 180 ft tall, 165 ft across. Its skin is a geodesic grid of triangles, each a shallow
     three-sided pyramid (a point at its centre), which is what gives it its faceted look. Built here as an
     icosahedron split into 2,000 triangles, each raised into its pyramid: 6,000 facets. At night uplights from the
     ground wash it in slow waves of colour (purple, blue, pink) and single panels twinkle. */
  const R = 25.1,
    cy = 54.9 - R,
    base = new THREE.IcosahedronGeometry(1, 9),
    bp = base.attributes.position,
    nf = bp.count / 3,
    pos = new Float32Array(nf * 9 * 3),
    fc = new Float32Array(nf * 9 * 3),
    rnd = new Float32Array(nf * 9),
    A = new THREE.Vector3(),
    Bv = new THREE.Vector3(),
    Cv = new THREE.Vector3(),
    M = new THREE.Vector3(),
    P = new THREE.Vector3();
  let o = 0;
  for (let f = 0; f < nf; f++) {
    A.fromBufferAttribute(bp, f * 3).normalize().multiplyScalar(R);
    Bv.fromBufferAttribute(bp, f * 3 + 1).normalize().multiplyScalar(R);
    Cv.fromBufferAttribute(bp, f * 3 + 2).normalize().multiplyScalar(R);
    M.copy(A).add(Bv).add(Cv).divideScalar(3);
    const edge = A.distanceTo(Bv);
    P.copy(M).normalize().multiplyScalar(R + 0.2 * edge); // the pyramid's point
    const r = Math.random(),
      mn = M.clone().normalize();
    for (const [p, q] of [
      [A, Bv],
      [Bv, Cv],
      [Cv, A],
    ])
      for (const v of [p, q, P]) {
        pos.set([v.x, v.y, v.z], o * 3);
        fc.set([mn.x, mn.y, mn.z], o * 3);
        rnd[o++] = r;
      }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('fc', new THREE.BufferAttribute(fc, 3));
  geo.setAttribute('rnd', new THREE.BufferAttribute(rnd, 1));
  geo.computeVertexNormals(); // not indexed, so each facet gets its own flat normal
  const sm = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, moon: { value: SUN } },
    vertexShader: `attribute vec3 fc;attribute float rnd;varying vec3 vf,vn,vw;varying float vr;
     void main(){vf=fc;vr=rnd;vn=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vw=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float t;uniform vec3 moon;varying vec3 vf,vn,vw;varying float vr;
     void main(){vec3 n=normalize(vn),f=normalize(vf),V=normalize(cameraPosition-vw);
     // the facet's tilt against its panel: the three sides of each little pyramid read differently
     float side=.55+.45*dot(n,normalize(vec3(.6,.3,.75)));
     float band=.5+.5*sin(f.y*6.-t*.9+atan(f.z,f.x)*2.);
     vec3 a=vec3(.42,.2,.95),b=vec3(.15,.55,1.),c=vec3(1.,.35,.8);
     vec3 col=mix(mix(a,b,band),c,smoothstep(.85,1.,sin(t*1.7+vr*30.)));
     float up=.25+.75*smoothstep(.95,-.5,f.y); // the uplights from the ground light the lower half most
     float tw=smoothstep(.97,1.,fract(vr*7.+t*.35))*1.6;
     vec3 R=reflect(-V,n);
     vec3 metal=vec3(.12,.13,.16)*(.35+.65*side)*(.5+.5*max(dot(n,moon),0.));
     float glint=pow(max(dot(R,moon),0.),60.)*.8+pow(max(R.y,0.),3.)*.05;
     gl_FragColor=vec4(metal+col*up*(.35+.45*side)+col*tw+vec3(.8,.85,1.)*glint,1.);
     #include <tonemapping_fragment>
     #include <encodings_fragment>
     }`,
  });
  const se = new THREE.Mesh(geo, sm);
  se.position.copy(L(SEU, SEV, cy));
  scene.add(se);
  EPK.se = se;
  // (no legs: SPACEBALL floats, its foot 5 m over the plaza)
  EPK.col.push({ x: EPE.CX + SEU, y: EPE.CY + SEV, r: 28, h: 56, sphere: { z: cy, r: R + 1 } });
}
{
  /* the crystal sculpture in front of SPACEBALL: clear prisms round a tall spine, on a round plinth in a shallow
     fountain, the park's symbol etched near the top, lit from below */
  const g = new THREE.Group();
  g.position.copy(L(SEU, SEV + 50, EPE.LAND));
  scene.add(g);
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(11, 48).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 } },
      vertexShader: `varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float t;varying vec2 q;void main(){float r=length(q);float w=.5+.5*sin(r*3.2-t*2.4)*sin(atan(q.y,q.x)*9.+t*.7);
       vec3 c=mix(vec3(.18,.07,.03),vec3(.75,.38,.16),w*.6)*(1.-smoothstep(9.5,11.,r));gl_FragColor=vec4(c,1.);}`,
    }),
  );
  pool.position.y = 0.25;
  g.add(pool);
  EPK.pool = pool;
  cyl(g, 4.6, 5.2, 1.2, mat(0x6c6e72, 0xc8d8ff, 0.25), 0, 0, 0, 40);
  const glass = new THREE.MeshStandardMaterial({
    color: 0xd8f0ff,
    metalness: 0.3,
    roughness: 0.04,
    transparent: true,
    opacity: 0.3,
    envMapIntensity: 2.5,
    emissive: 0x3a7090,
    emissiveIntensity: 0.4,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const edge = new THREE.LineBasicMaterial({ color: 0xc8f0ff, toneMapped: false, transparent: true, opacity: 0.85 });
  const prism = (x, z, h, r0, r1, lean, rot) => {
    const geo = new THREE.CylinderGeometry(r1, r0, h, 3, 1);
    geo.translate(0, h / 2, 0);
    const m = new THREE.Mesh(geo, glass);
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edge));
    m.position.set(x, 1.2, z);
    m.rotation.set(Math.sin(rot) * lean, rot, Math.cos(rot) * lean);
    g.add(m);
    return m;
  };
  prism(0, 0, 10.5, 0.55, 0.12, 0, 0.3); // the spine
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.283 + 0.4;
    prism(Math.cos(a) * 1.8, Math.sin(a) * 1.8, 8.6 - (i % 2) * 1.2, 1.1, 0.35, 0.05, a);
  }
  for (const a of [0.4, 0.4 + Math.PI]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.07, 6, 28), neon(0xe8f6ff));
    r.position.set(Math.cos(a) * 1.9, 8.1, Math.sin(a) * 1.9);
    r.rotation.y = -a + Math.PI / 2;
    g.add(r);
  }
  EPK.col.push({ x: EPE.CX + SEU, y: EPE.CY + SEV + 50, r: 4, h: 12 });
}
{
  // the central hub's two crescent buildings
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(
      new THREE.CylinderGeometry(80, 80, 10, 40, 1, true, s > 0 ? 0.5 : Math.PI + 0.5, Math.PI - 1),
      mat(0x3a3c44, 0xa0b8ff, 0.45, { std: { side: THREE.DoubleSide } }),
    );
    c.position.copy(L(0, 506, EPE.LAND + 5));
    scene.add(c);
  }
  // round the front of the park, where the map has them: the Daydream Dome's glass pyramids and the Lettuce Lab to the west, the
  // the Big Puddle west of SPACEBALL, Bumper Track's dome, Mission: Spacey and the Cosmic Snackers show building to the east
  const pyr = new THREE.MeshStandardMaterial({ color: 0x0c1830, emissive: 0x3070ff, emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.6, transparent: true, opacity: 0.9 });
  for (const [u, v, s] of [
    [-230, 470, 24],
    [-200, 500, 14],
  ]) {
    const p = new THREE.Mesh(new THREE.ConeGeometry(s, s * 1.2, 4), pyr);
    p.position.copy(L(u, v, EPE.LAND + s * 0.6));
    p.rotation.y = Math.PI / 4;
    scene.add(p);
    EPK.col.push({ x: EPE.CX + u, y: EPE.CY + v, r: s * 0.8, h: s * 1.2 + EPE.LAND });
  }
  const gen = (u, v, w, h, d, e, k) => {
    const g = new THREE.Group();
    g.position.copy(L(u, v, EPE.LAND));
    scene.add(g);
    box(g, w, h, d, mat(0x30343c, e, k), 0, 0, 0);
    EPK.col.push({ x: EPE.CX + u, y: EPE.CY + v, r: Math.max(w, d) / 2, h: h + EPE.LAND });
    return g;
  };
  gen(-335, 371, 150, 16, 110, 0x80c0ff, 0.35); // the Lettuce Lab
  gen(-170, 640, 90, 12, 70, 0x40a0ff, 0.45); // the Big Puddle
  gen(169, 762, 160, 30, 100, 0x9040ff, 0.25); // Cosmic Snackers of the Galaxy show building
  gen(300, 540, 60, 18, 60, 0xff5040, 0.35); // Mission: Spacey
  const ms = new THREE.Mesh(new THREE.SphereGeometry(10, 20, 12), mat(0x401010, 0xff4020, 0.7, { flat: true }));
  ms.position.copy(L(300, 540, EPE.LAND + 26));
  scene.add(ms);
  const tt = new THREE.Mesh(new THREE.SphereGeometry(42, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x2c3038, 0xff3030, 0.3));
  tt.scale.y = 0.38;
  tt.position.copy(L(263, 390, EPE.LAND));
  scene.add(tt); // Bumper Track's dome
  EPK.col.push({ x: EPE.CX + 263, y: EPE.CY + 390, r: 42, h: 17 + EPE.LAND });
  // the entrance plaza north of SPACEBALL
  const en = new THREE.Group();
  en.position.copy(L(0, 790, EPE.LAND));
  scene.add(en);
  for (const x of [-46, -26, 26, 46]) box(en, 14, 7, 10, stone(WHITEL, 0.6), x, 0, 0);
  // the monorail: a beam round the front of the park on pylons, and a train going round it
  const path = new THREE.CatmullRomCurve3(
    [
      [0, 880],
      [170, 830],
      [250, 680],
      [215, 520],
      [100, 440],
      [-100, 440],
      [-235, 540],
      [-255, 690],
      [-170, 830],
    ].map(([u, v]) => L(u, v, 9)),
    true,
  );
  const beam = new THREE.Mesh(new THREE.TubeGeometry(path, 260, 0.9, 6, true), mat(0x9aa0a8, 0x8090a8, 0.35, { flat: true }));
  scene.add(beam);
  const pyl = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.8, 1, 8, 6), mat(0x8a9098, 0x606870, 0.3, { flat: true }), 64);
  for (let i = 0; i < 64; i++) {
    const p = path.getPointAt(i / 64);
    pyl.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, EPE.LAND + 4, p.z));
  }
  scene.add(pyl);
  const train = new THREE.Group();
  const tb = mat(0xe8e8ec, 0xffffff, 0.25, { flat: true });
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.2, 10), tb);
    c.position.z = i * 10.4;
    train.add(c);
    const w = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.8, 8.6), neon(0xfff2d0));
    w.position.set(0, 0.5, i * 10.4);
    train.add(w);
    const st = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.3, 10), neon(i % 2 ? 0x3080ff : 0xff3030));
    st.position.set(0, -0.9, i * 10.4);
    train.add(st);
  }
  scene.add(train);
  // the train runs along points spaced once here (about 3 m apart), not on the curve itself each frame
  EPK.mono = { pts: path.getSpacedPoints(600), train, u: 0, len: path.getLength() };
}
/* ---------- the paddock, east of the north-east pavilions, outside the perimeter waterway ---------- */
{
  const x0 = 500,
    x1 = 740,
    y0 = 110,
    y1 = 370,
    ppm = 4,
    lw = x1 - x0,
    ld = y1 - y0;
  const lotT = tex(lw * ppm, ld * ppm, (g, W, H) => {
    g.fillStyle = '#16181b';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},.04)`;
      g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
    g.strokeStyle = 'rgba(230,230,220,.75)';
    g.lineWidth = 0.15 * ppm;
    // parking rows (east half), stalls 2.7 m wide, 5.5 m deep, aisles 7 m
    for (let r = 0; r < 13; r++) {
      const y = 10 + r * 18;
      for (let x = 122; x < 236; x += 2.7) {
        g.beginPath();
        g.moveTo(x * ppm, y * ppm);
        g.lineTo(x * ppm, (y + 5.5) * ppm);
        g.moveTo(x * ppm, (y + 5.5) * ppm);
        g.lineTo(x * ppm, (y + 11) * ppm);
        g.stroke();
      }
    }
    // the paddock (west half, by the waterway): the X1 apron and the hauler bays
    g.fillStyle = '#26292d';
    g.fillRect(0, 0, 112 * ppm, H);
    g.strokeStyle = '#e6b417';
    g.lineWidth = 0.3 * ppm;
    for (let k = 0; k < 9; k++) g.strokeRect((70 + (k % 3) * 14 - 1.5) * ppm, (120 + Math.floor(k / 3) * 34 - 1) * ppm, 3 * ppm, 20 * ppm);
    g.fillStyle = 'rgba(232,105,15,.9)';
    g.font = `700 ${7 * ppm}px "Barlow Condensed",Arial`;
    g.textAlign = 'center';
    g.fillText('X1 PADDOCK', 56 * ppm, 230 * ppm);
  });
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(lw, ld).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: lotT, roughness: 0.9, envMapIntensity: 0.15 }));
  lot.position.copy(L((x0 + x1) / 2, (y0 + y1) / 2, EPE.LAND + 0.05));
  lot.material.polygonOffset = true;
  lot.material.polygonOffsetFactor = -2;
  scene.add(lot);
  // parked cars in their rows
  const cars = new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 1.5, 1.8), new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.6, envMapIntensity: 0.6 }), 520);
  const cc = new THREE.Color(),
    M = new THREE.Matrix4();
  let n = 0;
  for (let r = 0; r < 13 && n < 520; r++)
    for (let x = 123.3; x < 235 && n < 520; x += 2.7) {
      for (const dy of [2.75, 8.25]) {
        if (Math.random() < 0.28 || n >= 520) continue;
        M.makeRotationY(Math.PI / 2).setPosition(L(x0 + x, y1 - (10 + r * 18 + dy), EPE.LAND + 0.8));
        cars.setMatrixAt(n, M);
        cc.setHSL(Math.random(), Math.random() * 0.4, 0.15 + Math.random() * 0.4);
        cars.setColorAt(n, cc);
        n++;
      }
    }
  cars.count = n;
  scene.add(cars);
  // X1 haulers, nine of them, rear doors to the apron
  const hb = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 4, 16), mat(0xe9ecef, 0xffffff, 0.15, { flat: true }), 9),
    ho = new THREE.InstancedMesh(new THREE.BoxGeometry(2.62, 0.5, 16), neon(0xe8690f), 9),
    hc = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 3.5, 3.4), mat(0x20262d, 0), 9);
  for (let k = 0; k < 9; k++) {
    const x = x0 + 70 + (k % 3) * 14,
      y = y1 - (120 + Math.floor(k / 3) * 34);
    hb.setMatrixAt(k, new THREE.Matrix4().makeTranslation(...L(x, y - 8, EPE.LAND + 2.6).toArray()));
    ho.setMatrixAt(k, new THREE.Matrix4().makeTranslation(...L(x, y - 8, EPE.LAND + 1.5).toArray()));
    hc.setMatrixAt(k, new THREE.Matrix4().makeTranslation(...L(x, y - 18, EPE.LAND + 2.1).toArray()));
  }
  scene.add(hb, ho, hc);
  // the X1 pad
  const padT = tex(1024, 1024, (g, w) => {
    g.fillStyle = '#2c3135';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = '#f4f1ec';
    g.lineWidth = 18;
    g.beginPath();
    g.arc(512, 512, 410, 0, 7);
    g.stroke();
    g.strokeStyle = '#e8690f';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(512, 512, 470, 0, 7);
    g.stroke();
    g.translate(512, 512);
    g.fillStyle = '#f4f1ec';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'italic 700 300px "Barlow Condensed",Arial';
    g.fillText('X1', -200, 0);
    g.fillText('X1', 200, 0);
  });
  const pad = new THREE.Mesh(new THREE.CircleGeometry(24, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: padT, roughness: 0.9, envMapIntensity: 0.3, emissive: 0xffffff, emissiveMap: padT, emissiveIntensity: 0.18 }));
  pad.position.copy(toW(PAD.x, PAD.y, PAD.h + 0.08));
  pad.material.polygonOffset = true;
  pad.material.polygonOffsetFactor = -4;
  scene.add(pad);
  // pad edge lights
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * 6.283,
      l = new THREE.Mesh(new THREE.SphereGeometry(0.3, 6, 4), neon(i % 2 ? 0xe8690f : 0xffffff));
    l.position.copy(toW(PAD.x + Math.cos(a) * 25, PAD.y + Math.sin(a) * 25, PAD.h + 0.3));
    scene.add(l);
  }
  // light towers round the lot
  const towers = [];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) towers.push([x0 + 25 + i * 60, y0 + 30 + j * 90]);
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 16, 6), mat(0x60666c, 0), towers.length);
  towers.forEach(([x, y], i) => pole.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...L(x, y, EPE.LAND + 8).toArray())));
  scene.add(pole);
  EPK.lotLamps = towers.map(([x, y]) => ({ x: EPE.CX + x, y: EPE.CY + y, z: 16.5, c: [1, 0.9, 0.75], pool: 22 }));
}
/* ---------- trees, lamps and the crowd on the promenade ---------- */
{
  const rnd = (a, b) => a + Math.random() * (b - a);
  const blocked = (u, v) => {
    const x = EPE.CX + u,
      y = EPE.CY + v;
    if (EPE.wet(x, y) > -5) return true;
    const ld = lagD(u, v);
    if (ld > -20) return true; // the promenade
    if (u > 490 && u < 750 && v > 100 && v < 380) return true; // the lot
    if (v > 860) return true; // the guest parking
    if (Math.hypot(u, v - SEV) < 70 || Math.hypot(u, v - 506) < 90 || (v > 180 && v < 290 && Math.abs(u) < 150) || (Math.abs(u) < 16 && v > 290))
      return true; // Martiansville Plaza, the hub, round SPACEBALL and the walk between
    for (const c of EPK.col) if (Math.hypot(x - c.x, y - c.y) < c.r + 4) return true;
    return false;
  };
  const N = 2400,
    crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.1, emissive: 0x061006 }), N),
    trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 1, 5), new THREE.MeshStandardMaterial({ color: 0x1c140e, roughness: 1 }), N),
    pine = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.1, emissive: 0x040a06 }), 900),
    palm = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 0.35, 7), new THREE.MeshStandardMaterial({ roughness: 1, color: 0x22401c, emissive: 0x081408 }), 300),
    palmT = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 1, 5), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 1 }), 300);
  const M = new THREE.Matrix4(),
    c = new THREE.Color();
  let a = 0,
    b = 0,
    p = 0;
  for (let tries = 0; tries < 30000 && (a < N || b < 900); tries++) {
    // denser near the lagoon and along the canal berm
    const r = Math.random(),
      th = Math.random() * 6.283,
      ring = r < 0.55 ? rnd(0.9, 1.5) : r < 0.85 ? rnd(1.5, 2.4) : rnd(2.4, 3.2),
      u = Math.cos(th) * 295 * ring,
      v = Math.sin(th) * 200 * ring + (Math.sin(th) > 0.6 ? rnd(0, 420) : 0);
    if (blocked(u, v)) continue;
    const near = (pu, pv, rr) => Math.hypot(u - pu, v - pv) < rr;
    const palmSpots = near(250, 200, 110) || near(-260, -170, 90); // palms by Pyramidia and Couscousia
    if (palmSpots && p < 300 && Math.random() < 0.6) {
      const h = rnd(7, 12);
      palmT.setMatrixAt(p, M.makeScale(1, h, 1).setPosition(L(u, v, EPE.LAND + h / 2)));
      palm.setMatrixAt(p, M.makeScale(3.2, 1.6, 3.2).setPosition(L(u, v, EPE.LAND + h + 0.2)));
      p++;
      continue;
    }
    if (ring > 1.6 && b < 900 && Math.random() < 0.45) {
      const h = rnd(10, 22),
        w = h * 0.28;
      pine.setMatrixAt(b, M.makeScale(w, h, w).setPosition(L(u, v, EPE.LAND + h / 2 + 1)));
      c.setHSL(0.33, 0.35, rnd(0.05, 0.1));
      pine.setColorAt(b++, c);
    } else if (a < N) {
      const h = rnd(5, 10),
        s = rnd(3, 6.5);
      trunk.setMatrixAt(a, M.makeScale(1, h, 1).setPosition(L(u, v, EPE.LAND + h / 2)));
      crown.setMatrixAt(a, M.makeScale(s, s * 0.8, s).setPosition(L(u, v, EPE.LAND + h + s * 0.4)));
      // trees by the promenade catch the lamps
      c.setHSL(0.3, 0.4, ring < 1.15 ? rnd(0.12, 0.2) : rnd(0.05, 0.1));
      crown.setColorAt(a++, c);
    }
  }
  // the islands: low trees only (the lower loop passes over two of them), and none under the racing line
  for (const q of EPE.ISLANDS) {
    let cu = 0,
      cv = 0;
    q.forEach(([x, y]) => ((cu += x / q.length), (cv += y / q.length)));
    for (let k = 0; k < 60 && a < N; k++) {
      const u = cu + rnd(-30, 30),
        v = cv + rnd(-45, 45);
      if (!EPE.inside(q, u, v) || EPE.segD(q, u, v, true) < 3) continue;
      let nearLine = false;
      for (let i = 0; i < EPE.loop.length; i += 2)
        if (Math.hypot(EPE.CX + u - EPE.loop[i][0], EPE.CY + v - EPE.loop[i][1]) < 20) nearLine = true;
      if (nearLine) continue;
      const h = rnd(2.5, 4.5),
        s = rnd(2.2, 3.8);
      trunk.setMatrixAt(a, M.makeScale(1, h, 1).setPosition(L(u, v, EPE.LAND * 0.5 + h / 2)));
      crown.setMatrixAt(a, M.makeScale(s, s * 0.8, s).setPosition(L(u, v, EPE.LAND * 0.5 + h + s * 0.4)));
      c.setHSL(0.3, 0.4, rnd(0.05, 0.09));
      crown.setColorAt(a++, c);
    }
  }
  crown.count = trunk.count = a;
  pine.count = b;
  palm.count = palmT.count = p;
  scene.add(crown, trunk, pine, palm, palmT);
  // promenade lamps every 16 m along the waterline (not across the inlet mouths, the bridges have their own)
  const lamps = [];
  for (let k = 0; k < 130; k++) {
    const th = (k / 130) * 6.283,
      s = shoreAt(th),
      u = s.u + s.nx * 5,
      v = s.v + s.ny * 5;
    if (EPE.wet(EPE.CX + u, EPE.CY + v) > -3) continue;
    lamps.push({ u, v, s });
  }
  const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 4, 5), mat(0x202020, 0), lamps.length);
  lamps.forEach((l, i) => post.setMatrixAt(i, M.makeTranslation(...L(l.u, l.v, EPE.LAND + 2).toArray())));
  scene.add(post);
  EPK.lamps = lamps.map((l) => ({ x: EPE.CX + l.u, y: EPE.CY + l.v, z: EPE.LAND + 4.2, c: [1, 0.78, 0.45], pool: 9 }));
  for (const l of lamps) EPK.lights.push({ x: EPE.CX + l.s.u - l.s.nx * 6, y: EPE.CY + l.s.v - l.s.ny * 6, z: 4.5, c: [0.9, 0.65, 0.35] });
  // the crowd: people along the promenade, a few phone screens lit
  const crowdN = 3200,
    ppl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 1.7, 0.35), new THREE.MeshStandardMaterial({ roughness: 1, emissive: 0x060606 }), crowdN);
  let q = 0;
  for (let tries = 0; q < crowdN && tries < 40000; tries++) {
    const th = Math.random() * 6.283,
      s = shoreAt(th),
      d = rnd(3, 14),
      u = s.u + s.nx * d,
      v = s.v + s.ny * d;
    if (EPE.wet(EPE.CX + u, EPE.CY + v) > -1.5) continue;
    M.makeRotationY(Math.random() * 6.3).setPosition(L(u, v, EPE.LAND + 0.85));
    ppl.setMatrixAt(q, M);
    c.setHSL(Math.random(), 0.5, rnd(0.12, 0.45));
    ppl.setColorAt(q++, c);
  }
  ppl.count = q;
  scene.add(ppl);
  // glows: lamp heads, lot towers, phone screens in the crowd
  const glows = [];
  for (const l of EPK.lamps) glows.push({ x: l.x, y: l.y, z: l.z, c: l.c, k: 5, sz: 1.6 });
  for (const l of EPK.lotLamps) glows.push({ x: l.x, y: l.y, z: l.z, c: l.c, k: 5, sz: 3.5 });
  for (let i = 0; i < 500; i++) {
    const s = shoreAt(Math.random() * 6.283),
      d = rnd(3, 12);
    glows.push({ x: EPE.CX + s.u + s.nx * d, y: EPE.CY + s.v + s.ny * d, z: EPE.LAND + 1.5, c: [0.75, 0.85, 1], k: 5, sz: 0.5 });
  }
  const gl = droneCloud(glows);
  scene.add(gl);
  EPK.glow = gl;
  // pools of light on the ground under the lamps and the lot towers
  const poolT = tex(128, 128, (g, w) => {
    const r = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    r.addColorStop(0, 'rgba(255,200,140,.55)');
    r.addColorStop(1, 'rgba(255,200,140,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });
  const pools = EPK.lamps.concat(EPK.lotLamps),
    pm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), pools.length);
  pools.forEach((l, i) => pm.setMatrixAt(i, M.makeScale(l.pool * 2, 1, l.pool * 2).setPosition(toW(l.x, l.y, EPE.LAND + 0.12))));
  scene.add(pm);
}
/* ---------- the skyline beyond: the resort hotels past the Interplanetary Gateway, and lit blocks far off ---------- */
{
  const win = tex(128, 256, (g, w, h) => {
    g.fillStyle = '#05070a';
    g.fillRect(0, 0, w, h);
    for (let y = 6; y < h; y += 9)
      for (let x = 4; x < w; x += 8) {
        g.fillStyle = Math.random() < 0.45 ? `rgba(255,${200 + Math.random() * 40},${140 + Math.random() * 60},.9)` : 'rgba(30,40,60,.6)';
        g.fillRect(x, y, 4, 5);
      }
  });
  const hm = new THREE.MeshStandardMaterial({ color: 0x101418, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 0.7, roughness: 0.8 });
  const hotel = (u, v, w, h, d, ry) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hm);
    o.position.copy(L(u, v, EPE.LAND + h / 2));
    o.rotation.y = ry;
    scene.add(o);
  };
  // south-west past the Interplanetary Gateway, as on the map: the Boardwalk along its lake, and the two hotels with
  // the swan and the dolphin on top beyond it
  hotel(-600, -430, 220, 18, 30, 0.6);
  hotel(-820, -560, 110, 50, 30, 0.3);
  hotel(-700, -720, 120, 46, 34, -0.4);
  cone(scene, 22, 18, mat(0x2a2620, 0x40c0b0, 0.5), EPE.CX - 820, EPE.LAND + 50, -(EPE.CY - 560), 4, 0.3);
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * 6.283,
      r = 1800 + Math.random() * 2600;
    hotel(Math.cos(a) * r, Math.sin(a) * r, 40 + Math.random() * 80, 15 + Math.random() * 60, 30 + Math.random() * 50, Math.random() * 3);
  }
}
/* ---------- the park on the maps ---------- */
// the 2D outline of the park's water, for the HUD map and the dash map: lagoon, islands, channels and waterway
function epcWaterPath(g, X, Y) {
  g.beginPath();
  EPE.SHORE.forEach(([u, v], i) => (i ? g.lineTo(X(EPE.CX + u), Y(EPE.CY + v)) : g.moveTo(X(EPE.CX + u), Y(EPE.CY + v))));
  g.closePath();
}
function epcIslands(g, X, Y, col) {
  g.fillStyle = col;
  for (const q of EPE.ISLANDS) {
    g.beginPath();
    q.forEach(([u, v], i) => (i ? g.lineTo(X(EPE.CX + u), Y(EPE.CY + v)) : g.moveTo(X(EPE.CX + u), Y(EPE.CY + v))));
    g.closePath();
    g.fill();
  }
}
// the danger zone on the maps: a broad amber band under the line where the lanes change level
function epcZone(g, X, Y, w) {
  const a = Math.round((EPE.m0 / EPE.L1) * EPE.n1),
    b = Math.round((EPE.m1 / EPE.L1) * EPE.n1);
  g.save();
  g.strokeStyle = 'rgba(255,140,0,.75)';
  g.lineWidth = w;
  g.lineCap = 'butt';
  g.beginPath();
  for (let i = a; i <= b; i++) {
    const p = EPE.loop[i % EPE.n1];
    i === a ? g.moveTo(X(p[0]), Y(p[1])) : g.lineTo(X(p[0]), Y(p[1]));
  }
  g.stroke();
  g.restore();
}
function epcMapWater(c, X, Y) {
  c.save();
  c.fillStyle = 'rgba(40,90,140,.35)';
  epcWaterPath(c, X, Y);
  c.fill();
  c.strokeStyle = 'rgba(130,170,210,.45)';
  c.lineWidth = 2;
  c.stroke();
  epcIslands(c, X, Y, 'rgba(60,90,50,.5)');
  epcZone(c, X, Y, 9);
  c.restore();
}
function epcDashWater(g, F) {
  g.fillStyle = '#23281f';
  g.fillRect(0, 0, DASH_W, DASH_H);
  g.strokeStyle = '#0b2a3d';
  g.lineCap = g.lineJoin = 'round';
  for (const [pts, w] of [
    [EPE.NEI, EPE.INLET_W],
    [EPE.IGW, EPE.INLET_W],
    [EPE.CANAL, EPE.CW],
  ]) {
    g.lineWidth = w * F.k;
    g.beginPath();
    pts.forEach(([u, v], i) => (i ? g.lineTo(F.X(EPE.CX + u), F.Y(EPE.CY + v)) : g.moveTo(F.X(EPE.CX + u), F.Y(EPE.CY + v))));
    g.stroke();
  }
  g.fillStyle = '#0b2a3d';
  epcWaterPath(g, F.X, F.Y);
  g.fill();
  g.strokeStyle = '#c9b98a';
  g.lineWidth = 1.5;
  g.stroke();
  epcIslands(g, F.X, F.Y, '#2f3d26');
  epcZone(g, F.X, F.Y, 6);
  // SPACEBALL
  g.fillStyle = '#b8a8ff';
  g.beginPath();
  g.arc(F.X(EPE.CX + SEU), F.Y(EPE.CY + SEV), Math.max(3, 25 * F.k), 0, 7);
  g.fill();
}
// the lights over the water reflect in it too
EPD.streaks.push(streaks(EPK.lights));
// per frame: SPACEBALL's colour, the monorail going round
function parkTick(dt, t) {
  EPK.se.material.uniforms.t.value = t;
  EPK.pool.material.uniforms.t.value = t;
  const m = EPK.mono,
    n = m.pts.length - 1; // the last spaced point repeats the first (a closed curve)
  if (Number.isFinite(dt) && dt > 0) m.u = (m.u + (dt * 14) / m.len) % 1;
  if (!Number.isFinite(m.u) || m.u < 0) m.u = 0;
  // smooth: the position is interpolated between the spaced points (not snapped to the nearest), and the heading is the
  // chord between points 12 m ahead and 12 m behind, so the train glides round instead of stepping and twitching
  const at = (u, out) => {
    const f = (((u % 1) + 1) % 1) * n,
      i = Math.floor(f) % n,
      a = m.pts[i],
      b = m.pts[(i + 1) % n];
    return out.copy(a).lerp(b, f - Math.floor(f));
  };
  const uc = m.u, // the train's middle
    du = 12 / m.len,
    p = at(uc, m.p || (m.p = new THREE.Vector3())),
    fw = at(uc + du, m.f || (m.f = new THREE.Vector3())),
    bk = at(uc - du, m.b || (m.b = new THREE.Vector3()));
  m.train.position.copy(p).setY(p.y + 2.4);
  m.train.lookAt(m.train.position.x + (fw.x - bk.x), p.y + 2.4, m.train.position.z + (fw.z - bk.z));
  m.train.rotateY(Math.PI);
  m.train.translateZ(-26); // the cars run back from the group's origin: centre them on the point
}
// structures the craft can fly into: true if (x, y, h) in course coordinates is inside one
function parkHit(x, y, h) {
  for (const c of EPK.col) {
    const d = Math.hypot(x - c.x, y - c.y);
    if (d > c.r + 2.5) continue;
    if (c.sphere) {
      if (Math.hypot(d, h - c.sphere.z) < c.sphere.r + 2.4 || h < 10) return true;
    } else if (h < c.h + 1.5) return true;
  }
  return false;
}
