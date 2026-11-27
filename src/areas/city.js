// Area 3: Rust City. East of the Woods, across the bridge.
LW.areas = LW.areas || {};
LW.areas.city = {
  name: 'Rust City',
  bounds: { minX: 106, maxX: 300, minZ: -210, maxZ: -58 },
  hpMul: 1.5,
  spawn: { target: 28, table: [['walker', 4], ['runner', 3], ['spitter', 2], ['brute', 1], ['boomer', 2]] },
  build(W) {
    const V = THREE.Vector3;
    const A = this.bounds;
    W.plane(204, -134, 196, 152, 0x3a3a40, 0.01);
    const AVES = [125, 165, 205, 245, 285], STREETS = [-90, -130, -170];
    for (const x of AVES) W.plane(x, -134, 8, 152, 0x2a2a2e, 0.02);
    for (const z of STREETS) W.plane(204, z, 196, 8, 0x2a2a2e, 0.025);
    for (const x of AVES) for (let z = -205; z < -60; z += 6) W.box(x, z, 0.25, 2, 0.02, 0xd9c38a, { y: 0.03, collide: false });
    W.label('RUST CITY', 112, 8, -130, '#9cf', 8);

    const greys = [0x6a6a72, 0x7a7068, 0x5a6068, 0x8a8078, 0x6a5a58, 0x585a62];
    const blocks = [];
    const ax = [[108, 121], [129, 161], [169, 201], [209, 241], [249, 281], [289, 300]];
    const az = [[-210, -174], [-166, -134], [-126, -94], [-86, -60]];
    for (const [x0, x1] of ax) for (const [z0, z1] of az) blocks.push({ x0, x1, z0, z1 });
    const special = (b) =>
      (b.x0 === 129 && b.z0 === -126) || (b.x0 === 169 && b.z0 === -126) || (b.x0 === 209 && b.z0 === -166) ||
      (b.x0 === 129 && b.z0 === -166) || (b.x0 === 249 && b.z0 === -210) || (b.x0 === 209 && b.z0 === -210);

    // ---------- landmark buildings ----------
    // Penny's apartment
    W.building({ x: 145, z: -108, w: 22, d: 14, h: 4, wall: 0x9a7a6a, floor: 0x6a5a50, roofColor: 0x5a4a44,
      doors: [{ side: 's', at: -5, width: 2 }, { side: 'n', at: 6, width: 2 }],
      inner: [{ ax: -11, az: 0, bx: 11, bz: 0, gaps: [{ at: 5, width: 1.8 }, { at: 17, width: 1.8 }] }, { ax: 0, az: -7, bx: 0, bz: 0, gaps: [{ at: 3.5, width: 1.6 }] }],
      label: 'APARTMENTS', labelColor: '#ffd54a', labelSize: 6, map: '#9a7a6a' });
    W.solid(145, -121.5, 30, 8, 14, 0x6a5a58);
    // Signal skyscraper with a fire escape on its south side
    W.solid(185, -114, 16, 16, 20, 0x5a6878, '#5a6878');
    W.addFloor({ minX: 177, maxX: 193, minZ: -122, maxZ: -106, y: 20 });
    W.box(185, -121.85, 16, 0.3, 1, 0x4a5868, { y: 20 }); W.box(177.15, -114, 0.3, 16, 1, 0x4a5868, { y: 20 }); W.box(192.85, -114, 0.3, 16, 1, 0x4a5868, { y: 20 });
    W.zigzag(178, -102.6, 5, 4, 0x555a60, { topOpen: '-z' }); // step off south onto the roof
    W.cyl(189, 20, -117, 0.2, 8, 0x999999, false);
    W.label('SKYSCRAPER', 185, 24, -106, '#9cf', 7);
    // Mall with a food court
    W.building({ x: 225, z: -150, w: 30, d: 30, h: 6, wall: 0xb0a890, floor: 0xc8c0b0, roofColor: 0x8a8478,
      doors: [{ side: 's', at: 0, width: 4 }, { side: 'n', at: -8, width: 3 }, { side: 'w', at: 6, width: 2.4 }],
      inner: [{ ax: -15, az: -2, bx: 15, bz: -2, h: 6, gaps: [{ at: 8, width: 3 }, { at: 22, width: 3 }] },
              { ax: -5, az: -2, bx: -5, bz: 15, h: 6, gaps: [{ at: 8, width: 2 }] }, { ax: 5, az: -2, bx: 5, bz: 15, h: 6, gaps: [{ at: 8, width: 2 }] }],
      innerColor: 0xd8d0c0, label: 'MALL', labelColor: '#ffd54a', labelSize: 8, map: '#b0a890' });
    for (const [x, z] of [[218, -158], [225, -160], [232, -158], [221, -153], [229, -153]]) { W.prop(x, z, 2, 2, 0.9, 0xd04040); }
    for (const [x, z] of [[214, -145], [236, -145], [214, -140], [236, -140]]) W.prop(x, z, 3, 1, 2, 0x7a6a4a);
    // Police station
    W.building({ x: 145, z: -150, w: 18, d: 12, h: 4, wall: 0x3a4a6a, floor: 0x5a5a60, roofColor: 0x2a3a5a,
      doors: [{ side: 's', at: 0, width: 2.4 }], inner: [{ ax: -9, az: -1, bx: 9, bz: -1, gaps: [{ at: 4, width: 1.8 }, { at: 14, width: 1.8 }] }],
      label: 'POLICE', labelColor: '#6ab0ff', labelSize: 6, map: '#3a4a6a' });
    W.prop(140, -146, 4, 1, 1.1, 0x5a4a3a);
    // Stadium plaza (The Tank's arena)
    W.plane(265, -192, 46, 30, 0x4a4a50, 0.03);
    for (let i = 0; i < 4; i++) { W.box(265, -207 + i * 0.9, 44, 0.9, 0.8 + i * 0.8, 0x6a6a7a); }
    W.label('PLAZA', 265, 6, -178, '#ff6b6b', 6);
    W.reserved.push({ minX: 242, maxX: 288, minZ: -208, maxZ: -176 });
    // the Tank's arena gets a few wrecked cars for cover
    W.car(255, -188, 0x5a3a2a, true); W.car(275, -195, 0x444444, false);
    // gas-station-like garage block
    W.building({ x: 225, z: -195, w: 16, d: 12, h: 4.5, wall: 0x7a7a6a, floor: 0x5a5a5a, roofColor: 0x5a5a5a,
      doors: [{ side: 'n', at: 0, width: 4 }], label: 'GARAGE', labelSize: 5, map: '#7a7a6a' });

    // ---------- filler skyline ----------
    for (const b of blocks) {
      if (special(b)) continue;
      let x = b.x0 + 1;
      while (x < b.x1 - 4) {
        const w = Math.min(b.x1 - 1 - x, 8 + Math.random() * 10);
        const d = (b.z1 - b.z0) - 4;
        const h = 8 + Math.random() * 26;
        W.solid(x + w / 2, (b.z0 + b.z1) / 2, w, d, h, greys[Math.floor(Math.random() * greys.length)]);
        x += w + 2 + Math.random() * 2;
      }
    }
    // ---------- street clutter ----------
    const colors = [0x8a2a2a, 0x2a4a8a, 0x6a6a6a, 0x7a5a2a, 0x2a6a4a, 0x444444, 0x5a3a2a];
    for (let i = 0; i < 26; i++) {
      const onAve = Math.random() < 0.5;
      const x = onAve ? AVES[Math.floor(Math.random() * AVES.length)] + (Math.random() - 0.5) * 3 : 112 + Math.random() * 184;
      const z = onAve ? -205 + Math.random() * 140 : STREETS[Math.floor(Math.random() * STREETS.length)] + (Math.random() - 0.5) * 3;
      if (W.blocked(x, z, 3)) continue;
      W.car(x, z, colors[i % colors.length], !onAve);
    }
    for (const [x, z] of [[165, -92], [205, -132], [245, -168], [125, -172], [285, -90]]) { W.barrel(x, z); W.barrel(x + 1.2, z + 0.4); }
    for (const [x, z] of [[205, -88], [165, -128]]) for (let k = 0; k < 4; k++) W.box(x - 3 + k * 2, z, 1.8, 0.6, 1, 0xc0a020);

    // ---------- the wall and gate to Fort Granite ----------
    W.box(150.5, -58, 89, 1.5, 6, 0x8a8a80);
    W.box(252.5, -58, 95, 1.5, 6, 0x8a8a80);
    W.box(200, -58, 10, 1, 5.5, 0x5a6a4a, { gate: 'fort' });
    W.box(194.5, -58, 1, 2, 7, 0x6a6a60); W.box(205.5, -58, 1, 2, 7, 0x6a6a60);
    W.label('FORT GRANITE (LOCKED)', 200, 8, -59, '#ff9a5a', 7);
    W.barrier(300, 305, -215, 60);

    Object.assign(W.spots, {
      cityEntry: new V(115, 0, -130), apartment: new V(145, 0, -100), skyscraper: new V(185, 20, -114),
      fireEscape: new V(180, 0, -99), mall: new V(225, 0, -134), foodCourt: new V(225, 0, -156), police: new V(145, 0, -143),
      plaza: new V(265, 0, -190), fortGate: new V(200, 0, -62),
    });
    void A;
  },
};
