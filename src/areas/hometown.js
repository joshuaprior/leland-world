// Area 1: Hometown. The starting town with your base, now with walk-in buildings.
LW.areas = LW.areas || {};
LW.areas.hometown = {
  name: 'Hometown',
  bounds: { minX: -94, maxX: 94, minZ: -58, maxZ: 57 },
  build(W) {
    const S = LW.scene, V = THREE.Vector3;

    // ---------- ground, sand, river, roads ----------
    W.plane(0, 0, 240, 180, 0x3f5a34, 0);
    W.plane(0, 37.5, 240, 3, 0xb8a46a, 0.03);
    W.water(-120, 320, 39, 140, { minX: -120, maxX: 320, minZ: 44, maxZ: 140 });
    W.plane(100, 92, 440, 96, 0x1d4f78, 0.07, { transparent: true, opacity: 0.7 });
    const HB = { minX: -94, maxX: 94, minZ: -58 };
    W.plane(29, -22, 130, 6, 0x2e2e33, 0.02);
    W.plane(20, -10, 6, 96, 0x2e2e33, 0.025);
    W.plane(-28, -28, 16, 4, 0x5a4a32, 0.02);

    // ---------- home base (open-air, walled) ----------
    const B = W.BASE, wall = 0x8a6b3f;
    W.plane(-60, -28.5, 48, 39, 0x6b5a3a, 0.02);
    W.box(-60, -48, 49, 1, 3.5, wall);
    W.box(-60, -9, 49, 1, 3.5, wall);
    W.box(-84, -28.5, 1, 39, 3.5, wall);
    W.box(-36, -39.5, 1, 17, 3.5, wall);
    W.box(-36, -17, 1, 16, 3.5, wall);
    W.box(-36, -28, 1, 6, 3.5, 0, { invisible: true, zOnly: true }); // zombies can't pass the gate
    W.box(-36, -31.3, 1.2, 1.2, 4.6, 0x5a4026);
    W.box(-36, -24.7, 1.2, 1.2, 4.6, 0x5a4026);
    W.box(-36, -28, 0.8, 7.8, 0.6, 0x5a4026, { y: 4.1, collide: false });
    W.label('HOME BASE', -35, 5.6, -28, '#9f6', 6);
    W.footprints.push({ minX: B.minX, maxX: B.maxX, minZ: B.minZ, maxZ: B.maxZ, color: '#6b5a3a', base: true });
    const spikeGeo = new THREE.ConeGeometry(0.18, 1.6, 4);
    for (let x = B.minX; x <= B.maxX; x += 2.5) {
      for (const z of [B.minZ - 0.9, B.maxZ + 0.9]) {
        const s = new THREE.Mesh(spikeGeo, W.mat(0x7a5a36)); s.position.set(x, 0.6, z);
        s.rotation.x = z < B.minZ ? -0.6 : 0.6; S.add(s);
      }
    }
    // quest board
    W.box(-75, -44.5, 5, 0.3, 2.6, 0xc9a227, { y: 0.8 });
    W.box(-77.3, -44.5, 0.3, 0.3, 3.4, 0x5a4026); W.box(-72.7, -44.5, 0.3, 0.3, 3.4, 0x5a4026);
    for (let i = 0; i < 4; i++) W.box(-76.5 + i, -44.3, 0.7, 0.05, 0.9, 0xf4ecd0, { y: 1.5 + (i % 2) * 0.4, collide: false });
    W.label('QUEST BOARD', -75, 4.3, -44.5);
    W.questMark = W.label('!', -75, 5.6, -44.5, '#ffd54a', 6);
    // workbench
    W.box(-55, -44.5, 4.5, 1.6, 1.1, 0x6f6f6f);
    W.box(-56, -44.5, 0.8, 0.5, 0.3, 0xb33, { y: 1.1, collide: false });
    W.box(-54, -44.7, 1.2, 0.3, 0.15, 0x999999, { y: 1.1, collide: false });
    W.box(-55, -45.2, 4.5, 0.2, 2, 0x5a4026, { y: 1.1, collide: false });
    W.label('WORKBENCH', -55, 3.8, -44.5, '#cfe');
    // ammo crate
    W.box(-75, -12.5, 2.4, 1.4, 1.2, 0x5a6b2f);
    W.box(-75, -12.5, 2.45, 1.45, 0.25, 0xd9c38a, { y: 0.5, collide: false });
    W.label('AMMO', -75, 2.8, -12.5, '#cfe', 4);
    // campfire + tents
    for (let i = 0; i < 5; i++) {
      const l = new THREE.Mesh(W.boxGeo, W.mat(0x4a3020)); l.scale.set(0.2, 0.2, 1.4);
      l.position.set(-62, 0.15, -21); l.rotation.y = (i / 5) * Math.PI; S.add(l);
    }
    W.fireCore = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 6), new THREE.MeshBasicMaterial({ color: 0xff8a20 }));
    W.fireCore.position.set(-62, 0.6, -21); S.add(W.fireCore);
    W.fireLight = new THREE.PointLight(0xff8a30, 1.6, 26); W.fireLight.position.set(-62, 2, -21); S.add(W.fireLight);
    for (const [x, z] of [[-46, -15], [-78, -30]]) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.8, 4), W.mat(0x3d6b4a));
      t.position.set(x, 1.4, z); t.rotation.y = Math.PI / 4; S.add(t);
      W.boxes.push({ minX: x - 1.8, maxX: x + 1.8, minZ: z - 1.8, maxZ: z + 1.8, minY: 0, maxY: 2.8 });
    }

    // ---------- gas station (walk-in shop) ----------
    W.building({ x: -10, z: -44, w: 12, d: 8, h: 4, wall: 0xb9b2a0, floor: 0x8a8a80, roofColor: 0xd23a3a,
      doors: [{ side: 's', at: 2.5, width: 2.4 }], label: 'GAS', labelColor: '#ff7a5a', labelSize: 4, map: '#b9b2a0' });
    W.prop(-13, -42, 3, 1, 1.1, 0x7a5a3a);                 // counter
    W.prop(-14.6, -46.8, 2.4, 0.6, 2, 0x4a5a6a);          // drinks fridge
    W.prop(-9, -46.8, 4, 0.6, 1.8, 0x8a7a5a);             // shelf
    W.prop(-6, -44, 0.8, 3, 1.6, 0x8a7a5a);               // shelf
    W.box(0, -33, 15, 9, 0.5, 0xd23a3a, { y: 4, collide: false });
    for (const [x, z] of [[-6, -36], [6, -36], [-6, -30], [6, -30]]) W.box(x, z, 0.5, 0.5, 4, 0xdddddd);
    W.box(-2, -33, 0.9, 0.6, 1.5, 0xeeeeee); W.box(2, -33, 0.9, 0.6, 1.5, 0xeeeeee);

    // ---------- supermarket (aisles + storeroom) ----------
    W.building({ x: 55, z: -38, w: 50, d: 20, h: 7, wall: 0x8b8fa8, floor: 0x9a9a92, roofColor: 0x6a6e80,
      doors: [{ side: 's', at: -10, width: 3.6 }, { side: 's', at: 10, width: 3.6 }],
      inner: [{ ax: -25, az: -5, bx: 25, bz: -5, h: 7, gaps: [{ at: 40, width: 2.4 }] }],
      label: 'SUPERMARKET', labelColor: '#9cf', labelSize: 9, map: '#8b8fa8' });
    W.box(55, -27.8, 22, 0.3, 1.6, 0x2d6be0, { y: 5, collide: false });
    for (const z of [-39.5, -35.5]) for (const x of [37, 50, 63, 74]) {
      W.prop(x, z, 9, 1, 2.2, 0x7a6a4a);
      W.box(x, z, 8.6, 1.05, 0.25, [0xd04040, 0x40a040, 0xd0a040, 0x4060d0][(x + z) & 3], { y: 1.2, collide: false });
    }
    for (const x of [36, 42]) W.prop(x, -31.5, 3, 1, 1.1, 0x555566); // checkouts
    for (const [x, z] of [[33, -46], [40, -46.5], [47, -46]]) W.prop(x, z, 2, 2, 1.6, 0x8a6a3a); // storeroom crates

    // ---------- hospital (lobby, two wards, stairs to the roof) ----------
    W.building({ x: 0, z: 3, w: 28, d: 14, h: 5, wall: 0xe6e6e6, floor: 0xc8ccd0, roofColor: 0xb8b8b8, roof: 'walkable',
      doors: [{ side: 's', at: -3, width: 3 }],
      inner: [{ ax: -14, az: 0, bx: 14, bz: 0, gaps: [{ at: 7, width: 2.2 }, { at: 21, width: 2.2 }] },
              { ax: 0, az: -7, bx: 0, bz: 0 }],
      innerColor: 0xd8e0e8,
      hole: { minX: 8.4, maxX: 12.9, minZ: 2.3, maxZ: 4.7 },
      label: 'HOSPITAL', labelColor: '#ff6b6b', labelSize: 7, map: '#e6e6e6' });
    W.box(6, 10.2, 0.8, 0.1, 2.6, 0xd22, { y: 1.2, collide: false });   // red cross
    W.box(6, 10.2, 2.6, 0.1, 0.8, 0xd22, { y: 2.1, collide: false });
    W.stairs(3.6, 6.5, '+x', 2, 5.3, 0x8a8f96);
    W.box(10, 6.5, 5.6, 2, 1.5, 0x8a8f96, { invisible: true });       // can't walk under the high stairs
    W.prop(-7, 6, 4, 1, 1.1, 0x7a8aa8);                                 // reception desk
    for (const x of [-12, -9.5, -7, -4.5, -2]) { W.prop(x, -2.6, 1.1, 2.2, 0.7, 0xf4f4f4); W.box(x, -3.4, 1.1, 0.5, 0.2, 0x9ac, { y: 0.7, collide: false }); }
    for (const x of [3, 6, 9, 12]) { W.prop(x, -2.6, 1.1, 2.2, 0.7, 0xf4f4f4); }
    W.label('ROOF', 11, 7.4, 3.5, '#cfe', 3);

    // ---------- shipwreck dock ----------
    W.box(58, 24, 40, 24, 0.12, 0x7a5a3a, { collide: false });
    W.box(53, 44, 6, 20, 0.12, 0x6e5034, { collide: false });
    for (let z = 36; z <= 54; z += 4) { W.box(50.2, z, 0.4, 0.4, 1.5, 0x4a3020, { y: -0.5 }); W.box(55.8, z, 0.4, 0.4, 1.5, 0x4a3020, { y: -0.5 }); }
    const ship = new THREE.Group();
    const hull = new THREE.Mesh(W.boxGeo, W.mat(0x5a3d26)); hull.scale.set(8, 4, 20); hull.position.y = 1.5; ship.add(hull);
    const deck = new THREE.Mesh(W.boxGeo, W.mat(0x7a5a3a)); deck.scale.set(7.4, 0.3, 19); deck.position.y = 3.5; ship.add(deck);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 14, 6), W.mat(0x4a3020)); mast.position.y = 10; ship.add(mast);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), new THREE.MeshLambertMaterial({ color: 0xe8e0c8, side: THREE.DoubleSide }));
    sail.position.set(0, 11, 0.4); sail.rotation.z = 0.2; ship.add(sail);
    ship.position.set(72, -0.6, 50); ship.rotation.set(0.05, 0.4, 0.22); S.add(ship);
    W.boxes.push({ minX: 67, maxX: 77, minZ: 40, maxZ: 60, minY: -1, maxY: 4 });
    for (const [x, z] of [[42, 14], [44, 15.5], [74, 16], [76, 30], [40, 32], [70, 34]]) W.box(x, z, 1.3, 1.3, 1.3, 0x8a6a3a);
    W.label('SHIPWRECK DOCK', 58, 6, 13, '#ffd54a', 8);
    W.reserved.push({ minX: 36, maxX: 80, minZ: 10, maxZ: 38 });

    // ---------- houses (two rooms each) ----------
    const house = (x, z, w, d, wallC, roofC) => {
      W.building({ x, z, w, d, h: 3.4, wall: wallC, floor: 0x6a5040, roof: 'peak', roofColor: roofC,
        doors: [{ side: 's', at: -w / 4, width: 1.8 }],
        inner: [{ ax: 0, az: -d / 2, bx: 0, bz: d / 2, h: 3.4, gaps: [{ at: d / 2, width: 1.6 }] }],
        innerColor: 0xc9b89a, map: '#a08a6a' });
      W.prop(x + w / 4, z - d / 2 + 1.3, 1.6, 2.2, 0.6, 0x8a3a3a);   // bed
      W.prop(x - w / 4, z - d / 4, 1.4, 1.4, 0.8, 0x6b4a2a);         // table
    };
    house(-30, 0, 9, 8, 0xa89a7a, 0x6b2d2d);
    house(-28, 24, 9, 8, 0x8a9aa8, 0x3d3d55);
    house(30, 24, 8, 9, 0xb09070, 0x5a3a2a);
    house(-60, 10, 9, 8, 0x9aa88a, 0x6b2d2d);
    house(-78, 26, 9, 8, 0xa89a7a, 0x3d3d55);
    house(-48, 30, 8, 8, 0xb09070, 0x6b2d2d);
    house(86, -4, 8, 9, 0x8a9aa8, 0x5a3a2a);
    house(86, 14, 8, 8, 0xa89a7a, 0x3d3d55);
    house(-82, -1, 9, 8, 0x9aa88a, 0x5a3a2a);

    // ---------- cars, barrels, trees ----------
    W.car(40, -17, 0x8a2a2a, true); W.car(47, -12, 0x2a4a8a, false); W.car(68, -16, 0x6a6a6a, true);
    W.car(-22, -14, 0x7a5a2a, false); W.car(12, 6, 0x5a3a2a, false); W.car(28, 0, 0x2a6a4a, true);
    W.car(-18, 30, 0x6a2a6a, true); W.car(-6, 26, 0x444444, false); W.car(80, 2, 0x8a6a2a, false);
    for (const [x, z] of [[-20, -48], [12, -50], [-4, 30], [60, 4], [-40, 10], [36, -8]]) W.barrel(x, z);
    for (let i = 0; i < 70; i++) {
      const x = HB.minX + Math.random() * (HB.maxX - HB.minX), z = HB.minZ + Math.random() * (35 - HB.minZ);
      if (W.inBase({ x, z }, 5) || W.blocked(x, z, 3)) continue;
      if (Math.abs(z + 22) < 5 && x > -40) continue;
      if (Math.abs(x - 20) < 5) continue;
      if (Math.abs(x) < 18 && z > 8 && z < 20) continue;
      W.tree(x, z, 0.8 + Math.random() * 0.6);
    }
    for (let x = HB.minX - 4; x <= HB.maxX + 4; x += 6) { if (Math.abs(x) > 8) W.tree(x, HB.minZ - 3, 1.2); }
    for (let z = HB.minZ; z <= 34; z += 6) { W.tree(HB.minX - 3, z, 1.2); W.tree(HB.maxX + 3, z, 1.2); }

    // ---------- the road north is blocked (Whispering Woods comes in step 2) ----------
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 9, 7), W.mat(0x5a3d26));
      log.rotation.z = Math.PI / 2; log.rotation.y = (i - 1.5) * 0.25;
      log.position.set((i - 1.5) * 1.5, 0.5 + (i % 2) * 0.8, -58.5 - i * 0.4); S.add(log);
      (W.gates.woods || (W.gates.woods = { colliders: [], meshes: [], open: false })).meshes.push(log);
    }
    const sign = W.label('ROAD BLOCKED', 0, 3.6, -58, '#ff9a5a', 5);
    W.gates.woods.meshes.push(sign);
    W.box(0, -58.8, 11, 2, 4, 0, { invisible: true, gate: 'woods' });
    W.barrier(-120, -5.5, -60, -58.6); W.barrier(5.5, 94, -60, -58.6);
    W.barrier(94, 95, -58, 39, 0x9aa0a8);   // Fort Granite's fence: no way in from Hometown
    W.barrier(94, 95, 39, 60);
    LW.addInteract({
      pos: new V(0, 0, -56), r: 5,
      label: () => 'Look at the roadblock',
      act: () => LW.hud.msg('These logs are too heavy to move... for now.\nWhispering Woods opens in the next update!', 4),
    });

    W.spots = {
      board: new V(-75, 0, -42.5), bench: new V(-55, 0, -42.5), ammo: new V(-75, 0, -14.5),
      spawn: new V(-60, 0, -30), gas: new V(-2, 0, -38), hospital: new V(0, 0, 14),
      dock: new V(58, 0, 22), shotgun: new V(60, 0, -31.5),
    };
  },
};
