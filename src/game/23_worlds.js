/* ---------- choose your world ----------
   "Press any key" on the opening sequence opens this menu over it, the opening still playing behind: CHOOSE YOUR WORLD and a
   View-Master style reel floating in the air and turning, a slide of each world in its windows. The reel turns to bring
   the chosen slide to the top, where it lifts out towards you; the reel also turns on its own until you touch it.
     Starbase    Starship, the tower and the chopstick catches   (src/worlds/starbase/)
     Kennedy     Falcon 9 on the pad                             (src/worlds/kennedy/)
     HAPPYPLACE  the night race over Martiansville Lagoon        (src/worlds/happyplace/)
   Every world is in this page (tools/build.py); the one running is the one in the address (#starbase ...). Picking it
   starts the sim as before; picking another switches to it: the address changes and the page reloads into that world,
   whose opening then starts the sim on the first key without showing the reel again. Keys: left and right (or A and D)
   turn the reel, Enter or Space picks, Escape goes back. A controller: left and right on the D-pad or stick, A picks,
   B back. Touch or mouse: tap a slide to turn to it, tap it again (or Go) to pick, swipe across the reel to turn it. */
const WORLD = '@@WORLD@@',
  WORLDS = JSON.parse(document.getElementById('worldsData').textContent);
const WM = { open: false, i: 0, ang: 0, v: 0, tgt: 0, auto: true, autoT: 0, t: 0, raf: 0, pad: null, swipe: null };
const wmCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wmEl = document.createElement('div');
wmEl.id = 'worlds';
wmEl.hidden = true;
{
  const N = WORLDS.length || 1,
    rim = ('X1 RACING · SKYRACER · CHOOSE YOUR WORLD · ' + N + ' WORLDS · ').repeat(2);
  wmEl.innerHTML =
    '<div class="wmHd"><span class="lab">X1 SkyRacer</span><h2>Choose your world</h2></div>' +
    '<div class="wmStage"><div class="wmFloat"><div class="wmReel">' +
    '<svg class="wmRim" viewBox="0 0 200 200" aria-hidden="true"><defs><path id="wmRimP" d="M100,100 m-91,0 a91,91 0 1,1 182,0 a91,91 0 1,1 -182,0"/></defs>' +
    '<text><textPath href="#wmRimP" textLength="565">' + rim + '</textPath></text></svg>' +
    WORLDS.map(
      (w, k) =>
        `<div class="wmSl" data-k="${k}" style="--a:${(k * 360) / N}deg"><div class="wmWin"><img alt="${w.name}" src="data:image/jpeg;base64,${w.img}"></div><div class="wmCap">${w.name}</div></div>`,
    ).join('') +
    WORLDS.map((w, k) => `<i class="wmNotch" style="--a:${((k + 0.5) * 360) / N}deg"></i>`).join('') +
    '<div class="wmHub"><img alt="X1 Racing"></div></div></div></div>' +
    '<div class="wmSide"><div class="wmFt"><button class="wmArr" data-d="-1" aria-label="Turn the reel left">‹</button>' +
    '<div class="wmInfo"><b></b><span></span></div>' +
    '<button class="wmArr" data-d="1" aria-label="Turn the reel right">›</button></div>' +
    '<a class="wmGo" rel="noopener">Go</a><div class="wmHint"></div></div>';
  wmEl.querySelector('.wmHub img').src = X1LOGO;
  $('intro').appendChild(wmEl);
}
const wmQ = (s) => wmEl.querySelector(s),
  wmSl = [...wmEl.querySelectorAll('.wmSl')],
  wmGo = wmQ('.wmGo');
wmQ('.wmHint').textContent = matchMedia('(pointer:coarse)').matches
  ? 'Swipe the reel or tap a slide'
  : '← → turn the reel · Enter to go · Esc back';
function worldsFocus(i, user) {
  const N = WORLDS.length;
  i = ((i % N) + N) % N;
  // turn the short way round to the new slide, the angle kept running so the reel never spins back
  let d = (i - WM.i) % N;
  if (d > N / 2) d -= N;
  if (d < -N / 2) d += N;
  WM.tgt -= (d * 360) / N;
  WM.i = i;
  if (user) WM.auto = false;
  WM.autoT = 0;
  const w = WORLDS[i],
    here = w.id === WORLD;
  wmSl.forEach((s, k) => s.classList.toggle('on', k === i));
  wmQ('.wmInfo b').textContent = w.name;
  wmQ('.wmInfo span').textContent = w.sub;
  wmGo.textContent = here ? 'Race here' : 'Go to ' + w.name;
  wmGo.href = '#' + w.id;
  wmGo.classList.toggle('here', here);
}
function worldsOpen() {
  if (WM.open) return;
  let picked = false; // just switched here from the reel: straight into the sim this once
  try {
    picked = sessionStorage.getItem('x1picked') === WORLD;
    sessionStorage.removeItem('x1picked');
  } catch (e) {}
  if (XR() || picked || !WORLDS.some((w) => w.id === WORLD)) return introStart();
  WM.open = true;
  WM.auto = true;
  WM.pad = null;
  const k = Math.max(0, WORLDS.findIndex((w) => w.id === WORLD));
  WM.i = k;
  WM.ang = WM.tgt = (-k * 360) / WORLDS.length;
  WM.v = 0;
  worldsFocus(k);
  wmEl.hidden = false;
  $('intro').classList.add('wm');
  cancelAnimationFrame(WM.raf);
  let last = performance.now();
  const step = (now) => {
    if (!WM.open) return;
    worldsTick(Math.min(0.05, (now - last) / 1000));
    last = now;
    WM.raf = requestAnimationFrame(step);
  };
  WM.raf = requestAnimationFrame(step);
}
function worldsClose() {
  WM.open = false;
  cancelAnimationFrame(WM.raf);
  wmEl.hidden = true;
  $('intro').classList.remove('wm');
}
function worldsGo(i = WM.i) {
  if (!WM.open) return;
  if (i !== WM.i) return worldsFocus(i, true);
  if (WORLDS[i].id === WORLD) {
    worldsClose();
    introStart();
  } else worldsSwitch(WORLDS[i].id);
}
// to another world: the page holds them all, so the address names the new one and the page reloads into it
function worldsSwitch(id) {
  try {
    sessionStorage.setItem('x1world', id);
    sessionStorage.setItem('x1picked', id);
  } catch (e) {}
  wmQ('.wmInfo span').textContent = 'Loading ' + WORLDS.find((w) => w.id === id).name + '\u2026';
  location.hash = id; // the boot script reloads on the change
  setTimeout(() => location.reload(), 300); // in case the change is not seen
}
// the reel: a sprung turn to the chosen slide, a slow bob and sway, and a turn on its own every few seconds until touched
function worldsTick(dt) {
  if (!G.intro) return worldsClose(); // the sim was started some other way
  WM.t += dt;
  if (WM.auto && (WM.autoT += dt) > 3.4) worldsFocus(WM.i + 1);
  if (wmCalm) WM.ang = WM.tgt;
  else {
    const k = 38,
      c = 2 * 0.62 * Math.sqrt(k);
    WM.v += (k * (WM.tgt - WM.ang) - c * WM.v) * dt;
    WM.ang += WM.v * dt;
  }
  const t = wmCalm ? 0 : WM.t;
  wmQ('.wmFloat').style.transform =
    `translateY(${(Math.sin(t * 0.9) * 1.4).toFixed(2)}%) rotateX(${(16 + Math.sin(t * 0.6) * 3).toFixed(2)}deg) rotateY(${(Math.sin(t * 0.43) * 7).toFixed(2)}deg)`;
  wmQ('.wmReel').style.transform = `rotate(${WM.ang.toFixed(2)}deg)`;
  wmQ('.wmHub').style.transform = `rotate(${(-WM.ang).toFixed(2)}deg)`; // the X1 mark stays upright
}
// keys while the opening plays: the first opens the menu, then they drive it (called from the opening's key handler)
function worldsKey(e) {
  if (!WM.open) {
    if (!e.repeat) worldsOpen();
    return;
  }
  const k = e.code;
  if (k === 'ArrowLeft' || k === 'KeyA') worldsFocus(WM.i - 1, true);
  else if (k === 'ArrowRight' || k === 'KeyD') worldsFocus(WM.i + 1, true);
  else if ((k === 'Enter' || k === 'Space' || k === 'NumpadEnter') && !e.repeat) worldsGo();
  else if (k === 'Escape') worldsClose();
}
// a controller, read each frame while the opening plays: a press of left or right turns, A picks and B goes back on
// release, so the press that opened the menu is not also read as a pick
function worldsPad() {
  let p = null;
  try {
    for (const q of navigator.getGamepads ? navigator.getGamepads() : []) if (q && q.connected) p = p || q;
  } catch (e) {}
  if (!p) return;
  const b = (n) => !!(p.buttons[n] && p.buttons[n].pressed),
    s = { l: b(14) || p.axes[0] < -0.55, r: b(15) || p.axes[0] > 0.55, a: b(0), b: b(1) },
    o = WM.pad;
  WM.pad = s;
  if (!o) return; // the first frame only learns what is held
  if (s.l && !o.l) worldsFocus(WM.i - 1, true);
  if (s.r && !o.r) worldsFocus(WM.i + 1, true);
  if (o.a && !s.a) worldsGo();
  if (o.b && !s.b) worldsClose();
}
// touch and mouse: everything inside the menu stays inside it (the opening's tap-to-start does not see it)
wmEl.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  WM.swipe = { x: e.clientX, y: e.clientY, id: e.pointerId };
});
wmEl.addEventListener('pointerup', (e) => {
  e.stopPropagation();
  const s = WM.swipe;
  WM.swipe = null;
  if (!s || s.id !== e.pointerId) return;
  const dx = e.clientX - s.x;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - s.y) && e.target.closest('.wmStage')) {
    worldsFocus(WM.i + (dx < 0 ? 1 : -1), true);
    return;
  }
  const sl = e.target.closest('.wmSl'),
    ar = e.target.closest('.wmArr');
  if (sl) worldsGo(+sl.dataset.k);
  else if (ar) worldsFocus(WM.i + +ar.dataset.d, true);
});
wmGo.addEventListener('click', (e) => {
  e.stopPropagation();
  e.preventDefault();
  worldsGo();
});
let wmWheel = 0;
wmEl.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const now = performance.now();
    if (now - wmWheel < 350 || Math.abs(e.deltaY) + Math.abs(e.deltaX) < 4) return;
    wmWheel = now;
    worldsFocus(WM.i + ((e.deltaY || e.deltaX) > 0 ? 1 : -1), true);
  },
  { passive: false },
);
