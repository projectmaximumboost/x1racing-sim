/* HAPPYPLACE night race course: x = east, y = north, metres, origin on the start/finish line (the gate is crossed eastbound
   at x = 0, as on every X1 course). Two stacked loops over Martiansville Lagoon, flown counterclockwise: laps 1-2 on
   the lower loop, 3-4 on the upper, then back down, so a cycle is four laps. The climb (end of lap 2) and the descent
   (end of lap 4) share one danger zone, from the danger zone box at the loop's south-west corner (the second half of the
   west turn) along the south straight to just before the gate.

   The park's water is traced from satellite imagery (north up): the lagoon's shoreline and its three islands, scaled
   so the water is the published 40 acres (about 590 x 400 m). Then the perimeter waterway behind the pavilions (west
   and south, as on the map, carried round the east side between the park and the paddock), the International
   Gateway channel off the west shore, and the north-east inlet with a footbridge at its
   mouth.

   The loop is an oval: two 160 m straights joined by 105 m turns (370 x 210 m, its joins eased), the longest that keeps
   the racing line 40 m from the shoreline the crowds line, all the way round. It flies over the Eagle Gardens stage, which juts out into the
   lagoon and is kept clear for racing, and over the islands, which have no spectators. Levels: lower 30 m, upper
   90 m. With 2,000 hp (burst) the flight model climbs 11 m/s level and 8 m/s in a 45 degree bank at race speed. The
   60 m change is made in the 280 m danger zone, the SI slowing to 26 m/s for it (8.5 m/s of climb at its steepest). */
const EPC = (() => {
  // lagoon outline and islands, metres from the lagoon's centre (u east, v north), traced from the satellite view
  const SHORE = [[101,204],[93,204],[84,204],[76,203],[68,203],[61,199],[54,197],[45,196],[38,194],[30,192],[23,189],[15,188],[7,188],[-2,188],[-10,188],[-18,189],[-25,192],[-33,193],[-41,195],[-49,196],[-57,198],[-64,202],[-72,202],[-80,204],[-85,198],[-92,195],[-101,195],[-109,195],[-118,196],[-125,193],[-129,186],[-136,183],[-145,183],[-153,182],[-160,179],[-166,174],[-173,169],[-180,165],[-187,166],[-192,161],[-189,154],[-190,147],[-192,139],[-191,131],[-193,124],[-199,118],[-204,112],[-208,105],[-210,98],[-207,91],[-207,83],[-207,75],[-210,68],[-212,60],[-218,55],[-225,53],[-226,46],[-224,38],[-225,30],[-232,26],[-240,27],[-248,29],[-256,30],[-264,29],[-272,28],[-279,26],[-276,20],[-268,18],[-261,15],[-256,9],[-249,5],[-241,2],[-235,-3],[-234,-11],[-237,-18],[-241,-24],[-248,-29],[-253,-35],[-255,-43],[-259,-50],[-266,-52],[-275,-52],[-283,-51],[-291,-50],[-299,-52],[-302,-58],[-300,-66],[-296,-73],[-293,-80],[-293,-88],[-288,-93],[-282,-98],[-274,-100],[-267,-104],[-265,-112],[-257,-114],[-249,-114],[-240,-114],[-234,-118],[-234,-126],[-235,-133],[-228,-138],[-222,-142],[-214,-145],[-207,-149],[-201,-153],[-198,-160],[-194,-167],[-187,-169],[-179,-171],[-172,-174],[-165,-177],[-157,-178],[-150,-178],[-143,-173],[-136,-175],[-128,-176],[-121,-173],[-113,-170],[-105,-170],[-98,-174],[-93,-180],[-87,-184],[-80,-187],[-76,-194],[-68,-196],[-62,-192],[-55,-188],[-47,-187],[-40,-183],[-35,-177],[-31,-170],[-25,-164],[-19,-160],[-13,-154],[-10,-147],[-2,-144],[6,-144],[13,-145],[17,-151],[21,-158],[28,-164],[33,-170],[38,-176],[44,-182],[50,-188],[58,-190],[66,-190],[74,-189],[82,-189],[87,-182],[88,-174],[94,-169],[102,-168],[107,-162],[114,-159],[122,-158],[129,-161],[134,-167],[142,-165],[150,-164],[158,-164],[166,-162],[174,-163],[182,-165],[189,-163],[193,-156],[199,-152],[207,-149],[214,-147],[221,-143],[225,-136],[232,-133],[239,-130],[247,-131],[250,-124],[254,-117],[260,-111],[267,-107],[272,-101],[278,-96],[286,-96],[288,-88],[286,-81],[283,-73],[282,-65],[283,-57],[287,-50],[289,-43],[283,-40],[275,-39],[267,-36],[263,-29],[260,-22],[256,-15],[250,-10],[244,-4],[238,2],[233,9],[231,16],[229,24],[229,32],[234,38],[241,39],[247,43],[245,50],[237,52],[234,59],[232,67],[226,72],[220,78],[217,85],[217,93],[224,97],[229,102],[225,108],[217,108],[210,112],[206,118],[203,126],[201,133],[195,139],[189,144],[181,146],[173,147],[166,150],[160,155],[154,162],[147,166],[142,171],[143,178],[146,185],[148,193],[154,199],[146,200],[138,198],[131,195],[123,195],[115,198],[108,202]];
  const ISLANDS = [[[155,30],[149,27],[149,24],[151,8],[154,5],[154,1],[157,-2],[161,-12],[161,-28],[158,-36],[160,-46],[165,-50],[170,-51],[173,-54],[177,-54],[184,-47],[188,-45],[189,-40],[192,-39],[194,-36],[194,-30],[196,-26],[194,-23],[189,-22],[188,-18],[183,-12],[179,-11],[177,-8],[178,8],[174,10],[170,10],[167,12],[166,27],[162,30]],[[-119,8],[-121,3],[-127,6],[-129,0],[-147,-2],[-150,-3],[-154,-12],[-156,-28],[-154,-32],[-147,-34],[-138,-32],[-131,-22],[-125,-18],[-120,-11],[-115,-10],[-115,-2],[-112,0]],[[-109,-37],[-113,-41],[-115,-47],[-115,-63],[-111,-67],[-110,-69],[-114,-71],[-122,-68],[-127,-70],[-128,-84],[-132,-88],[-133,-91],[-131,-104],[-124,-110],[-119,-116],[-112,-120],[-94,-108],[-90,-103],[-88,-98],[-89,-86],[-93,-80],[-93,-74],[-89,-71],[-88,-66],[-92,-62],[-87,-52],[-86,-45],[-91,-40],[-95,-40],[-103,-42]]];
  const R = 105,
    H = 80,
    OX = 0,
    OY = -16,
    ROT = 0.05, // the loop: an oval about the lagoon centre, 160 m straights and 105 m turns (370 x 210 m), turned 3 degrees
    LOW = 30,
    HIGH = 90,
    DZ_LEN = 280, // danger zone length: from the danger zone box (the south-west corner, in the west turn's second half) to 25 m before the gate
    TH_GATE = -50 * (Math.PI / 180); // where on the loop the gate is (the south-east curve), seen from the loop centre
  // the oval's edge in the direction t from its centre (a ray cast: it is convex), in lagoon coordinates
  const se = (t) => {
    const c = Math.cos(t),
      s = Math.sin(t);
    let a = 0,
      b = H + R + 1;
    for (let i = 0; i < 40; i++) {
      const m = (a + b) / 2,
        x = c * m,
        y = s * m;
      Math.hypot(x - Math.max(-H, Math.min(H, x)), y) < R ? (a = m) : (b = m);
    }
    const r = (a + b) / 2,
      x = c * r,
      y = s * r;
    return [OX + x * Math.cos(ROT) - y * Math.sin(ROT), OY + x * Math.sin(ROT) + y * Math.cos(ROT)];
  };
  const g0 = se(TH_GATE);
  let CX = -g0[0],
    CY = -g0[1]; // lagoon centre in course coordinates (moved a little below, once the line is smoothed)
  // the loop, evenly spaced (about 4 m), starting at the gate, counterclockwise
  const M = 24000,
    dense = [],
    cum = [0];
  for (let i = 0; i <= M; i++) {
    const p = se(TH_GATE + (i / M) * 2 * Math.PI);
    dense.push([p[0] + CX, p[1] + CY]);
    if (i) cum.push(cum[i - 1] + Math.hypot(p[0] + CX - dense[i - 1][0], p[1] + CY - dense[i - 1][1]));
  }
  // ease into and out of the turns: three passes of a 40 m running mean round the loop (an oval's straight-to-arc
  // join is otherwise a step in curvature that no pilot can follow)
  {
    const n = M,
      W = Math.round((20 / cum[M]) * n),
      step = Math.max(1, Math.floor(W / 25));
    for (let pass = 0; pass < 3; pass++) {
      const nd = [];
      for (let i = 0; i < n; i++) {
        let ax = 0,
          ay = 0,
          cnt = 0;
        for (let k = -W; k <= W; k += step) {
          const p = dense[(i + k + n) % n];
          ax += p[0];
          ay += p[1];
          cnt++;
        }
        nd.push([ax / cnt, ay / cnt]);
      }
      nd.push(nd[0].slice());
      for (let i = 0; i <= n; i++) dense[i] = nd[i];
    }
    // the mean pulls the line in a little at the gate: move the course origin with it, so the gate stays at x = 0 and
    // the loop stays where it is in the lagoon
    const g = dense[0].slice();
    for (const p of dense) {
      p[0] -= g[0];
      p[1] -= g[1];
    }
    CX -= g[0];
    CY -= g[1];
    cum.length = 1;
    for (let i = 1; i <= M; i++) cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  }
  const L1 = cum[M],
    n1 = Math.round(L1 / 4),
    loop = [];
  for (let i = 0, j = 0; i < n1; i++) {
    const d = (i / n1) * L1;
    while (cum[j + 1] < d) j++;
    const t = (d - cum[j]) / (cum[j + 1] - cum[j] || 1);
    loop.push([dense[j][0] + (dense[j + 1][0] - dense[j][0]) * t, dense[j][1] + (dense[j + 1][1] - dense[j][1]) * t]);
  }
  const m1 = L1 - 25,
    m0 = m1 - DZ_LEN;
  /* the change of height through the danger zone (280 m: the end of the west turn and the south straight) is spread
     over all of it, half again as steep on the straight as in the turn (climbing in a hard turn costs bank the SkyRacer
     needs for the turn): about 0.33 at its steepest, 8.5 m/s of climb at the SI's 26 m/s there. EZ[i] is the share of
     the change done by point i of the lap. */
  const EZ = new Float32Array(n1 + 1);
  {
    const w = [];
    for (let i = 0; i < n1; i++) {
      const a = loop[(i + n1 - 3) % n1],
        b = loop[i],
        c = loop[(i + 3) % n1],
        k =
          Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) /
          ((Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) * Math.hypot(c[0] - a[0], c[1] - a[1])) / 2 || 1),
        s = (i / n1) * L1;
      // straight (radius over 400 m) counts double, a 105 m turn once
      w.push(s >= m0 && s <= m1 ? 1 + Math.min(1, Math.max(0, (1 / Math.max(k, 1e-6) - 105) / 300)) : 0);
    }
    // smooth the weights over about 40 m so the rate of climb eases in and out
    const sm = w.map((_, i) => {
      let a = 0;
      for (let k = -5; k <= 5; k++) a += w[(i + k + n1) % n1];
      return a / 11;
    });
    let tot = 0;
    for (let i = 0; i < n1; i++) tot += sm[i];
    let acc = 0;
    for (let i = 0; i < n1; i++) {
      acc += sm[i];
      EZ[i + 1] = acc / tot;
    }
  }
  // height on lap k (0..3) at distance s past the gate
  const zAt = (k, s) => {
    const f = Math.min(n1, Math.max(0, (s / L1) * n1)),
      j = Math.floor(f),
      u = EZ[Math.min(n1, j)] + (EZ[Math.min(n1, j + 1)] - EZ[Math.min(n1, j)]) * (f - j),
      e = 0.5 - 0.5 * Math.cos(Math.PI * u);
    if (k === 0) return LOW;
    if (k === 1) return LOW + (HIGH - LOW) * e;
    if (k === 2) return HIGH;
    return HIGH + (LOW - HIGH) * e;
  };
  const path = () => {
    const out = [];
    for (let k = 0; k < 4; k++) for (let i = 0; i < n1; i++) out.push([loop[i][0], loop[i][1], zAt(k, (i / n1) * L1)]);
    return out;
  };
  // the level a lap is flown on (lap 1 = the first timed lap): 0 low, 1 high
  const level = (lap) => Math.floor((lap - 1) / 2) % 2;
  /* ---------- the water ---------- */
  // the north-east inlet: from the lagoon's north-east corner (footbridge at the mouth) out to the waterway
  const INLET_W = 28,
    NEI = [
      [150, 180],
      [196, 222],
      [244, 262],
      [312, 300],
      [372, 312],
      [462, 300],
    ],
    // Interplanetary Gateway: the channel off the west shore out to the waterway
    IGW = [
      [-286, 16],
      [-350, 6],
      [-420, -6],
      [-492, -14],
    ],
    // the perimeter waterway behind the pavilions: west, south and round the east side to the north-east inlet
    CANAL = [
      [-470, 470],
      [-486, 300],
      [-496, 120],
      [-494, -60],
      [-470, -200],
      [-400, -300],
      [-270, -362],
      [-90, -384],
      [90, -380],
      [260, -350],
      [390, -280],
      [458, -160],
      [474, 0],
      [470, 150],
      [462, 300],
    ],
    CW = 22;
  const segD = (pts, u, v, closed) => {
    let b = 1e9;
    const n = pts.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [ax, ay] = pts[i],
        [bx, by] = pts[(i + 1) % n],
        dx = bx - ax,
        dy = by - ay,
        t = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy)));
      b = Math.min(b, Math.hypot(u - ax - dx * t, v - ay - dy * t));
    }
    return b;
  };
  const inside = (pts, u, v) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i],
        [xj, yj] = pts[j];
      if (yi > v !== yj > v && u < ((xj - xi) * (v - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  // signed distances, worked out once on a 4 m grid and read back bilinearly (the sim asks every 5 ms)
  const G0 = [-640, -480],
    GS = 4,
    GW = 321,
    GH = 271; // u -640..640, v -480..600
  let gLag = null,
    gWet = null;
  const build = () => {
    gLag = new Float32Array(GW * GH);
    gWet = new Float32Array(GW * GH);
    for (let j = 0; j < GH; j++)
      for (let i = 0; i < GW; i++) {
        const u = G0[0] + i * GS,
          v = G0[1] + j * GS;
        const dS = segD(SHORE, u, v, true) * (inside(SHORE, u, v) ? 1 : -1);
        let dI = -1e9;
        for (const q of ISLANDS) dI = Math.max(dI, segD(q, u, v, true) * (inside(q, u, v) ? 1 : -1));
        const ch = Math.max(INLET_W / 2 - segD(NEI, u, v), INLET_W / 2 - segD(IGW, u, v), CW / 2 - segD(CANAL, u, v));
        gLag[j * GW + i] = dS;
        gWet[j * GW + i] = Math.max(Math.min(dS, -dI), ch);
      }
  };
  const look = (A, u, v) => {
    const fx = (u - G0[0]) / GS,
      fy = (v - G0[1]) / GS;
    if (fx < 0 || fy < 0 || fx >= GW - 1 || fy >= GH - 1) return -200;
    const i = Math.floor(fx),
      j = Math.floor(fy),
      a = fx - i,
      b = fy - j,
      k = j * GW + i;
    return (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + GW] * (1 - a) + A[k + GW + 1] * a) * b;
  };
  // > 0: inside the lagoon by that many metres (islands ignored) / in the water anywhere (islands are land)
  const lagD = (x, y) => {
    if (!gLag) build();
    return look(gLag, x - CX, y - CY);
  };
  const wet = (x, y) => {
    if (!gWet) build();
    return look(gWet, x - CX, y - CY);
  };
  // the Eagle Gardens stage, which juts out into the south of the lagoon: kept clear for racing, so the loop may pass
  // over it and the crowd line does not apply there
  const stage = (x, y) => Math.abs(x - CX) < 70 && y - CY < -100 && y - CY > -230;
  const LAND = 1.8;
  return { stage, R, H, OX, OY, ROT, CX, CY, LOW, HIGH, L1, n1, loop, path, zAt, level, m0, m1, wet, lagD, LAND, NEI, IGW, CANAL, CW,
    INLET_W, se, SHORE, ISLANDS, inside, segD };
})();
const EPC_VCAP = 26; // m/s through the danger zone on the laps that change level
const X1COURSE = {
  path: EPC.path,
  lapN: EPC.n1,
  stack: true,
  // (no pAvg: the demo flies at the machine's limits, up to 2,000 hp on boost; pAvg: 1250 would hold that average)
  pushAssist: true, // the rear pushers' differential thrust helps in the hard turns
  // the SI eases off through the danger zone on the laps that change level, so it can make the climb on the straights
  vcap: (i) => {
    const k = Math.floor(i / EPC.n1),
      s = ((i % EPC.n1) / EPC.n1) * EPC.L1;
    return (k === 1 || k === 3) && s > EPC.m0 - 60 && s < EPC.m1 + 10 ? EPC_VCAP : 1e9;
  },
  happyplace: EPC,
  // from the paddock east of the park: west over the perimeter waterway, along the north-east inlet, over the footbridge
  // at its mouth into the lagoon, then a left onto the lower loop's north side, heading west. Waypoints may give their
  // own speed ([x, y, v]): it slows from 40 m/s to 30 over the footbridge and to 22 for the turn onto the line, so the
  // turn is tight enough to arrive along the line (not across it), clear of the lanes' edge drones; the last waypoints are
  // on the line itself, so the SI is already flying it when it hands over, and it holds joinV until the gate.
  outlap: [
    [470, 302],
    [372, 312],
    [312, 300],
    [244, 262],
    [196, 222],
    [150, 180, 40],
    [108, 148, 30],
    [80, 112, 24],
    [52, 96, 22],
    [20, 90, 22],
    [-20, 88.5, 22],
  ].map(([u, v, w]) => [EPC.CX + u, EPC.CY + v, w]),
  joinV: 32, // m/s from the hand-over to the first gate
  wpR: 26,
  wpPass: 70,
  xtrack: [1.0, 14],
  outAlt: 34,
  outV: 40, // the out lap from the paddock
  /* the SI's control laws (src/physics.js makeSI): turns planned 10% past the sustainable load factor (alatFac 1.1: boost and a
     little height buy it for the length of a turn) with
     boost buying extra bank (siBoostBank); the pushers cut back sharply when over the planned speed (thrBand, m/s) and
     the nose brakes at the same strength in a bank (cosPow 0); speedFF (deg per g over 1) lifts the nose with the load
     factor to cancel the forward thrust the canted rear lift fans make in a turn */
  alatFac: 1.1,
  siBoostBank: true,
  thrBand: 2,
  cosPow: 0,
  speedFF: 8,
  gate: { a: [0, -18.4], b: [0, 26.5], alt: EPC.LOW, hdg: 0 }, // the window's sides, on the lanes' edges at x = 0
  clear: 30,
  vmax: 60,
  vRace: 32,
  acc: 4.5,
  brk: 3.5,
  // the paddock, east of the north-east pavilions, outside the perimeter waterway
  pad: { x: EPC.CX + 540, y: EPC.CY + 302, yaw: -Math.PI / 2, h: EPC.LAND },
  // drone-lit turn markers inside the loop, keep them on your left: the east turn, the north side, the west turn
  spires: [0, 90, 180].map((d) => {
    const p = EPC.se((d * Math.PI) / 180),
      // 26 m in from the line, towards the loop's centre
      dx = p[0] - EPC.OX,
      dy = p[1] - EPC.OY,
      l = Math.hypot(dx, dy),
      k = (l - 26) / l;
    return { x: EPC.CX + EPC.OX + dx * k, y: EPC.CY + EPC.OY + dy * k, side: 'L', R: 100, alt: EPC.LOW };
  }),
};
const shoreY = () => -1e9; // no straight shoreline here: the dash map draws the lagoon from EPC
const landH = (x, y) => {
  const w = EPC.wet(x, y);
  if (w > 0) return 0;
  return Math.min(EPC.LAND, -w * 0.6);
};
X1COURSE.shoreY = shoreY;
X1COURSE.landH = landH;
if (typeof module !== 'undefined') module.exports = X1COURSE;
