/* ---------- VR menu ----------
   Always up in the headset: a panel just below the HUD, tilted up toward you like a dash display. Flying carries on
   with it there. Point at it with the right controller (a laser shows while you do) and the trigger or A selects;
   pointing anywhere else, the trigger and A do what they always do. The lower left button pauses and resumes, as do Y
   and the menu button (three lines) on the left controller; nothing else pauses. Exit VR is beside it. */
const VM = {
  open: false,
  hover: -1,
  dirty: true,
  t: 0,
  btn: [],
  ray: new THREE.Raycaster(),
  hp: new THREE.Vector3(),
  q: new THREE.Quaternion(),
};
const MW = 1024,
  MH = 760,
  mc = document.createElement('canvas');
mc.width = MW;
mc.height = MH;
const vmg = mc.getContext('2d'),
  mTex = new THREE.CanvasTexture(mc);
mTex.encoding = THREE.sRGBEncoding;
mTex.anisotropy = 8;
const VMW = 0.9; // metres wide
const vMenu = new THREE.Mesh(new THREE.PlaneGeometry(VMW, (VMW * MH) / MW), vMat(mTex));
vMenu.renderOrder = 1004;
vMenu.visible = false;
// just below the HUD glass, tilted further up toward the eyes
vMenu.position.set(0, -0.88, -0.78);
vMenu.rotation.x = -0.75;
rig.add(vMenu);
// right-hand laser and the dot where it lands
const vCtl = renderer.xr.getController(0),
  vCtl2 = renderer.xr.getController(1);
rig.add(vCtl, vCtl2);
for (const c of [vCtl, vCtl2])
  c.addEventListener('connected', (e) => {
    c.userData.hand = e.data && e.data.handedness;
  });
const vLaser = new THREE.Line(
  new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]),
  new THREE.LineBasicMaterial({
    color: 0xe8690f,
    transparent: true,
    opacity: 0.9,
    depthTest: false,
    toneMapped: false,
  }),
);
vLaser.renderOrder = 1005;
vLaser.visible = false;
const vDot = new THREE.Mesh(new THREE.CircleGeometry(0.008, 16), xrMat(0xffffff));
vDot.renderOrder = 1006;
vDot.visible = false;
vMenu.add(vDot);
const rightCtl = () => (vCtl.userData.hand === 'right' ? vCtl : vCtl2.userData.hand === 'right' ? vCtl2 : null);
// the buttons: label, state (lit when on), available, action
const VMB = () => {
  const demo = G.mode === 'demo',
    b = [];
  const row = (y, h, items) => {
    const gap = 14,
      w = (MW - 80 - gap * (items.length - 1)) / items.length;
    items.forEach((it, i) => b.push(Object.assign({ x: 40 + i * (w + gap), y, w, h }, it)));
  };
  row(96, 74, [
    {
      l: 'Fly it',
      on: () => !demo,
      a: () => {
        reset('player');
      },
    },
    {
      l: 'Watch SI',
      on: () => demo,
      a: () => {
        reset('demo');
      },
    },
  ]);
  row(
    218,
    64,
    [0, 1, 2, 3, 4, 5].map((v) => ({
      l: ['Chase', 'Cockpit', 'Bird', 'Ship', 'TV', 'Pool deck'][v],
      on: () => G.view === v,
      ok: () => viewOK(v),
      a: () => setView(v),
    })),
  );
  row(328, 64, [
    {
      l: 'Back to pad',
      a: () => {
        reset(demo ? 'demo' : 'player');
      },
    },
    {
      l: G.foldT > 0 ? 'Unfold' : 'Fold',
      ok: () => !demo && foldAtRest(),
      a: () => {
        toggleFold();
      },
    },
    {
      l: demo ? 'Take over' : 'Hand to SI',
      ok: () => !G.land,
      a: () => {
        handover();
      },
    },
    {
      l: 'Land',
      ok: () => !demo && !G.land,
      a: () => {
        land();
      },
    },
  ]);
  row(438, 64, [
    { l: 'Max detail', on: () => SHIP.on, a: shipsT },
    { l: 'Twilight', on: () => TWI.on, a: () => twiT() },
    { l: LIV.list[LIV.i].name, on: () => LIV.i > 0, a: liveryNext },
    { l: 'Path', on: () => G.showPath, a: togglePath },
    { l: 'Sound', on: () => !muted, a: mute },
    { l: 'Alt hold', on: () => G.altHold, ok: () => !demo, a: toggleAlt },
    { l: 'Motion seat', on: () => MOTION.on, a: () => motionSet(!MOTION.on) },
  ]);
  {
    const it = F9_ON
      ? [
          {
            l: F9.cd != null ? 'Countdown T-' + Math.ceil(F9.cd) : 'Launch ' + LV.name,
            on: () => F9.cd != null,
            ok: () => F9.ready && demo && f9CountOK(),
            a: () => {
              f9Count();
            },
          },
        ]
      : [];
    if (G.view === 3)
      it.push(
        { l: VRS.auto ? 'Ship view: auto' : 'Ship view: manual', on: () => VRS.auto, a: vrAutoT },
        {
          l: 'Range finder',
          on: () => VRS.range,
          a: () => {
            VRS.range = !VRS.range;
          },
        },
      );
    if (it.length) row(526, 58, it);
  }
  row(MH - 150, 70, [
    { l: G.paused ? 'Resume' : 'Pause', pri: 1, a: vmPause },
    {
      l: 'Exit VR',
      ex: 1,
      a: () => {
        const s = renderer.xr.getSession();
        if (s) s.end();
      },
    },
  ]);
  return b;
};
function vmDraw() {
  const c = vmg;
  c.clearRect(0, 0, MW, MH);
  rr(c, 4, 4, MW - 8, MH - 8, 28);
  c.fillStyle = 'rgba(8,12,18,.9)';
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,.25)';
  c.lineWidth = 2;
  c.stroke();
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillStyle = '#e8690f';
  c.font = 'italic 700 40px "Barlow Condensed",sans-serif';
  c.fillText('X1 RACING', 40, 50);
  const tw = c.measureText('X1 RACING').width;
  c.fillStyle = '#f4f1ec';
  c.font = '600 40px "Barlow Condensed",sans-serif';
  c.fillText('SKYRACER MENU', 40 + tw + 16, 50);
  c.font = '600 22px "Barlow Condensed",sans-serif';
  c.fillStyle = '#8f97a1';
  c.textAlign = 'right';
  c.fillText(G.paused ? 'PAUSED' : G.mode === 'demo' ? 'SI PILOT' : 'YOU ARE FLYING', MW - 40, 50);
  c.textAlign = 'left';
  c.fillText('VIEW', 40, 200);
  c.fillText('MACHINE', 40, 310);
  c.fillText('SETTINGS', 40, 420);
  VM.btn = VMB();
  VM.btn.forEach((b, i) => {
    const ok = !b.ok || b.ok(),
      on = ok && b.on && b.on(),
      hv = i === VM.hover && ok;
    rr(c, b.x, b.y, b.w, b.h, 12);
    c.fillStyle = b.ex
      ? hv
        ? '#ff5a4f'
        : '#c8372d'
      : b.pri
        ? hv
          ? '#ff8a3d'
          : '#e8690f'
        : on
          ? hv
            ? '#ffffff'
            : '#e9e6e0'
          : hv
            ? 'rgba(255,255,255,.28)'
            : 'rgba(255,255,255,.1)';
    c.fill();
    if (hv) {
      c.strokeStyle = '#e8690f';
      c.lineWidth = 4;
      c.stroke();
    }
    c.fillStyle = !ok ? 'rgba(255,255,255,.28)' : b.ex ? '#ffffff' : b.pri ? '#10141a' : on ? '#10141a' : '#f4f1ec';
    let fs = b.h > 66 ? 34 : 28;
    c.font = '700 ' + fs + 'px "Barlow Condensed",sans-serif';
    while (fs > 16 && c.measureText(b.l.toUpperCase()).width > b.w - 20) {
      fs -= 2;
      c.font = '700 ' + fs + 'px "Barlow Condensed",sans-serif';
    }
    c.textAlign = 'center';
    c.fillText(b.l.toUpperCase(), b.x + b.w / 2, b.y + b.h / 2 + 1);
  });
  c.textAlign = 'left';
  c.font = '500 21px "Barlow Condensed",sans-serif';
  c.fillStyle = '#aab0b8';
  c.fillText(
    'LEFT   stick yaw / climb · trigger boost · grip land · X alt hold · Y or menu button pause · click fold',
    40,
    MH - 50,
  );
  c.fillText(
    'RIGHT  stick bank / speed · trigger boost · grip hand over · A take off · B next view · click path',
    40,
    MH - 24,
  );
  mTex.needsUpdate = true;
  VM.dirty = false;
}
// shown for the whole VR session (17_vr.js: on entering, off on leaving)
function vmT(on) {
  VM.open = on;
  vMenu.visible = on;
  vLaser.visible = false;
  vDot.visible = false;
  VM.hover = -1;
  if (on) vmDraw();
}
function vmPause() {
  G.paused = !G.paused;
  VM.dirty = true;
}
// each frame in the headset: aim, hover, select. Returns true while the right hand points at the panel: its trigger
// and A then belong to the menu, not to flying
function vmInput(L, R, bt, ed) {
  const rc = rightCtl();
  let hit = -1,
    on = false;
  if (rc) {
    rc.updateMatrixWorld(true);
    const o = new THREE.Vector3().setFromMatrixPosition(rc.matrixWorld),
      d = new THREE.Vector3(0, 0, -1).transformDirection(rc.matrixWorld);
    VM.ray.set(o, d);
    vMenu.updateMatrixWorld(true);
    const h = VM.ray.intersectObject(vMenu, false)[0];
    if (!vLaser.parent) rc.add(vLaser);
    on = !!(h && h.uv);
    vLaser.visible = vDot.visible = on;
    if (on) {
      vLaser.scale.z = h.distance / rc.matrixWorld.getMaxScaleOnAxis();
      const x = h.uv.x * MW,
        y = (1 - h.uv.y) * MH;
      vDot.position.set((h.uv.x - 0.5) * VMW, ((h.uv.y - 0.5) * VMW * MH) / MW, 0.002);
      hit = VM.btn.findIndex((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    }
  } else vLaser.visible = vDot.visible = false;
  if (hit !== VM.hover) {
    VM.hover = hit;
    VM.dirty = true;
  }
  if (on) {
    const pick = () => {
      const b = VM.btn[VM.hover];
      if (b && (!b.ok || b.ok())) {
        b.a();
        VM.dirty = true;
      }
    };
    ed(R, 'R', 0, pick);
    ed(R, 'R', 4, pick);
  }
  const now = performance.now();
  if (VM.dirty || now - VM.t > 300) {
    VM.t = now;
    vmDraw();
  }
  return on;
}
