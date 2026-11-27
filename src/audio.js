// Sound effects made in code with the Web Audio API (no sound files needed).
(() => {
  let ctx = null, master = null, noiseBuf = null;
  const A = LW.audio = {};

  A.init = () => {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  };

  function noise(dur, vol, freq, q = 1, type = 'lowpass', delay = 0) {
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur);
  }

  function tone(f1, f2, dur, vol, type = 'square', delay = 0) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  A.ctx = () => ctx;
  A.out = () => master;
  A.play = (name, v = 1) => {
    if (!ctx) return;
    v = Math.max(0.01, v);
    switch (name) {
      case 'pistol': noise(0.18, 0.7, 2200); tone(180, 60, 0.08, 0.3); break;
      case 'shotgun': noise(0.45, 1, 1000); tone(120, 40, 0.18, 0.5); break;
      case 'empty': tone(1800, 1500, 0.03, 0.15); break;
      case 'reload': tone(900, 700, 0.04, 0.15); tone(700, 900, 0.04, 0.15, 'square', 0.3); tone(1200, 800, 0.05, 0.2, 'square', 0.6); break;
      case 'switch': tone(500, 400, 0.05, 0.1); break;
      case 'bow': tone(260, 120, 0.18, 0.25, 'triangle'); noise(0.12, 0.2, 3000, 1, 'highpass'); break;
      case 'thunk': tone(160, 60, 0.08, 0.4, 'sine'); break;
      case 'throw': noise(0.15, 0.25, 1500, 1, 'bandpass'); break;
      case 'boom': noise(1.2, 1.2, 500); tone(90, 30, 0.6, 0.6, 'sine'); break;
      case 'hurt': tone(300, 120, 0.2, 0.25, 'sawtooth'); break;
      case 'groan': tone(100 + Math.random() * 40, 60, 0.9, 0.12 * v, 'sawtooth'); break;
      case 'pickup': tone(600, 1200, 0.12, 0.2, 'sine'); break;
      case 'quest': tone(523, 523, 0.12, 0.25, 'triangle'); tone(659, 659, 0.12, 0.25, 'triangle', 0.12); tone(784, 784, 0.3, 0.25, 'triangle', 0.24); break;
      case 'reward': tone(523, 523, 0.1, 0.25, 'triangle'); tone(659, 659, 0.1, 0.25, 'triangle', 0.1); tone(784, 784, 0.1, 0.25, 'triangle', 0.2); tone(1046, 1046, 0.5, 0.3, 'triangle', 0.3); break;
      case 'repair': noise(0.08, 0.4, 4000, 1, 'highpass'); noise(0.08, 0.4, 4000, 1, 'highpass', 0.15); noise(0.08, 0.4, 4000, 1, 'highpass', 0.3); tone(800, 1600, 0.3, 0.15, 'sine', 0.4); break;
      case 'boing': tone(200, 700, 0.3, 0.35, 'sine'); break;
      case 'fire': noise(0.7, 0.8, 800); tone(200, 80, 0.4, 0.3, 'sawtooth'); break;
      case 'ice': tone(1800, 2400, 0.4, 0.15, 'sine'); tone(2400, 1200, 0.5, 0.1, 'triangle', 0.05); noise(0.5, 0.3, 6000, 1, 'highpass'); break;
      case 'thunder': noise(0.25, 0.9, 4000, 1, 'highpass'); noise(1.6, 1.2, 300); break;
      case 'shatter': noise(0.3, 0.5, 5000, 1, 'highpass'); tone(3000, 1500, 0.2, 0.1, 'triangle'); break;
      case 'eat': tone(300, 600, 0.3, 0.3, 'sine'); tone(600, 1200, 0.5, 0.25, 'sine', 0.3); break;
      case 'splash': noise(0.4, 0.4, 1200); break;
      case 'smg': noise(0.09, 0.45, 2600); tone(220, 90, 0.05, 0.15); break;
      case 'rifle': noise(0.14, 0.6, 1800); tone(160, 60, 0.07, 0.25); break;
      case 'sniper': noise(0.6, 1, 1400); tone(110, 40, 0.3, 0.5, 'sine'); break;
      case 'rocket': noise(0.8, 0.8, 600); tone(300, 80, 0.5, 0.3, 'sawtooth'); break;
      case 'swing': noise(0.15, 0.3, 2500, 1, 'bandpass'); break;
      case 'spit': noise(0.2, 0.3, 900, 2, 'bandpass'); tone(400, 200, 0.15, 0.1, 'sine'); break;
      case 'fear': tone(80, 40, 1.2, 0.6, 'sawtooth'); noise(1, 0.6, 200); break;
      case 'slash': noise(0.3, 0.6, 5000, 1, 'highpass'); tone(1500, 400, 0.25, 0.15, 'sawtooth'); break;
      case 'roar': tone(90, 50, 1.0, 0.5, 'sawtooth'); noise(0.8, 0.4, 400); break;
      case 'turret': noise(0.06, 0.25, 3000); break;
      case 'sand': noise(0.9, 0.5, 1500, 0.5, 'bandpass'); break;
      case 'dark': tone(120, 30, 1.0, 0.4, 'sine'); tone(240, 60, 0.8, 0.2, 'triangle'); break;
    }
  };
})();
