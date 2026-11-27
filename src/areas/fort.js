// Area 4: Fort Granite, the abandoned military base south of Rust City. A wrecked pirate boat lies in its harbor.
LW.areas = LW.areas || {};
LW.models = LW.models || {};

// The boat: wooden hull, sheep figurehead, white sails with a skull.
LW.models.lamb = (wrecked) => {
  const W = LW.world, g = new THREE.Group();
  const add = (geo, color, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, basic) => {
    const m = new THREE.Mesh(geo, basic ? new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }) : W.mat(color));
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); g.add(m); return m;
  };
  const box = W.boxGeo;
  add(box, 0x8a5a30, 0, 1.2, 0, 5, 2.4, 14);                  // hull
  add(box, 0x8a5a30, 0, 1.4, -7.6, 3.4, 2, 2.2);              // bow
  add(box, 0xe8e0c8, 0, 0.3, 0, 5.1, 0.6, 14.1);              // white stripe
  add(box, 0xc89a60, 0, 2.5, 0, 4.6, 0.2, 13.6);              // deck
  add(box, 0x8a5a30, 0, 3.4, 5.5, 4.6, 1.8, 3);               // cabin at the stern
  add(box, 0xd03020, 0, 4.4, 5.5, 4.8, 0.2, 3.2);             // cabin roof
  // sheep figurehead: white head, curly horns
  add(new THREE.SphereGeometry(0.9, 10, 8), 0xf4f0e8, 0, 3.0, -9.2);
  add(new THREE.TorusGeometry(0.45, 0.14, 6, 12), 0xd9c38a, -0.85, 3.2, -9.0, 1, 1, 1, 0, Math.PI / 2, 0);
  add(new THREE.TorusGeometry(0.45, 0.14, 6, 12), 0xd9c38a, 0.85, 3.2, -9.0, 1, 1, 1, 0, Math.PI / 2, 0);
  add(box, 0x111111, -0.35, 3.25, -10.0, 0.15, 0.15, 0.1); add(box, 0x111111, 0.35, 3.25, -10.0, 0.15, 0.15, 0.1);
  // masts and sails
  add(new THREE.CylinderGeometry(0.2, 0.25, 12, 6), 0x5a3a1f, 0, 8.5, -1);
  const sail = add(new THREE.PlaneGeometry(6, 5), 0xf4f0e8, 0, 9, -0.8, 1, 1, 1, 0, 0, 0, true);
  add(new THREE.CircleGeometry(1.1, 16), 0x111111, 0, 9.2, -0.95, 1, 1, 1, 0, Math.PI, 0, true);   // skull
  add(new THREE.PlaneGeometry(2.2, 0.4), 0x5a3a1a, 0, 9.9, -0.97, 1, 1, 1, 0, Math.PI, 0, true);  // pirate hat brim
  add(new THREE.PlaneGeometry(1.2, 0.5), 0x5a3a1a, 0, 10.2, -0.98, 1, 1, 1, 0, Math.PI, 0, true); // pirate hat top
  add(box, 0xe8c040, 0, 10.38, -0.985, 1.2, 0.12, 0.01, 0, 0, 0, true);                           // hat band
  add(new THREE.CylinderGeometry(0.12, 0.12, 14, 6), 0x5a3a1f, 0, 14, -1);
  add(new THREE.PlaneGeometry(0.8, 1.4), 0x111111, 0.5, 14.8, -1, 1, 1, 1, 0, 0, 0, true);       // flag
  if (wrecked) { sail.scale.set(0.7, 0.55, 1); sail.position.y = 8.2; }
  return g;
};

LW.areas.fort = {
  name: 'Fort Granite',
  bounds: { minX: 106, maxX: 300, minZ: -58, maxZ: 57 },
  hpMul: 1.8,
  spawn: { target: 26, table: [['walker', 2], ['runner', 2], ['soldier', 4], ['brute', 1], ['boomer', 1]] },
  build(W) {
    const V = THREE.Vector3, S = LW.scene;
    W.plane(203, -10, 194, 98, 0x4a5a3a, 0.01);
    W.plane(203, 36, 194, 6, 0xb8a46a, 0.02);
    W.plane(200, -45, 8, 26, 0x3a3a3a, 0.02);
    W.plane(200, -32, 180, 6, 0x3a3a3a, 0.025);
    W.label('FORT GRANITE', 200, 8, -55, '#c9d48a', 8);
    // runway
    W.plane(245, 8, 110, 18, 0x2a2a2a, 0.03);
    for (let x = 195; x < 300; x += 8) W.box(x, 8, 4, 0.5, 0.02, 0xe8e8e8, { y: 0.04, collide: false });
    W.label('AIRFIELD', 245, 6, 0, '#ff6b6b', 6);
    W.reserved.push({ minX: 190, maxX: 300, minZ: -1, maxZ: 17 });

    const army = 0x5a6a42, armyDark = 0x3d4a2a;
    W.building({ x: 132, z: -38, w: 22, d: 10, h: 4, wall: army, floor: 0x5a5a4a, roofColor: armyDark,
      doors: [{ side: 's', at: -6, width: 2 }, { side: 's', at: 6, width: 2 }], label: 'BARRACKS', labelColor: '#c9d48a', labelSize: 5, map: '#5a6a42' });
    for (let i = 0; i < 6; i++) W.prop(123 + i * 3.4, -41.5, 1.2, 2.2, 0.6, 0x4a5a3a);
    W.building({ x: 132, z: -14, w: 22, d: 10, h: 4, wall: army, floor: 0x5a5a4a, roofColor: armyDark,
      doors: [{ side: 'n', at: 0, width: 2 }], label: 'BARRACKS', labelColor: '#c9d48a', labelSize: 5, map: '#5a6a42' });
    for (let i = 0; i < 6; i++) W.prop(123 + i * 3.4, -10.5, 1.2, 2.2, 0.6, 0x4a5a3a);
    // HQ with the General's office
    W.building({ x: 175, z: -40, w: 18, d: 12, h: 4.5, wall: 0x8a8a7a, floor: 0x6a5a4a, roofColor: 0x5a5a50,
      doors: [{ side: 's', at: 0, width: 2.4 }], inner: [{ ax: -9, az: -1, bx: 9, bz: -1, gaps: [{ at: 4, width: 1.8 }] }, { ax: 2, az: -6, bx: 2, bz: -1, gaps: [{ at: 2.5, width: 1.6 }] }],
      label: 'HQ', labelColor: '#c9d48a', labelSize: 6, map: '#8a8a7a' });
    W.prop(170, -43.5, 3, 1.2, 1, 0x4a3a2a); W.prop(180, -44, 2, 1, 1, 0x4a3a2a);
    // Armory (locked until you find the keycard)
    W.building({ x: 225, z: -38, w: 14, d: 10, h: 4, wall: 0x6a6a5a, floor: 0x4a4a4a, roofColor: 0x4a4a40,
      doors: [{ side: 's', at: 0, width: 2.2, door: false }], label: 'ARMORY', labelColor: '#ff9a5a', labelSize: 6, map: '#6a6a5a' });
    W.box(225, -33, 2.2, 0.3, 2.7, 0xa02020, { gate: 'armory' });
    for (const x of [219, 231]) W.prop(x, -41.5, 1, 2.5, 2, 0x3a3a3a);
    // Hangar with a helicopter
    W.building({ x: 268, z: -32, w: 26, d: 18, h: 8, wall: 0x7a7a72, floor: 0x5a5a5a, roofColor: 0x5a5a58,
      doors: [{ side: 's', at: 0, width: 8, door: false }], label: 'HANGAR', labelColor: '#c9d48a', labelSize: 7, map: '#7a7a72' });
    W.box(268, -33, 3, 7, 2.2, 0x3d4a2a, { y: 0.4 });
    W.box(268, -28, 0.8, 4, 0.8, 0x3d4a2a, { y: 1.2, collide: false });
    W.box(268, -33, 12, 0.3, 0.1, 0x222222, { y: 3, collide: false }); W.box(268, -33, 0.3, 12, 0.1, 0x222222, { y: 3.02, collide: false });
    // Watchtower
    const tw = W.zigzag(132, 18, 3, 4, 0x5a5a50, { holeRails: true });
    W.slab(128, 146, 10, 22, 11.7, 0.3, 0x5a5a50, tw.hole, true);
    W.box(137, 10.15, 18, 0.2, 1, 0x5a5a50, { y: 12 }); W.box(128.15, 16, 0.2, 12, 1, 0x5a5a50, { y: 12 }); W.box(145.85, 16, 0.2, 12, 1, 0x5a5a50, { y: 12 });
    for (const [x, z] of [[128.2, 10.2], [145.8, 10.2], [128.2, 21.8], [145.8, 21.8]]) W.box(x, z, 0.4, 0.4, 12, 0x4a4a40);
    W.label('WATCHTOWER', 137, 15, 16, '#c9d48a', 6);
    W.reserved.push({ minX: 128, maxX: 146, minZ: 10, maxZ: 22 });
    W.footprints.push({ minX: 128, maxX: 146, minZ: 10, maxZ: 22, color: '#5a5a50' });
    // Lumber yard
    for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) W.box(160 + i * 3, 28, 2, 6, 0.5, 0x8a6a3a, { y: k * 0.5 });
    W.label('LUMBER', 166, 3, 28, '#ffd54a', 4);
    // Sandbags, crates, tents
    for (const [x, z] of [[200, -50], [190, -20], [210, -20], [250, -10], [160, 0]]) for (let k = 0; k < 4; k++) W.box(x - 2.4 + k * 1.6, z, 1.5, 0.7, 0.8, 0x8a7a5a);
    for (const [x, z] of [[115, -50], [115, -2], [290, -50]]) W.addStatic(W.coneGeo4, W.mat(0x4a5a3a), x, 1.5, z, 3, 3, 3, Math.PI / 4);

    // ---------- harbor and the wrecked boat ----------
    W.box(251, 39, 8, 14, 0.2, 0x6e5034, { collide: false });
    W.addFloor({ minX: 247, maxX: 255, minZ: 32, maxZ: 46, y: 0.2 });
    for (let z = 33; z <= 45; z += 4) { W.box(247.2, z, 0.4, 0.4, 1.5, 0x4a3020, { y: -0.5 }); W.box(254.8, z, 0.4, 0.4, 1.5, 0x4a3020, { y: -0.5 }); }
    const wreck = LW.models.lamb(true);
    wreck.position.set(262, -1.4, 50); wreck.rotation.set(0.12, 0.5, 0.35); S.add(wreck);
    const lamb = LW.models.lamb(false);
    lamb.position.set(251, -0.4, 52); lamb.rotation.y = Math.PI; S.add(lamb);
    W.lambWreck = wreck; W.lambFixed = lamb;
    W.gateShow('lamb', lamb);
    W.gates.lamb.meshes.push(wreck);
    W.label('HARBOR', 251, 5, 33, '#9cf', 5);
    W.barrier(300, 305, -58, 60);

    Object.assign(W.spots, {
      fortInside: new V(200, 0, -48), barracks: new V(132, 0, -32), hq: new V(175, 0, -33), office: new V(180, 0, -42),
      armory: new V(225, 0, -31), hangar: new V(268, 0, -22), watchtower: new V(137, 12, 16), airfield: new V(245, 0, 8),
      lumber: new V(166, 0, 32), harbor: new V(251, 0, 42),
    });
  },
};
