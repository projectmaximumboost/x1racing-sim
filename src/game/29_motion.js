/* ---------- motion simulator output: 3-DOF (pitch, roll, yaw) UDP packet ----------
   A web page cannot send UDP, so the sim streams a 72-byte packet over a WebSocket to the X1 Motion Link helper on the
   rig PC (tools/motion/x1_motion_link.py), which forwards it as UDP to the rig software (FlyPT Mover, SimTools, an
   Arduino bridge...). Off unless it is switched on in the Motion seat panel (the menu's Motion seat button; the panel
   is at the end of this file and its settings are remembered in this browser) or the page is opened with ?motion
   (port 4580) or ?motion=<port>.
   The packet carries ready-to-use commands and the raw cues, so a rig can use either:
     pitchCmd  + = seat nose up   (sustained forward acceleration leans you back, braking tips you forward, plus pitch attitude)
     rollCmd   + = right side down (bank angle, plus any sideways push from a skid)
     yawCmd    + = nose right, -1..1 for -180..180 degrees, the seat's whole travel: it never wraps and never goes
               past either end. yawDeg is the same angle in degrees. The seat cannot follow the heading all the way
               round, so it turns with the craft and leaks back to centre, slowly (8 s) and up to 170 degrees: it
               goes through each turn with you and unwinds on the straights. It turns at 120 deg/s at most; paused,
               it stays where it is; in the opening and after a crash or reset it comes back to centre. That is with
               the screen on the rig (or a headset). With the screen fixed in front the seat is 2-axis: pitch and
               roll only, yaw held at centre, and the cockpit view turns back by the seat's own lean (motionView).
               Yaw can also be switched off.
   The panel's intensity settings scale pitchCmd and rollCmd.
   Packets are built in the physics loop, one for every two 200 Hz steps, so they are 10 ms apart in sim time (100 Hz)
   whatever the display's frame rate; the browser hands them over in small bursts each frame and the helper spaces them
   back out to a steady 100 Hz. While the physics is stopped (paused), one parked packet goes out per frame instead.
   Safety: while parked (intro, paused, menus open) or after a crash or reset, the commands ease to
   neutral and hold there for a moment; crashes are capped at 3 g; if the tab stops drawing, the helper parks the rig.
   Layout (little endian), see tools/motion/README.md:
     0 'X1M3'  4 u32 seq  8 f32 sim time s  12 u16 flags  14 u16 version(2)
     16 pitchCmd  20 rollCmd  24 pitch deg  28 roll deg  32 heading deg  36 surge g  40 sway g  44 heave g
     48 roll rate  52 pitch rate  56 yaw rate (deg/s)  60 speed m/s  64 yawCmd  68 yawDeg
   The first 64 bytes are the old 2-DOF packet (X1M2, version 1) with only the tag and version changed; the helper's
   --v2 sends that for rigs set up for it.
   flags: 1 flying (commands live)  2 parked  4 paused  8 intro  16 crash this packet  32 reset/teleport  64 on ground  128 SI flying */
const MOTION = {
  on: false,
  ws: null,
  port: 4580,
  seq: 0,
  n: 0,
  f: [0, 0, 0],
  last: 0,
  retry: 0,
  pc: 0,
  rc: 0,
  yd: 0, // seat yaw, degrees from centre, -180..180
  psiL: null,
  yw: 0, // the washout's state, degrees
  cfg: { pitch: 1, roll: 1, yaw: true, screen: 'rig', tp: 15, tr: 15 }, // the panel's settings (tp, tr: the seat's travel, degrees)
  hold: 0,
  crash: false,
  lp: null,
  ls: null,
  chip: null,
  buf: new ArrayBuffer(72),
  ok: false,
  sent: 0,
  fb: [0, 0, -9.80665],
};
(() => {
  const q = new URLSearchParams(location.search);
  // the panel's settings from last time, then the address: ?motion switches it on whatever was saved
  try {
    const c = JSON.parse(localStorage.getItem('x1motion') || 'null');
    if (c) {
      MOTION.on = !!c.on;
      if (c.port > 0 && c.port < 65536) MOTION.port = c.port | 0;
      for (const k of ['pitch', 'roll']) if ([0.25, 0.5, 0.75, 1].includes(c[k])) MOTION.cfg[k] = c[k];
      if (typeof c.yaw === 'boolean') MOTION.cfg.yaw = c.yaw;
      if (c.screen === 'rig' || c.screen === 'fixed') MOTION.cfg.screen = c.screen;
      for (const k of ['tp', 'tr']) if (c[k] >= 1 && c[k] <= 45) MOTION.cfg[k] = +c[k];
    }
  } catch (e) {}
  if (!q.has('motion')) return;
  MOTION.on = true;
  const p = parseInt(q.get('motion'), 10);
  if (p > 0 && p < 65536) MOTION.port = p;
})();
function motionChip(t, cls) {
  if (!MOTION.chip) {
    const c = document.createElement('span');
    c.className = 'chip';
    c.id = 'cMotion';
    c.style.marginLeft = '6px';
    const h = $('chips');
    if (!h) return;
    h.appendChild(c);
    MOTION.chip = c;
  }
  if (MOTION.chip.textContent !== t) MOTION.chip.textContent = t;
  MOTION.chip.className = 'chip' + (cls ? ' ' + cls : '');
}
function motionLink(now) {
  const M = MOTION;
  if (M.ws && M.ws.readyState < 2) return;
  if (now < M.retry) return;
  M.retry = now + 2000;
  M.ok = false;
  motionChip('MOTION …');
  try {
    const ws = new WebSocket('ws://127.0.0.1:' + M.port);
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => {
      M.ok = true;
      motionChip('MOTION', 'on');
    };
    ws.onclose = () => {
      M.ok = false;
      motionChip('MOTION OFF');
    };
    ws.onerror = () => {};
    M.ws = ws;
  } catch (e) {
    M.ws = null;
    motionChip('MOTION OFF');
  }
}
const msat = (x) => Math.tanh(x);
/* every physics step: add up the specific force, and every second step turn it into a packet */
function motionAcc(s) {
  const M = MOTION;
  if (!M.on || !s.fb) return;
  M.f[0] += s.fb[0];
  M.f[1] += s.fb[1];
  M.f[2] += s.fb[2];
  if (++M.n < 2) return;
  M.fb = [M.f[0] / M.n, M.f[1] / M.n, M.f[2] / M.n];
  M.f = [0, 0, 0];
  M.n = 0;
  motionPacket(s, 2 * DT);
}
/* every frame: keep the link up, and if the physics did not run this frame (paused) send one parked packet */
function motionTick(now) {
  const M = MOTION;
  motionPanelDraw(now);
  if (!M.on) return;
  motionLink(now);
  const dt = M.last ? Math.min((now - M.last) / 1000, 0.1) : 0;
  M.last = now;
  if (M.sent === 0 && dt > 0) motionPacket(G.s, dt);
  M.sent = 0;
}
function motionPacket(s, dt) {
  const M = MOTION,
    G0 = 9.80665,
    fb = M.fb;
  M.sent++;
  // a reset or crash recovery shows up as a new state object or a jump of more than 15 m between packets
  const tele = M.ls !== s || (M.lp && Math.hypot(s.p[0] - M.lp[0], s.p[1] - M.lp[1], s.p[2] - M.lp[2]) > 15);
  M.ls = s;
  M.lp = [s.p[0], s.p[1], s.p[2]];
  const crash = M.crash;
  M.crash = false;
  if (crash || tele) M.hold = 1.2;
  const paused = !!G.paused,
    intro = !!G.intro,
    parked = paused || intro || M.hold > 0;
  M.hold = Math.max(0, M.hold - dt);
  const cap = (v) => clamp(v, -3, 3),
    surge = cap(fb[0] / G0),
    sway = cap(fb[1] / G0),
    heave = cap(-fb[2] / G0);
  // 2-DOF blend, soft-limited: lean back under acceleration and forward under braking, bank with the craft
  const pT = parked ? 0 : M.cfg.pitch * msat((0.85 * surge) / 0.45 + (0.55 * (s.theta / D2R)) / 30),
    rT = parked ? 0 : M.cfg.roll * msat((0.9 * (s.phi / D2R)) / 40 - (0.6 * sway) / 0.35);
  // rate limit: 2.5 full-scale per second normally, a gentle 0.8 when easing to park
  const rl = (parked ? 0.8 : 2.5) * dt;
  M.pc += clamp(pT - M.pc, -rl, rl);
  M.rc += clamp(rT - M.rc, -rl, rl);
  // yaw: only with the screen on the rig (or a headset). The seat turns 180 degrees either way at most, so it never
  // follows the heading all the way round: it turns with the craft and leaks back to centre (8 s), soft-limited to 170
  // degrees, so it goes through a turn with you and unwinds on the straight. With the screen fixed in front the seat is
  // 2-axis, pitch and roll only: yaw stays at centre. Always 120 deg/s at most.
  let dpsi = M.psiL == null || tele ? 0 : (s.psi - M.psiL) / D2R; // the heading's change since the last packet
  dpsi -= 360 * Math.round(dpsi / 360);
  M.psiL = s.psi;
  let want = 0;
  if (M.cfg.yaw && M.cfg.screen !== 'fixed') {
    if (paused) dpsi = 0; // stays where it is
    else if (parked || tele) M.yw -= (M.yw * dt) / 1.5; // the opening, a crash, a reset: back to centre
    else M.yw += dpsi - (M.yw * dt) / 8;
    want = 170 * Math.tanh(M.yw / 170);
  } else M.yw = 0;
  M.yd += clamp(want - M.yd, -120 * dt, 120 * dt);
  M.yd = clamp(M.yd, -180, 180);
  const yw = M.yd;
  if (!M.ok || !M.ws || M.ws.readyState !== 1) return;
  const v = new DataView(M.buf);
  let o = 0;
  const f32 = (x) => {
    v.setFloat32(o, Number.isFinite(x) ? x : 0, true);
    o += 4;
  };
  v.setUint8(0, 88);
  v.setUint8(1, 49);
  v.setUint8(2, 77);
  v.setUint8(3, 51);
  v.setUint32(4, M.seq++ >>> 0, true);
  o = 8;
  f32(s.t || 0);
  const flags =
    (parked ? 2 : 1) |
    (paused ? 4 : 0) |
    (intro ? 8 : 0) |
    (crash ? 16 : 0) |
    (tele ? 32 : 0) |
    (s.onGround ? 64 : 0) |
    (G.mode === 'demo' ? 128 : 0);
  v.setUint16(12, flags, true);
  v.setUint16(14, 2, true);
  o = 16;
  f32(M.pc);
  f32(M.rc);
  f32(s.theta / D2R);
  f32(s.phi / D2R);
  f32((((s.psi / D2R) % 360) + 360) % 360);
  f32(surge);
  f32(sway);
  f32(heave);
  f32(s.w[0] / D2R);
  f32(s.w[1] / D2R);
  f32(s.w[2] / D2R);
  f32(s.V || 0);
  f32(yw / 180);
  f32(M.yd);
  try {
    if (M.ws.bufferedAmount < 8192) M.ws.send(M.buf.slice(0));
  } catch (e) {}
}

/* The cockpit view with the screen fixed in front of the seat. The seat leans and the screen does not, so to the rider
   the picture seems to lean the other way by the seat's own angle, on top of what it already shows. The view is turned
   back by that angle (roll about the line of sight, then pitch), so the horizon sits where the rider expects it. The
   angle is the command times the seat's travel: how far the seat leans at full command, set on the panel (15 degrees of
   pitch and of roll unless changed). With the screen on the rig the picture
   moves with the rider and nothing is needed. Returns [roll, pitch] in radians for the camera, or null. */
function motionView() {
  const M = MOTION;
  if (!M.on || M.cfg.screen !== 'fixed' || XR()) return null;
  return [M.rc * M.cfg.tr * D2R, -M.pc * M.cfg.tp * D2R];
}
/* ---------- the Motion seat panel ----------
   The menu's Motion seat button opens it (the sim carries on behind): the seat on or off, how strongly it pitches and
   rolls, yaw on or off, where the screen is (on the rig or a headset, so the seat can turn a long way; or fixed
   in front, where the seat is 2-axis and the cockpit view allows for its lean), the helper's port, and a live picture of what the seat is being told:
   a horizon that tilts with pitch and roll, a compass needle for yaw, and the three commands as bars. The settings
   are remembered in this browser. Level seat parks pitch and roll for a moment, as a reset does. */
const MP = { el: null, cv: null, t: 0 };
function motionSave() {
  const M = MOTION;
  try {
    localStorage.setItem('x1motion', JSON.stringify(Object.assign({ on: M.on, port: M.port }, M.cfg)));
  } catch (e) {}
}
function motionSet(on) {
  const M = MOTION;
  if (on === M.on) return;
  M.on = on;
  M.retry = 0;
  M.last = 0;
  if (!on) {
    try {
      if (M.ws) M.ws.close(); // the helper sees the sim go and parks the seat
    } catch (e) {}
    M.ws = null;
    M.ok = false;
    M.pc = M.rc = 0;
    if (M.chip) M.chip.hidden = true;
  } else if (M.chip) M.chip.hidden = false;
  motionSave();
  motionPanelSync();
}
function motionPanelSync() {
  if (!MP.el) return;
  const M = MOTION,
    c = M.cfg;
  for (const b of MP.el.querySelectorAll('button[data-k]')) {
    const k = b.dataset.k,
      v = b.dataset.v,
      cur = k === 'on' ? String(M.on) : String(c[k]);
    b.classList.toggle('on', v === cur);
  }
  for (const b of MP.el.querySelectorAll('button[data-k="yaw"]')) b.disabled = c.screen === 'fixed'; // 2-axis there
  MP.el.querySelector('#mpPort').value = M.port;
  MP.el.querySelector('#mpTravel').hidden = c.screen !== 'fixed'; // the view only needs the travel there
  MP.el.querySelector('#mpTp').value = c.tp;
  MP.el.querySelector('#mpTr').value = c.tr;
  MP.el.querySelector('#mpYawNote').textContent =
    c.screen === 'fixed'
      ? '2-axis: pitch and roll only, so the seat keeps facing the screen. The cockpit view allows for the seat’s lean: set Seat travel to how far yours leans at full command.'
      : !c.yaw
        ? 'Yaw is off: the seat stays facing forward.'
        : 'The seat turns with you, up to 170° either way, and unwinds on the straights. It never goes past ±180°.';
}
function motionPanel(on) {
  if (!MP.el) {
    const row = (lab, k, opts) =>
      `<div class="mpRow"><span class="lab">${lab}</span><div class="mpOpt">` +
      opts.map(([v, t]) => `<button data-k="${k}" data-v="${v}">${t}</button>`).join('') +
      '</div></div>';
    const pct = [0.25, 0.5, 0.75, 1].map((v) => [v, v * 100 + '%']);
    const el = document.createElement('div');
    el.id = 'mp';
    el.hidden = true;
    el.innerHTML =
      '<div id="mpIn"><div id="mpTop"><div><span class="lab">3-DOF: pitch, roll, yaw</span><h2>Motion seat</h2></div><button class="pri" id="mpX">Back</button></div>' +
      '<div id="mpCols"><div id="mpSet">' +
      row('Motion seat', 'on', [['false', 'Off'], ['true', 'On']]) +
      row('Pitch intensity', 'pitch', pct) +
      row('Roll intensity', 'roll', pct) +
      row('Yaw', 'yaw', [['false', 'Off'], ['true', 'On']]) +
      row('Your screen is', 'screen', [['rig', 'On the rig'], ['fixed', 'Fixed in front']]) +
      '<div class="mpRow" id="mpTravel"><span class="lab">Seat travel</span><div class="mpOpt mpTv">' +
      '<label>Pitch \u00b1<input id="mpTp" inputmode="decimal" maxlength="4" autocomplete="off">\u00b0</label>' +
      '<label>Roll \u00b1<input id="mpTr" inputmode="decimal" maxlength="4" autocomplete="off">\u00b0</label></div></div>' +
      '<div id="mpYawNote" class="mpNote"></div>' +
      '<div class="mpRow"><span class="lab">Helper port</span><div class="mpOpt"><input id="mpPort" inputmode="numeric" maxlength="5" autocomplete="off"></div></div>' +
      '</div><div id="mpLive"><canvas id="mpCv" width="520" height="300"></canvas><div id="mpStat"></div><button id="mpLevel">Level seat</button></div></div>' +
      '<div class="mpNote">Run the helper first: <b>python3 x1_motion_link.py --udp &lt;rig address&gt;:4123</b>. A headset counts as a screen on the rig. ' +
      'The seat levels when paused, after a crash or reset, and if this page stops. Keep the rig’s e-stop within reach.</div></div>';
    document.body.appendChild(el);
    MP.el = el;
    MP.cv = el.querySelector('#mpCv');
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) {
        if (e.target === el) motionPanel(false);
        return;
      }
      const k = b.dataset.k,
        v = b.dataset.v;
      if (b.id === 'mpX') return motionPanel(false);
      if (b.id === 'mpLevel') MOTION.hold = 1.2;
      else if (k === 'on') motionSet(v === 'true');
      else if (k === 'yaw') MOTION.cfg.yaw = v === 'true';
      else if (k === 'screen') MOTION.cfg.screen = v;
      else if (k) MOTION.cfg[k] = +v;
      motionSave();
      motionPanelSync();
      b.blur();
    });
    // the seat's travel: how far it leans at full command, 1 to 45 degrees
    for (const [id, k] of [['#mpTp', 'tp'], ['#mpTr', 'tr']])
      el.querySelector(id).addEventListener('change', (e) => {
        const v = parseFloat(e.target.value);
        if (v >= 1 && v <= 45) MOTION.cfg[k] = Math.round(v * 10) / 10;
        motionSave();
        motionPanelSync();
      });
    el.querySelector('#mpPort').addEventListener('change', (e) => {
      const p = parseInt(e.target.value, 10),
        M = MOTION;
      if (p > 0 && p < 65536 && p !== M.port) {
        M.port = p;
        try {
          if (M.ws) M.ws.close(); // link again on the new port
        } catch (er) {}
        M.ws = null;
        M.ok = false;
        M.retry = 0;
        motionSave();
      }
      motionPanelSync();
    });
  }
  MP.el.hidden = !on;
  if (on) motionPanelSync();
}
// the live picture, about 30 times a second while the panel is open
function motionPanelDraw(now) {
  if (!MP.el || MP.el.hidden || now - MP.t < 33) return;
  MP.t = now;
  const M = MOTION,
    g = MP.cv.getContext('2d'),
    W = 520,
    H = 300,
    live = M.on,
    pc = live ? M.pc : 0,
    rc = live ? M.rc : 0,
    yd = live ? M.yd : 0;
  g.clearRect(0, 0, W, H);
  g.font = '600 13px "Barlow Condensed","Arial Narrow",sans-serif';
  g.textBaseline = 'middle';
  // the horizon as the rider sees it: nose up drops it, right side down tips it left
  const cx = 105,
    cy = 105,
    R = 88;
  g.save();
  g.beginPath();
  g.arc(cx, cy, R, 0, 7);
  g.clip();
  g.fillStyle = '#12314a';
  g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  g.translate(cx, cy);
  g.rotate(-rc * 0.42);
  g.fillStyle = '#3a2a1c';
  g.fillRect(-2 * R, pc * R * 0.55, 4 * R, 2 * R);
  g.strokeStyle = '#f4f1ec';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-2 * R, pc * R * 0.55);
  g.lineTo(2 * R, pc * R * 0.55);
  g.stroke();
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx, cy, R, 0, 7);
  g.stroke();
  g.strokeStyle = '#e8690f';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(cx - 44, cy);
  g.lineTo(cx - 14, cy);
  g.lineTo(cx, cy + 10);
  g.lineTo(cx + 14, cy);
  g.lineTo(cx + 44, cy);
  g.stroke();
  // yaw from above: the seat's nose on a compass, forward (the screen, or the pad's heading) at the top
  const yx = 305,
    yy = 105;
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(yx, yy, R, 0, 7);
  g.stroke();
  for (let a = 0; a < 12; a++) {
    const q = (a * Math.PI) / 6,
      r0 = a % 3 ? R - 7 : R - 14;
    g.beginPath();
    g.moveTo(yx + Math.sin(q) * r0, yy - Math.cos(q) * r0);
    g.lineTo(yx + Math.sin(q) * R, yy - Math.cos(q) * R);
    g.stroke();
  }
  g.save();
  g.translate(yx, yy);
  g.rotate(yd * D2R);
  g.fillStyle = '#e8690f';
  g.beginPath();
  g.moveTo(0, -R + 16);
  g.lineTo(17, 26);
  g.lineTo(0, 15);
  g.lineTo(-17, 26);
  g.closePath();
  g.fill();
  g.restore();
  g.fillStyle = '#aab0b8';
  g.textAlign = 'center';
  g.fillText('PITCH + ROLL', cx, 212);
  g.fillText('YAW', yx, 212);
  // the three commands
  const bars = [
    ['PITCH', pc, (pc >= 0 ? '+' : '') + pc.toFixed(2)],
    ['ROLL', rc, (rc >= 0 ? '+' : '') + rc.toFixed(2)],
    ['YAW', yd / 180, (yd >= 0 ? '+' : '') + yd.toFixed(0) + '°'],
  ];
  bars.forEach(([lab, v, txt], i) => {
    const x = 412,
      w = 96,
      y = 30 + i * 62;
    g.textAlign = 'left';
    g.fillStyle = '#aab0b8';
    g.fillText(lab, x, y);
    g.textAlign = 'right';
    g.fillStyle = '#f4f1ec';
    g.fillText(txt, x + w, y);
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.fillRect(x, y + 14, w, 10);
    g.fillStyle = '#e8690f';
    const k = clamp(v, -1, 1) * (w / 2);
    g.fillRect(x + w / 2 + Math.min(0, k), y + 14, Math.abs(k), 10);
    g.fillStyle = '#f4f1ec';
    g.fillRect(x + w / 2 - 1, y + 11, 2, 16);
  });
  const parked = !!G.paused || !!G.intro || M.hold > 0,
    st = !M.on
      ? 'Off. Switch it on to link to the helper.'
      : !M.ok
        ? 'Waiting for the helper on port ' + M.port + ' …'
        : parked
          ? 'Linked. Seat parked (level).'
          : 'Linked. Seat live.';
  const se = MP.el.querySelector('#mpStat');
  if (se.textContent !== st) se.textContent = st;
  se.className = M.on && M.ok ? 'ok' : '';
}
$('bMotion').onclick = (e) => {
  motionPanel(true);
  e.target.blur();
};
