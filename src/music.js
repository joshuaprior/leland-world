// Music made in code: calm at base, adventurous outside, spooky at night, intense during boss fights.
// Toggle with N (or in the pause menu).
(() => {
  const MU = LW.music = { on: true, mood: null, step: 0, next: 0, vol: 0.16 };
  try { MU.on = localStorage.getItem('lelandworld.music') !== 'off'; } catch (e) { /* ignore */ }
  let gain = null;
  const note = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI note -> Hz

  // Each mood: tempo (seconds per step), chord roots, and a melody pattern (scale degrees; null = rest).
  const MOODS = {
    base: { spb: 0.32, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], mel: [0, null, 2, null, 4, null, 2, null], scale: [69, 71, 72, 74, 76, 79], wave: 'triangle', bass: true },
    explore: { spb: 0.22, chords: [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 55, 59]], mel: [0, 2, 4, 2, 5, 4, 2, null], scale: [69, 72, 74, 76, 79, 81], wave: 'square', bass: true },
    night: { spb: 0.4, chords: [[57, 60, 63], [56, 59, 63], [53, 56, 60], [55, 58, 62]], mel: [0, null, null, 3, null, null, 1, null], scale: [69, 70, 72, 75, 76], wave: 'sine', bass: true },
    boss: { spb: 0.14, chords: [[45, 48, 52], [45, 48, 52], [46, 50, 53], [44, 48, 51]], mel: [0, 0, 3, 0, 4, 3, 1, 0], scale: [57, 60, 62, 63, 64, 67], wave: 'sawtooth', bass: true, drums: true },
  };

  function play(freq, start, dur, vol, wave) {
    const ctx = LW.audio.ctx();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = wave; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(gain);
    o.start(start); o.stop(start + dur + 0.05);
  }
  function drum(start, low) {
    const ctx = LW.audio.ctx();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(low ? 120 : 300, start); o.frequency.exponentialRampToValueAtTime(40, start + 0.12);
    g.gain.setValueAtTime(low ? 0.5 : 0.2, start); g.gain.exponentialRampToValueAtTime(0.0001, start + 0.15);
    o.connect(g); g.connect(gain); o.start(start); o.stop(start + 0.2);
  }

  MU.pickMood = () => {
    const P = LW.player;
    if (LW.zombies.boss && LW.zombies.boss.alive && Math.hypot(LW.zombies.boss.pos.x - P.pos.x, LW.zombies.boss.pos.z - P.pos.z) < 60) return 'boss';
    if (P.inBase()) return 'base';
    if (LW.daynight.isNight()) return 'night';
    return 'explore';
  };

  MU.toggle = () => {
    MU.on = !MU.on;
    try { localStorage.setItem('lelandworld.music', MU.on ? 'on' : 'off'); } catch (e) { /* ignore */ }
    if (gain) gain.gain.value = MU.on ? MU.vol : 0;
    LW.hud.toast(MU.on ? 'Music on' : 'Music off');
  };

  MU.update = () => {
    const ctx = LW.audio.ctx();
    if (!ctx) return;
    if (!gain) { gain = ctx.createGain(); gain.gain.value = MU.on ? MU.vol : 0; gain.connect(LW.audio.out()); MU.next = ctx.currentTime + 0.1; }
    if (!MU.on) return;
    const mood = MU.pickMood();
    if (mood !== MU.mood) { MU.mood = mood; MU.step = 0; }
    const m = MOODS[mood];
    while (MU.next < ctx.currentTime + 0.25) {
      const s = MU.step, t = MU.next;
      const chord = m.chords[Math.floor(s / 8) % m.chords.length];
      if (s % 8 === 0) for (const n of chord) play(note(n), t, m.spb * 7.5, 0.05, 'triangle');
      if (m.bass && s % 2 === 0) play(note(chord[0] - 12), t, m.spb * 1.8, 0.09, 'sine');
      const deg = m.mel[s % m.mel.length];
      if (deg !== null && (mood !== 'night' || Math.random() < 0.8)) play(note(m.scale[deg % m.scale.length]), t, m.spb * 1.4, 0.035, m.wave);
      if (m.drums) { if (s % 4 === 0) drum(t, true); if (s % 4 === 2) drum(t, false); }
      MU.step++; MU.next += m.spb;
    }
  };
})();
