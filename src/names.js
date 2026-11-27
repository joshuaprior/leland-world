// Every name the player sees for the fruit powers, the final boss and the boat comes from LW.N.
// These are the online names. The home names are in names.home.enc.js (encrypted). After the
// player unlocks them on the start screen, they are kept in localStorage and loaded here at startup.
// Never write a home name in any file in this repo. tools/check-names.mjs checks before every commit.
(() => {
  const N = LW.N = {
    Fruit: 'Power Fruit', Fruits: 'Power Fruits',
    King: 'Captain Goldbones', KingShort: 'Goldbones', KingTitle: 'the Zombie Pirate King', KingTitleCap: 'The Zombie Pirate King',
    KingFull: 'Captain Goldbones, the Zombie Pirate King', KingShip: "Goldbones' ship",
    Ship: 'Lucky Lamb', TheShip: 'the Lucky Lamb',
    FearWave: 'Fear Wave', IronWill: 'Iron Will', PowerSkill: 'Inner Power',
    fruits: {
      stretch: { name: 'Stretchy Fruit', moves: ['Stretch Punch', 'Stretch Barrage', 'Mega Stretch Punch'] },
      blaze: { name: 'Blaze Fruit', moves: ['Fireball', 'Fire Pillar', 'Inferno Bomb'] },
      frost: { name: 'Frost Fruit', moves: ['Deep Freeze', 'Ice Spears', 'Absolute Zero'] },
      spark: { name: 'Spark Fruit', moves: ['Lightning Strike', 'Thunder Chain', 'Storm Cloud'] },
      dune: { name: 'Dune Fruit', moves: ['Sand Blast', 'Desert Tornado', 'Quicksand'] },
      lava: { name: 'Lava Fruit', moves: ['Magma Fist', 'Lava Flow', 'Meteor Shower'] },
      shadow: { name: 'Shadow Fruit', moves: ['Black Hole', 'Release', 'Shadow Realm'] },
    },
    oldKeys: null, // home names only: maps old save keys to the new ones
  };
  const KEY = 'lelandworld.homeNames';
  LW.namesUnlocked = false;
  try {
    const home = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (home && home.fruits) {
      for (const k in home) if (k !== 'fruits') N[k] = home[k];
      for (const k in home.fruits) Object.assign(N.fruits[k] || (N.fruits[k] = {}), home.fruits[k]);
      LW.namesUnlocked = true;
    }
  } catch (e) { /* storage blocked or bad data: keep the online names */ }

  // Fill static page text: <span data-n="Fruit">Power Fruit</span>
  document.querySelectorAll('[data-n]').forEach((el) => { if (typeof N[el.dataset.n] === 'string') el.textContent = N[el.dataset.n]; });

  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  // Decrypt the home names with the password. Resolves true on success, false on a wrong password.
  LW.unlockNames = async (password) => {
    const E = LW.HOME_NAMES_ENC;
    if (!E || !window.crypto || !crypto.subtle) return false;
    try {
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(E.salt), iterations: E.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(E.iv) }, key, b64(E.data));
      const text = new TextDecoder().decode(plain);
      JSON.parse(text);
      localStorage.setItem(KEY, text);
      return true;
    } catch (e) { return false; }
  };
  LW.lockNames = () => { try { localStorage.removeItem(KEY); } catch (e) {} };
})();
