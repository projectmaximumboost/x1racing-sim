# X1 SkyRacer Flying Car Race Sim

X1 SkyRacer Flying Car Race Sim: a browser flight simulator and air race for the X1 SkyRacer, in three worlds.

The SkyRacer is at the concept and design stage. Aero and propulsion numbers in this sim are estimates, not test data. X1 Racing is uncrewed and remotely piloted; the 500 lb in the seats is ballast.

## Play

Open `dist/X1_SkyRacer_Sim_standalone.html` in Chrome, from a web server (it loads the launch sites' model packs from beside the page). It needs internet to load Three.js and fonts. Press H in the game for controls. One page holds every world; the address picks one (`#starbase`, `#kennedy`, `#happyplace`; Starbase if none), and CHOOSE YOUR WORLD switches between them.

**Kennedy** (`src/worlds/kennedy/`): the race over the water with a Falcon 9 on a launch pad beside the course: a launch in the opening sequence, a T-minus countdown (C, or the Launch F9 button, while the SI is flying) and a Starlink train in twilight. It loads `X1_SkyRacer_F9.glb` from the folder the page is served from.

**Starbase** (`src/worlds/starbase/`): the same course with the Starship launch tower on that shore instead: the tower, chopsticks, QD arm, Super Heavy and Starship from the Starship launch page (`src/worlds/starbase/26_tower.js`, model `X1_SkyRacer_Starship.glb`, loaded from beside the page like the Falcon 9 one). The Starship button (or C) runs the whole show: the T-10 countdown and launch, the booster caught by its grid fins, lowered onto the mount, the chopsticks opening and climbing to the top of the tower, then Starship's belly-flop return, flip and catch at the top, lowered onto Super Heavy: stacked and ready to fly again. The launch camera uses the launch page's director shots and hands back your view at the end; any view change ends it early.

**HAPPYPLACE** (`src/worlds/happyplace/`): the night race: the same sim flown over Martiansville Lagoon at night, on two lanes, loops stacked one above the other (lower lane 30 m, upper lane 90 m; the drone rings run along the foot and the top of the start/finish window, 12 m below and above the racing lines), counterclockwise. Laps 1-2 are on the lower lane, 3-4 on the upper, then back down; the climb and the descent share one danger zone, between two drone windows: the danger zone box at the loop's south-west corner (the second half of the west turn) and the start/finish window at the end of the south straight; the virtual path climbs or descends the 60 m across those 280 m, and the SI slows to 26 m/s for it. The single start/finish gate is on the lower lane (start/finish is one big drone window across both levels with a bar between them: the lower pane is the gate, the upper pane times the upper loop). The change of lane happens in the danger zone (amber hazard-striped drone edges, an amber-and-black checkered drone window at its start, and a blinking DANGER ZONE sign in drones for the crowd, outboard round the south-west corner into the south straight; amber on the maps), and START FINISH stands in drone letters, stacked, outboard of the start/finish window facing the south shore. The HUD calls the change: a chip under the timing says which lane the lap is on, and a cue below it comes up 400 m before the zone (CHANGE TO UPPER/LOWER LANE, with the distance), turns to CLIMB or DESCEND with the height to make inside it, and says HOLD on laps that stay in their lane. Every marker is a light-show drone: both edges of each loop (the inner edge runs through the three turn columns), the danger zone, the start/finish window and the turn columns; the path ribbon's chevrons show the way. The park is laid out from satellite imagery: the lagoon's shoreline and its three islands are traced from it and scaled to its 40 acres, and the pavilions, SPACEBALL (a faceted geodesic sphere floating over the plaza, with the crystal sculpture in front), the buildings at the front of the park, the perimeter waterway and the paddock (east of the north-east pavilions) are where the map has them. The out lap crosses the waterway, runs along the north-east inlet and over the footbridge into the lagoon. The loop is an oval (two 160 m straights, 105 m turns; about 370 x 210 m), 40 m from the crowded shoreline; it flies over the Eagle Gardens stage and the islands, which are kept clear. Rules on top of the lap timing: track limits (+2 s), the wrong level at a turn marker or crossing the crowd line voids the lap, and the park's structures are solid. The SI demo flies at the machine's limits (up to 2,000 hp on boost; laps of about 26 s on the level laps and 29.5 s on the laps that change lane): it plans the turns a little past the load factor the machine can sustain, uses boost for extra bank, lifts the nose with the bank to cancel the forward thrust of the canted rear lift fans so it holds its planned speed through the turns, makes the danger-zone climbs and descents, and in hard turns (past 25 degrees of bank) uses the rear pushers' differential thrust to help the nose round. The SkyRacer's navigation lights: red and green strips round the outboard third of all four fan housings (red on the left fans, green on the right), white on the tail, a strobe on the spine, a red beacon under the belly and a landing light in the nose. The Fireworks button (or O) runs a fireworks show all race long from three launch barges in the middle of the lagoon: volleys every second or two bursting over the upper lane, a salvo every 20-30 s. Its sources are `src/worlds/happyplace/` (course, drones, park, night and rules); it needs no model packs.

## Loading screen

The sim opens on a black screen with the X1 Racing logo and a boost gauge. Under it the words PROJECT, MAXIMUM, BOOST beat in like a heartbeat, one a beat. The needle follows the load, moving like the needle on the MACSBOOST jet racer game (up to idle at once, a loose spring, a fast flutter near MAX and a buzz against the stop at full boost), and never reaches full boost before 1.5 s however fast the load is. At full boost it holds 0.5 s, then waits as the jet racer game does: CLICK TO ENTER under the gauge, BOOST beating lub-dub out of the screen. A click, tap, key or controller button sends it out by one of three 3D moves picked at random (a dive through the gauge's hub, a hangar door, a spin into the distance) onto the opening sequence. It waits for the click every time the game loads; changing world from CHOOSE YOUR WORLD is not a load of the game and shows no logo or gauge at all, just the world's name on black until the sim is drawn. The loader is a small script at the top of `src/shell.html`, so it shows before Three.js has downloaded; `tests/loader_needle.js` checks its timing with a fake clock.

**Choose your world.** The first key, click, tap or controller button on the opening opens CHOOSE YOUR WORLD over it: a View-Master style reel floating and turning, with a screenshot of each world in its windows (`src/worlds/<world>/slide.jpg`). Left and right turn the reel (it also turns on its own until touched), Enter, Space, A or a tap on the top slide picks, Escape or B goes back. The world you are in starts the sim (Race here); another switches to it: the address changes to that world and the page reloads into it, and its first key then starts the sim without the reel. The reel is `src/game/23_worlds.js`; the worlds are the `WORLDS` table in `tools/build.py`.

## Build

    python3 tools/build.py

One source tree builds one page, `dist/X1_SkyRacer_Sim.html` (and `_standalone.html`, the full document; the one without is for the published artifact, which the host wraps). The sim is `src/game/`, shared by every world. Each world adds the files in its folder under `src/worlds/` and can stand in for shared ones (see `WORLDS` in `tools/build.py`): Starbase adds the Starship tower (`26_tower.js`, the launch page's tower code) and its hooks into the sim (`26_starship.js`); Kennedy adds the Falcon 9 pad (`26_falcon9.js`); HAPPYPLACE brings its own course and its own drones, park and night in place of the spires, the shore and twilight, with Kennedy's launch-site module built in switched off. Starbase and Kennedy fly `src/course.js`. The build sets `F9_ON` (a launch site on the shore) and `EPC_ON` (HAPPYPLACE) for each world. Every world's whole script goes into the page as a function and the page runs the one in the address, so the worlds never share a scope. The airframe model, logo, liveries and slides are embedded once.

The build stops with a message if any world's joined script does not parse (Node's syntax check, which also catches a `let` or `const` declared twice across files), if a top-level function is declared in two files, or if the `window.__x1` debug export names something that does not exist. The files in `src/game/` share one scope, so these are the mistakes that are easy to make.

## Controls

The right stick does the flying. Sideways banks, and at speed the turn is coordinated for you. Forward accelerates, centred holds the speed you let go at, back brakes. There is no separate thruster control: the flight computer sets the pushers and the nose-down pitch for the best acceleration that does not cost height. Boost is a button (Space, Shift, either trigger). Full stick sideways is the steepest bank the machine can hold level at that speed (below about 45 m/s holding boost buys more, eased in and out); pinning it there with the speed stick centred or back means tighter, so the pushers drop to their 10% cooling flow and the speed bleeds (down to about 20 m/s) to shrink the radius. Short of the stop, or with the speed stick forward, a turn is flown at the speed you ask for. The left stick is yaw and climb.

On a phone or tablet there is one stick under the right thumb and a Boost button under the left. Take off, Land and Back to pad are on screen and in the swipeable menu row.

In the cockpit view the dash screen shows a camera under the nose, looking forward and down, beside a north-up map with your position and heading.

## Liveries

Y, or the Livery button, steps through three paint schemes: all white, the black XXONE 51 and the red Yonder 01. The choice is remembered. Each livery is a paint map for the body, colours for the wings, ducts and pushers, and decals for the numbers and lettering, which fold with the wings. They come from the design repo's livery viewers; `tools/livery/pack.py` packs them into `src/liveries.json`, which the build embeds.

## Leaderboard

Best clean lap per X handle. Press B or Leaderboard in the menu. A new personal best offers a ready-made post for X. On x1racing.com the board lives in the site's Supabase database; see `docs/LOVABLE_LEADERBOARD.md`.

## Cruise ships

Two cruise ships sit in the infield. They load from a separate file once the sim is running, so the sim starts as fast as before. They are on by default as Max detail; K or the Max detail button turns them off, and that choice is remembered. With SI flying, the Ship view (its button only shows in SI mode) watches from the upper sun-deck rail and picks the best of the two ships automatically. The ships load from `X1_SkyRacer_Ships.bin`, which must sit in the same folder as the sim HTML on the web server. Browsers block this load when the sim is opened straight from disk, so test it from a web server.

The ship is the PLE "Large Cruise Ship" from the Unity Asset Store (Standard EULA, Single Entity licence). The EULA does not allow the raw model files to be redistributed, so `X1_SkyRacer_Ships.bin` is a scrambled pack that only the sim reads, and it is kept out of git. Rebuild it from the asset's FBX with:

    python3 tools/ship/fbx2ships.py LargeCruiseship_RotatingRadars.fbx dist

## Motion simulators

The sim can drive a 3-DOF motion seat: pitch, roll and yaw, up to 180° either way (a 2-DOF seat ignores yaw). Run `python3 tools/motion/x1_motion_link.py --udp <rig address>:4123` on the PC, then switch it on in the sim's Motion seat panel (the menu's Motion seat button: on/off, pitch and roll intensity, yaw, where the screen is, and a live picture of the seat commands), or open the sim with `?motion` on the end of the address. A small helper is needed because browsers can't send UDP. It streams a 64-byte UDP packet, 100 a second, with ready-to-use pitch and roll commands plus the raw motion cues, and it levels the seat whenever the sim is paused, crashes, resets or stops sending. Setup, packet layout and safety notes are in [`tools/motion/README.md`](tools/motion/README.md).

## Layout

| Folder | Holds |
| --- | --- |
| `src/physics.js` | Flight model, flight computer, course builder, SI pilot, autoland |
| `src/ldboost.b64` | BOOST for the loading gauge: the image from the MACSBOOST jet racer game's gauge, cut from the MACSBOOST wordmark |
| `src/course.js` | Spires, launch pad, shoreline, SI launch route (Starbase and Kennedy) |
| `src/game/*.js` | The sim, shared by every world, one file per part: scene, craft, input, race, cameras, ships, TV, VR, HUD, touch, leaderboard, intro, CHOOSE YOUR WORLD, dash screen, motion output. Joined in file-name order into one script with the world's own files. |
| `src/worlds/starbase/` | Starship tower, stack and catches; also the standalone Starship launch page (`tools/build_starship.py`) |
| `src/worlds/kennedy/` | Falcon 9 launch pad |
| `src/worlds/happyplace/` | HAPPYPLACE night race: course, drones, park, night sky and rules |
| `src/shell.html` | Page layout and help screen |
| `src/style.css` | Styles |
| `docs/` | Leaderboard SQL and the Lovable setup prompt |
| `airframe/` | Copies of the airframe data, with their source in `SOURCE.md` |
| `tests/` | Flight-model checks (Node only) and `browser/` checks of the built pages |
| `tools/` | Build script; `livery/` packs the liveries; `motion/` holds the motion-seat helper and its README; `f9/` reduces the Falcon 9 model |

## Tests

Run from `tests/` with Node, for example `node lap.js`. No install is needed.

| Test | Checks |
| --- | --- |
| `lap.js` | SI flying laps and spire clearance |
| `happyplace_lap.js` | HAPPYPLACE night race: SI from the paddock through four laps, gate, level changes, tube and crowd-line clearance |
| `happyplace_player.js` | HAPPYPLACE night race flown through the player's controls (a virtual pilot on the sticks, the game's auto-thrust and flight computer); `X1PHYS=path` compares another flight model |
| `thrust_map.js` | Thrust and power map: cruise power, best acceleration and where the forward force comes from at each speed, sustained turns, and the speed effect of the nose in a bank |
| `top_speed.js` | Top speed against the fan-tilt trim study |
| `lto_energy.js` | Pack energy in and out per lap |
| `autoland.js` | Autoland from points around the course |
| `yaw_response.js` | Yaw stick response in hover and at speed |
| `boost_trigger.js` | Power limit against left trigger position |
| `takeoff_hover.js` | Takeoff, rock-back and hover drift |
| `si_launch.js` | SI launch route clearance and gate entry |
| `autothrust.js` | Speed control: acceleration, top speed, and height held through boost, hold, brake and turns |

`tests/browser/` checks the built page in a headless browser: every world boots, CHOOSE YOUR WORLD, SI lap times, the dash screen, the liveries, the intro on phone sizes, ship and launch-pad flags, the motion packets, and the motion helper end to end. Screenshots land in `tests/browser/out/`.

    npm i playwright
    python3 tools/build.py
    node tests/browser/run.js          # or name checks: node tests/browser/run.js dash motion

The race checks fly Kennedy. The ship checks are skipped without `dist/X1_SkyRacer_Ships.bin`.

## Baseline

SI flying laps run about 60.4 to 60.6 s on the current course. With the stick held forward the SkyRacer reaches about 176 mph, and about 195 mph on boost (1,500 hp continuous, 2,000 hp boost) for as long as the pack lasts.

## Branches

`main` is the trunk and builds X1 SkyRacer Flying Car Race Sim. The older `falcon9` branch predates the single source tree and is no longer needed. Iterations use `iter/<area>-<what>`, and commit messages start with the area, such as `Sim: ...` or `Course: ...`.
