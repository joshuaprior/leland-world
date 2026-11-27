// World engine: colliders (in a fast spatial grid), floors and stairs, walk-in buildings with doors,
// gates between areas, water, and batched drawing so a big world stays fast.
// Area files in src/areas/ use these builders to describe their part of the map.
// Map coordinates: x runs west(-) to east(+), z runs north(-) to south(+).
(() => {
  const V = THREE.Vector3;
  const W = LW.world = {};
  LW.areas = LW.areas || {};
  W.boxes = [];       // colliders {minX,maxX,minZ,maxZ,minY,maxY,zOnly,off}
  W.floors = [];      // walkable platforms {minX,maxX,minZ,maxZ,y}
  W.reserved = [];    // building footprints (keep trees out; roofed = indoors)
  W.footprints = [];  // what the maps draw {minX,maxX,minZ,maxZ,color}
  W.waters = [];      // {minX,maxX,minZ,maxZ, deep:{...}|null, color}
  W.doors = [];
  W.gates = {};       // id -> { colliders, meshes, open }
  W.spots = {};
  W.MAIN = { minX: -94, maxX: 300, minZ: -210, maxZ: 57 };   // the mainland
  W.B = W.MAIN;                                               // current bounds (switches on the island)
  W.BASE = { minX: -84, maxX: -36, minZ: -48, maxZ: -9 };
  W.WATER_Z = 39;
  W.PIER = { minX: 50, maxX: 56, minZ: 34, maxZ: 54 };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const inRect = (r, x, z, m = 0) => x > r.minX - m && x < r.maxX + m && z > r.minZ - m && z < r.maxZ + m;
  W.inRect = inRect;

  // ---------- materials ----------
  const matCache = {};
  W.mat = (color, opts) => {
    const k = color + (opts ? JSON.stringify(opts) : '');
    if (!matCache[k]) {
      matCache[k] = new THREE.MeshLambertMaterial(Object.assign({ color }, opts));
      matCache[k].userData.keep = true;
    }
    return matCache[k];
  };
  const boxGeo = W.boxGeo = new THREE.BoxGeometry(1, 1, 1);
  boxGeo.userData.keep = true;

  // ---------- batched (instanced) static drawing ----------
  const batches = new Map(); // key -> { geo, mat, mats: [Matrix4] }
  W.finalized = false;
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpS = new V(), tmpP = new V();
  W.addStatic = (geo, mat, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => {
    if (W.finalized) {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz);
      LW.scene.add(m); return m;
    }
    const key = geo.uuid + '|' + mat.uuid;
    if (!batches.has(key)) batches.set(key, { geo, mat, mats: [] });
    tmpE.set(rx, ry, rz); tmpQ.setFromEuler(tmpE);
    batches.get(key).mats.push(new THREE.Matrix4().compose(tmpP.set(x, y, z), tmpQ, tmpS.set(sx, sy, sz)));
    return null;
  };
  W.finalize = () => {
    for (const b of batches.values()) {
      const im = new THREE.InstancedMesh(b.geo, b.mat, b.mats.length);
      b.mats.forEach((m, i) => im.setMatrixAt(i, m));
      im.frustumCulled = false;
      LW.scene.add(im);
    }
    batches.clear();
    W.finalized = true;
    void tmpM;
  };

  // ---------- spatial grid for colliders and floors ----------
  const CELL = 16;
  const grid = new Map(), fgrid = new Map();
  const cellKey = (cx, cz) => cx * 100003 + cz;
  function gridAdd(g, b) {
    for (let cx = Math.floor(b.minX / CELL); cx <= Math.floor(b.maxX / CELL); cx++) {
      for (let cz = Math.floor(b.minZ / CELL); cz <= Math.floor(b.maxZ / CELL); cz++) {
        const k = cellKey(cx, cz);
        if (!g.has(k)) g.set(k, []);
        g.get(k).push(b);
      }
    }
  }
  let stamp = 1;
  function query(g, minX, maxX, minZ, maxZ, out) {
    stamp++;
    out.length = 0;
    for (let cx = Math.floor(minX / CELL); cx <= Math.floor(maxX / CELL); cx++) {
      for (let cz = Math.floor(minZ / CELL); cz <= Math.floor(maxZ / CELL); cz++) {
        const list = g.get(cellKey(cx, cz));
        if (!list) continue;
        for (const b of list) { if (b._s !== stamp) { b._s = stamp; out.push(b); } }
      }
    }
    return out;
  }
  W.addCollider = (b) => { W.boxes.push(b); gridAdd(grid, b); return b; };
  W.addFloor = (f) => { W.floors.push(f); gridAdd(fgrid, f); return f; };
  const qa = [], qb = [];

  // ---------- simple builders ----------
  // A box: drawn (batched) plus, by default, a collider.
  // o: { y, collide:false, invisible, zOnly, floor, dynamic (own mesh, returned), gate: id, emissive }
  W.box = (x, z, w, d, h, color, o = {}) => {
    const y = o.y || 0;
    let m = null;
    if (!o.invisible) {
      const mat = W.mat(color, o.emissive ? { emissive: o.emissive } : undefined);
      if (o.dynamic || o.gate) {
        m = new THREE.Mesh(boxGeo, mat); m.scale.set(w, h, d); m.position.set(x, y + h / 2, z);
        (o.parent || LW.scene).add(m);
      } else m = W.addStatic(boxGeo, mat, x, y + h / 2, z, w, h, d);
    }
    let col = null;
    if (o.collide !== false) col = W.addCollider({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: y, maxY: y + h, zOnly: !!o.zOnly });
    if (o.floor) W.addFloor({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, y: y + h });
    if (o.gate) {
      const g = W.gates[o.gate] || (W.gates[o.gate] = { colliders: [], meshes: [], open: false });
      if (col) g.colliders.push(col);
      if (m) g.meshes.push(m);
    }
    return m;
  };

  // Things that appear when a gate opens (e.g. the repaired bridge).
  W.gateShow = (id, obj) => {
    const g = W.gates[id] || (W.gates[id] = { colliders: [], meshes: [], open: false });
    (g.shows || (g.shows = [])).push(obj);
    obj.visible = false;
  };
  W.openGate = (id) => {
    const g = W.gates[id];
    if (!g || g.open) return;
    g.open = true;
    for (const c of g.colliders) c.off = true;
    for (const m of g.meshes) m.visible = false;
    for (const s of g.shows || []) s.visible = true;
    for (const f of g.floors || []) W.addFloor(f);
  };
  W.gateFloor = (id, f) => {
    const g = W.gates[id] || (W.gates[id] = { colliders: [], meshes: [], open: false });
    (g.floors || (g.floors = [])).push(f);
  };

  W.plane = (x, z, w, d, color, y, opts) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), opts ? new THREE.MeshLambertMaterial(Object.assign({ color }, opts)) : W.mat(color));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z);
    LW.scene.add(m);
    return m;
  };

  W.water = (minX, maxX, minZ, maxZ, deep, color = 0x2f7aa8) => {
    const m = W.plane((minX + maxX) / 2, (minZ + maxZ) / 2, maxX - minX, maxZ - minZ, color, 0.06, { transparent: true, opacity: 0.85 });
    W.waters.push({ minX, maxX, minZ, maxZ, deep, mesh: m });
    W.footprints.push({ minX, maxX, minZ, maxZ, color: '#2f6a96', water: true });
    return m;
  };

  // Floating text sign that always faces the camera.
  // The canvas is sized to the text, so long names are never cut off. Text height stays scale/4 in the world.
  W.label = (text, x, y, z, color = '#ffd54a', scale = 5) => {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    const font = 'bold 72px Segoe UI, sans-serif';
    g.font = font;
    const w = Math.max(512, Math.ceil(g.measureText(text).width) + 40);
    c.width = w; c.height = 128;
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 10; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(text, w / 2, 64);
    g.fillStyle = color; g.fillText(text, w / 2, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter; // canvas widths aren't powers of two
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false }));
    s.scale.set(scale * (w / 512), scale / 4, 1);
    s.position.set(x, y, z);
    LW.scene.add(s);
    return s;
  };

  // ---------- queries ----------
  W.inBase = (p, m = 0) => inRect(W.BASE, p.x, p.z, m);
  W.onPier = (p) => inRect(W.PIER, p.x, p.z);
  W.waterAt = (x, z) => {
    for (const w of W.waters) if (inRect(w, x, z)) return w;
    return null;
  };
  W.deepAt = (x, z) => { const w = W.waterAt(x, z); return !!(w && (w.deep === true || (w.deep && inRect(w.deep, x, z)))); };
  W.areaAt = (p) => {
    for (const k of Object.keys(LW.areas)) if (inRect(LW.areas[k].bounds, p.x, p.z)) return LW.areas[k];
    return LW.areas.hometown;
  };

  W.groundAt = (x, z, y) => {
    let g = 0;
    for (const f of query(fgrid, x, x, z, z, qb)) if (f.y > g && f.y <= y + 0.65 && inRect(f, x, z)) g = f.y;
    return g;
  };
  W.indoors = (x, z) => W.reserved.some((r) => r.roofed && inRect(r, x, z));

  // Push a circle (radius r) out of every collider near its height.
  W.resolve = (pos, r, isZombie) => {
    for (const b of query(grid, pos.x - r, pos.x + r, pos.z - r, pos.z + r, qa)) {
      if (b.off || (b.zOnly && !isZombie)) continue;
      if (pos.y >= b.maxY - 0.05 || pos.y + 1.6 < b.minY) continue;
      const cx = clamp(pos.x, b.minX, b.maxX), cz = clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        pos.x += (dx / d) * (r - d); pos.z += (dz / d) * (r - d);
      } else {
        const l = pos.x - b.minX, rr = b.maxX - pos.x, t = pos.z - b.minZ, bb = b.maxZ - pos.z;
        const m = Math.min(l, rr, t, bb);
        if (m === l) pos.x = b.minX - r; else if (m === rr) pos.x = b.maxX + r;
        else if (m === t) pos.z = b.minZ - r; else pos.z = b.maxZ + r;
      }
    }
    pos.x = clamp(pos.x, W.B.minX, W.B.maxX);
    pos.z = clamp(pos.z, W.B.minZ, W.B.maxZ);
  };

  function rayBox(o, d, b) {
    let tmin = 0, tmax = Infinity;
    const axes = [['x', b.minX, b.maxX], ['y', b.minY, b.maxY], ['z', b.minZ, b.maxZ]];
    for (const [a, lo, hi] of axes) {
      if (Math.abs(d[a]) < 1e-9) {
        if (o[a] < lo || o[a] > hi) return null;
      } else {
        let t1 = (lo - o[a]) / d[a], t2 = (hi - o[a]) / d[a];
        if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return null;
      }
    }
    return tmin;
  }
  // Distance along a ray (d normalised) to the first wall, floor or ground, or maxT.
  W.rayHit = (o, d, maxT) => {
    let best = maxT;
    if (d.y < -1e-6) { const t = -o.y / d.y; if (t > 0 && t < best) best = t; }
    const ex = o.x + d.x * maxT, ez = o.z + d.z * maxT;
    const minX = Math.min(o.x, ex), maxX = Math.max(o.x, ex), minZ = Math.min(o.z, ez), maxZ = Math.max(o.z, ez);
    // walk the grid cells the ray crosses (sampled finely enough not to skip cells)
    const steps = Math.max(1, Math.ceil(maxT / (CELL * 0.5)));
    stamp++;
    const cand = qa; cand.length = 0;
    const s0 = stamp;
    for (let i = 0; i <= steps; i++) {
      const t = (maxT * i) / steps, x = o.x + d.x * t, z = o.z + d.z * t;
      for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
        const list = grid.get(cellKey(Math.floor(x / CELL) + ox, Math.floor(z / CELL) + oz));
        if (!list) continue;
        for (const b of list) if (b._s !== s0) { b._s = s0; cand.push(b); }
      }
    }
    for (const b of cand) {
      if (b.off || b.zOnly) continue;
      if (b.maxX < minX || b.minX > maxX || b.maxZ < minZ || b.minZ > maxZ) continue;
      const t = rayBox(o, d, b);
      if (t !== null && t < best) best = t;
    }
    if (d.y < -1e-6) {
      for (const f of query(fgrid, minX, maxX, minZ, maxZ, qb)) {
        if (f.y >= o.y) continue;
        const tf = (f.y - o.y) / d.y;
        if (tf > 0 && tf < best && inRect(f, o.x + d.x * tf, o.z + d.z * tf)) best = tf;
      }
    }
    return best;
  };

  W.blocked = (x, z, r, allowIndoors = false) =>
    query(grid, x - r, x + r, z - r, z + r, qa).some((b) => !b.off && !b.zOnly && b.minY < 1.5 && inRect(b, x, z, r)) ||
    (!allowIndoors && W.reserved.some((b) => inRect(b, x, z, r)));

  // Random open spot in area `A` (bounds), at least minDist from `from`.
  W.randomSpot = (from, minDist = 0, A = W.B, maxDist = Infinity) => {
    for (let i = 0; i < 80; i++) {
      let x, z;
      if (from && maxDist < Infinity) {
        const a = Math.random() * Math.PI * 2, r = minDist + Math.random() * (maxDist - minDist);
        x = from.x + Math.sin(a) * r; z = from.z + Math.cos(a) * r;
        if (!inRect(A, x, z, -3)) continue;
      } else {
        x = A.minX + 4 + Math.random() * (A.maxX - A.minX - 8);
        z = A.minZ + 4 + Math.random() * (A.maxZ - A.minZ - 8);
        if (from && Math.hypot(x - from.x, z - from.z) < minDist) continue;
      }
      if (W.inBase({ x, z }, 8) || W.waterAt(x, z)) continue;
      if (W.blocked(x, z, 1, true)) continue;
      return new V(x, 0, z);
    }
    return null;
  };

  // ---------- building pieces ----------
  const DOOR_H = 2.7, WALL_T = 0.3;

  // A straight wall from (ax,az) to (bx,bz), axis-aligned, with doorway gaps.
  W.wall = (ax, az, bx, bz, h, color, gaps = [], o = {}) => {
    const y0 = o.y || 0, t = o.thick || WALL_T;
    const alongX = az === bz;
    const len = alongX ? Math.abs(bx - ax) : Math.abs(bz - az);
    const sx = Math.sign(bx - ax) || 1, sz = Math.sign(bz - az) || 1;
    const at = (s) => (alongX ? [ax + sx * s, az] : [ax, az + sz * s]);
    const seg = (s0, s1, yb, hh) => {
      if (s1 - s0 < 0.01 || hh <= 0) return;
      const [cx, cz] = at((s0 + s1) / 2);
      W.box(cx, cz, alongX ? s1 - s0 : t, alongX ? t : s1 - s0, hh, color, { y: yb });
    };
    const sorted = gaps.slice().sort((a, b) => a.at - b.at);
    let s = 0;
    for (const g of sorted) {
      const g0 = g.at - g.width / 2, g1 = g.at + g.width / 2;
      seg(s, g0, y0, h);
      seg(g0, g1, y0 + DOOR_H, h - DOOR_H);
      if (g.door !== false) {
        const [hx, hz] = at(g0);
        const [cx, cz] = at(g.at);
        W.door(hx, hz, g.width, alongX ? sx : 0, alongX ? 0 : sz, cx, cz, y0);
      }
      s = g1;
    }
    seg(s, len, y0, h);
  };

  W.door = (hx, hz, width, dx, dz, cx, cz, y0 = 0) => {
    const pivot = new THREE.Group();
    pivot.position.set(hx, y0, hz);
    pivot.rotation.y = Math.atan2(-dz, dx);
    const panel = new THREE.Mesh(boxGeo, W.mat(0x6b4a2a));
    panel.scale.set(width - 0.1, DOOR_H - 0.1, 0.08);
    panel.position.set(width / 2, DOOR_H / 2, 0);
    pivot.add(panel);
    const knob = new THREE.Mesh(boxGeo, W.mat(0xd9c38a));
    knob.scale.set(0.08, 0.08, 0.2); knob.position.set(width - 0.3, 1.1, 0);
    pivot.add(knob);
    LW.scene.add(pivot);
    W.doors.push({ pivot, base: pivot.rotation.y, x: cx, z: cz, y: y0, open: 0 });
  };

  function slab(minX, maxX, minZ, maxZ, y, thick, color, hole, walkable) {
    const rects = [];
    if (!hole) rects.push([minX, maxX, minZ, maxZ]);
    else {
      rects.push([minX, maxX, minZ, hole.minZ]);
      rects.push([minX, maxX, hole.maxZ, maxZ]);
      rects.push([minX, hole.minX, hole.minZ, hole.maxZ]);
      rects.push([hole.maxX, maxX, hole.minZ, hole.maxZ]);
    }
    for (const [a, b, c, d] of rects) {
      if (b - a < 0.01 || d - c < 0.01) continue;
      W.box((a + b) / 2, (c + d) / 2, b - a, d - c, thick, color, { y, floor: walkable });
    }
  }
  W.slab = slab;

  // Stairs from (x0,z0) toward dir ('+x','-x','+z','-z'), rising `height` above y0.
  // A low railing piece: 0.85 tall (a normal jump, apex 1.28, clears it). w/d = size along x/z, y = the floor it stands on.
  const RAIL_H = 0.85, RAIL_T = 0.08;
  W.rail = (x, z, w, d, y) => {
    W.addCollider({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: y - 0.3, maxY: y + RAIL_H });
    W.addStatic(boxGeo, W.mat(0x5a4026), x, y + RAIL_H - 0.04, z, Math.max(w, 0.1) + 0.02, 0.08, Math.max(d, 0.1) + 0.02); // handrail
    for (const [px, pz] of w > d ? [[x - w / 2, z], [x + w / 2, z]] : [[x, z - d / 2], [x, z + d / 2]]) W.addStatic(boxGeo, W.mat(0x5a4026), px, y + RAIL_H / 2, pz, 0.06, RAIL_H, 0.06); // posts
  };
  W.stairs = (x0, z0, dir, width, height, color = 0x7a7a7a, y0 = 0) => {
    const n = Math.ceil(height / 0.32), rise = height / n, run = 0.55;
    const ax = dir === '+x' ? 1 : dir === '-x' ? -1 : 0, az = dir === '+z' ? 1 : dir === '-z' ? -1 : 0;
    for (let i = 0; i < n; i++) {
      const cx = x0 + ax * (i + 0.5) * run, cz = z0 + az * (i + 0.5) * run;
      const top = y0 + rise * (i + 1);
      const w = ax ? run : width, d = az ? run : width;
      W.addStatic(boxGeo, W.mat(i % 2 ? color : color + 0x0a0a0a), cx, top - 0.15, cz, w, 0.3, d);
      W.addFloor({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, y: top });
      // railing: only where the step is high enough above the ground to fall from
      if (top >= 0.9) for (const side of [-1, 1]) {
        const rx = ax ? cx : cx + side * (width / 2 - RAIL_T / 2), rz = az ? cz : cz + side * (width / 2 - RAIL_T / 2);
        W.rail(rx, rz, ax ? run : RAIL_T, az ? run : RAIL_T, top);
      }
    }
    return { x1: x0 + ax * n * run, z1: z0 + az * n * run, run: n * run };
  };

  // Zigzag staircase: flights run along x, alternating between row z0 and row z0-2.2, with landings at each end.
  // Footprint: x0-2 .. x0+len+2, z0-3 .. z0+0.8. Returns { len, top, endsRight, hole } (hole = stair area to leave open at the top floor).
  // opts.topOpen: '-z' | '+z' | 'far' = the one top-landing edge you step off from (rails go on its other edges).
  //   Leave it out when the top landing is part of a floor (tower lookouts).
  // opts.holeRails: rail around the stairwell hole on the top floor (towers with a W.slab lookout).
  W.zigzag = (x0, z0, levels, levelH, color = 0x6a6a6a, opts = {}) => {
    let len = 0;
    for (let i = 0; i < levels; i++) {
      const right = i % 2 === 0, row = right ? z0 : z0 - 2.2;
      const r = W.stairs(right ? x0 : x0 + len, row, right ? '+x' : '-x', 1.6, levelH, color, i * levelH);
      if (i === 0) len = r.run;
      const top = (i + 1) * levelH;
      W.box(right ? x0 + len + 1 : x0 - 1, z0 - 1.1, 2, 3.8, 0.3, color, { y: top - 0.3, floor: true });
      if (i < levels - 1) {
        const lx0 = right ? x0 + len : x0 - 2, lx1 = lx0 + 2, outerX = right ? lx1 - RAIL_T / 2 : lx0 + RAIL_T / 2;
        W.rail(outerX, z0 - 1.1, RAIL_T, 3.8, top);                 // far end
        W.rail((lx0 + lx1) / 2, z0 + 0.8 - RAIL_T / 2, 2, RAIL_T, top); // the two sides
        W.rail((lx0 + lx1) / 2, z0 - 3 + RAIL_T / 2, 2, RAIL_T, top);
      }
      // posts
      W.box(right ? x0 + len + 1.9 : x0 - 1.9, z0 - 1.1, 0.2, 0.2, top, 0x4a3a2a);
    }
    const endsRight = levels % 2 === 1, T = levels * levelH;
    // top landing: the stairwell edge beside where you arrive drops onto the flight below
    const edgeX = endsRight ? x0 + len : x0, otherRow = endsRight ? z0 - 2.2 : z0;
    W.rail(edgeX + (endsRight ? RAIL_T / 2 : -RAIL_T / 2), otherRow, RAIL_T, 1.6, T);
    if (opts.topOpen) {
      const lx0 = endsRight ? x0 + len : x0 - 2, lx1 = lx0 + 2;
      if (opts.topOpen !== 'far') W.rail(endsRight ? lx1 - RAIL_T / 2 : lx0 + RAIL_T / 2, z0 - 1.1, RAIL_T, 3.8, T);
      if (opts.topOpen !== '+z') W.rail((lx0 + lx1) / 2, z0 + 0.8 - RAIL_T / 2, 2, RAIL_T, T);
      if (opts.topOpen !== '-z') W.rail((lx0 + lx1) / 2, z0 - 3 + RAIL_T / 2, 2, RAIL_T, T);
    }
    if (opts.holeRails) { // around the stairwell hole in the lookout floor (the arriving flight's end stays open)
      const hx0 = endsRight ? x0 - 2 : x0, hx1 = endsRight ? x0 + len : x0 + len + 2, hc = (hx0 + hx1) / 2, hw = hx1 - hx0;
      W.rail(endsRight ? hx0 - RAIL_T / 2 : hx1 + RAIL_T / 2, z0 - 1.1, RAIL_T, 3.8, T); // far end of the hole
      W.rail(hc, z0 + 0.8 + RAIL_T / 2, hw, RAIL_T, T);
      W.rail(hc, z0 - 3 - RAIL_T / 2, hw, RAIL_T, T);
    }
    return { len, top: T, endsRight, hole: endsRight ? { minX: x0 - 2, maxX: x0 + len, minZ: z0 - 3, maxZ: z0 + 0.8 } : { minX: x0, maxX: x0 + len + 2, minZ: z0 - 3, maxZ: z0 + 0.8 } };
  };

  // A walk-in building. See src/areas/hometown.js for examples.
  W.building = (s) => {
    const h = s.h || 4, hw = s.w / 2, hd = s.d / 2, x = s.x, z = s.z;
    const minX = x - hw, maxX = x + hw, minZ = z - hd, maxZ = z + hd;
    const wall = s.wall || 0xa89a7a;
    const gapsFor = (side) => (s.doors || []).filter((dd) => dd.side === side).map((dd) => ({
      at: (side === 'n' || side === 's' ? hw : hd) + dd.at, width: dd.width || 2.2, door: dd.door,
    }));
    W.wall(minX, minZ, maxX, minZ, h, wall, gapsFor('n'));
    W.wall(minX, maxZ, maxX, maxZ, h, wall, gapsFor('s'));
    W.wall(minX, minZ, minX, maxZ, h, wall, gapsFor('w'));
    W.wall(maxX, minZ, maxX, maxZ, h, wall, gapsFor('e'));
    for (const iw of s.inner || []) W.wall(x + iw.ax, z + iw.az, x + iw.bx, z + iw.bz, iw.h || h, s.innerColor || 0xcfc6b0, iw.gaps || []);
    W.addStatic(boxGeo, W.mat(s.floor || 0x6a5f50), x, 0.015, z, s.w - 0.2, 0.03, s.d - 0.2);
    const hole = s.hole ? { minX: x + s.hole.minX, maxX: x + s.hole.maxX, minZ: z + s.hole.minZ, maxZ: z + s.hole.maxZ } : null;
    slab(minX, maxX, minZ, maxZ, h, 0.3, s.roofColor || 0x5a5560, hole, s.roof === 'walkable');
    if (s.roof === 'walkable') {
      const top = h + 0.3, pc = s.roofColor || 0x5a5560;
      W.box(x, minZ + 0.15, s.w, 0.3, 1, pc, { y: top }); W.box(x, maxZ - 0.15, s.w, 0.3, 1, pc, { y: top });
      W.box(minX + 0.15, z, 0.3, s.d, 1, pc, { y: top }); W.box(maxX - 0.15, z, 0.3, s.d, 1, pc, { y: top });
    }
    if (s.roof === 'peak') W.addStatic(coneGeo4, W.mat(s.roofColor || 0x6b2d2d), x, h + 1.5, z, s.w * 0.75, 2.4, s.d * 0.75, Math.PI / 4);
    if (s.windows !== false) {
      for (let wx = minX + 2.5; wx < maxX - 2; wx += 4) {
        if ((s.doors || []).some((dd) => (dd.side === 's' || dd.side === 'n') && Math.abs(x + dd.at - wx) < 2.2)) continue;
        W.box(wx, maxZ + 0.17, 1.6, 0.05, 1.2, 0x1c2433, { y: 1.3, collide: false });
        W.box(wx, minZ - 0.17, 1.6, 0.05, 1.2, 0x1c2433, { y: 1.3, collide: false });
      }
    }
    W.reserved.push({ minX, maxX, minZ, maxZ, roofed: true });
    W.footprints.push({ minX, maxX, minZ, maxZ, color: s.map || '#8a8a9a' });
    if (s.label) W.label(s.label, x, h + (s.roof === 'peak' ? 4.5 : 2.2), maxZ, s.labelColor || '#ffd54a', s.labelSize || 7);
    return { minX, maxX, minZ, maxZ, h };
  };

  // A solid background building (not enterable), e.g. far-off city blocks.
  W.solid = (x, z, w, d, h, color, mapColor) => {
    W.box(x, z, w, d, h, color);
    for (let y = 2; y < h - 1; y += 3.2) {
      W.box(x, z + d / 2 + 0.03, w * 0.85, 0.05, 1.2, 0x1c2433, { y, collide: false });
      W.box(x, z - d / 2 - 0.03, w * 0.85, 0.05, 1.2, 0x1c2433, { y, collide: false });
    }
    W.reserved.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    W.footprints.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, color: mapColor || '#777' });
  };

  W.prop = (x, z, w, d, h, color, y = 0) => W.box(x, z, w, d, h, color, { y });

  W.car = (x, z, color, alongX) => {
    const w = alongX ? 4.2 : 2, d = alongX ? 2 : 4.2;
    W.box(x, z, w, d, 1.1, color, { y: 0.3, collide: false });
    W.box(x, z, w * (alongX ? 0.5 : 0.9), d * (alongX ? 0.9 : 0.5), 0.8, 0x223344, { y: 1.4, collide: false });
    W.addCollider({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: 0, maxY: 1.4 });
    W.footprints.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, color: '#666' });
  };

  const treeTrunk = new THREE.CylinderGeometry(0.25, 0.35, 2, 6);
  const treeTop = new THREE.ConeGeometry(1.8, 3.5, 7);
  const coneGeo4 = new THREE.ConeGeometry(1, 1, 4);
  W.coneGeo4 = coneGeo4;
  W.tree = (x, z, s = 1, dark = false) => {
    W.addStatic(treeTrunk, W.mat(0x5a3d26), x, 1 * s, z, s, s, s);
    W.addStatic(treeTop, W.mat(dark ? 0x1f3d22 : 0x2f5a2a), x, 3.2 * s, z, s, s, s);
    W.addStatic(treeTop, W.mat(dark ? 0x28492a : 0x3a6b30), x, 4.6 * s, z, s * 0.75, s * 0.75, s * 0.75);
    W.addCollider({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4, minY: 0, maxY: 6 });
  };
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  W.rock = (x, z, s = 1, color = 0x6a6a6a, y = 0) => {
    W.addStatic(rockGeo, W.mat(color), x, y + s * 0.6, z, s * 1.2, s, s * 1.1, Math.random() * 6);
    W.addCollider({ minX: x - s, maxX: x + s, minZ: z - s, maxZ: z + s, minY: y, maxY: y + s * 1.5 });
  };
  const barrelGeo = new THREE.CylinderGeometry(0.45, 0.45, 1.1, 8);
  W.barrel = (x, z) => {
    W.addStatic(barrelGeo, W.mat(0x8a3a2a), x, 0.55, z, 1, 1, 1);
    W.addCollider({ minX: x - 0.45, maxX: x + 0.45, minZ: z - 0.45, maxZ: z + 0.45, minY: 0, maxY: 1.1 });
  };
  W.cyl = (x, y, z, r, h, color, collide = true) => {
    const g = new THREE.CylinderGeometry(r, r, h, 10);
    W.addStatic(g, W.mat(color), x, y + h / 2, z, 1, 1, 1);
    if (collide) W.addCollider({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, minY: y, maxY: y + h });
  };
  // Scatter trees in a rect, skipping anything blocked.
  W.forest = (A, n, dark, avoid = () => false) => {
    for (let i = 0; i < n; i++) {
      const x = A.minX + Math.random() * (A.maxX - A.minX), z = A.minZ + Math.random() * (A.maxZ - A.minZ);
      if (W.inBase({ x, z }, 5) || W.blocked(x, z, 2.5) || W.waterAt(x, z) || avoid(x, z)) continue;
      W.tree(x, z, 0.8 + Math.random() * 0.7, dark);
    }
  };
  // Invisible wall (with an optional visible fence).
  W.barrier = (minX, maxX, minZ, maxZ, fence) => {
    W.addCollider({ minX, maxX, minZ, maxZ, minY: -2, maxY: 40 });
    if (fence) {
      const alongX = maxX - minX > maxZ - minZ;
      const len = alongX ? maxX - minX : maxZ - minZ;
      for (let s = 0; s <= len; s += 4) {
        const x = alongX ? minX + s : (minX + maxX) / 2, z = alongX ? (minZ + maxZ) / 2 : minZ + s;
        W.addStatic(boxGeo, W.mat(0x777777), x, 1.6, z, 0.15, 3.2, 0.15);
      }
      W.addStatic(boxGeo, W.mat(fence, { transparent: true, opacity: 0.45 }), (minX + maxX) / 2, 1.5, (minZ + maxZ) / 2, alongX ? len : 0.05, 3, alongX ? 0.05 : len);
    }
  };

  // ---------- borders you can't cross: a line of rocks and fallen logs ----------
  const logGeo = new THREE.CylinderGeometry(0.42, 0.5, 1, 7);
  // from (x1,z1) to (x2,z2); gaps = [[a, b], ...] along the line's main axis are left open (gates, roads)
  W.borderLine = (x1, z1, x2, z2, gaps = []) => {
    const len = Math.hypot(x2 - x1, z2 - z1), dx = (x2 - x1) / len, dz = (z2 - z1) / len;
    const alongX = Math.abs(dx) > Math.abs(dz), yaw = Math.atan2(-dz, dx);
    const rockMats = [W.mat(0x6a6a6a), W.mat(0x5a5850), W.mat(0x7a756a)], bark = W.mat(0x5a3d26), moss = W.mat(0x4a5a2a);
    let s = 1.5, i = 0;
    while (s < len - 1) {
      const x = x1 + dx * s, z = z1 + dz * s, a = alongX ? x : z;
      const step = 3 + Math.random() * 1.5;
      if (gaps.some(([g1, g2]) => a > g1 - 2 && a < g2 + 2) || W.waterAt(x, z)) { s += step; continue; }
      const j = (Math.random() - 0.5) * 1.4; // wobble off the line
      const px = x - dz * j, pz = z + dx * j;
      if (i++ % 3 === 2) { // a fallen log, roughly along the line, with a rock at one end
        const L = 4 + Math.random() * 2.5;
        W.addStatic(logGeo, Math.random() < 0.3 ? moss : bark, px, 0.45, pz, 1.2, L, 1.2, yaw + (Math.random() - 0.5) * 0.5, 0, Math.PI / 2);
        W.addStatic(rockGeo, rockMats[i % 3], px + dx * L * 0.5, 0.5, pz + dz * L * 0.5, 1, 0.8, 0.9, Math.random() * 6);
        s += L * 0.7 + step * 0.5;
      } else { // a pile of rocks
        const r = 0.9 + Math.random() * 0.8;
        W.addStatic(rockGeo, rockMats[i % 3], px, r * 0.55, pz, r * 1.2, r, r * 1.1, Math.random() * 6);
        W.addStatic(rockGeo, rockMats[(i + 1) % 3], px + dx * r * 1.3, r * 0.35, pz + dz * r * 1.3, r * 0.8, r * 0.65, r * 0.7, Math.random() * 6);
        s += step;
      }
    }
  };
  // every edge that blocks you without a wall, fence, river or tree line
  W.borders = () => {
    W.borderLine(-94, -58.2, 94, -58.2, [[-5.5, 5.5]]); // Hometown / Whispering Woods (road gap)
    W.borderLine(-94.5, -57, -94.5, 57);                 // Hometown west edge
    W.borderLine(-94, 57.5, 94, 57.5);                   // Hometown south edge
    W.borderLine(94, 39, 94, 57);                        // Hometown east, past the fort fence
    W.borderLine(300.5, -210, 300.5, 57);                // Rust City + Fort Granite east edge
    W.borderLine(106, -210.5, 300, -210.5);              // Rust City north edge
  };

  // ---------- build & update ----------
  W.build = () => {
    for (const key of Object.keys(LW.areas)) LW.areas[key].build(W);
    W.borders();
    W.finalize();
  };

  W.update = (dt, t) => {
    if (W.fireLight) {
      W.fireLight.intensity = 1.4 + Math.sin(t * 13) * 0.2 + Math.sin(t * 7.3) * 0.2;
      W.fireCore.scale.y = 1 + Math.sin(t * 11) * 0.15;
    }
    const P = LW.player.pos;
    for (const d of W.doors) {
      if (Math.abs(P.x - d.x) > 60 || Math.abs(P.z - d.z) > 60) continue;
      let near = Math.hypot(P.x - d.x, P.z - d.z) < 2.4 && Math.abs(P.y - d.y) < 2;
      if (!near) {
        for (const z of LW.zombies.list) {
          if (z.alive && Math.abs(z.pos.x - d.x) < 2 && Math.abs(z.pos.z - d.z) < 2) { near = true; break; }
        }
      }
      d.open += ((near ? 1 : 0) - d.open) * Math.min(1, dt * 8);
      d.pivot.rotation.y = d.base + d.open * Math.PI * 0.48;
    }
    for (const a of Object.values(LW.areas)) if (a.update) a.update(dt, t);
  };
})();
