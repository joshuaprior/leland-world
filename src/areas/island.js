// Area 5: Skull Island. Far out at sea; reached by sailing the boat from Fort Granite's harbor.
LW.areas = LW.areas || {};
LW.areas.island = {
  name: 'Skull Island',
  bounds: { minX: 400, maxX: 560, minZ: 120, maxZ: 300 },
  island: true,
  hpMul: 2.0,
  spawn: { target: 24, table: [['walker', 3], ['runner', 3], ['spitter', 1], ['brute', 2], ['boomer', 1]] },
  build(W) {
    const V = THREE.Vector3, S = LW.scene;
    const L = { minX: 410, maxX: 550, minZ: 130, maxZ: 290 }; // land
    W.plane(480, 210, 150, 170, 0xc9b27a, 0.0);
    W.plane(480, 215, 120, 130, 0x3f6a34, 0.01);
    // the sea around the island (four strips so the land itself stays dry)
    W.water(360, 600, 60, L.minZ, true, 0x2f7aa8);
    W.water(360, 600, L.maxZ, 360, true, 0x2f7aa8);
    W.water(360, L.minX, L.minZ, L.maxZ, true, 0x2f7aa8);
    W.water(L.maxX, 600, L.minZ, L.maxZ, true, 0x2f7aa8);
    W.label('SKULL ISLAND', 480, 10, 150, '#ffd54a', 10);
    // the dock where the boat ties up
    W.box(480, 126, 6, 14, 0.2, 0x6e5034, { collide: false });
    W.addFloor({ minX: 477, maxX: 483, minZ: 119, maxZ: 133, y: 0.2 });
    const lamb = LW.models.lamb(false);
    lamb.position.set(470, -0.4, 122); lamb.rotation.y = Math.PI / 2; S.add(lamb);
    W.islandLamb = lamb;
    // pirate camp
    for (const [x, z] of [[432, 165], [448, 160], [440, 178]]) W.addStatic(W.coneGeo4, W.mat(0x8a3a2a), x, 1.5, z, 3, 3, 3, Math.PI / 4);
    W.cyl(440, 0, 168, 0.6, 0.4, 0x4a3020);
    for (const [x, z] of [[426, 172], [452, 172], [436, 186]]) W.box(x, z, 1.4, 1.4, 1.4, 0x7a5a2a);
    W.label('PIRATE CAMP', 440, 6, 168, '#ffd54a', 6);
    // Skull Rock with a cave inside
    W.building({ x: 520, z: 205, w: 14, d: 18, h: 5, wall: 0x6a6660, floor: 0x3a3630, roofColor: 0x5a5650, windows: false,
      doors: [{ side: 'w', at: 4, width: 3, door: false }], inner: [{ ax: -7, az: -2, bx: 3, bz: -2, h: 5 }],
      innerColor: 0x5a5650, map: '#bbb' });
    const skull = new THREE.Mesh(new THREE.SphereGeometry(13, 16, 12), W.mat(0xd8d0c0)); skull.position.set(522, 6, 205); skull.scale.set(1, 0.9, 1.1); S.add(skull);
    for (const dz of [-5, 5]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(3, 10, 8), W.mat(0x111111)); eye.position.set(510, 9, 205 + dz); S.add(eye); }
    W.label('SKULL ROCK', 510, 22, 205, '#ff6b6b', 8);
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(2.6, 16), new THREE.MeshBasicMaterial({ color: 0x0a0a0a })); mouth.position.set(509.6, 2.4, 209); mouth.rotation.y = -Math.PI / 2; S.add(mouth);
    // jungle
    W.forest({ minX: L.minX + 6, maxX: L.maxX - 6, minZ: L.minZ + 8, maxZ: 250 }, 260, false, (x, z) =>
      Math.hypot(x - 440, z - 172) < 18 || Math.abs(x - 480) < 4 || (x > 500 && z > 185 && z < 225) || z < 140);
    // The king's ship in the south cove (the final battle is on its deck)
    W.box(480, 280, 22, 38, 4, 0x3a2a1a, { floor: true });
    W.box(480, 280, 22.4, 38.4, 0.3, 0x1a1a1a, { y: 0.4, collide: false });
    W.box(469.6, 280, 0.6, 38, 1, 0x3a2a1a, { y: 4 }); W.box(490.4, 280, 0.6, 38, 1, 0x3a2a1a, { y: 4 });
    W.box(480, 298.8, 22, 0.6, 1, 0x3a2a1a, { y: 4 });
    W.box(473.5, 261.3, 7, 0.6, 1, 0x3a2a1a, { y: 4 }); W.box(486.5, 261.3, 7, 0.6, 1, 0x3a2a1a, { y: 4 });
    W.stairs(480, 254, '+z', 3, 4, 0x5a4030);
    for (const z of [270, 290]) {
      W.cyl(480, 4, z, 0.35, 18, 0x3a2a1a, false);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), new THREE.MeshBasicMaterial({ color: 0x1a1a1a, side: THREE.DoubleSide }));
      sail.position.set(480, 14, z); S.add(sail);
      const sk = new THREE.Mesh(new THREE.CircleGeometry(2, 16), new THREE.MeshBasicMaterial({ color: 0xf4f0e8, side: THREE.DoubleSide }));
      sk.position.set(480, 14.5, z - 0.05); S.add(sk);
    }
    W.label(LW.N.KingShip.toUpperCase(), 480, 24, 280, '#ff6b6b', 10);
    W.reserved.push({ minX: 468, maxX: 492, minZ: 250, maxZ: 300 });
    W.footprints.push({ minX: 469, maxX: 491, minZ: 261, maxZ: 299, color: '#3a2a1a' });

    Object.assign(W.spots, {
      islandDock: new V(480, 0, 135), camp: new V(440, 0, 168), skullCave: new V(506, 0, 209), treasure: new V(522, 0, 199),
      shipDeck: new V(480, 4, 285), shipStairs: new V(480, 0, 250),
    });
  },
};
