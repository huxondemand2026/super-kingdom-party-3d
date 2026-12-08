import * as THREE from 'three';
import {
  makeMarioTileMaterial,
  makeCliffSideMaterial,
  makeQuestionBlockMaterial,
  makeBrickBlockMaterial,
  makeBoostPadMaterial,
  makeClearPipeMaterial,
  makeAtmosphericSkyDome,
  makeAnimatedSea,
  buildEnvironmentMap
} from './graphics.js';

function mat(color, roughness = 0.45, metalness = 0.1, emissive = 0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity: emissive ? 0.35 : 0
  });
}

function addMesh(scene, geo, material, x, y, z, parent = scene, cast = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function buildPineTree(scene, x, y, z, scale = 1, parent = scene) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  addMesh(scene, new THREE.CylinderGeometry(0.28, 0.42, 1.8, 10), mat(0x6b412a, 0.85), 0, 0.9, 0, g, false);
  const greens = [0x147a4c, 0x1a945b, 0x22ab6b];
  for (let i = 0; i < 3; i++) {
    addMesh(scene, new THREE.ConeGeometry(1.7 - i * 0.36, 2.0 - i * 0.15, 14), mat(greens[i], 0.72), 0, 2.1 + i * 1.05, 0, g, false);
    addMesh(scene, new THREE.TorusGeometry(0.95 - i * 0.25, 0.12, 8, 16), mat(0xf4fbff, 0.85), 0, 1.45 + i * 1.05, 0, g, false).rotation.x = Math.PI / 2;
  }
  // Golden holiday star topper!
  addMesh(scene, new THREE.OctahedronGeometry(0.32, 0), mat(0xffd738, 0.2, 0.6, 0xffaa00), 0, 5.15, 0, g, false);
  parent.add(g);
  return g;
}

function buildSpottedMushroom(scene, x, y, z, capColor = 0xff3852, scale = 1, parent = scene) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  addMesh(scene, new THREE.CylinderGeometry(0.65, 0.92, 2.4, 14), mat(0xfff1d6, 0.65), 0, 1.2, 0, g, false);
  const cap = addMesh(scene, new THREE.SphereGeometry(2.0, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), mat(capColor, 0.35, 0.08), 0, 2.35, 0, g, false);
  cap.scale.y = 0.78;
  const spotMat = mat(0xffffff, 0.4);
  for (const [sx, sy, sz] of [[0, 1.45, 0], [1.1, 0.72, 0.75], [-1.1, 0.72, 0.75], [0, 0.72, -1.25]]) {
    addMesh(scene, new THREE.SphereGeometry(0.42, 10, 8), spotMat, sx, 2.35 + sy, sz, g, false);
  }
  parent.add(g);
  return g;
}

export function buildMarioCourse({
  scene,
  renderer,
  world,
  level,
  mode,
  length
}) {
  const ctx = {
    platforms: [],
    scenery: [],
    coins: [],
    starRings: [],
    qBlocks: [],
    bricks: [],
    springs: [],
    boostPads: [],
    clearPipes: [],
    pipeRings: [],
    hazards: [],
    foes: [],
    hexTiles: [],
    checkpoints: [],
    crownObj: null,
    safeZone: null,
    goal: null,
    skyUniforms: null,
    seaUniforms: null,
    clouds: []
  };

  scene.background = new THREE.Color(world.skyMid);
  // Push fog far beyond the course so gameplay stays 100% crystal-clear with zero milky mist
  scene.fog = new THREE.Fog(world.fog, 320, 920);
  if (renderer) {
    scene.environment = buildEnvironmentMap(renderer, world);
    scene.environmentIntensity = 0.34;
  }

  const { dome, uniforms: skyUniforms } = makeAtmosphericSkyDome(world);
  scene.add(dome);
  ctx.scenery.push(dome);
  ctx.skyUniforms = skyUniforms;

  const { sea, uniforms: seaUniforms } = makeAnimatedSea(world, length);
  scene.add(sea);
  ctx.scenery.push(sea);
  ctx.seaUniforms = seaUniforms;

  // Drifting volumetric puffy clouds
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, transparent: true, opacity: 0.94 });
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    const side = i % 2 === 0 ? -1 : 1;
    cg.position.set(side * (26 + (i % 4) * 14), 19 + (i % 3) * 6, 12 - i * (length / 13));
    for (let j = 0; j < 5; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(2.1 + (j % 2) * 0.8, 12, 10), cloudMat);
      puff.position.set((j - 2) * 1.85, Math.sin(j) * 0.55, (j % 2) * 0.75);
      puff.scale.set(1.25, 0.7, 0.9);
      cg.add(puff);
    }
    scene.add(cg);
    ctx.scenery.push(cg);
    ctx.clouds.push({ group: cg, speed: 0.6 + (i % 3) * 0.35, baseX: cg.position.x });
  }

  const tileMat = makeMarioTileMaterial(world);
  const cliffMat = makeCliffSideMaterial(world);
  const qMat = makeQuestionBlockMaterial();
  const brickMat = makeBrickBlockMaterial();
  const boostMat = makeBoostPadMaterial();
  const clearPipeMat = makeClearPipeMaterial();
  const trimMat = mat(world.trim, 0.35, 0.22);

  // Handcrafted Floating Side Islands with Pine Trees & Spotted Mushrooms (replaces plain cones!)
  for (let i = 0; i < Math.ceil(length / 26) + 2; i++) {
    for (const side of [-1, 1]) {
      const z = 8 - i * 26;
      const x = side * (22 + (i % 3) * 6.5);
      const topY = -0.5 + (i % 3) * 2.4;
      const island = new THREE.Group();
      island.position.set(x, topY, z);

      addMesh(scene, new THREE.CylinderGeometry(5.6, 4.2, 6.0, 12), cliffMat, 0, -3.5, 0, island, false);
      addMesh(scene, new THREE.CylinderGeometry(6.1, 5.9, 1.0, 14), tileMat, 0, -0.35, 0, island, false);
      addMesh(scene, new THREE.TorusGeometry(6.0, 0.22, 8, 20), trimMat, 0, 0.08, 0, island, false).rotation.x = Math.PI / 2;

      if (i % 2 === 0) {
        buildPineTree(scene, -1.6, 0.15, 0.8, 1.15, island);
        buildSpottedMushroom(scene, 2.0, 0.15, -1.0, i % 4 === 0 ? 0xff3b52 : 0x3b8eff, 0.75, island);
      } else {
        buildSpottedMushroom(scene, 0, 0.15, 0, 0xff3b52, 1.05, island);
        buildPineTree(scene, 2.2, 0.15, 1.5, 0.9, island);
      }

      scene.add(island);
      ctx.scenery.push(island);
    }
  }

  // Starting Plaza with Layered Cliff Base + Checkered Mario Start Line
  const plaza = addMesh(scene, new THREE.BoxGeometry(20, 2.2, 20), tileMat, 0, -1.1, 0, scene, false);
  ctx.platforms.push(plaza);
  addMesh(scene, new THREE.BoxGeometry(20.6, 0.36, 20.6), trimMat, 0, -0.24, 0, scene, false);
  addMesh(scene, new THREE.BoxGeometry(19.2, 4.0, 19.2), cliffMat, 0, -4.1, 0, scene, false);

  const cLight = mat(0xffffff, 0.35), cDark = mat(0x131d36, 0.35);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 18; col++) {
      const t = addMesh(scene, new THREE.BoxGeometry(1.05, 0.07, 0.56), (row + col) % 2 ? cLight : cDark, -8.9 + col * 1.05, 0.02, -8.5 + row * 0.56, scene, false);
      ctx.scenery.push(t);
    }
  }

  // Start Gantry Arch with Santa Season Wreaths
  const arch = new THREE.Group();
  arch.position.set(0, 0, -10.5);
  for (const side of [-1, 1]) {
    addMesh(scene, new THREE.CylinderGeometry(0.45, 0.55, 6.5, 16), mat(0xff3856, 0.32, 0.15), side * 8.4, 3.25, 0, arch);
    addMesh(scene, new THREE.SphereGeometry(0.6, 16, 12), trimMat, side * 8.4, 6.65, 0, arch);
  }
  addMesh(scene, new THREE.BoxGeometry(17.8, 1.05, 1.15), mat(0x172f66, 0.32, 0.2), 0, 6.1, 0, arch);
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1280;
  signCanvas.height = 192;
  const sctx = signCanvas.getContext('2d');
  const sg = sctx.createLinearGradient(0, 0, 1280, 0);
  sg.addColorStop(0, '#ff3d68');
  sg.addColorStop(0.5, '#ffbb33');
  sg.addColorStop(1, '#14f195');
  sctx.fillStyle = '#0d1b3d';
  sctx.fillRect(0, 0, 1280, 192);
  sctx.strokeStyle = sg;
  sctx.lineWidth = 14;
  sctx.strokeRect(10, 10, 1260, 172);
  sctx.fillStyle = '#ffffff';
  sctx.font = '900 72px Outfit, Arial, sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillText(`SANTA SEASON · ${world.name.toUpperCase()}`, 640, 98);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 1.7), new THREE.MeshBasicMaterial({ map: signTex }));
  signPlane.position.set(0, 6.1, 0.6);
  arch.add(signPlane);
  for (const side of [-1, 1]) {
    addMesh(scene, new THREE.TorusGeometry(0.68, 0.17, 10, 20), mat(0x148249, 0.55), side * 6.9, 6.1, 0.62, arch, false);
    addMesh(scene, new THREE.SphereGeometry(0.18, 10, 8), mat(0xff3856, 0.3, 0.2), side * 6.9, 6.74, 0.74, arch, false);
  }
  scene.add(arch);
  ctx.scenery.push(arch);

  const spawnCoin = (x, y, z, isGift = false) => {
    const cg = new THREE.Group();
    cg.position.set(x, y, z);
    if (isGift) {
      addMesh(scene, new THREE.BoxGeometry(0.68, 0.58, 0.68), mat(0xe33054, 0.3, 0.15), 0, 0, 0, cg, false);
      addMesh(scene, new THREE.BoxGeometry(0.73, 0.14, 0.16), mat(0xffd738, 0.2, 0.6), 0, 0.02, 0, cg, false);
      addMesh(scene, new THREE.BoxGeometry(0.16, 0.62, 0.73), mat(0xffd738, 0.2, 0.6), 0, 0.02, 0, cg, false);
    } else {
      const body = addMesh(scene, new THREE.CylinderGeometry(0.42, 0.42, 0.11, 20), mat(0xffd738, 0.18, 0.75, 0xff9d00), 0, 0, 0, cg, false);
      body.rotation.x = Math.PI / 2;
      addMesh(scene, new THREE.BoxGeometry(0.12, 0.36, 0.15), mat(0xfff7bd, 0.2, 0.5), 0, 0, 0, cg, false);
    }
    cg.userData = { baseY: y, phase: x + z, isGift };
    scene.add(cg);
    ctx.coins.push(cg);
    return cg;
  };

  const spawnStarRing = (x, y, z) => {
    const rg = new THREE.Group();
    rg.position.set(x, y, z);
    addMesh(scene, new THREE.TorusGeometry(1.75, 0.18, 10, 28), mat(0xffe066, 0.18, 0.65, 0xffaa00), 0, 0, 0, rg, false);
    addMesh(scene, new THREE.OctahedronGeometry(0.55, 0), mat(0x14f195, 0.2, 0.5, 0x0ed482), 0, 0, 0, rg, false);
    scene.add(rg);
    ctx.starRings.push({ group: rg, x, y, z, collected: false });
  };

  const spawnQBlock = (x, y, z, reward = 'coin') => {
    const m = addMesh(scene, new THREE.BoxGeometry(1.42, 1.42, 1.42), qMat, x, y, z);
    m.userData = { baseY: y, hit: false, bumpAnim: 0, reward };
    ctx.qBlocks.push(m);
    ctx.platforms.push(m);
    return m;
  };

  const spawnBrick = (x, y, z) => {
    const m = addMesh(scene, new THREE.BoxGeometry(1.42, 1.42, 1.42), brickMat, x, y, z);
    m.userData = { isBrick: true, broken: false };
    ctx.bricks.push(m);
    ctx.platforms.push(m);
    return m;
  };

  const spawnSpring = (x, y, z, power = 19.5) => {
    const sg = new THREE.Group();
    sg.position.set(x, y, z);
    addMesh(scene, new THREE.CylinderGeometry(0.9, 1.0, 0.26, 18), mat(0x1d2b4d, 0.4, 0.3), 0, 0.13, 0, sg, false);
    const coil = addMesh(scene, new THREE.TorusGeometry(0.52, 0.11, 8, 16), mat(0xffe066, 0.22, 0.65), 0, 0.36, 0, sg, false);
    coil.rotation.x = Math.PI / 2;
    const cap = addMesh(scene, new THREE.CylinderGeometry(1.0, 1.0, 0.26, 20), mat(0xff3856, 0.28, 0.18, 0xff2244), 0, 0.54, 0, sg, true);
    scene.add(sg);
    ctx.springs.push({ group: sg, cap, x, y, z, power, bounceAnim: 0 });
  };

  const spawnBoostPad = (x, y, z) => {
    const pad = addMesh(scene, new THREE.BoxGeometry(3.6, 0.16, 4.6), boostMat, x, y + 0.08, z, scene, false);
    ctx.boostPads.push({ mesh: pad, x, y, z, w: 1.95, d: 2.4 });
  };

  const spawnClearPipe = (startPos, midPos, endPos) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(...startPos),
      new THREE.Vector3(...midPos),
      new THREE.Vector3(...endPos)
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 1.22, 18, false);
    const tube = new THREE.Mesh(tubeGeo, clearPipeMat);
    tube.renderOrder = 4;
    scene.add(tube);
    ctx.scenery.push(tube);

    const collarMat = mat(0x14e06e, 0.24, 0.28, 0x0ca650);
    for (const pt of [startPos, endPos]) {
      const collar = addMesh(scene, new THREE.TorusGeometry(1.3, 0.26, 12, 24), collarMat, pt[0], pt[1], pt[2], scene, true);
      ctx.scenery.push(collar);
    }
    // Animated directional booster rings inside the clear pipe
    for (let k = 1; k <= 4; k++) {
      const t = k / 5;
      const ring = addMesh(scene, new THREE.TorusGeometry(0.82, 0.08, 8, 16), mat(0xffe066, 0.2, 0.4, 0xffb838), 0, 0, 0, scene, false);
      ctx.scenery.push(ring);
      ctx.pipeRings.push({ mesh: ring, curve, offset: t });
    }

    ctx.clearPipes.push({
      curve,
      entry: new THREE.Vector3(...startPos),
      exit: new THREE.Vector3(...endPos)
    });
  };

  const spawnCheckpoint = (x, y, z, index) => {
    const cg = new THREE.Group();
    cg.position.set(x, y, z);
    addMesh(scene, new THREE.CylinderGeometry(0.14, 0.16, 4.2, 10), mat(0xffffff, 0.28, 0.4), 0, 2.1, 0, cg);
    addMesh(scene, new THREE.SphereGeometry(0.28, 12, 10), mat(0xffd738, 0.2, 0.6), 0, 4.3, 0, cg);
    const flag = addMesh(scene, new THREE.BoxGeometry(1.65, 1.0, 0.1), mat(0xff3b5c, 0.4), 0.85, 1.3, 0, cg);
    scene.add(cg);
    ctx.checkpoints.push({ group: cg, flag, x, y, z, index, activated: false });
  };

  const spawnHazardBar = (x, y, z, idx) => {
    const hg = new THREE.Group();
    hg.position.set(x, y, z);
    const pivot = new THREE.Group();
    hg.add(pivot);
    addMesh(scene, new THREE.CylinderGeometry(0.55, 0.68, 0.75, 12), mat(0x28324d, 0.4, 0.5), 0, 0.38, 0, hg);
    for (const dir of [-1, 1]) {
      for (let k = 1; k <= 3; k++) {
        addMesh(scene, new THREE.SphereGeometry(0.38, 12, 10), mat(0xff6b26, 0.22, 0.1, 0xff4400), dir * k * 0.98, 0.72, 0, pivot, false);
      }
    }
    scene.add(hg);
    ctx.hazards.push({ group: hg, pivot, x, y, z, baseX: x, radius: 3.15, speed: (idx % 2 ? 1 : -1) * (1.85 + (idx % 3) * 0.35), phase: idx });
  };

  const spawnFoe = (x, y, z, boss = false, variant = 0) => {
    const fg = new THREE.Group();
    fg.position.set(x, y, z);
    const colors = [0xa85532, 0x22a65b, 0xff477e, 0x6c5ce7];
    const body = addMesh(scene, new THREE.SphereGeometry(boss ? 1.65 : 0.66, 18, 14), mat(boss ? 0x388e3c : colors[variant % colors.length], 0.42), 0, boss ? 1.55 : 0.66, 0, fg);
    body.scale.set(1.12, 0.95, 1.05);
    for (const sx of [-1, 1]) {
      addMesh(scene, new THREE.SphereGeometry(boss ? 0.24 : 0.12, 10, 8), mat(0xffffff), sx * (boss ? 0.44 : 0.19), boss ? 1.95 : 0.82, boss ? 1.25 : 0.5, fg, false);
      addMesh(scene, new THREE.SphereGeometry(boss ? 0.11 : 0.06, 8, 8), mat(0x111827), sx * (boss ? 0.44 : 0.19), boss ? 1.95 : 0.82, boss ? 1.44 : 0.58, fg, false);
    }
    if (boss) addMesh(scene, new THREE.CylinderGeometry(0.5, 0.38, 0.5, 8), mat(0xffd738, 0.2, 0.6), 0, 3.25, 0, fg);
    scene.add(fg);
    ctx.foes.push({ group: fg, baseX: x, baseY: y, phase: variant * 1.4, boss, alive: true, hp: boss ? 3 : 1 });
  };

  const isArenaMode = mode === 'Crown Brawl' || mode === 'Hex Drop Survival';

  if (isArenaMode) {
    const bridge = addMesh(scene, new THREE.BoxGeometry(10, 1.8, 44), tileMat, 0, -0.9, -29);
    ctx.platforms.push(bridge);
    addMesh(scene, new THREE.BoxGeometry(10.5, 0.35, 44), trimMat, 0, -0.15, -29, scene, false);
    spawnBoostPad(0, 0, -24);

    if (mode === 'Hex Drop Survival') {
      const hexGeo = new THREE.CylinderGeometry(2.4, 2.4, 0.72, 6);
      for (let layer = 0; layer < 2; layer++) {
        const ly = layer === 0 ? 0.1 : -5.5;
        const hexColor = layer === 0 ? 0x45f5d2 : 0xff6b9d;
        for (let r = -3; r <= 3; r++) {
          for (let c = -3; c <= 3; c++) {
            if (Math.hypot(r, c) > 3.6) continue;
            const hx = c * 4.4 + (r % 2) * 2.2;
            const hz = -72 + r * 3.9;
            const tile = addMesh(scene, hexGeo, mat(hexColor, 0.32, 0.18), hx, ly, hz);
            tile.userData = { isHex: true, tileId: `hex-${layer}-${r}-${c}`, triggered: false, fallTimer: 0, fallen: false };
            ctx.hexTiles.push(tile);
            ctx.platforms.push(tile);
          }
        }
      }
    } else {
      const arena = addMesh(scene, new THREE.CylinderGeometry(22.5, 20.5, 2.4, 32), tileMat, 0, -1.2, -72);
      ctx.platforms.push(arena);
      addMesh(scene, new THREE.CylinderGeometry(20.2, 18.5, 4.2, 24), cliffMat, 0, -4.4, -72, scene, false);
      for (let a = 0; a < 4; a++) {
        const ang = a * (Math.PI / 2);
        const sx = Math.cos(ang) * 14.5;
        const sz = -72 + Math.sin(ang) * 14.5;
        spawnSpring(sx, 0, sz, 18);
        spawnStarRing(sx, 4.8, sz);
        spawnQBlock(Math.cos(ang + 0.4) * 9, 3.6, -72 + Math.sin(ang + 0.4) * 9, ['star', 'bell', 'fire', 'feather'][a]);
      }
      const crownGroup = new THREE.Group();
      crownGroup.position.set(0, 1.6, -72);
      addMesh(scene, new THREE.CylinderGeometry(1.05, 0.78, 0.85, 8), mat(0xffd738, 0.16, 0.78, 0xffaa00), 0, 0, 0, crownGroup, false);
      scene.add(crownGroup);
      ctx.crownObj = crownGroup;
    }

    const safeZone = new THREE.Group();
    safeZone.position.set(0, 0.18, -72);
    const ring = addMesh(scene, new THREE.TorusGeometry(20.5, 0.32, 10, 64), mat(0x14f195, 0.25, 0.3, 0x14f195), 0, 0, 0, safeZone, false);
    ring.rotation.x = Math.PI / 2;
    scene.add(safeZone);
    ctx.safeZone = safeZone;
  } else {
    const segLen = 14;
    const numSegs = Math.ceil(length / segLen);
    const powerTypes = ['star', 'fire', 'bell', 'feather'];

    for (let s = 1; s <= numSegs; s++) {
      const z = -s * segLen;
      const curveX = Math.sin(s * 0.5 + level * 0.3) * 3.6;
      const elevY = (s % 4 === 2) ? 1.25 : (s % 4 === 3) ? 2.2 : 0;
      const width = (s % 5 === 3) ? 12.0 : 16.0;
      const isGap = s > 1 && s < numSegs - 1 && (s % 6 === 4);

      if (!isGap) {
        const block = addMesh(scene, new THREE.BoxGeometry(width, 2.2, segLen - 0.8), tileMat, curveX, elevY - 1.1, z);
        ctx.platforms.push(block);
        addMesh(scene, new THREE.BoxGeometry(width + 0.55, 0.38, segLen - 0.35), trimMat, curveX, elevY - 0.16, z, scene, false);
        addMesh(scene, new THREE.BoxGeometry(width - 0.7, 3.6, segLen - 1.4), cliffMat, curveX, elevY - 3.9, z, scene, false);

        // Guard rails / glowing posts along edges for visual clarity
        for (const side of [-1, 1]) {
          addMesh(scene, new THREE.BoxGeometry(0.28, 0.45, segLen - 1.2), mat(0xffffff, 0.45), curveX + side * (width * 0.5 - 0.15), elevY + 0.22, z, scene, false);
        }

        for (let c = -1; c <= 1; c++) {
          spawnCoin(curveX + c * 2.2, elevY + 1.0, z - c * 1.4, c === 0 && s % 2 === 0);
        }

        if (s % 2 === 1) {
          spawnQBlock(curveX - 2.3, elevY + 3.4, z, powerTypes[s % powerTypes.length]);
          spawnBrick(curveX - 0.85, elevY + 3.4, z);
          spawnBrick(curveX + 0.6, elevY + 3.4, z);
          spawnQBlock(curveX + 2.05, elevY + 3.4, z, 'coin');
        }

        if (s % 3 === 1) {
          spawnBoostPad(curveX + (s % 2 ? 3.4 : -3.4), elevY, z + 2);
        }

        if (s % 4 === 2) {
          spawnSpring(curveX - 4.6, elevY, z + 2, 19.5);
          spawnStarRing(curveX - 4.6, elevY + 4.4, z - 2);
          const skyPlat = addMesh(scene, new THREE.BoxGeometry(7.2, 1.0, 9.5), tileMat, curveX - 4.6, elevY + 5.2, z - 6);
          ctx.platforms.push(skyPlat);
          addMesh(scene, new THREE.BoxGeometry(7.6, 0.32, 9.8), trimMat, curveX - 4.6, elevY + 5.65, z - 6, scene, false);
          spawnCoin(curveX - 4.6, elevY + 6.5, z - 4);
          spawnCoin(curveX - 4.6, elevY + 6.5, z - 6);
          spawnQBlock(curveX - 4.6, elevY + 8.4, z - 8, 'star');
        }

        if (s === 3 || s === 8) {
          spawnClearPipe(
            [curveX + 4.8, elevY + 1.35, z + 3],
            [curveX + 7.2, elevY + 6.6, z - 8],
            [curveX + 2.0, elevY + 1.65, z - 22]
          );
        }

        if (s % 3 === 0) {
          const mov = addMesh(scene, new THREE.BoxGeometry(4.8, 0.9, 5.4), mat(0xff8c42, 0.32, 0.16), curveX + 9.4, elevY + 1.1, z);
          mov.userData = { moving: true, baseX: curveX + 9.4, phase: s * 0.9, amp: 2.3 };
          ctx.platforms.push(mov);
        }

        if (s >= 2 && s % 2 === 0) spawnHazardBar(curveX, elevY, z - 2, s);
        if (s >= 2 && s % 3 === 0) spawnFoe(curveX + 2.5, elevY, z + 1, false, s);
      } else {
        for (let m = 0; m < 2; m++) {
          const plat = addMesh(scene, new THREE.BoxGeometry(5.6, 1.0, 5.6), mat(0x18d69e, 0.32, 0.14), (m === 0 ? -3.4 : 3.4), elevY + 0.5, z + (m === 0 ? 3.2 : -3.2));
          plat.userData = { moving: true, baseX: plat.position.x, phase: s + m * 2, amp: 2.6 };
          ctx.platforms.push(plat);
          spawnCoin(plat.position.x, elevY + 1.9, plat.position.z);
        }
      }
    }

    spawnCheckpoint(0, 1.0, -Math.round(length * 0.4), 1);
    spawnCheckpoint(0, 1.0, -Math.round(length * 0.72), 2);
  }

  if (mode === 'Boss Citadel' || (mode === 'Adventure 300' && level % 10 === 0)) {
    spawnFoe(0, 0, -length + 14, true, 0);
  }

  // Grand Crown Castle Finish Plaza & Goal Flagpole
  const goalZ = isArenaMode ? -72 : -length;
  const goalGroup = new THREE.Group();
  goalGroup.position.set(0, 0, goalZ);

  if (!isArenaMode) {
    const endPlaza = addMesh(scene, new THREE.BoxGeometry(22, 2.2, 20), tileMat, 0, -1.1, goalZ - 3);
    ctx.platforms.push(endPlaza);
    addMesh(scene, new THREE.BoxGeometry(22.6, 0.4, 20.6), trimMat, 0, -0.18, goalZ - 3, scene, false);
    addMesh(scene, new THREE.BoxGeometry(21.2, 4.0, 19.2), cliffMat, 0, -4.1, goalZ - 3, scene, false);

    // Twin Crown Castle Finish Pillars
    for (const side of [-1, 1]) {
      addMesh(scene, new THREE.CylinderGeometry(1.1, 1.35, 8.2, 16), mat(0x284387, 0.35, 0.25), side * 7.8, 4.1, -2.5, goalGroup);
      addMesh(scene, new THREE.ConeGeometry(1.45, 2.6, 16), mat(0xff3856, 0.3, 0.2), side * 7.8, 9.4, -2.5, goalGroup);
    }

    addMesh(scene, new THREE.CylinderGeometry(1.5, 1.9, 0.75, 16), mat(0xffd738, 0.22, 0.55), 0, 0.38, 0, goalGroup);
    addMesh(scene, new THREE.CylinderGeometry(0.18, 0.18, 11.5, 14), mat(0xffffff, 0.22, 0.48), 0, 6.0, 0, goalGroup);
    addMesh(scene, new THREE.SphereGeometry(0.62, 16, 12), mat(0xffd738, 0.16, 0.75, 0xffaa00), 0, 11.9, 0, goalGroup);
    const goalFlag = addMesh(scene, new THREE.BoxGeometry(2.8, 1.6, 0.12), mat(0x14f195, 0.3, 0.2, 0x0bc978), 1.45, 10.2, 0, goalGroup);
    goalGroup.userData = { goalFlag };
  }

  scene.add(goalGroup);
  ctx.goal = goalGroup;

  // Instanced Grass/Frost Tufts & Festive Lanterns along main course margins (1 draw call!)
  if (!isArenaMode) {
    const tuftCount = Math.min(260, Math.floor(length * 1.2));
    const tuftMat = mat(world.liquid === 'lava' ? 0xff7733 : 0x52d65e, 0.65, 0.02);
    const tuftInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.24, 0.7, 6), tuftMat, tuftCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < tuftCount; i++) {
      const z = -12 - (i / tuftCount) * (length - 12);
      const s = Math.floor(-z / 14);
      const curveX = Math.sin(s * 0.5 + level * 0.3) * 3.6;
      const elevY = (s % 4 === 2) ? 1.25 : (s % 4 === 3) ? 2.2 : 0;
      const side = i % 2 === 0 ? -1 : 1;
      dummy.position.set(curveX + side * (6.2 + (i % 3) * 0.45), elevY + 0.32, z);
      dummy.rotation.y = i * 1.1;
      dummy.scale.setScalar(0.8 + (i % 4) * 0.2);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(i, dummy.matrix);
    }
    tuftInst.instanceMatrix.needsUpdate = true;
    scene.add(tuftInst);
    ctx.scenery.push(tuftInst);
  }

  return ctx;
}
