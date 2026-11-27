// The story: 24 quests across five areas, written as data. The quest engine (src/quests.js) runs them in order.
// Quests marked `board: true` are picked up at the quest board; the rest start on their own after the previous one.
//
// Step types:
//   collect  { item, at: [[x, z, y?]...] }             pick things up
//   goto     { at: [x, z], r, minY }                   reach a place (minY: must be up high, e.g. a rooftop)
//   activate { points: [[x, z, y?]...], label }       press E / ○ at each point
//   kill     { count, kinds?, horde }                  defeat zombies
//   talk     { npc, at: [x, z], say }                  talk to someone
//   boss     { kind, at: [x, z, y?] }                  defeat a boss
//   fruit    {}                                        choose a fruit power from the pedestals
//   return   {}                                        go back to the quest board
// Optional on any step: start / after: { msg, horde, openGate, rescue, unlock, give, spawnWeapon, sail }
LW.questData = [
  // ============================ HOMETOWN ============================
  { id: 'fuel', area: 'Hometown', board: true, title: 'Fuel Run', xp: 120,
    give: 'The generator is out of gas! Bring back 3 gas cans from the gas station. One is inside the shop.',
    steps: [
      { type: 'collect', item: 'gas', at: [[-15, -37], [-11, -45.4], [9, -27]], text: (n) => `Collect gas cans at the gas station (${n}/3)`,
        start: { horde: { at: [0, -36], n: 5, rMin: 6, rMax: 14 } } },
      { type: 'return', text: 'Bring the gas back to the quest board at base.' },
    ],
    reward: { unlock: 'bow', msg: 'Quest complete! You got the BOW!\nSwitch to it (6 / △). Hold to draw, let go to shoot. Pick your arrows back up!' } },
  { id: 'medicine', area: 'Hometown', board: true, title: 'Medicine Hunt', xp: 180,
    give: "Someone at base is sick. Search the hospital wards for a med kit. It's crawling with zombies!",
    steps: [
      { type: 'collect', item: 'medkit', at: [[-8, 1]], text: () => 'Search the hospital wards for the med kit.', start: { horde: { at: [0, 3], n: 7, rMin: 2, rMax: 14 } },
        after: { msg: 'Got the med kit! Uh oh... HERE THEY COME!\nRun back to base!', horde: { at: [0, 14], n: 12, rMin: 16, rMax: 26, aggro: 30, fast: true } } },
      { type: 'return', text: 'Bring the med kit back to base!' },
    ],
    reward: { unlock: 'grenades', msg: 'Quest complete! You got GRENADES!\nThrow one with G / L1. Stand back!' } },
  { id: 'fruit', area: 'Hometown', board: true, title: 'The Strange Fruit', xp: 300,
    give: 'A giant zombie guards strange swirly fruit at the shipwreck dock. Defeat it!',
    steps: [
      { type: 'boss', kind: 'giant', at: [60, 26], text: () => 'Defeat the giant zombie at the shipwreck dock!', start: { horde: { at: [58, 22], n: 6, rMin: 4, rMax: 14 } },
        after: { msg: 'The giant is down!\nStrange fruits appeared on the dock... choose ONE to eat.' } },
      { type: 'fruit', at: [58, 18], text: () => `Choose ONE ${LW.N.Fruit} and eat it.` },
    ],
    reward: { delay: 7, msg: 'HOMETOWN IS SAFE... for now.\nCheck the quest board: there\'s a way past the roadblock!' } },
  { id: 'road', area: 'Hometown', board: true, title: 'Clear the Road', xp: 200,
    give: 'The road north is blocked by fallen trees. There\'s a chainsaw in a house just south of the base. Grab it and cut through!',
    steps: [
      { type: 'collect', item: 'chainsaw', at: [[-62, 12]], text: () => 'Find the chainsaw in the house south of the base.' },
      { type: 'goto', at: [0, -55], r: 5, text: () => 'Cut through the roadblock north of town.',
        after: { openGate: 'woods', msg: 'VRRRMMM! You cut through the logs!\nThe road to WHISPERING WOODS is open!' } },
    ],
    reward: {} },

  // ============================ WHISPERING WOODS ============================
  { id: 'ranger', area: 'Whispering Woods', title: 'The Lost Ranger', xp: 250,
    give: 'A park ranger used to live in these woods. Maybe his station has clues about what happened here.',
    steps: [
      { type: 'goto', at: [-20, -76], r: 6, text: () => 'Find the ranger station.' },
      { type: 'collect', item: 'journal', at: [[-24, -82]], text: () => "Search the station for the ranger's journal.",
        after: { msg: 'The journal says: "Going up the RANGER TOWER\nto watch for that giant bear..."' } },
      { type: 'goto', at: [29, -90], r: 9, minY: 11, text: () => 'Climb to the top of the ranger tower.',
        start: { spawnWeapon: { weapon: 'crossbow', at: [34, -93, 12] } },
        after: { msg: 'No ranger... but he left his CROSSBOW up here!\nIt uses arrows and hits really hard.' } },
    ],
    reward: {} },
  { id: 'rusty', area: 'Whispering Woods', title: 'Sawmill Survivor', xp: 300,
    give: 'You hear someone yelling from the SAWMILL to the north-east!',
    steps: [
      { type: 'goto', at: [60, -146], r: 8, text: () => 'Get to the sawmill.' },
      { type: 'kill', count: 12, text: (n) => `Save the survivor! Defeat the zombies at the sawmill (${n}/12)`, start: { horde: { at: [60, -150], n: 12, rMin: 4, rMax: 16, aggro: 30 } } },
      { type: 'talk', npc: 'rusty', at: [62, -152], text: () => 'Talk to the survivor inside the sawmill.',
        say: 'Rusty: "Phew! Thanks, kid. I\'m a mechanic. Take me to your base and I\'ll UPGRADE your weapons. Here, take my SMG!"',
        after: { rescue: 'rusty', give: 'smg' } },
    ],
    reward: { msg: 'Rusty moved into your base!\nVisit him to UPGRADE your weapons with scrap and parts.' } },
  { id: 'doc', area: 'Whispering Woods', title: "Doc Mira's Herbs", xp: 300,
    give: 'Smoke is rising from the LAKE CABIN. Someone lives there!',
    steps: [
      { type: 'talk', npc: 'doc', at: [-50, -110], text: () => 'Visit the lake cabin.',
        say: 'Doc Mira: "A visitor! I\'m a doctor. Bring me 4 healing herbs from around the lake and I\'ll come help at your base."' },
      { type: 'collect', item: 'herb', at: [[-76, -118], [-17, -136], [-40, -166], [-76, -150]], text: (n) => `Collect healing herbs around the lake (${n}/4)` },
      { type: 'talk', npc: 'doc', at: [-50, -110], text: () => 'Bring the herbs back to Doc Mira.',
        say: 'Doc Mira: "Perfect! I\'ll make MED KITS for you at your base."', after: { rescue: 'doc' } },
    ],
    reward: { msg: 'Doc Mira moved into your base!\nShe can make med kits. Heal any time with H / D-pad down.' } },
  { id: 'fires', area: 'Whispering Woods', title: 'Signal Fires', xp: 300,
    give: 'The ranger\'s journal says lighting the 3 old SIGNAL FIRES will show the way to the bear\'s cave.',
    steps: [
      { type: 'activate', label: 'Light the signal fire', points: [[-60, -90], [62, -80], [-14, -168]], text: (n) => `Light the signal fires (${n}/3)`,
        after: { msg: 'The smoke trails all point north...\nto the BEAR CAVE!' } },
    ],
    reward: {} },
  { id: 'bear', area: 'Whispering Woods', title: 'The Zombie Bear', xp: 500,
    give: 'Something HUGE lives in the cave at the north end of the woods. Time to end it!',
    steps: [
      { type: 'boss', kind: 'bear', at: [0, -190], text: () => 'Defeat the Zombie Bear! Dodge sideways when it charges!',
        after: { msg: 'The Zombie Bear is down!\nIt dropped a strange fruit... grab it!' } },
    ],
    reward: {} },
  { id: 'bridge', area: 'Whispering Woods', title: 'Bridge to the City', xp: 300,
    give: 'The bridge east to RUST CITY is broken. Bring 4 planks from the sawmill to fix it.',
    steps: [
      { type: 'collect', item: 'plank', at: [[44, -137], [80, -143], [77, -170], [54, -152]], text: (n) => `Collect planks at the sawmill (${n}/4)` },
      { type: 'goto', at: [92, -130], r: 5, text: () => 'Fix the broken bridge on the east side of the woods.',
        after: { openGate: 'bridge', msg: 'Bridge repaired!\nRUST CITY is across the river.' } },
    ],
    reward: {} },

  // ============================ RUST CITY ============================
  { id: 'city', area: 'Rust City', title: 'Welcome to Rust City', xp: 350,
    give: 'Rust City is overrun. Fight your way in!',
    steps: [
      { type: 'goto', at: [118, -130], r: 7, text: () => 'Cross the bridge into Rust City.' },
      { type: 'kill', count: 15, text: (n) => `Clear the streets (${n}/15)`, start: { horde: { at: [135, -130], n: 15, rMin: 6, rMax: 20, aggro: 25 } } },
    ],
    reward: {} },
  { id: 'penny', area: 'Rust City', title: 'Penny the Trader', xp: 350,
    give: 'Someone is waving a flag from the APARTMENTS!',
    steps: [
      { type: 'goto', at: [145, -99], r: 6, text: () => 'Get to the apartments.' },
      { type: 'kill', count: 10, text: (n) => `Clear the apartment zombies (${n}/10)`, start: { horde: { at: [145, -108], n: 10, rMin: 2, rMax: 12, aggro: 20 } } },
      { type: 'talk', npc: 'penny', at: [139, -112], text: () => 'Talk to the survivor in the apartments.',
        say: 'Penny: "You\'re a lifesaver! I\'m a trader. At your base I\'ll swap scrap for parts, med kits and grenades."', after: { rescue: 'penny' } },
    ],
    reward: { msg: 'Penny moved into your base!\nTrade scrap with her for parts, grenades and med kits.' } },
  { id: 'chef', area: 'Rust City', title: 'Mall Rats', xp: 400,
    give: 'A chef is hiding in the MALL food court, but he\'s out of food.',
    steps: [
      { type: 'goto', at: [225, -133], r: 6, text: () => 'Get into the mall.' },
      { type: 'collect', item: 'food', at: [[213, -147], [237, -147], [225, -142]], text: (n) => `Find canned food in the mall (${n}/3)`, start: { horde: { at: [225, -150], n: 10, rMin: 3, rMax: 13 } } },
      { type: 'talk', npc: 'chef', at: [225, -160], text: () => 'Bring the food to the chef in the food court.',
        say: 'Chef Bo: "Food! I\'ll cook you meals that make you stronger. Oh, and take these FIRE GRENADES!"', after: { rescue: 'chef', unlock: 'fire' } },
    ],
    reward: { msg: 'Chef Bo moved into your base! He cooks power-up meals.\nFire grenades unlocked: switch grenade type with T / D-pad up.' } },
  { id: 'tower', area: 'Rust City', title: 'Top of the World', xp: 400,
    give: 'There\'s an old radio on top of the SKYSCRAPER. Climb the fire escape on its south side!',
    steps: [
      { type: 'goto', at: [185, -112], r: 9, minY: 19, text: () => 'Climb the skyscraper fire escape to the roof.' },
      { type: 'activate', label: 'Use the radio', points: [[189, -116, 20]], text: () => 'Use the radio on the roof.',
        after: { msg: 'Radio: "...the TANK... seen at the PLAZA...\nIt has the code to the Fort Granite gate..."' } },
    ],
    reward: {} },
  { id: 'tank', area: 'Rust City', title: 'The Tank', xp: 700,
    give: 'The Tank is at the PLAZA in the south-east of the city. Its front is armored: hit it from the side or behind!',
    steps: [
      { type: 'boss', kind: 'tank', at: [265, -190], text: () => 'Defeat The Tank at the plaza!',
        after: { openGate: 'fort', msg: 'The Tank dropped a GATE CODE!\nThe FORT GRANITE gate (south wall of the city) is open!' } },
    ],
    reward: {} },

  // ============================ FORT GRANITE ============================
  { id: 'fort', area: 'Fort Granite', title: 'Fort Granite', xp: 450,
    give: 'The old army base is full of soldier zombies. Their helmets are tough: aim for the head!',
    steps: [
      { type: 'goto', at: [200, -50], r: 7, text: () => 'Enter Fort Granite through the gate.' },
      { type: 'kill', count: 12, kinds: ['soldier'], text: (n) => `Defeat soldier zombies (${n}/12)`, start: { horde: { at: [195, -38], n: 12, rMin: 6, rMax: 22, aggro: 25, kind: 'soldier' } } },
    ],
    reward: {} },
  { id: 'armory', area: 'Fort Granite', title: 'Armory Access', xp: 450,
    give: 'The ARMORY is locked. The keycard must be in the General\'s office at HQ.',
    steps: [
      { type: 'collect', item: 'keycard', at: [[181, -44]], text: () => "Find the keycard in the General's office at HQ." },
      { type: 'goto', at: [225, -31], r: 3, text: () => 'Unlock the armory.',
        after: { openGate: 'armory', spawnWeapon: [{ weapon: 'rifle', at: [221, -37] }, { weapon: 'sniper', at: [229, -37] }], msg: 'The armory is open!\nGrab the ASSAULT RIFLE and the SNIPER RIFLE!' } },
    ],
    reward: {} },
  { id: 'hawk', area: 'Fort Granite', title: 'Hawk the Scout', xp: 450,
    give: 'Someone is trapped in the HANGAR on the east side of the fort.',
    steps: [
      { type: 'goto', at: [268, -20], r: 8, text: () => 'Get to the hangar.' },
      { type: 'kill', count: 10, text: (n) => `Clear the hangar (${n}/10)`, start: { horde: { at: [268, -30], n: 10, rMin: 3, rMax: 14, aggro: 25 } } },
      { type: 'talk', npc: 'hawk', at: [262, -37], text: () => 'Talk to the survivor in the hangar.',
        say: 'Hawk: "Nice shooting! I\'m a scout. I\'ll mark supply crates on your map. Take my ICE GRENADES!"', after: { rescue: 'hawk', unlock: 'ice' } },
    ],
    reward: { msg: 'Hawk moved into your base! Supply crates now show on your map.\nIce grenades unlocked (T / D-pad up to switch).' } },
  { id: 'watch', area: 'Fort Granite', title: 'Watchtower', xp: 450,
    give: 'Climb the WATCHTOWER and use the radio to find the General.',
    steps: [
      { type: 'goto', at: [137, 16], r: 9, minY: 11, text: () => 'Climb the watchtower.' },
      { type: 'activate', label: 'Use the radio', points: [[142, 13, 12]], text: () => 'Use the radio at the top.',
        after: { msg: 'Radio: "...the GENERAL is on the AIRFIELD...\nbreak his ARMOR first. Explosions and fruit powers work best..."' } },
    ],
    reward: {} },
  { id: 'general', area: 'Fort Granite', title: 'The General', xp: 900,
    give: 'The General waits on the AIRFIELD. Break his armor, then take him down!',
    steps: [{ type: 'boss', kind: 'general', at: [245, 8], text: () => 'Defeat The General on the airfield!',
      after: { msg: `The General is defeated!\nHe dropped a ${LW.N.Fruit}... and a map to SKULL ISLAND!` } }],
    reward: {} },
  { id: 'lamb', area: 'Fort Granite', title: `The ${LW.N.Ship}`, xp: 600,
    give: `A wrecked pirate ship, the ${LW.N.Ship.toUpperCase()}, is in the harbor. Fix it up to sail to Skull Island!`,
    steps: [
      { type: 'goto', at: [251, 40], r: 6, text: () => 'Check out the wreck in the harbor.', after: { msg: `It's the ${LW.N.Ship}!\nIt needs SAIL CLOTH and PLANKS.` } },
      { type: 'collect', item: 'cloth', at: [[127, -36], [138, -36], [130, -17]], text: (n) => `Find sail cloth in the barracks (${n}/3)` },
      { type: 'collect', item: 'plank', at: [[160, 33], [164, 33], [170, 33], [176, 27]], text: (n) => `Collect planks at the lumber yard (${n}/4)` },
      { type: 'activate', label: `Repair the ${LW.N.Ship}`, points: [[251, 44]], text: () => `Repair the ${LW.N.Ship} at the harbor.`,
        after: { openGate: 'lamb', msg: `The ${LW.N.Ship} is ready to sail!` } },
    ],
    reward: {} },

  // ============================ SKULL ISLAND ============================
  { id: 'landfall', area: 'Skull Island', title: 'Landfall', xp: 600,
    give: 'Set sail for SKULL ISLAND! Find the 3 pieces of the treasure map.',
    steps: [
      { type: 'activate', label: 'Sail to Skull Island', points: [[251, 44]], text: () => `Board the ${LW.N.Ship} and sail to Skull Island.`, after: { sail: 'island' } },
      { type: 'collect', item: 'mappiece', at: [[436, 182], [430, 250], [538, 150]], text: (n) => `Find the treasure map pieces (${n}/3)`,
        after: { msg: 'The map is complete!\nThe treasure is inside SKULL ROCK.' } },
    ],
    reward: {} },
  { id: 'skull', area: 'Skull Island', title: 'Skull Cave', xp: 700,
    give: 'X marks the spot: the treasure is deep inside Skull Rock.',
    steps: [
      { type: 'goto', at: [506, 209], r: 5, text: () => 'Find the entrance to Skull Rock (the mouth!).', start: { horde: { at: [520, 205], n: 8, rMin: 2, rMax: 10 } } },
      { type: 'collect', item: 'treasure', at: [[522, 199]], text: () => 'Find the treasure chest deep in the cave.',
        after: { give: 'rocket', msg: `Inside the chest: a ROCKET LAUNCHER!\n...and a note: "Come face me on my ship. — ${LW.N.KingTitleCap}"` } },
    ],
    reward: {} },
  { id: 'goldbones', area: 'Skull Island', title: LW.N.KingTitleCap, xp: 2000,
    give: `Zombie ${LW.N.King.toUpperCase()} waits on his ship in the south cove. Jump over his ${LW.N.FearWave} rings, sidestep his slashes, and use your ${LW.N.Fruit} when he turns black!`,
    steps: [
      { type: 'goto', at: [480, 250], r: 6, text: () => `Go to ${LW.N.KingShip} in the south cove.` },
      { type: 'boss', kind: 'goldbones', at: [480, 287, 4], text: () => `Defeat ${LW.N.KingFull}!` },
    ],
    reward: { ending: true } },
];
