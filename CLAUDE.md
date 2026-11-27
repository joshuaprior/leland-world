# Leland World

A first-person zombie-apocalypse shooter built by Joshua and his nephew Leland (a kid, so keep text, controls and difficulty kid-friendly). Live at **https://joshuaprior.github.io/leland-world/** (GitHub Pages, public repo).

## Home names (read this before touching any text)
- The fruit powers, the final boss and the boat have **online names** (Power Fruits, Captain Goldbones, the Lucky Lamb) and **home names** taken from a TV show. The home names must **never appear in any file in the repo**: not code, comments, docs, tests or commit messages.
- All player-visible names come from `LW.N` in `src/names.js`. Use `LW.N.Fruit`, `LW.N.King`, `LW.N.Ship` and so on in text, and `data-n="Key"` on static HTML. Never hard-code those names elsewhere.
- Home names are AES-GCM encrypted (PBKDF2-SHA256) in `src/names.home.enc.js`. Their source, `names.home.json`, is at the repo root, **gitignored** and on this computer only. It also holds `oldKeys` (for converting old saves) and `guardTerms`/`guardWords` (for the guard).
- To change the names or the password, edit `names.home.json`, then run `node tools/encrypt-names.mjs [password]`. Joshua knows the password.
- The start screen's Unlock decrypts the names and stores them in localStorage (`lelandworld.homeNames`), then reloads. To re-lock (testing only), run `LW.lockNames()` in the console and reload.
- Internal keys are neutral: fruits `stretch blaze frost spark dune lava shadow`, boss `goldbones`, boat/gate/quest `lamb`, skill `focus`.
- **The names guard:** `node tools/check-names.mjs` scans every file git would commit. A pre-commit hook in `.git/hooks/pre-commit` runs it with `--staged`. Never bypass it.

## Working with Joshua & Leland
- Optimize for getting to something playable fast; avoid long discussions.
- Planning uses the `html-planning-vibe` skill. Plans live in `.claude/html-plan-vibe/` (gitignored).
- They want **progress visibility** during long builds: keep `status/index.html` updated (gitignored, local only, auto-refreshes every 20 s) and post short chat updates every few files.
  - Update with `node status/update.mjs <taskId> <done|doing|todo> ["note"]`, `node status/update.mjs log "text"`, `node status/update.mjs finish "text"`. The step names and tasks live in `status/data.json`. Tasks carry `steps: [n,...]` (1-based), and the step pills compute their state from those. Keep the pills honest.
- They play with a **DualSense (PS5) controller over USB** as well as mouse and keyboard. Every feature needs a controller binding and must work in menus. Typing a password or a save code needs a keyboard.
- Be honest about what is and isn't playable or tested.

## Publishing (git + GitHub Pages)
- **Claude commits; Joshua pushes.** Commit only when Joshua says "publish" (or asks for a commit). Before committing, run `node tools/check-names.mjs` and the headless playthrough; don't commit if either fails.
- Bump `?v=N` on every `<script src>` in `index.html` with each publish: `node tools/bump-version.mjs`. GitHub Pages caches files for about 10 minutes.
- Pages serves `main` / root. Paths are case-sensitive online, so keep file names lowercase and paths relative.
- Saves are per site: the local `file://` game and the website have separate saves. Pause → Save code copies a save between them (`LW.save.exportCode/importCode`, format `LW3:` + base64).

## How it runs
- No build step. Open `index.html` in Edge or Chrome. Three.js **r128** is loaded from cdnjs as a classic global script.
- All code is classic scripts sharing the global `window.LW` namespace. **Load order in `index.html` matters**: names → names.home.enc → audio → music → gamepad → world → areas/* → fx → hud → menu → player → zombies → weapons → fruits → progression → base → daynight → travel → quests/story → quests → save → map → main.
- ES modules are not used because `file://` blocks module imports (and data-file fetches, which is why the encrypted names are a `.js` file).

## Architecture (src/)
| File | Role |
|---|---|
| `names.js` | `LW.N` online names; loads unlocked home names from localStorage; `LW.unlockNames(pw)`, `LW.lockNames()`; fills `[data-n]` elements. |
| `world.js` | Engine: colliders in a spatial grid (`W.addCollider`, `W.resolve`, `W.rayHit`), floors and stairs (`W.addFloor`, `W.groundAt`, `W.stairs`, `W.zigzag`), walk-in buildings (`W.building` with doors and inner walls), gates (`W.box(..., {gate})`, `W.openGate`, `W.gateShow`, `W.gateFloor`), water (`W.water`, `W.waterAt`, `W.deepAt`), and **instanced static drawing** (`W.addStatic` → `W.finalize()`). Static boxes must be added before finalize; afterwards `W.box` makes normal meshes. |
| `areas/*.js` | One file per area (`LW.areas.<key> = { name, bounds, hpMul, spawn:{target, table}, build(W) }`). Hometown (-94..94, -58..57), Woods (z -210..-58), City (x 106..300, z -210..-58), Fort (x 106..300, z -58..57), Island (x 400..560, z 120..300; separate, reached by sailing). Mainland bounds = `W.MAIN`; `W.B` switches to the island's bounds when you sail. Each area adds to `W.spots`. `fort.js` also defines the boat model `LW.models.lamb()`. |
| `zombies.js` | `Z.TYPES` (walker, runner, spitter, brute, boomer, soldier + bosses giant, bear, tank, general, goldbones). Spawning per area table near the player; zombies sleep beyond 110 and despawn beyond 140. `Z.damage(z, dmg, knock, {src, head, quiet})`, where src is gun/bow/melee/explosion/fruit/burn. Boss abilities are in `bossThink`. |
| `weapons.js` | 9 weapons in `WP.order` (number keys 1-9), stars 1-3, durability and repair, shared `WP.arrows`, grenades `{frag, fire, ice}`, projectiles, `WP.blast()` for area damage. |
| `fruits.js` | 7 fruits × 3 moves (display names are filled in from `LW.N.fruits`); mastery points (0/25/75) unlock moves 2 and 3; zones (lingering area effects), fruit cabinet, boss fruit drops. |
| `quests/story.js` | **All 24 story quests as data**, with step types collect/goto/activate/kill/talk/boss/fruit/return and `start`/`after` effects (msg, horde, openGate, rescue, unlock, give, spawnWeapon, sail). The file header documents the format. |
| `quests.js` | The engine for those quests. The first 4 quests come from the board (`board: true`); the rest auto-start in a chain. Includes the marker beam and quest log. |
| `base.js` | Survivors (spawn NPC, rescue, shops via `LW.menu`), workbench and base upgrades, turrets, garden, bunks, 23 supply crates, meal buffs, plus `LW.bounties`. |
| `progression.js` | XP, levels 1-30, skill tree (8 skills × 3 ranks), multipliers (`dmgMult(src)`, `reloadMul`, `speedMul`, `fruitCdMul`, `maxHp`). |
| `menu.js` | Generic list menu (mouse, keyboard, controller); `M.pay(scrap, parts)`. Opening a menu while one is open makes a **sub-menu** (`M.stack`): Esc/○ goes back. Never `close()` then `open()` (that grabs the mouse and hides the cursor). `M.money()` adds 🔩/⚙️ icons to any "N scrap"/"N parts" text. |
| `daynight.js`, `music.js`, `travel.js`, `map.js` | 12-minute day cycle and flashlight; procedural music; sailing and ending; minimap and big map. |
| `save.js` | localStorage key `lelandworld.save.v3`. Older `v2`/`v1` saves use old internal keys and are converted only once home names are unlocked (via `oldKeys`); until then the start screen asks to unlock. Each module has `serialize()`/`restore()`. `quests.restore` replays the `after` effects of finished steps (gates, rescues). Save codes: `exportCode`/`importCode`. |
| `main.js` | Scene, input, state machine (start/play/pause/dead), start-screen Unlock, pause-menu Save code, game loop, and `LW.cheat()` (unlocks everything). |
| `gamepad.js` | Standard mapping. Play: L2 fruit 1 (or sniper zoom), R1 fruit 2, R3 fruit 3, L1 grenade, D-pad up grenade type, D-pad down med kit, △ / D-pad left-right weapons, touchpad quest log, Share map, Options pause (△ in pause opens skills). Menus: D-pad/stick + ✕/○. |

## Gotchas learned the hard way
- **Changing pickups during `FX.update`**: taking a pickup can finish a quest step, which removes and adds pickups. Mark `p.taken` before calling `take()` and remove by `indexOf` (already fixed; keep it that way).
- Lights: use the fixed pool `LW.fx.light()`. Adding or removing lights at runtime forces shader recompiles.
- InstancedMesh needs `frustumCulled = false`.
- Floors: you can step up at most 0.65. Stairs use 0.32 risers and 0.55 treads. Ceiling slabs need a `hole` over stairwells, and the top step must touch a floor (the hospital stairwell bug).
- Step quest text may be a string or a function: always go through `stepText()`.
- Shell heredocs and `node -e` with template literals break on backticks and `${}`. For patches with JS template strings, write a `.cjs` file with Write and run that.
- `W.resolve` clamps to `W.B`: a test teleport while `W.B` is the island bounds gets clamped. Call `LW.travel.go('main')` first.
- Browsers won't grab the mouse (pointer lock) from an **Esc** press or right after leaving with Esc. `lockFailed` switches to state `'wait'` (the game is frozen) and shows the `#clickhint` overlay; a click (or ✕ on the controller) resumes.
- The big map (`LW.map.bigOpen`) pauses the game like a menu; only M/Esc/Tab/Q/E or ○/✕/Share close it, through `closeMap()`. Opened from the pause menu (`LW.map.fromPause`), it goes back to the pause menu; opened with M, it goes back to the game. With the mouse grabbed, Esc arrives as a `pointerlockchange`, not a keydown.
- Floating signs (`W.label`) size their canvas to the text; the sign's world width grows with long text.
- Zone edges without a wall, fence, river or tree line get rocks and fallen logs from `W.borders()` (list in `world.js`). Add new open edges there.
- Turret damage uses `src: 'turret'`: it gets no player skill bonus, and turret kills give no XP and don't count for quests or bounties.
- Everything inside `#hud` inherits `pointer-events: none`. Any clickable overlay inside it needs `pointer-events: auto` (the click screen bug). Tests must use trusted clicks (`Input.dispatchMouseEvent`) or `elementFromPoint` to catch this; `el.dispatchEvent` skips hit-testing.
- Spitters only spit with a clear line of sight (`canSee` via `W.rayHit`), and acid projectiles stop at walls.
- Line endings: `.gitattributes` forces LF. Patch scripts that match multi-line text fail on CRLF files; avoid `git stash` round-trips. Write patch scripts with the Write tool (shell heredocs mangle `\\n`).
- In headless test scripts, regexes inside the JS string sent to the page lose their backslashes (`/5/20/` breaks). Use `.includes()`.
- Headless frames can be very slow and the game caps dt at 0.05, so wall-clock waits are unreliable. Tests wait for rendered frames (`frames()` in test-fixes/test-controller) and use `LW.gameState()` (start/play/pause/wait/dead) to wait for the right state before each step.
- The start screen camera looks out of the base gate (set in main.js); the weapon models stay hidden until play. With a save, the save is **loaded at page start** (`preview`) so the start screen shows that base, and `B.previewTurrets` fires turrets at pretend targets. Continue reuses that load. New Game clears the save and reloads with sessionStorage `lw.newgame`, which skips straight to the click screen.
- Mouse look ignores single `movementX/Y` jumps over 250 and the first 2 moves after grabbing the mouse (Chrome/Windows pointer-lock glitch that flipped the view).
- Railings: `W.rail(x, z, w, d, y)` (0.85 tall; a normal jump, apex 1.28, clears it). `W.stairs` rails both sides of every step 0.9+ above the ground. `W.zigzag` rails the landings between flights, the stairwell drop beside the top landing, and with `opts.topOpen` (`-z`/`+z`/`far`) the top landing except the side you step off (skyscraper: `-z` onto the roof). `opts.holeRails` rails the stairwell hole in a tower lookout floor (Woods + Fort). The top landing of a tower is part of the lookout floor, so it has no edge rails.
- The camera height glides over stair steps (`P.camY`, rate dt*12); jumps, falls and changes over 0.7 snap instantly.
- In test scripts, top-level `const` in `Runtime.evaluate` persists across calls; wrap snippets in an IIFE to avoid redeclaration errors.
- Pause screen: clicking outside its buttons does nothing; CONTROLS (or Share on the controller) opens the controls list as a menu over it.
- Headless tests: wait until `LW.save` and `LW.pad` exist before driving the page, and hold fake buttons for at least ~300 ms. Shorter waits make tests flaky.

## Testing (tools/)
These run headless Edge over the DevTools protocol with SwiftShader. No packages; Node 22+.
- `node tools/test-playthrough.mjs index.html <outDir> [shots]` plays all 24 quests, menus, weapons and fruits, day/night and save/load, then takes screenshots. With `shots` it only takes screenshots.
- `node tools/test-controller.mjs index.html` runs a fake DualSense through start, move, shoot, reload, quest, menus and pause.
- `node tools/test-names.mjs <index.html | https URL> <password>` checks online names, wrong/right password, remembering, old-save conversion, save codes and lock. It prints only PASS/FAIL, never the names.
- `node tools/test-fixes.mjs index.html` checks play-test fixes: sub-menus and Esc back, cursor kept, Esc closes pause, the save-code menu, map pause, money icons and the bounty HUD.
- `node tools/check-names.mjs [--staged]` is the names guard.
- `node tools/eval.mjs index.html "<js expression>"` evaluates JS in a loaded game page.
- `node tools/screenshot.mjs <page.html> <out.png>`.
- Headless runs fine, but in-browser rendering speed on the family laptop is not verified.
