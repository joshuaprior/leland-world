// Area 2: Whispering Woods. North of Hometown, behind the fallen-tree roadblock.
LW.areas = LW.areas || {};
LW.areas.woods = {
  name: 'Whispering Woods',
  bounds: { minX: -94, maxX: 94, minZ: -210, maxZ: -58 },
  hpMul: 1.2,
  spawn: { target: 22, table: [['walker', 5], ['runner', 3], ['spitter', 2]] },
  build(W) {
    const V = THREE.Vector3, S = LW.scene;
    const B = this.bounds;
    W.plane(0, -134, 200, 152, 0x2c4a2a, 0.01);
    // dirt roads
    W.plane(0, -130, 6, 144, 0x5a4a32, 0.025);
    W.plane(47, -130, 94, 5, 0x5a4a32, 0.03);
    W.label('WHISPERING WOODS', 0, 6, -62, '#9f6', 8);

    // ---------- lake with Doc Mira's cabin ----------
    W.water(-72, -22, -162, -122, { minX: -64, maxX: -30, minZ: -156, maxZ: -128 }, 0x2a6a8a);
    for (let i = 0; i < 10; i++) W.rock(-72 + Math.random() * 50, -162 + (i % 2 ? 0 : 40) + (Math.random() - 0.5) * 3, 0.8 + Math.random(), 0x5a5a5a);
    W.building({ x: -47, z: -112, w: 10, d: 8, h: 3.4, wall: 0x7a5a3a, floor: 0x5a4030, roof: 'peak', roofColor: 0x3d2a1a,
      doors: [{ side: 's', at: -2, width: 1.8 }], inner: [{ ax: 1, az: -4, bx: 1, bz: 4, h: 3.4, gaps: [{ at: 4, width: 1.6 }] }], innerColor: 0x9a7a5a,
      label: 'LAKE CABIN', labelColor: '#cfe', labelSize: 5, map: '#7a5a3a' });
    W.prop(-50, -114.5, 1.6, 2, 0.6, 0x4a6a8a);
    // ---------- ranger station ----------
    W.building({ x: -20, z: -80, w: 12, d: 9, h: 3.4, wall: 0x6a7a4a, floor: 0x5a4a3a, roof: 'peak', roofColor: 0x3a4a2a,
      doors: [{ side: 's', at: 2, width: 1.8 }], inner: [{ ax: -6, az: 0, bx: 0, bz: 0, h: 3.4, gaps: [{ at: 3, width: 1.6 }] }], innerColor: 0x8a9a6a,
      label: 'RANGER STATION', labelColor: '#9f6', labelSize: 6, map: '#6a7a4a' });
    W.prop(-24, -83, 3, 1, 1, 0x5a3a1f); W.prop(-16, -83.5, 1.6, 2, 0.6, 0x5a6a4a);
    // ---------- ranger tower (3 flights of stairs to a lookout) ----------
    const tw = W.zigzag(24, -88, 3, 4, 0x6b4a2a, { holeRails: true });
    W.slab(20, 38, -96, -84, 11.7, 0.3, 0x6b4a2a, tw.hole, true);
    for (const [x, z] of [[20.2, -95.8], [37.8, -95.8], [20.2, -84.2], [37.8, -84.2]]) W.box(x, z, 0.4, 0.4, 12, 0x4a3a2a);
    W.box(29, -95.85, 18, 0.2, 1, 0x6b4a2a, { y: 12 }); W.box(29, -84.15, 18, 0.2, 1, 0x6b4a2a, { y: 12 });
    W.box(20.15, -90, 0.2, 12, 1, 0x6b4a2a, { y: 12 }); W.box(37.85, -90, 0.2, 12, 1, 0x6b4a2a, { y: 12 });
    W.box(29, -90, 19, 13, 0.3, 0x3a2a1a, { y: 15, collide: false });
    W.label('RANGER TOWER', 29, 17, -90, '#9f6', 6);
    W.reserved.push({ minX: 20, maxX: 38, minZ: -96, maxZ: -84 });
    W.footprints.push({ minX: 20, maxX: 38, minZ: -96, maxZ: -84, color: '#6b4a2a' });
    // ---------- sawmill ----------
    W.building({ x: 60, z: -155, w: 18, d: 12, h: 5, wall: 0x8a6a4a, floor: 0x6a5a40, roofColor: 0x5a4030,
      doors: [{ side: 's', at: -4, width: 3.2 }, { side: 'w', at: 0, width: 2 }],
      label: 'SAWMILL', labelColor: '#ffd54a', labelSize: 6, map: '#8a6a4a' });
    W.prop(62, -156, 6, 1.5, 1, 0x666666); W.box(62, -156, 0.1, 1.6, 1.6, 0xcccccc, { y: 1 });
    for (let i = 0; i < 4; i++) W.cyl(42 + i * 1.1, 0, -165 + (i % 2) * 1.1, 0.5, 6, 0x6b4a2a);
    for (const [x, z] of [[44, -140], [78, -142], [76, -166]]) { for (let k = 0; k < 3; k++) W.box(x, z + k * 0.6, 6, 0.5, 0.5, 0x8a6a3a, { y: k * 0.5 }); }
    // ---------- extra cabins ----------
    W.building({ x: -78, z: -185, w: 9, d: 8, h: 3.4, wall: 0x7a5a3a, roof: 'peak', roofColor: 0x3d2a1a, doors: [{ side: 'e', at: 0, width: 1.8 }], map: '#7a5a3a' });
    W.building({ x: 75, z: -95, w: 9, d: 8, h: 3.4, wall: 0x6a5a3a, roof: 'peak', roofColor: 0x2d2a1a, doors: [{ side: 'w', at: 1, width: 1.8 }], map: '#6a5a3a' });
    // ---------- signal fire pits ----------
    W.firePits = [[-60, -90], [62, -80], [-14, -168]].map(([x, z]) => {
      for (let i = 0; i < 8; i++) W.rock(x + Math.sin(i * 0.78) * 1.4, z + Math.cos(i * 0.78) * 1.4, 0.35, 0x777777);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.4, 6), new THREE.MeshBasicMaterial({ color: 0xff8a20 }));
      flame.position.set(x, 1.2, z); flame.visible = false; S.add(flame);
      return { x, z, flame, lit: false };
    });
    // ---------- bear cave ----------
    const cx = 0, cz = -192;
    for (let a = 0; a < Math.PI * 2; a += 0.22) {
      if (Math.abs(a) < 0.5 || Math.abs(a - Math.PI * 2) < 0.5) continue; // opening faces south
      W.rock(cx + Math.sin(a) * 14, cz + Math.cos(a) * 12, 2.6 + Math.random() * 1.4, 0x4a4a50);
    }
    W.plane(cx, cz, 26, 22, 0x2a2420, 0.02);
    for (let i = 0; i < 6; i++) W.addStatic(W.boxGeo, W.mat(0xe8e0c8), cx - 6 + Math.random() * 12, 0.1, cz - 4 + Math.random() * 8, 0.8, 0.15, 0.15, Math.random() * 3); // bones
    W.label('BEAR CAVE', cx, 8, cz + 12, '#ff6b6b', 6);
    W.reserved.push({ minX: cx - 16, maxX: cx + 16, minZ: cz - 14, maxZ: cz + 14 });

    // ---------- the river to Rust City, with a broken bridge ----------
    W.water(94, 108, -210, -58, true, 0x2a6a8a);
    W.barrier(94, 95, -210, -132.5); W.barrier(94, 95, -127.5, -58);
    W.box(101, -130, 14, 5, 3, 0, { invisible: true, gate: 'bridge' });
    W.box(96, -130, 4, 5, 0.3, 0x6b4a2a, { y: 0.4, collide: false }); W.box(106, -130, 4, 5, 0.3, 0x6b4a2a, { y: 0.4, collide: false });
    W.label('BROKEN BRIDGE', 101, 4, -130, '#ff9a5a', 5);
    const fixed = new THREE.Mesh(W.boxGeo, W.mat(0x8a6a3a)); fixed.scale.set(16, 0.3, 5); fixed.position.set(101, 0.35, -130); S.add(fixed);
    W.gateShow('bridge', fixed);
    W.gateFloor('bridge', { minX: 93, maxX: 109, minZ: -132.5, maxZ: -127.5, y: 0.5 });
    // the river must also stop zombies and swimmers outside the bridge
    W.addCollider({ minX: 95, maxX: 107, minZ: -210, maxZ: -132.5, minY: -2, maxY: 40 });
    W.addCollider({ minX: 95, maxX: 107, minZ: -127.5, maxZ: -58, minY: -2, maxY: 40 });

    // ---------- forest ----------
    W.forest({ minX: B.minX, maxX: 92, minZ: B.minZ, maxZ: -62 }, 900, true, (x, z) => Math.abs(x) < 5 || (Math.abs(z + 130) < 4 && x > 0));
    for (let x = B.minX - 4; x <= 98; x += 6) W.tree(x, B.minZ - 3, 1.3, true);
    for (let z = B.minZ; z <= -60; z += 6) W.tree(B.minX - 3, z, 1.3, true);
    W.barrier(-120, 120, -215, B.minZ - 1);

    Object.assign(W.spots, {
      roadblock: new V(0, 0, -56), rangerStation: new V(-20, 0, -76), tower: new V(29, 12, -90), sawmill: new V(60, 0, -147),
      lakeCabin: new V(-47, 0, -107), cave: new V(0, 0, -192), bridge: new V(96, 0, -130),
    });
  },
};
