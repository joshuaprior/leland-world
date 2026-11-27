# Leland World Roadmap

## Done
- **Demo**: Hometown, 3 quests, pistol, shotgun, bow, grenades, durability and repair, 4 fruit powers from a boss, DualSense support.
- **Expansion step 1, Foundations**: walk-in buildings with doors, floors and stairs (hospital roof), XP and levels, quest log, minimap, saving with Continue / New Game.
- **Expansion steps 2-6** (built 2026-11-26/27 and headless-tested end to end):
  - **Areas**: Whispering Woods, Rust City, Fort Granite, Skull Island.
  - **Story**: 24 quests.
  - **Enemies**: 5 bosses (Giant, Zombie Bear, The Tank, The General, Captain Goldbones with fear-wave and iron-will attacks) and 5 new zombie types.
  - **Survivors**: Rusty, Doc Mira, Penny, Chef Bo and Hawk, each with a shop.
  - **Progression**: skill tree; 9 weapons with ★ upgrades; fire and ice grenades; 7 fruits × 3 moves, mastery and the Fruit Cabinet.
  - **Base and world**: base upgrades, crates, bounties, day/night with flashlight, music, big map, sailing the Lucky Lamb, and the ending screen.
- **GitHub Pages** (2026-11-26): online names and encrypted home names with Unlock, the names guard and pre-commit hook, save codes, version tags, README.

## Needs checking with real play (top priority)
- The live site after the first push: Unlock with the real password, and a save code moved from the home file to the site.
- Frame rate on the family computer in each area, especially the Woods (900 trees) and Rust City. If it's slow: lower `renderer.setPixelRatio`, the fog/camera far plane, tree counts, or zombie targets.
- Difficulty and balance: boss HP, zombie counts at night, XP curve (`need = 100 + (L-1)*70`), shop prices.
- Controller feel in the new menus and the fruit move buttons (L2/R1/R3).
- Whether kids find each quest location (beam and minimap marker).

## Known issues / rough edges
- Zombies have no pathfinding; they pile up against walls when you're indoors or on roofs.
- Bosses can follow you off ledges, but regular zombies can't climb stairs to rooftops well.
- The boat, the final boss and the bear are simple blocky models.
- Saving on the island respawns you at base on Continue; sail back from the Fort harbor.
- Turrets can target zombies outside the walls only within 30 units of the gate.
- Typing the Unlock password and save codes needs a keyboard (the controller can't type).
- `tools/test-playthrough.mjs` measures logic speed only; rendering speed isn't measured.

## Ideas for later (from the plans)
- Two-player split screen (one on controller, one on keyboard): the biggest extra.
- A quad bike in Rust City to get around faster.
- More fruit powers (e.g. a barrier fruit), more bounty types, base wall upgrades.
- Pathfinding for zombies (grid A* around buildings).
