// Browser checks for the built pages. Each check opens a page, does something and asserts on what the sim reports,
// and saves a screenshot to tests/browser/out/ for a look.
//
//   npm i playwright        (once; any recent version)
//   python3 tools/build.py
//   node tests/browser/run.js            all checks
//   node tests/browser/run.js dash intro only the named ones
//
// The ship checks are skipped when dist/X1_SkyRacer_Ships.bin is absent (it is licensed and not in git).
const dgram = require('dgram');
const path = require('path');
const { spawn } = require('child_process');
const H = require('./harness');

// X1 SkyRacer Flying Car Race Sim: one page, the world named in the address. The race checks fly Kennedy (the course over the water)
const SIM = 'X1_SkyRacer_Sim_standalone.html';
const GP = SIM + '#kennedy';
const F9 = SIM + '#kennedy';
const SSP = SIM + '#starbase';
const HP = SIM + '#happyplace';
const results = [];
function ok(cond, what, detail) {
  results.push({ ok: !!cond, what, detail });
  console.log((cond ? '  ok    ' : '  FAIL  ') + what + (detail !== undefined ? '  [' + detail + ']' : ''));
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;

const checks = {
  // Both pages start, show the opening sequence, and differ only in the Falcon 9 switch
  async boot(b) {
    for (const [file, world, f9] of [
      [SIM, 'starbase', true], // no world in the address: the first on the reel
      [F9, 'kennedy', true],
      [HP, 'happyplace', false],
    ]) {
      const { page, errors, ctx } = await H.open(b, file);
      await page.waitForTimeout(1500);
      const r = await page.evaluate(() => ({
        intro: !!__x1.G.intro,
        world: window.X1WORLD,
        hash: location.hash,
        f9: document.body.classList.contains('f9'),
        title: document.title,
        credit: getComputedStyle(document.querySelector('.f9only')).display,
      }));
      ok(errors.length === 0, file + ' loads without errors', errors.join(' | ') || undefined);
      ok(r.world === world && r.hash === '#' + world, file + ' runs ' + world, r.world + ' ' + r.hash);
      ok(r.intro && r.title === 'X1 SkyRacer Flying Car Race Sim', file + ' opens on the intro', r.title);
      ok(r.f9 === f9, file + (f9 ? ' has a' : ' has no') + ' launch site');
      ok((r.credit !== 'none') === f9, file + ' launch-site help rows ' + (f9 ? 'shown' : 'hidden'));
      await ctx.close();
    }
  },


  // The SI flies clean laps at the usual pace
  async lap(b) {
    const { page, errors, ctx } = await H.open(b, GP);
    await H.startSI(page);
    const r = await page.evaluate(() => {
      const x = __x1;
      x.G.paused = true;
      x.reset('demo');
      let laps = [],
        t0 = null,
        prev = null,
        t = 0;
      const DT = 1 / 200;
      for (let i = 0; i < 200 * 260 && laps.length < 3; i++) {
        x.simStep();
        t += DT;
        const e = x.G.s.p[1],
          n = x.G.s.p[0];
        if (prev !== null && prev < 0 && e >= 0 && n > 40 && n < 220) {
          if (t0 !== null) laps.push(+(t - t0).toFixed(2));
          t0 = t;
        }
        prev = e;
        if (x.G.s.crash) return { crash: x.G.s.crash, laps };
      }
      return { laps };
    });
    ok(!r.crash, 'SI flies without a crash', r.crash);
    ok(r.laps.length === 3 && r.laps.every((l) => l > 58 && l < 63), 'SI laps are 58 to 63 s', r.laps.join(', '));
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
  },

  // Cockpit: the dash screen shows a live nose camera on the left and the map on the right, and stops drawing when unseen
  async dash(b) {
    const { page, errors, ctx } = await H.open(b, GP, { scale: 2 });
    await H.startSI(page);
    await page.evaluate(() => {
      __x1.ff(14);
      __x1.setView(1);
    });
    await page.waitForTimeout(2500);
    const r = await page.evaluate(() => {
      const x = __x1,
        D = x.DASH,
        W = D.rt.width,
        Hh = D.rt.height,
        px = new Uint8Array(W * Hh * 4);
      x.renderer.readRenderTargetPixels(D.rt, 0, 0, W, Hh, px);
      let mn = 255,
        mx = 0;
      for (let i = 0; i < px.length; i += 4 * 97) {
        mn = Math.min(mn, px[i]);
        mx = Math.max(mx, px[i]);
      }
      const g = D.cv.getContext('2d').getImageData(0, 0, D.cv.width, D.cv.height).data;
      let arrow = 0,
        path = 0;
      for (let i = 0; i < g.length; i += 4) {
        if (g[i] < 90 && g[i + 1] > 200 && g[i + 2] > 230) arrow++; // cyan arrow
        if (g[i] > 240 && g[i + 1] > 160 && g[i + 1] < 200 && g[i + 2] < 100) path++; // orange course line
      }
      return { size: [W, Hh], spread: mx - mn, arrow, path, stick: !!D.stick, mat: D.scr.material.type };
    });
    ok(r.spread > 40, 'nose camera picture has content', 'red channel spread ' + r.spread);
    ok(r.arrow > 40, 'map shows the heading arrow', r.arrow + ' px');
    ok(r.path > 300, 'map shows the course line', r.path + ' px');
    ok(r.stick, 'side-stick found in the airframe');
    await H.hideUI(page);
    await H.shot(page, 'dash_cockpit');
    // from the chase view the dash is out of sight: its picture must stop updating
    const idle = await page.evaluate(async () => {
      const x = __x1;
      x.setView(0);
      await new Promise((r) => setTimeout(r, 600));
      const orig = x.renderer.render.bind(x.renderer);
      let n = 0;
      x.renderer.render = (s, c) => {
        if (c === x.DASH.cam) n++;
        return orig(s, c);
      };
      await new Promise((r) => setTimeout(r, 1200));
      x.renderer.render = orig;
      return n;
    });
    ok(idle === 0, 'dash camera is idle in the chase view', idle + ' draws');
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
  },

  // Intro: the turn 3 shot is a cockpit race clip starting as a cruise ship comes into view; the pad state is put back
  async clip(b) {
    if (!H.haveShips) {
      console.log('  skip  clip: dist/X1_SkyRacer_Ships.bin not present');
      return;
    }
    const { page, errors, ctx } = await H.open(b, GP);
    await page.waitForFunction('__x1.SHIP.objs && __x1.SHIP.objs.length === 2', null, { timeout: 120000 });
    await page.waitForFunction('__x1.CLIP.ready && __x1.CLIP.ships', null, { timeout: 120000 });
    const c = await page.evaluate(() => {
      const C = __x1.CLIP,
        sh = __x1.SHOTS.find((s) => s.fly),
        T2 = __x1.SP[1];
      let tc2 = 0,
        d2 = 1e9;
      for (const f of C.rec) {
        const d = Math.hypot(f.p[1] - T2.x, f.p[0] - T2.y);
        if (d < d2) [d2, tc2] = [d, f.t];
      }
      return { t0: C.t0, tc3: C.tc3, tc2, T: sh.T, crash: !!C.s.crash, i: __x1.SHOTS.indexOf(sh) };
    });
    ok(
      !c.crash && c.tc3 > 95 && c.tc3 < 110,
      "the clip is the SI's second lap through turn 3",
      'turn 3 at ' + c.tc3.toFixed(1) + ' s',
    );
    ok(
      c.t0 > c.tc2 - 6 && c.t0 < c.tc3 - 2 && c.T > 4 && c.T < 13.6,
      'it starts between turns 2 and 3, when a ship comes into view',
      'starts ' + (c.tc3 - c.t0).toFixed(1) + ' s before turn 3, runs ' + c.T.toFixed(1) + ' s',
    );
    const p = await page.evaluate(async (i) => {
      const x = __x1,
        I = x.INTRO,
        pad = x.G.s;
      I.i = i;
      I.went = i;
      I.cap = -1;
      I.t = 0.5 * x.SHOTS[i].T;
      await new Promise((r) => setTimeout(r, 900));
      const r = {
        swapped: x.G.s === x.CLIP.play,
        fold: x.G.foldT,
        camV: x.G.camV,
        near: x.cam.near,
        cap: document.querySelector('#introCap').firstChild.textContent,
        high: -x.G.s.p[2],
      };
      I.i = 0;
      I.t = 0;
      await new Promise((r) => setTimeout(r, 600));
      r.back = x.G.s === pad;
      return r;
    }, c.i);
    ok(
      p.swapped && p.fold === 0 && p.camV === 1 && p.near < 0.2 && p.high > 5,
      'the clip plays from the cockpit, wings out, in flight',
      JSON.stringify(p),
    );
    ok(p.back, 'the pad state comes back after the clip');
    await H.hideUI(page);
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
  },

  // Starting from the opening: the SI is flying, so a tap, a mouse click or a key (then the same on Race here) all start
  // in the TV view
  async start(b) {
    const views = [];
    for (const [how, mobile] of [
      ['tap', true],
      ['click', false],
      ['key', false],
    ]) {
      const { page, errors, ctx } = await H.open(
        b,
        GP,
        mobile ? { viewport: { width: 390, height: 844 }, mobile: true } : {},
      );
      await page.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 120000 });
      // the first opens CHOOSE YOUR WORLD on this world, the second races here
      if (how === 'tap') await page.touchscreen.tap(195, 420);
      else if (how === 'click') await page.mouse.click(480, 270);
      else await page.keyboard.press('Enter');
      await page.waitForTimeout(300);
      if (how === 'tap') await page.tap('.wmGo');
      else if (how === 'click') await page.click('.wmGo');
      else await page.keyboard.press('Enter');
      await page.waitForTimeout(400);
      views.push(await page.evaluate(() => [__x1.G.intro, __x1.G.view]));
      if (errors.length) views.push(errors.join(' | '));
      await ctx.close();
    }
    ok(views[0][0] === false && views[0][1] === 4, 'a tap starts in the TV view', JSON.stringify(views[0]));
    ok(views[1][0] === false && views[1][1] === 4, 'a mouse click starts in the TV view', JSON.stringify(views[1]));
    ok(views[2][0] === false && views[2][1] === 4, 'a key starts in the TV view', JSON.stringify(views[2]));
    ok(views.length === 3, 'no page errors', views.slice(3).join(' ') || undefined);
  },

  // The loading screen waits at full boost for CLICK TO ENTER; keys go to it and not to the opening behind; a click
  // sends it out and the opening then takes the next key
  async enter(b) {
    const { page, errors, ctx } = await H.open(b, SSP, { noAutoEnter: true });
    await page.waitForFunction(() => window.X1L && X1L.ready, null, { timeout: 120000 });
    await page.waitForTimeout(2500);
    let r = await page.evaluate(() => ({
      up: !document.getElementById('loading').hidden,
      cls: document.getElementById('loading').className,
      txt: document.getElementById('ldEnter').textContent,
      word: document.getElementById('ldWord').textContent,
      beat: getComputedStyle(document.getElementById('ldWord')).animationName,
    }));
    ok(r.up && r.cls === 'ready', 'it waits at full boost, no auto entry', r.cls);
    ok(r.txt === 'CLICK TO ENTER' && r.word === 'BOOST' && r.beat === 'ldBeat', 'CLICK TO ENTER, BOOST beating', r.txt + ', ' + r.word + ', ' + r.beat);
    await page.screenshot({ path: '/tmp/cap/enter.png' }).catch(() => {});
    await page.mouse.click(480, 270);
    await page.waitForTimeout(200);
    r = await page.evaluate(() => ({ cls: document.getElementById('loading').className, move: X1L.move, worlds: !document.getElementById('worlds').hidden }));
    ok(/\bout\b/.test(r.cls) && [1, 2, 3].includes(r.move) && !r.worlds, 'a click sends it out by one of the three moves', r.cls);
    await page.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 5000 });
    await page.keyboard.press('KeyX');
    await page.waitForTimeout(300);
    r = await page.evaluate(() => ({ worlds: !document.getElementById('worlds').hidden }));
    ok(r.worlds, 'then a key opens CHOOSE YOUR WORLD as before');
    // only the first load in a tab asks for the click: a reload plays the gauge and goes in after the hold
    await page.reload();
    await page.waitForFunction(() => window.X1L && X1L.ready, null, { timeout: 120000 });
    await page.waitForTimeout(300);
    r = await page.evaluate(() => ({ cls: document.getElementById('loading').className, quick: X1L.quick, gauge: !document.getElementById('ldStage').hidden }));
    ok(/\bout\b/.test(r.cls) && !r.quick && r.gauge, 'a reload shows the gauge and goes in without a click', r.cls);
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
    // a key enters too, and does not reach the opening behind
    const k = await H.open(b, SSP, { noAutoEnter: true });
    await k.page.waitForFunction(() => window.X1L && X1L.ready, null, { timeout: 120000 });
    await k.page.keyboard.press('Enter');
    await k.page.waitForTimeout(200);
    r = await k.page.evaluate(() => ({ cls: document.getElementById('loading').className, worlds: !document.getElementById('worlds').hidden, intro: __x1.G.intro }));
    ok(/\bout\b/.test(r.cls) && !r.worlds && r.intro, 'a key enters too, and the opening behind does not see it', r.cls);
    await k.ctx.close();
  },

  // CHOOSE YOUR WORLD: the first key opens the reel on this world; it turns, goes back on Escape, and Enter on this world
  // starts the sim. Picking another reloads the page into it. A tap opens it on a phone.
  async worlds(b) {
    const st = (page) =>
      page.evaluate(() => ({
        open: !document.getElementById('worlds').hidden,
        name: document.querySelector('.wmInfo b').textContent,
        go: document.querySelector('.wmGo').textContent,
        on: [...document.querySelectorAll('.wmSl')].findIndex((s) => s.classList.contains('on')),
        intro: __x1.G.intro,
        world: window.X1WORLD,
        imgs: [...document.querySelectorAll('.wmSl img')].map((i) => i.naturalWidth),
      }));
    let { page, errors, ctx } = await H.open(b, SSP, { viewport: { width: 1280, height: 760 } });
    await page.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 120000 });
    await page.keyboard.press('KeyX');
    await page.waitForTimeout(400);
    let r = await st(page);
    ok(r.open && r.intro && r.name === 'Starbase' && r.go === 'Race here', 'a key opens the reel on this world', r.name + ', ' + r.go);
    ok(r.imgs.length === 3 && r.imgs.every((w) => w === 480), 'three slides, each a screenshot', r.imgs.join(', '));
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(300);
    r = await st(page);
    ok(r.name === 'Kennedy' && r.on === 1 && r.go === 'Go to Kennedy', 'right turns to Kennedy', r.name + ', ' + r.go);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(300);
    r = await st(page);
    ok(r.name === 'HAPPYPLACE' && r.on === 2, 'and on to HAPPYPLACE', r.name);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    r = await st(page);
    ok(!r.open && r.intro, 'Escape goes back to the opening');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    r = await st(page);
    ok(!r.open && r.intro === false, 'Enter on this world starts the sim', JSON.stringify([r.open, r.intro]));
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
    // switching: pick Kennedy from Starbase; the page reloads into Kennedy, whose first key then starts the sim
    ({ page, errors, ctx } = await H.open(b, SSP));
    await page.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 120000 });
    await page.keyboard.press('KeyX');
    await page.waitForTimeout(300);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(200);
    await Promise.all([page.waitForNavigation({ timeout: 120000 }), page.keyboard.press('Enter')]);
    await page.waitForFunction(() => window.__x1 && document.getElementById('loading').hidden, null, { timeout: 120000 });
    r = await st(page);
    ok(r.world === 'kennedy' && (await page.evaluate(() => location.hash)) === '#kennedy', 'picking Kennedy reloads into Kennedy', r.world);
    const q = await page.evaluate(() => ({ quick: X1L.quick, gauge: !document.getElementById('ldStage').hidden, txt: document.getElementById('ldQuick').textContent }));
    ok(q.quick && !q.gauge && q.txt === 'LOADING KENNEDY', 'with no logo and gauge on the way: just the world\u2019s name', q.txt);
    await page.keyboard.press('KeyX');
    await page.waitForTimeout(400);
    r = await st(page);
    ok(!r.open && r.intro === false, 'and the next key starts it, no reel', JSON.stringify([r.open, r.intro]));
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
    ({ page, errors, ctx } = await H.open(b, HP, { viewport: { width: 390, height: 844 }, mobile: true }));
    await page.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 120000 });
    await page.touchscreen.tap(195, 420);
    await page.waitForTimeout(400);
    r = await st(page);
    ok(r.open && r.intro && r.name === 'HAPPYPLACE', 'a tap opens it on a phone', r.name);
    const box = await page.evaluate(() => {
      const g = document.querySelector('.wmGo').getBoundingClientRect(),
        h = document.querySelector('.wmHd').getBoundingClientRect();
      return { go: g.bottom, top: h.top, w: document.documentElement.scrollWidth };
    });
    ok(box.go < 844 && box.top >= 0 && box.w <= 390, 'it fits a phone', JSON.stringify(box));
    await page.tap('.wmGo');
    await page.waitForTimeout(400);
    r = await st(page);
    ok(r.intro === false, 'Race here starts the sim');
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
  },


  // Intro bars: flush on a desktop, no top band on a phone in either orientation
  async intro(b) {
    const bars = (page) =>
      page.evaluate(() => {
        const r = (q) => {
          const e = document.querySelector(q),
            s = getComputedStyle(e),
            b = e.getBoundingClientRect();
          return { shown: s.display !== 'none', top: b.top, bottom: b.bottom };
        };
        return {
          t: r('#intro .lbx.t'),
          b: r('#intro .lbx.b'),
          h: innerHeight,
          card: document.querySelector('#introCard').getBoundingClientRect().top,
        };
      });
    let o = await H.open(b, GP);
    await o.page.waitForTimeout(1500);
    let r = await bars(o.page);
    ok(r.t.shown && r.t.top === 0, 'desktop: top band flush with the top edge', 'top ' + r.t.top);
    ok(r.b.shown && near(r.b.bottom, r.h, 0.5), 'desktop: bottom band flush with the bottom edge');
    await o.ctx.close();
    o = await H.open(b, GP, { viewport: { width: 390, height: 844 }, mobile: true, scale: 2 });
    await o.page.waitForTimeout(3000);
    r = await bars(o.page);
    ok(!r.t.shown, 'phone portrait: no top band');
    ok(r.b.shown && near(r.b.bottom, r.h, 0.5), 'phone portrait: bottom band kept');
    await H.shot(o.page, 'intro_phone_portrait');
    await o.page.setViewportSize({ width: 844, height: 390 });
    await o.page.waitForTimeout(1500);
    r = await bars(o.page);
    ok(!r.t.shown, 'phone landscape: no top band');
    await H.shot(o.page, 'intro_phone_landscape');
    ok(o.errors.length === 0, 'no page errors', o.errors.join(' | ') || undefined);
    await o.ctx.close();
  },

  // Ships: flags sit on the measured mast and bow staff, and the dash map knows where the ships are
  async ships(b) {
    if (!H.haveShips) {
      console.log('  skip  ships: dist/X1_SkyRacer_Ships.bin not present');
      return;
    }
    const { page, errors, ctx } = await H.open(b, GP);
    await H.startSI(page);
    await page.waitForFunction('__x1.SHIP.objs && __x1.SHIP.objs.length === 2', null, { timeout: 120000 });
    await page.waitForTimeout(1000);
    const r = await page.evaluate(() => {
      const x = __x1,
        p = x.SHIP.pts,
        g = x.SHIP.flagG[0];
      return {
        mast: p.mast.toArray(),
        jack: p.jack.toArray(),
        gaff: g.position.toArray(),
        flags: x.FLAGS.filter((f) => f.ship).length,
        kids: g.children.length,
      };
    });
    ok(
      near(r.mast[1], 52.05, 0.3) && near(r.mast[2], 66.02, 0.5),
      'forward mast top measured',
      r.mast.map((v) => v.toFixed(2)).join(', '),
    );
    ok(
      near(r.jack[1], 19.02, 0.2) && near(r.jack[2], 150.73, 0.3) && Math.abs(r.jack[0]) < 0.2,
      'bow jackstaff tip measured',
      r.jack.map((v) => v.toFixed(2)).join(', '),
    );
    ok(r.flags === 6, 'three flags per ship: US, X1 Racing, bow jack', r.flags + ' flags');
    await page.evaluate(() => {
      const x = __x1,
        T = x.THREE,
        o = x.SHIP.objs[0];
      o.updateMatrixWorld(true);
      const p = new T.Vector3(0, 18, 150.7).applyMatrix4(o.matrixWorld),
        c = new T.Vector3(16, 24, 160).applyMatrix4(o.matrixWorld);
      const orig = x.renderer.render.bind(x.renderer);
      x.renderer.render = (s, cm) => {
        if (cm === x.cam && !x.renderer.getRenderTarget()) {
          cm.position.copy(c);
          cm.lookAt(p);
          cm.fov = 40;
          cm.near = 0.5;
          cm.updateProjectionMatrix();
          cm.updateMatrixWorld();
        }
        return orig(s, cm);
      };
    });
    await page.waitForTimeout(1200);
    await H.hideUI(page);
    await H.shot(page, 'ship_bow_flag');
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
  },

  // Liveries: Y steps White -> XXONE 51 -> Yonder 01 -> White; paint, recolours and decals follow, and the choice sticks
  async livery(b) {
    const { page, errors, ctx } = await H.open(b, GP);
    await H.startSI(page);
    const state = () =>
      page.evaluate(() => {
        const x = __x1,
          L = x.LIV,
          r = L.root;
        let decals = 0,
          shown = 0;
        r.traverse((o) => {
          if (o.userData.decal) {
            decals++;
            if (o.visible) shown++;
          }
        });
        const col = (n) => {
          let c = null;
          r.traverse((o) => {
            if (
              !c &&
              o.isMesh &&
              o.name.indexOf(n) === 0 &&
              o.userData.paint0 &&
              o.userData.paint0.name === 'Paint_White'
            )
              c = '#' + o.material.color.clone().convertLinearToSRGB().getHexString();
          });
          return c;
        };
        return {
          screen: x.DASH.scr ? x.DASH.scr.material.type : 'none',
          canopy: r.getObjectByName('Canopy').material.opacity,
          id: L.list[L.i].id,
          names: L.list.map((l) => l.name),
          map: L.livMat.map === L.whiteMap ? 'white' : 'livery',
          decals,
          shown,
          duct: col('Duct_FL'),
          wing: col('Front_Wing_L'),
          swoosh: r.getObjectByName('Flank_Swoosh_L').material.name,
          btn: document.getElementById('bLiv').textContent,
          saved: localStorage.getItem(L.KEY),
        };
      });
    let r = await state();
    ok(r.names.join() === 'White,XXONE 51,Yonder 01', 'three liveries are loaded', r.names.join(', '));
    ok(r.id === 'white' && r.map === 'white' && r.shown === 0, 'starts all white with no decals shown');
    await page.keyboard.press('KeyY');
    await page.waitForTimeout(600);
    r = await state();
    ok(r.id === 'xxone' && r.map === 'livery' && r.btn === 'Livery: XXONE 51', 'Y selects XXONE 51', r.btn);
    ok(r.shown >= 20 && r.shown === r.decals, 'XXONE decals are on the craft', r.shown + ' decal meshes');
    ok(
      r.duct === '#101012' && r.wing === '#101012' && r.swoosh === 'Livery',
      'XXONE: black ducts and wings, painted flank panels',
      r.duct + ' ' + r.wing,
    );
    await page.evaluate(() => {
      __x1.G.paused = true;
    });
    await H.hideUI(page);
    await H.shot(page, 'livery_xxone');
    await page.keyboard.press('KeyY');
    await page.waitForTimeout(600);
    r = await state();
    ok(
      r.id === 'yonder' && r.duct === '#0b4898' && r.wing === '#d6121e',
      'Y again selects Yonder 01: blue ducts, red wings',
      r.duct + ' ' + r.wing,
    );
    ok(r.shown >= 20 && r.shown < r.decals, 'only the Yonder decals are shown', r.shown + ' of ' + r.decals);
    ok(r.saved === 'yonder', 'the choice is remembered');
    await H.shot(page, 'livery_yonder');
    await page.keyboard.press('KeyY');
    await page.waitForTimeout(400);
    r = await state();
    ok(
      r.id === 'white' && r.map === 'white' && r.shown === 0 && r.swoosh === 'Paint_White' && r.duct !== '#0b4898',
      'a third Y returns to all white',
    );
    ok(
      r.screen === 'ShaderMaterial' && r.canopy < 0.5,
      'dash screen and clear canopy survive livery changes',
      r.screen + ', canopy ' + r.canopy,
    );
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
  },

  // Smooth drawing: at 60 to 144 fps the physics advances 1 to 4 steps a frame, unevenly; the drawn craft must not
  async smooth(b) {
    const { page, errors, ctx } = await H.open(b, GP);
    await H.startSI(page);
    await page.evaluate(() => __x1.ff(25));
    const r = await page.evaluate(() => {
      const x = __x1,
        out = {};
      x.renderer.setAnimationLoop(null);
      let now = performance.now() + 1000;
      // skip the GPU work: queued frames on the software renderer hold up the next pages. The craft is placed before drawing
      const draw = x.renderer.render;
      x.renderer.render = () => {};
      const st = (a) => {
        const m = a.reduce((p, c) => p + c) / a.length;
        return Math.sqrt(a.reduce((p, c) => p + (c - m) ** 2, 0) / a.length) / m;
      };
      for (const fps of [60, 90, 144]) {
        const D = [],
          R = [];
        let pd = null,
          pr = null;
        for (let f = 0; f < 240; f++) {
          now += 1000 / fps;
          x.tick(now);
          const d = x.craft.position.clone(),
            q = x.G.s.p,
            rr = new x.THREE.Vector3(q[1], -q[2], -q[0]);
          if (pd) {
            D.push(d.distanceTo(pd));
            R.push(rr.distanceTo(pr));
          }
          pd = d;
          pr = rr;
        }
        out[fps] = [st(R), st(D)];
      }
      x.renderer.render = draw;
      return out; // the loop stays stopped: this page is closed next
    });
    for (const fps of [60, 90, 144])
      ok(
        r[fps][1] < 0.05 && r[fps][1] < r[fps][0] / 3,
        fps + ' fps: craft moves evenly frame to frame',
        'physics steps ' + (r[fps][0] * 100).toFixed(0) + '% uneven, drawn ' + (r[fps][1] * 100).toFixed(1) + '%',
      );
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
  },

  // Horn: a new best lap blasts the ships' horn; a slower lap does not
  async horn(b) {
    const { page, errors, ctx } = await H.open(b, GP);
    await H.startSI(page);
    const r = await page.evaluate(() => {
      // a blast pushes the ambient horn's timer back to at least 40 s, which is how the calls are seen here
      const x = __x1,
        n = [];
      x.G.mode = 'demo';
      x.G.assist = false;
      x.G.laps.length = 0;
      x.recalc();
      x.AU.horn = 0;
      x.recordLap(61.0, 61.0, true);
      n.push(x.AU.horn >= 40); // first lap: a best
      x.AU.horn = 0;
      x.recordLap(62.0, 62.0, true);
      n.push(x.AU.horn >= 40); // slower: no horn
      x.AU.horn = 0;
      x.recordLap(60.5, 60.5, true);
      n.push(x.AU.horn >= 40); // faster: horn
      x.AU.horn = 0;
      x.recordLap(59.0, 59.0, false);
      n.push(x.AU.horn >= 40); // invalid: no horn
      return n;
    });
    ok(r[0] && !r[1] && r[2] && !r[3], 'horn on a new best lap only', r.join(' '));
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
  },

  // Motion: packets are 10 ms of sim time apart, well formed, and the seat parks on a reset
  async motion(b) {
    const { page, errors, ctx } = await H.open(b, GP, { query: '?motion' });
    await H.startSI(page);
    const r = await page.evaluate(() => {
      const x = __x1,
        M = x.MOTION,
        out = [];
      x.G.paused = true;
      M.ws = {
        readyState: 1,
        bufferedAmount: 0,
        send(buf) {
          const v = new DataView(buf),
            f = (o) => v.getFloat32(o, true);
          out.push({
            magic: String.fromCharCode(v.getUint8(0), v.getUint8(1), v.getUint8(2), v.getUint8(3)),
            len: buf.byteLength,
            seq: v.getUint32(4, true),
            t: f(8),
            flags: v.getUint16(12, true),
            pc: f(16),
            rc: f(20),
            roll: f(28),
            hdg: f(32),
            yc: f(64),
            yd: f(68),
            heave: f(44),
          });
        },
      };
      M.ok = true;
      M.retry = 1e15;
      x.reset('demo');
      x.G.paused = false;
      let now = performance.now();
      for (let fr = 0; fr < 60 * 40; fr++) {
        for (let k = 0; k < 3; k++) {
          x.simStep();
          if (x.G.s.crash) {
            x.G.s.crash = null;
            M.crash = true;
            x.recover();
          }
        }
        now += 15;
        x.motionTick(now);
      }
      const fly = out.slice();
      out.length = 0;
      x.reset('demo');
      for (let fr = 0; fr < 100; fr++) {
        for (let k = 0; k < 3; k++) x.simStep();
        now += 15;
        x.motionTick(now);
      }
      const park = out.slice();
      out.length = 0;
      const ydPause = M.yd;
      x.G.paused = true;
      for (let fr = 0; fr < 5; fr++) {
        now += 15;
        x.motionTick(now);
      }
      const dts = [];
      for (let i = 1; i < fly.length; i++) dts.push(fly[i].t - fly[i - 1].t);
      let maxStep = 0;
      for (let i = 1; i < fly.length; i++)
        maxStep = Math.max(maxStep, Math.abs(fly[i].pc - fly[i - 1].pc), Math.abs(fly[i].rc - fly[i - 1].rc));
      // yaw: the seat turns with the craft, never past 180 degrees either way and never faster than 120 deg/s
      let yawStep = 0,
        ycBad = 0;
      for (let i = 1; i < fly.length; i++) {
        yawStep = Math.max(yawStep, Math.abs(fly[i].yd - fly[i - 1].yd));
        if (Math.abs(fly[i].yc) > 1 || Math.abs(fly[i].yc * 180 - fly[i].yd) > 0.01) ycBad++;
      }
      let parkYawStep = 0;
      for (let i = 1; i < park.length; i++) parkYawStep = Math.max(parkYawStep, Math.abs(park[i].yd - park[i - 1].yd));
      return {
        yawStep,
        ycBad,
        parkYawStep,
        yawTurn: Math.max(...fly.map((p) => Math.abs(p.yd))),
        yawHeld: out.every((p) => p.yd === Math.fround(ydPause)),
        n: fly.length,
        first: fly[0],
        dtMin: Math.min(...dts),
        dtMax: Math.max(...dts),
        maxStep,
        maxRc: Math.max(...fly.map((p) => Math.abs(p.rc))),
        maxPc: Math.max(...fly.map((p) => Math.abs(p.pc))),
        seqOK: fly.every((p, i) => i === 0 || p.seq === fly[i - 1].seq + 1),
        parkFlag: park[0].flags,
        parkEnd: park[park.length - 1],
        pausedN: out.length,
        pausedFlags: out.length ? out[0].flags : 0,
      };
    });
    ok(r.n === 3600, '100 packets per second of flight', r.n + ' in 36 s');
    ok(r.first.magic === 'X1M3' && r.first.len === 72, 'packet is 72 bytes tagged X1M3');
    ok(
      near(r.dtMin, 0.01, 1e-3) && near(r.dtMax, 0.01, 1e-3),
      'packets are 10 ms of sim time apart',
      r.dtMin.toFixed(4) + ' .. ' + r.dtMax.toFixed(4),
    );
    ok(r.seqOK, 'sequence numbers run without gaps');
    ok(
      r.maxRc > 0.5 && r.maxRc <= 1 && r.maxPc > 0.3 && r.maxPc <= 1,
      'commands move and stay within -1..1',
      'pitch ' + r.maxPc.toFixed(2) + ', roll ' + r.maxRc.toFixed(2),
    );
    ok(r.maxStep <= 0.0251, 'rate limit holds: 2.5 full-scale per second', r.maxStep.toFixed(4) + ' per packet');
    ok(r.parkFlag & 2 && r.parkFlag & 32, 'a reset is flagged and parks the seat', 'flags ' + r.parkFlag);
    ok(Math.abs(r.parkEnd.pc) < 0.05 && Math.abs(r.parkEnd.rc) < 0.05, 'seat is level 1.5 s after a reset');
    ok(r.yawTurn > 15 && r.yawTurn <= 180, 'yaw turns with the craft', r.yawTurn.toFixed(0) + ' deg');
    ok(r.ycBad === 0, 'yawCmd is yawDeg over 180, inside -1..1');
    ok(r.yawStep <= 1.2001 && r.parkYawStep <= 1.2001, 'yaw never faster than 120 deg/s, a reset included', r.yawStep.toFixed(3) + ', ' + r.parkYawStep.toFixed(3) + ' deg a packet');
    ok(r.pausedN === 5 && r.pausedFlags & 4, 'paused: one parked packet per frame');
    ok(r.yawHeld, 'paused: yaw stays where it is');
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
  },

  // The Motion seat panel: opens from the menu, switches the output on without ?motion, scales pitch and roll, and with
  // the screen fixed in front yaw swings and washes out instead of following the heading; settings are remembered
  async motionpanel(b) {
    const { page, errors, ctx } = await H.open(b, GP);
    await H.startSI(page);
    await page.click('#bMotion');
    await page.waitForTimeout(200);
    const fly = (cfg, secs) =>
      page.evaluate(
        ([cfg, secs]) => {
          const x = __x1,
            M = x.MOTION;
          Object.assign(M.cfg, cfg);
          M.ws = { readyState: 1, bufferedAmount: 0, send() {}, close() {} };
          M.ok = true;
          M.retry = 1e15;
          M.psiL = null;
          M.yd = M.yw = M.pc = M.rc = 0;
          x.G.paused = true;
          x.reset('demo');
          x.G.paused = false;
          let now = performance.now(),
            mp = 0,
            mr = 0,
            my = 0,
            ys = 0,
            ly = 0;
          for (let fr = 0; fr < 60 * secs; fr++) {
            for (let k = 0; k < 3; k++) {
              x.simStep();
              mp = Math.max(mp, Math.abs(M.pc));
              mr = Math.max(mr, Math.abs(M.rc));
              my = Math.max(my, Math.abs(M.yd));
            }
            ys = Math.max(ys, Math.abs(M.yd - ly));
            ly = M.yd;
            now += 15;
            x.motionTick(now);
          }
          x.G.paused = true;
          return { mp, mr, my, ys, end: M.yd };
        },
        [cfg, secs],
      );
    let r = await page.evaluate(() => ({
      open: !document.getElementById('mp').hidden,
      on: __x1.MOTION.on,
      paused: __x1.G.paused,
      w: document.documentElement.scrollWidth <= innerWidth,
    }));
    ok(r.open && !r.on && !r.paused && r.w, 'the menu button opens the panel, motion still off, the sim not paused');
    await page.click('#mp button[data-k="on"][data-v="true"]');
    await page.click('#mp button[data-k="roll"][data-v="0.5"]');
    await page.click('#mp button[data-k="screen"][data-v="fixed"]');
    r = await page.evaluate(() => ({
      on: __x1.MOTION.on,
      cfg: __x1.MOTION.cfg,
      saved: JSON.parse(localStorage.getItem('x1motion')),
      stat: document.getElementById('mpStat').textContent,
    }));
    ok(r.on && r.cfg.roll === 0.5 && r.cfg.screen === 'fixed', 'the panel switches motion on and sets roll and the screen', JSON.stringify(r.cfg));
    ok(r.saved.on === true && r.saved.roll === 0.5 && r.saved.screen === 'fixed', 'and saves the settings');
    const full = await fly({ pitch: 1, roll: 1, yaw: true, screen: 'rig' }, 75);
    const half = await fly({ pitch: 0.5, roll: 0.5, yaw: true, screen: 'fixed' }, 75);
    const off = await fly({ pitch: 1, roll: 1, yaw: false, screen: 'rig' }, 20);
    ok(full.my > 60 && full.my <= 170, 'screen on the rig: yaw turns a long way with the craft, never past 170 deg in a lap', full.my.toFixed(0) + ' deg');
    ok(full.ys < 1.81 && Math.abs(full.end) <= 170, 'and never wraps round', 'ends at ' + full.end.toFixed(0) + ' deg');
    ok(
      near(half.mr, full.mr / 2, 0.03) && near(half.mp, full.mp / 2, 0.03),
      '50% halves pitch and roll',
      [full.mp, half.mp, full.mr, half.mr].map((v) => v.toFixed(2)).join(' '),
    );
    ok(half.my < 0.01, 'screen fixed in front: 2-axis, yaw stays at centre', half.my.toFixed(3) + ' deg');
    {
      // the cockpit view turns back by the seat's lean with the screen fixed in front, and not with it on the rig
      const v = await page.evaluate(() => {
        const x = __x1,
          M = x.MOTION,
          roll = () => {
            x.setView(1, true);
            x.render(0, performance.now());
            x.cam.updateMatrixWorld();
            const e = x.cam.matrixWorld.elements; // the camera's right vector: how far it dips is the view's roll
            return Math.asin(Math.max(-1, Math.min(1, -e[1]))) * 57.2958;
          };
        M.pc = 0;
        M.cfg.screen = 'rig';
        M.rc = 0.8;
        const rig = [x.motionView(), roll()];
        M.cfg.screen = 'fixed';
        M.rc = 0.8; // (drawing a frame lets the command move on)
        const fx = [x.motionView(), roll()];
        // Seat travel: shown only with the screen fixed, and it sets how far the view turns back
        const tv = document.getElementById('mpTravel'),
          tr = document.getElementById('mpTr');
        document.querySelector('#mp button[data-k="screen"][data-v="rig"]').click();
        const hidRig = tv.hidden;
        document.querySelector('#mp button[data-k="screen"][data-v="fixed"]').click();
        const shown = !tv.hidden;
        tr.value = '25';
        tr.dispatchEvent(new Event('change'));
        M.rc = 0.8;
        const wide = x.motionView()[0] * 57.2958,
          saved = JSON.parse(localStorage.getItem('x1motion')).tr;
        tr.value = '900';
        tr.dispatchEvent(new Event('change'));
        const kept = M.cfg.tr;
        M.rc = 0;
        const flat = roll();
        return { rig, fx, flat, hidRig, shown, wide, saved, kept };
      });
      ok(v.rig[0] === null && Math.abs(v.rig[1] - v.flat) < 0.01, 'screen on the rig: the cockpit view is left alone');
      ok(
        v.fx[0] && near(v.fx[0][0] * 57.2958, 12, 0.01) && v.fx[1] - v.flat < -8 && v.fx[1] - v.flat > -13,
        'screen fixed in front: the cockpit view turns back by the seat\u2019s roll',
        (v.fx[1] - v.flat).toFixed(1) + ' deg for a 12 deg lean',
      );
      ok(v.hidRig && v.shown, 'Seat travel shows only with the screen fixed in front');
      ok(near(v.wide, 20, 0.01) && v.saved === 25 && v.kept === 25, 'roll travel 25 deg: the view turns back 20 deg at 0.8, saved; 900 is refused', v.wide.toFixed(1) + ', ' + v.kept);
    }
    ok(half.ys <= 1.81 && full.ys <= 1.81, 'yaw never faster than 120 deg/s', half.ys.toFixed(2) + ', ' + full.ys.toFixed(2) + ' deg a frame');
    ok(off.my < 0.01, 'yaw off: the seat stays facing forward', off.my.toFixed(3));
    await page.screenshot({ path: '/tmp/cap/motionpanel.png' }).catch(() => {});
    await page.click('#mp button[data-k="on"][data-v="false"]');
    await page.click('#mpX');
    r = await page.evaluate(() => ({ open: !document.getElementById('mp').hidden, on: __x1.MOTION.on }));
    ok(!r.open && !r.on, 'Off and Back');
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
  },

  // Motion end to end: the real helper, a real WebSocket, UDP out at a steady rate
  async link(b) {
    const port = 4580 + Math.floor(Math.random() * 200),
      uport = 41230 + Math.floor(Math.random() * 200);
    const sock = dgram.createSocket('udp4');
    const got = [];
    sock.on('message', (m) => got.push({ t: process.hrtime.bigint(), m }));
    await new Promise((r) => sock.bind(uport, '127.0.0.1', r));
    const py = spawn('python3', [
      path.resolve(__dirname, '../../tools/motion/x1_motion_link.py'),
      '--port',
      String(port),
      '--udp',
      '127.0.0.1:' + uport,
      '--allow-origin',
      'http://x1.test',
      '--quiet',
    ]);
    await new Promise((r) => setTimeout(r, 700));
    const { page, errors, ctx } = await H.open(b, GP, { query: '?motion=' + port });
    await H.startSI(page);
    await page.waitForTimeout(6000);
    const chip = await page.evaluate(() => (document.getElementById('cMotion') || {}).textContent);
    const n1 = got.length;
    await ctx.close();
    await new Promise((r) => setTimeout(r, 1800));
    const tail = got.slice(n1),
      last = got[got.length - 1];
    py.kill();
    sock.close();
    ok(chip === 'MOTION', 'the sim links to the helper', chip);
    ok(n1 > 50, 'UDP packets arrive', n1 + ' in 6 s'); // 100 per second of sim time; a slow software renderer runs the sim slower than real time
    ok(
      got.every((g) => g.m.length === 72 && g.m.toString('latin1', 0, 4) === 'X1M3'),
      'every UDP packet is a 72-byte X1M3',
    );
    ok(
      tail.length > 5 &&
        last.m.readUInt16LE(12) & 2 &&
        Math.abs(last.m.readFloatLE(16)) < 0.02 &&
        Math.abs(last.m.readFloatLE(20)) < 0.02 &&
        last.m.readFloatLE(68) === got[got.length - 5].m.readFloatLE(68), // yaw held
      'helper parks the seat when the sim goes away',
      tail.length + ' parked packets',
    );
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
  },

  // Falcon 9 page: the pad loads, flags top the tallest structure, the tower is solid, and the rocket leaves
  async falcon9(b) {
    const { page, errors, ctx } = await H.open(b, F9);
    await H.startSI(page);
    await page.waitForFunction('__x1.F9.ready', null, { timeout: 120000 });
    const r = await page.evaluate(() => {
      const x = __x1,
        F = x.F9,
        [cx, cy] = F.cxy;
      return {
        flagY: F.flags.getWorldPosition(new x.THREE.Vector3()).y,
        flagLocal: F.flags.position.toArray(),
        hitFar: x.f9Hit(cx + 400, cy, 30),
        grid: !!F.grid,
      };
    });
    ok(
      near(r.flagLocal[1], 39.42, 0.3) && near(r.flagLocal[0], 18.5, 0.6),
      'flags stand on the measured mast tip',
      r.flagLocal.map((v) => v.toFixed(2)).join(', '),
    );
    ok(r.flagY > 80, 'flags are high on the pad, over 80 m up', r.flagY.toFixed(1) + ' m');
    ok(r.grid && !r.hitFar, 'clear air away from the pad is not a hit');
    // the cockpit's pitch ladder is drawn on the overlay; during the launch shot the overlay must be empty
    const ink = () =>
      page.evaluate(() => {
        const c = document.getElementById('o2d'),
          g = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 3; i < g.length; i += 16) if (g[i] > 20) n++;
        return n;
      });
    await page.evaluate(() => __x1.setView(1));
    await page.waitForTimeout(800);
    const inCockpit = await ink();
    await page.evaluate(() => __x1.f9Count()); // the T-minus countdown cuts to the launch cameras
    await page.waitForTimeout(800);
    const shotOn = await page.evaluate(() => !!__x1.G.f9cam);
    const inShot = await ink();
    await page.evaluate(() => {
      const x = __x1;
      x.F9.cd = null;
      x.f9Reset();
      x.f9CamEnd();
    });
    ok(
      shotOn && inCockpit > 50 && inShot === 0,
      'cockpit HUD is not drawn over the launch shot',
      'cockpit ' + inCockpit + ' px, launch shot ' + inShot + ' px',
    );
    await H.hideUI(page);
    await page.waitForTimeout(500);
    // stepped by hand, so a slow software renderer does not decide how far the rocket gets
    const h = await page.evaluate(() => {
      const x = __x1;
      x.f9Launch();
      for (let i = 0; i < 160; i++) x.f9Tick(0.05);
      return { tau: x.F9.tau, h: x.F9.h };
    });
    await page.waitForTimeout(800);
    ok(h.tau > 2 && h.h > 5, 'the rocket lifts off', 'T+' + h.tau.toFixed(1) + ' s, ' + h.h.toFixed(0) + ' m up');
    await H.shot(page, 'falcon9_liftoff');
    // the upper arm: still at T-10, swinging from T-10, fully clear (9 deg) by T-4, before liftoff
    const arm = await page.evaluate(() => {
      const x = __x1,
        F = x.F9,
        out = {};
      F.tau = 80; // the rocket from the liftoff check is long gone, so a new countdown may start
      x.f9Count();
      out.at10 = F.arm.k;
      for (let i = 0; i < 400 && F.cd != null; i++) {
        x.f9Tick(0.025);
        const t = Math.round(F.cd * 10) / 10;
        if (t === 7) out.at7 = F.arm.k;
        if (t === 4) out.at4 = F.arm.k;
        if (F.tau >= 0 && out.atIgn == null) out.atIgn = F.arm.k;
      }
      out.deg = (-F.arm.g.rotation.y * 180) / Math.PI;
      out.parts = F.arm.g.children.length;
      x.f9CamEnd();
      return out;
    });
    ok(
      arm.parts >= 4 && arm.at10 === 0 && arm.at7 > 0.2 && arm.at7 < 0.8,
      'the upper arm starts swinging at T-10',
      JSON.stringify(arm),
    );
    ok(
      arm.at4 > 0.99 && arm.atIgn === 1 && Math.abs(arm.deg - 9) < 0.01,
      'and is fully clear, 9 deg out, by T-4 and before ignition',
    );
    // Max detail off (K) takes the pad away with the ships; on again brings both back
    await page.evaluate(() => {
      document.getElementById('bDetail').click();
    });
    await page.waitForTimeout(500);
    const off = await page.evaluate(() => {
      const x = __x1;
      let inScene = false;
      x.scene.traverse((o) => {
        if (o.name === 'rocket') inScene = true;
      });
      return {
        ready: x.F9.ready,
        root: !!x.F9.root,
        inScene,
        flags: x.FLAGS.filter((f) => f.f9).length,
        ships: !!x.SHIP.objs,
      };
    });
    ok(
      !off.ready && !off.root && !off.inScene && off.flags === 0 && !off.ships,
      'Max detail off removes the ships, the Falcon 9 and its pad',
      JSON.stringify(off),
    );
    await page.evaluate(() => {
      document.getElementById('bDetail').click();
    });
    await page.waitForFunction('__x1.F9.ready && __x1.SHIP.objs', null, { timeout: 120000 }).catch(() => {});
    const on = await page.evaluate(() => ({ ready: __x1.F9.ready, ships: !!(__x1.SHIP.objs || __x1.SHIP.err) }));
    ok(on.ready, 'Max detail on brings the Falcon 9 back', JSON.stringify(on));
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
  },
  // Starship page: the Starship launch page's tower, booster and ship on the shore; one button runs the launch, the
  // booster catch, the set-down on the mount and the ship catch, ending stacked; SI races laps around it untouched
  async starship(b) {
    const { page, errors, ctx } = await H.open(b, SSP);
    await H.startSI(page);
    await page.waitForFunction('__x1.F9.ready && __x1.F9.grid', null, { timeout: 120000 });
    const r = await page.evaluate(() => {
      const x = __x1,
        F = x.F9,
        { ST, STC } = F.dbg,
        [cx, cy] = F.cxy,
        out = { btn: document.getElementById('bLaunch').textContent };
      const w = (lx, ly, lz) => {
        const v = ST.root.localToWorld(new x.THREE.Vector3(lx, ly, lz));
        return [v.x, -v.z, v.y];
      };
      out.flaps = ST.flaps.map((f) => f.userData.flap + f.userData.s).join(' ');
      // the Flight 15 approach: the arms swing in while the ship is still well above them, it settles into them at
      // walking pace, and it is upright and centred at contact
      {
        const D = F.dbg,
          SS = D.STS;
        D.stShipCatch();
        let n = 0,
          armsInAt = null,
          vLast = null;
        while (ST.mode === 'shipcatch' && n++ < 6000) {
          D.stTick(0.05);
          const sl = SS.lb - (ST.t - SS.end),
            h = ST.sv.p.y - (D.STC.S_MID + D.STC.S_CATCH);
          if (armsInAt == null && ST.arm.k < 0.5) armsInAt = h;
          if (sl > 0 && sl < 0.3)
            vLast = [-ST.sv.v.y, Math.abs(ST.sv.p.z), 2 * Math.acos(Math.min(1, Math.abs(ST.sv.q.w)))];
        }
        out.approach = { armsInAt, vLast, stacked: ST.stack };
      }
      out.shipIs = ST.M.ship && ST.M.ship.vehicle;
      out.hitFar = x.f9Hit(cx + 400, cy, 30);
      out.hitStack = x.f9Hit(...w(0, 100, 0));
      out.hitBeside = x.f9Hit(...w(0, 100, 60));
      // the button: countdown with the launch camera, then everything chains through to stacked again
      x.f9Count();
      out.cam = !!x.G.f9cam;
      x.f9Tick(0.05);
      out.btnOff = document.getElementById('bLaunch').textContent === 'Camera: Director'; // the camera switch now
      const seen = new Set();
      let n = 0;
      out.order = [];
      while ((ST.mode !== 'idle' || F.auto) && n++ < 20000) {
        x.f9Tick(0.05);
        if (!seen.has(ST.phase)) {
          seen.add(ST.phase);
          out.order.push(ST.phase);
        }
        if (F.auto && !seen.has('auto:' + F.auto)) {
          seen.add('auto:' + F.auto);
          out.order.push('auto:' + F.auto);
        }
      }
      out.secs = n * 0.05;
      x.f9Tick(0.05);
      out.again =
        !document.getElementById('bLaunch').disabled && document.getElementById('bLaunch').textContent === 'Starship';
      out.stack = ST.stack;
      out.bY = ST.bv.p.y - STC.B_MID;
      out.sY = ST.sv.p.y - STC.S_MID;
      out.sVis = ST.sv.vis;
      out.held = ST.held;
      x.f9CamEnd();
      return out;
    });
    ok(r.btn === 'Starship', 'the launch button reads Starship', r.btn);
    ok(
      r.approach.armsInAt > 20 &&
        r.approach.vLast[0] < 0.5 &&
        r.approach.vLast[1] < 0.01 &&
        r.approach.vLast[2] < 0.02 &&
        r.approach.stacked,
      'ship catch: the arms swing in with the ship still well above, it settles in slowly, upright and centred',
      JSON.stringify(r.approach),
    );
    ok(
      /Ship 42/.test(r.shipIs || '') && r.flaps === 'aft-1 fwd-1 aft1 fwd1',
      'the ship is Ship 42 with its four hinged flaps',
      r.shipIs + ': ' + r.flaps,
    );
    ok(
      !r.hitFar && r.hitStack && !r.hitBeside,
      'collisions: the stack, not the clear air',
      JSON.stringify([r.hitFar, r.hitStack, r.hitBeside]),
    );
    const want = [
      'auto:launch',
      'LIFTOFF',
      'HOT STAGING',
      'BOOSTBACK BURN',
      'LANDING BURN',
      'CAUGHT',
      'BOOSTER IN THE ARMS',
      'auto:lower',
      'BOOSTER ON THE MOUNT',
      'auto:raise',
      'STARSHIP RETURNING',
      'BELLY FLOP',
      'FLIP',
      'STACKING',
      'STACKED',
    ];
    const idx = want.map((p) => r.order.indexOf(p));
    ok(
      idx.every((i, k) => i >= 0 && (k === 0 || i > idx[k - 1])),
      'one button: launch, booster caught, set on the mount, ship caught, restacked, in that order',
      r.order.join(' > '),
    );
    ok(
      r.cam && r.btnOff && r.again && r.stack && !r.held && r.sVis && Math.abs(r.bY) < 0.01 && Math.abs(r.sY) < 0.01,
      'it ends stacked on the mount and the button comes back',
      r.secs.toFixed(0) + ' s',
    );
    // the launch camera turns between the director, the cruise ship's bow and the cockpit, director for the catches
    const rot = await page.evaluate(() => {
      const x = __x1,
        F = x.F9,
        { ST, STT } = F.dbg,
        seen = new Set();
      x.f9Count();
      let atCatch = null;
      for (let n = 0; n < 8000 && x.G.f9cam; n++) {
        x.f9Tick(0.05);
        if (!x.G.f9cam || !F.dbg.f9Cam(0.05) || !x.G.f9cam) {
          if (x.G.f9cam) seen.add(x.G.f9cam.view === 1 ? 'cockpit' : '?');
          continue;
        }
        seen.add(['director', 'ship', 'cockpit'][x.G.f9cam.ri]);
        if (F.auto === 'launch' && ST.mode === 'launch' && ST.t > STT.lbEnd && atCatch == null) atCatch = x.G.f9cam.ri;
      }
      // clicking during the show switches camera and holds it
      x.f9Count();
      for (let n = 0; n < 100; n++) x.f9Tick(0.05);
      const lbl = () => document.getElementById('bLaunch').textContent,
        clicks = [lbl()];
      for (let k = 0; k < 3; k++) {
        x.f9Count();
        x.f9Tick(0.05);
        for (let n = 0; n < 400; n++) F.dbg.f9Cam(0.05); // 20 s: a hand-picked camera stays put
        clicks.push(lbl() + (x.G.f9cam.view === 1 ? ' (cockpit view)' : ''));
      }
      const live = !document.getElementById('bLaunch').disabled;
      x.setView(0); // leaving for a race view: the next click comes back to the director
      x.f9Tick(0.05);
      clicks.push(lbl());
      x.f9Count();
      x.f9Tick(0.05);
      clicks.push(lbl());
      x.G.f9cam = null;
      while (F.auto) x.f9Tick(0.05);
      return { seen: [...seen], atCatch, ended: !x.G.f9cam, clicks, live };
    });
    ok(
      rot.live &&
        rot.clicks.join('|') ===
          'Camera: Director|Camera: Cruise ship|Camera: Cockpit (cockpit view)|Camera: Director|Camera: race|Camera: Director',
      'during the show the button switches camera on each click and holds it',
      rot.clicks.join(' > '),
    );
    ok(
      ['director', 'ship', 'cockpit'].every((m) => rot.seen.includes(m)) && rot.atCatch === 0 && rot.ended,
      'the launch camera rotates director, cruise ship, cockpit; the catch is on the director',
      rot.seen.join(', '),
    );
    // SI races with the pad loaded and a flight under way, and never touches the tower or the vehicles
    const lap = await page.evaluate(() => {
      const x = __x1;
      x.G.paused = true;
      x.reset('demo');
      x.f9Launch();
      let laps = 0,
        prev = null;
      for (let i = 0; i < 200 * 200; i++) {
        x.simStep();
        if (i % 10 === 0) x.f9Tick(0.05);
        const e = x.G.s.p[1];
        if (prev !== null && prev < 0 && e >= 0) laps++;
        prev = e;
        if (x.G.s.crash) return { crash: x.G.s.crash, laps };
      }
      return { laps };
    });
    ok(
      !lap.crash && lap.laps >= 3,
      'SI flies three laps past the Starship pad without a hit',
      lap.crash || lap.laps + ' line crossings',
    );
    await H.shot(page, 'starship_pad');
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
  },
  // no shader is built mid-flight: every material is compiled when the launch site loads, and the engine lights are
  // never hidden (hiding a light rebuilds every material's shader: a stall of up to a second or more on a phone)
  // the launch cloud stays within its smoke budget: no more than about 8 layers of puffs over the screen (it was 50)
  async smoke(b) {
    const { page, errors, ctx } = await H.open(b, SSP);
    await H.startSI(page);
    await page.waitForFunction('__x1.F9.ready', null, { timeout: 120000 });
    const r = await page.evaluate(() => {
      const x = __x1,
        F = x.F9,
        ST = F.dbg.ST,
        out = [];
      x.f9Count();
      x.G.f9cam.man = true;
      x.G.f9cam.ri = 0;
      let n = 0;
      for (const t of [3, 5, 8]) {
        while (ST.t < t && n++ < 4000) {
          F.dbg.f9Cam(1 / 30);
          x.f9Tick(1 / 30);
        }
        out.push([t, +ST.sm.layers.toFixed(1), +ST.sm.keep.toFixed(2), +ST.sm.drawn.toFixed(1), ST.sm.p.length]);
      }
      x.f9CamEnd();
      while (F.auto) x.f9Tick(0.1);
      return out;
    });
    const drawn = r.map((e) => e[3]); // cover actually drawn, estimated
    ok(
      Math.max(...drawn) < 11,
      'launch smoke stays within its budget (layers of puffs over the screen)',
      JSON.stringify(r),
    );
    ok(errors.length === 0, 'no page errors', errors.join(' | ') || undefined);
    await ctx.close();
  },
  async shaders(b) {
    for (const [f, nm] of [
      [F9, 'Falcon 9'],
      [SSP, 'Starship'],
    ]) {
      // a browser of its own: a whole launch rendered in the software GPU leaves it too busy for the next page
      const ob = await H.launch(),
        { page, errors, ctx } = await H.open(ob, f);
      await H.startSI(page);
      await page.waitForFunction('__x1.F9.ready', null, { timeout: 120000 });
      await page.waitForTimeout(1500);
      const r = await page.evaluate(() => {
        const x = __x1,
          R = x.renderer,
          F = x.F9;
        R.setAnimationLoop(null);
        const p0 = R.info.programs.length;
        x.f9Count();
        let n = 0;
        while (n++ < 6000 && (F.cd != null || F.tau >= 0 || F.auto)) {
          x.f9Tick(0.05);
          if (n % 20 === 0) {
            R.render(x.scene, x.cam);
            R.getContext().finish(); // let the software GPU keep up, or the next page waits on its queue
          }
        }
        x.f9CamEnd();
        return { p0, p1: R.info.programs.length, steps: n };
      });
      ok(r.p1 === r.p0, nm + ': no shader built during a whole launch', r.p0 + ' -> ' + r.p1 + ' programs');
      ok(errors.length === 0, nm + ': no page errors', errors.join(' | ') || undefined);
      await ctx.close();
      await ob.close();
    }
  },
};

(async () => {
  const want = process.argv.slice(2);
  const names = want.length ? want : Object.keys(checks);
  const b = await H.launch();
  for (const n of names) {
    if (!checks[n]) {
      console.log('no check called ' + n + '. There are: ' + Object.keys(checks).join(', '));
      process.exitCode = 2;
      continue;
    }
    console.log(n);
    try {
      await checks[n](b);
    } catch (e) {
      ok(false, n + ' ran to the end', String((e && e.message) || e).split('\n')[0]);
    }
  }
  await b.close();
  const bad = results.filter((r) => !r.ok);
  console.log(
    '\n' +
      (results.length - bad.length) +
      ' of ' +
      results.length +
      ' passed' +
      (bad.length ? ', ' + bad.length + ' FAILED' : ''),
  );
  if (bad.length) process.exitCode = 1;
})();
