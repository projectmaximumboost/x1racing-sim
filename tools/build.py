#!/usr/bin/env python3
"""Build X1 SkyRacer Flying Car Race Sim, one page holding every world, from one source tree.

  dist/X1_SkyRacer_Sim.html             page content only (published as the artifact)
  dist/X1_SkyRacer_Sim_standalone.html  the full document (opens directly in a browser)

The sim itself is src/game/*.js (with src/physics.js and src/shell.html, src/style.css). Each world adds its own files
from its folder under src/worlds/ and may stand in for some of the shared ones:

  starbase    src/worlds/starbase/   the Starship tower, stack and catches (26_tower.js, the launch page's tower code,
                                     and 26_starship.js, its hooks into the sim); loads X1_SkyRacer_Starship.glb
  kennedy     src/worlds/kennedy/    the Falcon 9 launch pad (26_falcon9.js); loads X1_SkyRacer_F9.glb
  happyplace  src/worlds/happyplace/ the night race over Martiansville Lagoon: its own course and its own spires (drone
                                     loops), land (the park) and sky (night) in place of 04, 05 and 22

Starbase and Kennedy fly the course over the water, src/course.js. Every world's whole script (physics, course, sim and
its own files) goes into the page as a function; the page runs one of them, the world named in the address (#starbase,
#kennedy, #happyplace), Starbase if none. CHOOSE YOUR WORLD (src/game/23_worlds.js) switches world by changing that
and reloading. Each world's slide on the reel is src/worlds/<world>/slide.jpg. The page loads its launch site's model
packs (X1_SkyRacer_F9.glb, X1_SkyRacer_Starship.glb, X1_SkyRacer_Ships.bin) from the folder it is served from.

Before writing anything each world's script is checked:
  - it must parse (node --check, which also catches a let/const declared twice across files)
  - no top-level function may be declared twice across its files
  - every name in the window.__x1 debug export must be declared somewhere

Run from anywhere: python3 tools/build.py"""
import base64, datetime, json, os, re, shutil, subprocess, sys, tempfile

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

# the worlds, in the order of the reel: id, name, line under it, F9_ON (a launch site on the shore), the files it adds
# where the launch site goes (just before 27_starlink.js), the shared files it stands in for, and its course
WORLDS = [
    ("starbase", "Starbase", "Starship, the tower and the chopstick catches", "true",
     ["starbase/26_tower.js", "starbase/26_starship.js"], {}, "src/course.js"),
    ("kennedy", "Kennedy", "Falcon 9 on the pad, the race over the water", "true",
     ["kennedy/26_falcon9.js"], {}, "src/course.js"),
    # HAPPYPLACE has no launch site: Kennedy's module is built in switched off (F9_ON false), for the names the sim calls
    ("happyplace", "HAPPYPLACE", "The night race over Martiansville Lagoon", "false",
     ["kennedy/26_falcon9.js"],
     {"04_spires.js": "happyplace/04_drones.js", "05_land.js": "happyplace/05_park.js", "22_twilight.js": "happyplace/22_night.js"},
     "src/worlds/happyplace/course.js"),
]
SLOT = "27_starlink.js"  # the world's own files go in just before this one

# src/game/*.js are sections of one script, joined in file-name order (they share one scope)
ALL = sorted(f for f in os.listdir(os.path.join(R, "src/game")) if f.endswith(".js"))
parts = {f: rd("src/game/" + f) for f in ALL}
for w in ("starbase", "kennedy", "happyplace"):
    for f in sorted(os.listdir(os.path.join(R, "src/worlds", w))):
        if f.endswith(".js") and f != "course.js":
            parts[w + "/" + f] = rd("src/worlds/" + w + "/" + f)

def joined(files):
    # each file is plain top-level statements; together they run inside one strict-mode function, so nothing leaks
    return "(()=>{'use strict';\n" + "\n".join(parts[f] for f in files) + "\n})();\n"
phys = rd("src/physics.js").replace("if(typeof module!=='undefined')module.exports=X1P;", "")
phys = re.sub(r"if\s*\(typeof module\s*!==\s*['\"]undefined['\"]\)\s*module\.exports\s*=\s*X1P;", "", phys)
strip_mod = lambda t: re.sub(r"if\s*\(typeof module\s*!==\s*['\"]undefined['\"]\).*", "", t)


def check(script, files, game):
    """Fail the build on the mistakes a shared scope makes easy."""
    errs = []
    # 1. a top-level function declared in two places (the later one silently wins)
    seen = {}
    for f in files:
        for m in re.finditer(r"^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)", parts[f], re.M):
            if m.group(1) in seen and seen[m.group(1)] != f:
                errs.append(f"function {m.group(1)} is declared in both {seen[m.group(1)]} and {f}")
            seen.setdefault(m.group(1), f)
    # 2. every shorthand name in the window.__x1 export exists
    m = re.search(r"window\.__x1\s*=\s*\{", game)
    if m:
        i, depth, top, cur = m.end(), 1, [], ""
        while depth and i < len(game):
            c = game[i]
            if c in "{([":
                depth += 1
            elif c in "})]":
                depth -= 1
            if depth == 1 and c == ",":
                top.append(cur)
                cur = ""
            elif depth >= 1:
                cur += c
            i += 1
        top.append(cur)
        everything = script
        for item in top:
            name = item.strip()
            if not re.fullmatch(r"[A-Za-z_$][\w$]*", name):
                continue  # key: value, or a method
            if name in ("THREE",):
                continue  # loaded from the CDN, not declared here
            n = re.escape(name)
            if not re.search(r"(?:\b(?:const|let|var)\s[^;]*?[\s,]|\b(?:const|let|var)\s+)" + n + r"\s*=|\bfunction\s*\*?\s*" + n + r"\b|\bclass\s+" + n + r"\b", everything):
                errs.append(f"window.__x1 exports {name}, which is not declared anywhere")
    # 3. the whole script parses; this also reports a let/const declared twice
    node = shutil.which("node")
    if node:
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as t:
            t.write(script)
        r = subprocess.run([node, "--check", t.name], capture_output=True, text=True)
        os.unlink(t.name)
        if r.returncode:
            tail = [l for l in r.stderr.strip().splitlines() if l.strip()]
            errs.append("the joined script does not parse: " + (tail[-1] if tail else "syntax error"))
            for l in tail[:4]:
                errs.append("    " + l[:200])
    else:
        print("note: node not found, syntax check skipped")
    if errs:
        print("BUILD FAILED")
        for e in errs:
            print("  " + e)
        sys.exit(1)


build = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
worlds_data = json.dumps([
    {"id": i, "name": n, "sub": sub,
     "img": base64.b64encode(open(os.path.join(R, "src/worlds", i, "slide.jpg"), "rb").read()).decode()}
    for i, n, sub, *_ in WORLDS
])
glb = base64.b64encode(open(os.path.join(R, "airframe/X1_SkyRacer_FanTilt_web.glb"), "rb").read()).decode()
shell = rd("src/shell.html").replace("@@CSS@@", rd("src/style.css")).replace("@@LOGO@@", rd("src/logo.b64"))
flag = rd("src/x1flag.b64").strip()
liveries = rd("src/liveries.json").strip()   # XXONE 51 and Yonder 01: tools/livery/pack.py
head = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>[hidden]{display:none!important}</style></head><body>'
os.makedirs(os.path.join(R, "dist"), exist_ok=True)

worlds_js = []
for wid, name, sub, f9, add, rep, crs_path in WORLDS:
    files = []
    for f in ALL:
        if f == SLOT:
            files += add
        if f in rep:
            files.append(rep[f])
            continue
        files.append(f)
    game = joined(files)
    happy = "true" if wid == "happyplace" else "false"
    script = (phys + "\n" + strip_mod(rd(crs_path)) + "\n"
              + game.replace("@@BUILD@@", build).replace("@@F9@@", f9).replace("@@EPC@@", happy).replace("@@WORLD@@", wid))
    check(script, files, game)
    script = script.replace("@@X1FLAG@@", flag)
    # each world is a function, run by the boot script below for the world in the address
    worlds_js.append("<script>(window.X1W = window.X1W || {})['" + wid + "'] = function () {\n" + script + "\n};</script>\n")
    print(f"  world {wid}: {len(script)/1e6:.2f} MB of script")
boot = """<script>
(() => {
  // the world: the one in the address, else the last one picked in this tab, else the first on the reel
  const ids = Object.keys(window.X1W), h = location.hash.slice(1);
  let w = ids.includes(h) ? h : '';
  try { if (!w && ids.includes(sessionStorage.getItem('x1world'))) w = sessionStorage.getItem('x1world'); } catch (e) {}
  w = w || ids[0];
  try { sessionStorage.setItem('x1world', w); } catch (e) {}
  try { if (location.hash !== '#' + w) history.replaceState(null, '', '#' + w); } catch (e) {}
  window.X1WORLD = w;
  addEventListener('hashchange', () => { const n = location.hash.slice(1); if (ids.includes(n) && n !== w) location.reload(); });
  window.X1W[w]();
})();
</script>
"""
# three.js loads with CORS, so an error inside it is reported in full, not as "Script error."
sh = shell.replace('<script src="https://cdn.jsdelivr.net/', '<script crossorigin="anonymous" src="https://cdn.jsdelivr.net/')
out = (sh.replace("@@TITLE@@", "X1 SkyRacer Flying Car Race Sim").replace("@@X1FLAG@@", flag).replace("@@LDBOOST@@", rd("src/ldboost.b64").strip())
       + '<script id="glb" type="text/plain">' + glb + "</script>\n"
       + '<script id="liveries" type="application/json">' + liveries + "</script>\n"
       + '<script id="worldsData" type="application/json">' + worlds_data + "</script>\n"
       + "".join(worlds_js) + boot)
open(os.path.join(R, "dist/X1_SkyRacer_Sim.html"), "w", encoding="utf-8").write(out)
open(os.path.join(R, "dist/X1_SkyRacer_Sim_standalone.html"), "w", encoding="utf-8").write(head + out + "</body></html>")
print(f"built X1_SkyRacer_Sim  {len(out)/1e6:.2f} MB")
