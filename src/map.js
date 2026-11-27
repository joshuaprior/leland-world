// Minimap (top-right, north up, you in the middle) and the big world map (M / Share).
(() => {
  const M = LW.map = { t: 0, range: 55, bigOpen: false };
  let cv, g;

  M.init = () => { cv = document.getElementById('minimap'); g = cv.getContext('2d'); };

  const areaOpen = (key) => {
    const gt = LW.world.gates;
    return key === 'hometown' || (key === 'woods' && gt.woods && gt.woods.open) || (key === 'city' && gt.bridge && gt.bridge.open)
      || (key === 'fort' && gt.fort && gt.fort.open) || (key === 'island' && gt.lamb && gt.lamb.open);
  };
  M.areaOpen = areaOpen;

  function drawWorld(ctx, sx, sy, sc, detail) {
    const W = LW.world;
    for (const f of W.footprints) if (f.water) { ctx.fillStyle = f.color; ctx.fillRect(sx(f.minX), sy(f.minZ), (f.maxX - f.minX) * sc, (f.maxZ - f.minZ) * sc); }
    for (const f of W.footprints) {
      if (f.water) continue;
      ctx.fillStyle = f.color;
      ctx.fillRect(sx(f.minX), sy(f.minZ), Math.max(1, (f.maxX - f.minX) * sc), Math.max(1, (f.maxZ - f.minZ) * sc));
      if (f.base) { ctx.strokeStyle = '#9f6'; ctx.lineWidth = 2; ctx.strokeRect(sx(f.minX), sy(f.minZ), (f.maxX - f.minX) * sc, (f.maxZ - f.minZ) * sc); }
    }
    if (LW.base.has('hawk')) {
      ctx.fillStyle = '#ffd54a';
      for (const c of LW.base.crates) if (!c.opened) ctx.fillRect(sx(c.x) - 2, sy(c.z) - 2, 4, 4);
    }
    if (detail) {
      for (const z of LW.zombies.list) {
        if (!z.alive || z.sleeping) continue;
        ctx.fillStyle = z.boss ? '#e040ff' : '#ff4a4a';
        const r = z.boss ? 5 : 2;
        ctx.fillRect(sx(z.pos.x) - r / 2, sy(z.pos.z) - r / 2, r, r);
      }
    }
  }

  function playerArrow(ctx, x, y, size) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-LW.player.yaw);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.7, size * 0.75); ctx.lineTo(0, size * 0.4); ctx.lineTo(-size * 0.7, size * 0.75); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  M.update = (dt) => {
    M.t -= dt;
    if (M.t > 0 || !cv) return;
    M.t = 0.1;
    const P = LW.player.pos, size = cv.width, half = size / 2, sc = half / M.range;
    const sx = (x) => half + (x - P.x) * sc, sy = (z) => half + (z - P.z) * sc;
    g.clearRect(0, 0, size, size);
    g.save();
    g.beginPath(); g.arc(half, half, half - 1, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#2c3d29'; g.fillRect(0, 0, size, size);
    drawWorld(g, sx, sy, sc, true);
    g.restore();
    const m = LW.quests.markerPos();
    if (m) {
      let dx = (m.x - P.x) * sc, dy = (m.z - P.z) * sc;
      const d = Math.hypot(dx, dy), maxR = half - 8;
      if (d > maxR) { dx *= maxR / d; dy *= maxR / d; }
      g.fillStyle = '#ffd54a'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(half + dx, half + dy, 5, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    playerArrow(g, half, half, 8);
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2;
    g.beginPath(); g.arc(half, half, half - 1, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#fff'; g.font = 'bold 12px Segoe UI, sans-serif'; g.textAlign = 'center'; g.fillText('N', half, 13);
    if (M.bigOpen) M.drawBig();
  };

  // ---------- big map ----------
  M.toggleBig = (force) => {
    M.bigOpen = force !== undefined ? force : !M.bigOpen;
    document.getElementById('bigmap').style.display = M.bigOpen ? 'flex' : 'none';
    if (M.bigOpen) M.drawBig();
  };
  M.drawBig = () => {
    const c = document.getElementById('bigcanvas'), x = c.getContext('2d');
    const island = LW.travel.onIsland;
    const R = island ? { minX: 380, maxX: 580, minZ: 100, maxZ: 320 } : { minX: -100, maxX: 306, minZ: -215, maxZ: 62 };
    const sc = Math.min(c.width / (R.maxX - R.minX), c.height / (R.maxZ - R.minZ));
    const ox = (c.width - (R.maxX - R.minX) * sc) / 2, oy = (c.height - (R.maxZ - R.minZ) * sc) / 2;
    const sx = (v) => ox + (v - R.minX) * sc, sy = (v) => oy + (v - R.minZ) * sc;
    x.clearRect(0, 0, c.width, c.height);
    x.fillStyle = '#1d4f78'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#2c3d29'; x.fillRect(sx(island ? 410 : -94), sy(island ? 130 : -210), ((island ? 140 : 394)) * sc, ((island ? 160 : 249)) * sc);
    drawWorld(x, sx, sy, sc, false);
    for (const [key, a] of Object.entries(LW.areas)) {
      if (!!a.island !== island) continue;
      const b = a.bounds;
      if (!areaOpen(key)) {
        x.fillStyle = 'rgba(10,12,18,.72)';
        x.fillRect(sx(b.minX), sy(b.minZ), (b.maxX - b.minX) * sc, (Math.min(b.maxZ, 39) - b.minZ) * sc);
      }
      x.fillStyle = areaOpen(key) ? '#fff' : '#888';
      x.font = 'bold 16px Segoe UI, sans-serif'; x.textAlign = 'center';
      x.fillText(a.name + (areaOpen(key) ? '' : ' (locked)'), sx((b.minX + b.maxX) / 2), sy(b.minZ) + 22);
    }
    // survivors at base
    x.fillStyle = '#9f6'; x.font = '12px Segoe UI, sans-serif';
    if (!island) x.fillText('YOUR BASE', sx(-60), sy(-50));
    const m = LW.quests.markerPos();
    if (m && (m.x > 380) === island) { x.fillStyle = '#ffd54a'; x.strokeStyle = '#000'; x.beginPath(); x.arc(sx(m.x), sy(m.z), 7, 0, Math.PI * 2); x.fill(); x.stroke(); }
    playerArrow(x, sx(LW.player.pos.x), sy(LW.player.pos.z), 10);
  };
})();
