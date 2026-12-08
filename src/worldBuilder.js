import * as THREE from 'three';
import {
  makeMarioTileMaterial,
  makeQuestionBlockMaterial,
  makeBrickBlockMaterial,
  makeBoostPadMaterial,
  makeClearPipeMaterial,
  makeAtmosphericSkyDome,
  makeAnimatedSea,
  buildEnvironmentMap
} from './graphics.js';
import { POWERUPS } from './worlds.js';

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

export function buildMarioCourse({
  scene,
  renderer,
  world,
  level,
  mode,
  length,
  gridCount = 24
}) {
  const ctx = {
    platforms: [],
    scenery: [],
    coins: [],
    starCoins: [],
    qBlocks: [],
    bricks: [],
    springs: [],
    boostPads: [],
    clearPipes: [],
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

  // 1. Atmospheric Sky Dome, Fog, & Dynamic PMREM Reflections
  scene.background = new THREE.Color(world.skyMid);
  scene.fog = new THREE.Fog(world.fog, 175, 460);
  if (renderer) {
    scene.environment = buildEnvironmentMap(renderer, world);
    scene.environmentIntensity = 0.88;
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
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    const side = i % 2 === 0 ? -1 : 1;
    cg.position.set(side * (24 + (i % 4) * 14), 18 + (i % 3) * 7, 10 - i * (length / 13));
    for (let j = 0; j < 5; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(2.2 + (j % 2) * 0.9, 12, 10), cloudMat);
      puff.position.set((j - 2) * 1.9, Math.sin(j) * 0.6, (j % 2) * 0.8);
      puff.scale.set(1.2, 0.7, 0.9);
      cg.add(puff);
    }
    scene.add(cg);
    ctx.scenery.push(cg);
    ctx.clouds.push({ group: cg, speed: 0.6 + (i % 3) * 0.35, baseX: cg.position.x });
  }

  // Stylized Mario-3D-World rounded hills & distant islands
  const hillMatA = mat(world.groundA, 0.72, 0.02);
  const hillMatB = mat(world.groundB, 0.78, 0.02);
  const trimMat = mat(world.trim, 0.35, 0.2);
  for (let i = 0; i < Math.ceil(length / 24) + 2; i++) {
    for (const side of [-1, 1]) {
      const z = 12 - i * 24;
      const x = side * (22 + (i % 3) * 8);
      const h = 11 + (i % 4) * 4.5;
      const island = new THREE.Group();
      island.position.set(x, -6, z);
      const hill = addMesh(scene, new THREE.CylinderGeometry(4.5, 8.5, h, 16), i % 2 ? hillMatA : hillMatB, 0, h * 0.5, 0, island, false);
      hill.receiveShadow = true;
      const cap = addMesh(scene, new THREE.SphereGeometry(4.55, 16, 10), i % 2 ? hillMatA : hillMatB, 0, h, 0, island, false);
      cap.scale.y = 0.55;
      // Glowing decorative ring or giant mushroom/crystal topper
      if (i % 2 === 0) {
        addMesh(scene, new THREE.CylinderGeometry(0.6, 0.9, 3.2, 10), mat(0xfff1d6), 0, h + 2.4, 0, island, false);
        const mCap = addMesh(scene, new THREE.SphereGeometry(2.1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(i % 4 === 0 ? 0xff3b52 : 0x3b8eff), 0, h + 3.6, 0, island, false);
        mCap.scale.y = 0.75;
      }
      scene.add(island);
      ctx.scenery.push(island);
    }
  }

  const tileMat = makeMarioTileMaterial(world);
  const qMat = makeQuestionBlockMaterial();
  const brickMat = makeBrickBlockMaterial();
  const boostMat = makeBoostPadMaterial();
  const clearPipeMat = makeClearPipeMaterial();

  // 2. Wide Starting Plaza + Checkered Mario Start Banner
  const plaza = addMesh(scene, new THREE.BoxGeometry(20, 2.2, 20), tileMat, 0, -1.1, 0, scene, false);
  ctx.platforms.push(plaza);
  addMesh(scene, new THREE.BoxGeometry(20.4, 0.35, 20.4), trimMat, 0, -0.18, 0, scene, false);

  // Alternating start checkerboard line
  const cLight = mat(0xffffff, 0.4), cDark = mat(0x162238, 0.4);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 18; col++) {
      const t = addMesh(scene, new THREE.BoxGeometry(1.05, 0.06, 0.55), (row + col) % 2 ? cLight : cDark, -8.9 + col * 1.05, 0.02, -8.5 + row * 0.55, scene, false);
      ctx.scenery.push(t);
    }
  }

  // Start Gantry Arch
  const arch = new THREE.Group();
  arch.position.set(0, 0, -10.5);
  for (const side of [-1, 1]) {
    addMesh(scene, new THREE.CylinderGeometry(0.45, 0.55, 6.2, 16), mat(0xff3856, 0.35, 0.15), side * 8.2, 3.1, 0, arch);
    addMesh(scene, new THREE.SphereGeometry(0.55, 16, 12), trimMat, side * 8.2, 6.4, 0, arch);
  }
  addMesh(scene, new THREE.BoxGeometry(17.4, 1.0, 1.1), mat(0x1c3775, 0.35, 0.2), 0, 5.9, 0, arch);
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
  sctx.font = '900 76px Outfit, Arial, sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillText(`SANTA SEASON · ${world.name.toUpperCase()}`, 640, 98);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 1.7), new THREE.MeshBasicMaterial({ map: signTex }));
  signPlane.position.set(0, 5.9, 0.58);
  arch.add(signPlane);
  // Festive Santa Season wreaths flanking the Mario Start Gantry
  for (const side of [-1, 1]) {
    addMesh(scene, new THREE.TorusGeometry(0.65, 0.16, 10, 20), mat(0x168047, 0.6), side * 6.8, 5.9, 0.58, arch, false);
    addMesh(scene, new THREE.SphereGeometry(0.18, 10, 8), mat(0xff3856, 0.3, 0.2), side * 6.8, 6.52, 0.72, arch, false);
  }
  scene.add(arch);
  ctx.scenery.push(arch);

  const spawnCoin = (x, y, z, isGift = false) => {
    const cg = new THREE.Group();
    cg.position.set(x, y, z);
    if (isGift) {
      addMesh(scene, new THREE.BoxGeometry(0.65, 0.55, 0.65), mat(0xd93856, 0.35, 0.12), 0, 0, 0, cg, false);
      addMesh(scene, new THREE.BoxGeometry(0.7, 0.14, 0.14), mat(0xffd738, 0.2, 0.6), 0, 0.02, 0, cg, false);
      addMesh(scene, new THREE.BoxGeometry(0.14, 0.6, 0.7), mat(0xffd738, 0.2, 0.6), 0, 0.02, 0, cg, false);
    } else {
      const body = addMesh(scene, new THREE.CylinderGeometry(0.38, 0.38, 0.1, 20), mat(0xffd738, 0.2, 0.72, 0xffaa00), 0, 0, 0, cg, false);
      body.rotation.x = Math.PI / 2;
      addMesh(scene, new THREE.BoxGeometry(0.11, 0.34, 0.14), mat(0xfff5b0, 0.2, 0.5), 0, 0, 0, cg, false);
    }
    cg.userData = { baseY: y, phase: x + z, isGift };
    scene.add(cg);
    ctx.coins.push(cg);
    return cg;
  };

  const spawnQBlock = (x, y, z, reward = 'coin') => {
    const m = addMesh(scene, new THREE.BoxGeometry(1.35, 1.35, 1.35), qMat, x, y, z);
    m.userData = { baseY: y, hit: false, bumpAnim: 0, reward };
    ctx.qBlocks.push(m);
    ctx.platforms.push(m);
    return m;
  };

  const spawnBrick = (x, y, z) => {
    const m = addMesh(scene, new THREE.BoxGeometry(1.35, 1.35, 1.35), brickMat, x, y, z);
    m.userData = { isBrick: true, broken: false };
    ctx.bricks.push(m);
    ctx.platforms.push(m);
    return m;
  };

  const spawnSpring = (x, y, z, power = 18.5) => {
    const sg = new THREE.Group();
    sg.position.set(x, y, z);
    addMesh(scene, new THREE.CylinderGeometry(0.85, 0.95, 0.24, 18), mat(0x283757, 0.4, 0.3), 0, 0.12, 0, sg, false);
    const coil = addMesh(scene, new THREE.TorusGeometry(0.5, 0.1, 8, 16), mat(0xffe066, 0.25, 0.6), 0, 0.34, 0, sg, false);
    coil.rotation.x = Math.PI / 2;
    const cap = addMesh(scene, new THREE.CylinderGeometry(0.95, 0.95, 0.24, 20), mat(0xff3856, 0.3, 0.15, 0xff2244), 0, 0.52, 0, sg, true);
    scene.add(sg);
    ctx.springs.push({ group: sg, cap, x, y, z, power, bounceAnim: 0 });
    return sg;
  };

  const spawnBoostPad = (x, y, z) => {
    const pad = addMesh(scene, new THREE.BoxGeometry(3.4, 0.14, 4.2), boostMat, x, y + 0.06, z, scene, false);
    ctx.boostPads.push({ mesh: pad, x, y, z, w: 1.85, d: 2.2 });
    return pad;
  };

  const spawnClearPipe = (startPos, midPos, endPos) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(...startPos),
      new THREE.Vector3(...midPos),
      new THREE.Vector3(...endPos)
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 1.15, 18, false);
    const tube = new THREE.Mesh(tubeGeo, clearPipeMat);
    tube.renderOrder = 4;
    scene.add(tube);
    ctx.scenery.push(tube);

    // Glowing emerald/gold Mario pipe collars at entry and exit
    const collarMat = mat(0x18e070, 0.28, 0.25, 0x0ea852);
    for (const pt of [startPos, endPos]) {
      const collar = addMesh(scene, new THREE.TorusGeometry(1.22, 0.24, 12, 24), collarMat, pt[0], pt[1], pt[2], scene, true);
      ctx.scenery.push(collar);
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
    addMesh(scene, new THREE.CylinderGeometry(0.12, 0.15, 3.8, 10), mat(0xffffff, 0.3, 0.4), 0, 1.9, 0, cg);
    addMesh(scene, new THREE.SphereGeometry(0.24, 12, 10), mat(0xffd738, 0.2, 0.6), 0, 3.9, 0, cg);
    const flag = addMesh(scene, new THREE.BoxGeometry(1.5, 0.9, 0.08), mat(0xff3b5c, 0.45), 0.78, 1.2, 0, cg);
    scene.add(cg);
    ctx.checkpoints.push({ group: cg, flag, x, y, z, index, activated: false });
  };

  const spawnHazardBar = (x, y, z, idx) => {
    const hg = new THREE.Group();
    hg.position.set(x, y, z);
    const pivot = new THREE.Group();
    hg.add(pivot);
    addMesh(scene, new THREE.CylinderGeometry(0.5, 0.6, 0.7, 12), mat(0x2d354d, 0.4, 0.5), 0, 0.35, 0, hg);
    // Mario-style Fire-Bar spheres
    for (const dir of [-1, 1]) {
      for (let k = 1; k <= 3; k++) {
        addMesh(scene, new THREE.SphereGeometry(0.36, 12, 10), mat(0xff6b26, 0.25, 0.1, 0xff4400), dir * k * 0.95, 0.65, 0, pivot, false);
      }
    }
    scene.add(hg);
    ctx.hazards.push({ group: hg, pivot, x, y, z, baseX: x, radius: 3.1, speed: (idx % 2 ? 1 : -1) * (1.8 + (idx % 3) * 0.4), phase: idx });
  };

  const spawnFoe = (x, y, z, boss = false, variant = 0) => {
    const fg = new THREE.Group();
    fg.position.set(x, y, z);
    const colors = [0x9e5b34, 0x26a65b, 0xff4d6d, 0x6c5ce7];
    const body = addMesh(scene, new THREE.SphereGeometry(boss ? 1.55 : 0.62, 18, 14), mat(boss ? 0x388e3c : colors[variant % colors.length], 0.45), 0, boss ? 1.45 : 0.62, 0, fg);
    body.scale.set(1.1, 0.95, 1.05);
    for (const sx of [-1, 1]) {
      addMesh(scene, new THREE.SphereGeometry(boss ? 0.22 : 0.11, 10, 8), mat(0xffffff), sx * (boss ? 0.42 : 0.18), boss ? 1.85 : 0.78, boss ? 1.2 : 0.48, fg, false);
      addMesh(scene, new THREE.SphereGeometry(boss ? 0.1 : 0.055, 8, 8), mat(0x111827), sx * (boss ? 0.42 : 0.18), boss ? 1.85 : 0.78, boss ? 1.38 : 0.56, fg, false);
    }
    if (boss) {
      addMesh(scene, new THREE.CylinderGeometry(0.45, 0.35, 0.45, 8), mat(0xffd738, 0.2, 0.6), 0, 3.05, 0, fg);
    }
    scene.add(fg);
    ctx.foes.push({ group: fg, baseX: x, baseY: y, phase: variant * 1.4, boss, alive: true, hp: boss ? 3 : 1 });
  };

  // 3. Build Course Layout depending on Mode!
  const isArenaMode = mode === 'Crown Brawl' || mode === 'Hex Drop Survival';

  if (isArenaMode) {
    // Huge Pudgy-Party / Fall-Guys-style Floating PvP Arena at z = -72
    // Connecting walkway from start plaza to arena
    const bridge = addMesh(scene, new THREE.BoxGeometry(9, 1.8, 44), tileMat, 0, -0.9, -29);
    ctx.platforms.push(bridge);
    spawnBoostPad(0, 0, -24);

    if (mode === 'Hex Drop Survival') {
      // Multi-layered Collapsing Hex Tiles!
      const hexGeo = new THREE.CylinderGeometry(2.35, 2.35, 0.65, 6);
      for (let layer = 0; layer < 2; layer++) {
        const ly = layer === 0 ? 0.1 : -5.2;
        const hexColor = layer === 0 ? 0x45f5d2 : 0xff6b9d;
        for (let r = -3; r <= 3; r++) {
          for (let c = -3; c <= 3; c++) {
            if (Math.hypot(r, c) > 3.6) continue;
            const hx = c * 4.3 + (r % 2) * 2.15;
            const hz = -72 + r * 3.8;
            const tile = addMesh(scene, hexGeo, mat(hexColor, 0.35, 0.15), hx, ly, hz);
            tile.userData = { isHex: true, tileId: `hex-${layer}-${r}-${c}`, triggered: false, fallTimer: 0, fallen: false };
            ctx.hexTiles.push(tile);
            ctx.platforms.push(tile);
          }
        }
      }
    } else {
      // Crown Brawl Arena with elevated ? block balcony & bounce springs
      const arena = addMesh(scene, new THREE.CylinderGeometry(22, 20, 2.2, 32), tileMat, 0, -1.1, -72);
      ctx.platforms.push(arena);
      for (let a = 0; a < 4; a++) {
        const ang = a * (Math.PI / 2);
        const sx = Math.cos(ang) * 14;
        const sz = -72 + Math.sin(ang) * 14;
        spawnSpring(sx, 0, sz, 17.5);
        spawnQBlock(Math.cos(ang + 0.4) * 9, 3.6, -72 + Math.sin(ang + 0.4) * 9, ['star', 'bell', 'fire', 'feather'][a]);
      }
      // Golden Crown Pedestal in Arena center
      const crownGroup = new THREE.Group();
      crownGroup.position.set(0, 1.5, -72);
      addMesh(scene, new THREE.CylinderGeometry(0.95, 0.72, 0.75, 8), mat(0xffd738, 0.18, 0.75, 0xffaa00), 0, 0, 0, crownGroup, false);
      scene.add(crownGroup);
      ctx.crownObj = crownGroup;
    }

    // Safe storm ring visual
    const safeZone = new THREE.Group();
    safeZone.position.set(0, 0.15, -72);
    const ring = addMesh(scene, new THREE.TorusGeometry(20, 0.28, 10, 64), mat(0x38f9d7, 0.25, 0.3, 0x14f195), 0, 0, 0, safeZone, false);
    ring.rotation.x = Math.PI / 2;
    scene.add(safeZone);
    ctx.safeZone = safeZone;
  } else {
    // Rich Multi-Tiered Mario 3D World Platforming Course!
    const segLen = 14;
    const numSegs = Math.ceil(length / segLen);
    const powerTypes = ['star', 'fire', 'bell', 'feather'];

    for (let s = 1; s <= numSegs; s++) {
      const z = -s * segLen;
      const curveX = Math.sin(s * 0.55 + level * 0.3) * 3.8;
      const elevY = (s % 4 === 2) ? 1.2 : (s % 4 === 3) ? 2.1 : 0;
      const width = (s % 5 === 3) ? 11.5 : 15.5;
      const isGap = s > 1 && s < numSegs - 1 && (s % 6 === 4);

      if (!isGap) {
        const block = addMesh(scene, new THREE.BoxGeometry(width, 2.2, segLen - 0.8), tileMat, curveX, elevY - 1.1, z);
        ctx.platforms.push(block);
        // Thick overhanging Mario-3D-World lip + dark cliff under-body for crisp edge contrast
        addMesh(scene, new THREE.BoxGeometry(width + 0.55, 0.38, segLen - 0.35), trimMat, curveX, elevY - 0.16, z, scene, false);
        addMesh(scene, new THREE.BoxGeometry(width - 0.6, 2.8, segLen - 1.4), mat(0x1f2b47, 0.85, 0.05), curveX, elevY - 2.6, z, scene, false);

        // Coins & Santa Season Holiday Presents along the route
        for (let c = -1; c <= 1; c++) {
          spawnCoin(curveX + c * 2.2, elevY + 1.0, z - c * 1.4, c === 0 && s % 2 === 0);
        }

        // Mystery ? Blocks & Brick clusters (Mario 3D World signature!)
        if (s % 2 === 1) {
          spawnQBlock(curveX - 2.2, elevY + 3.4, z, powerTypes[s % powerTypes.length]);
          spawnBrick(curveX - 0.85, elevY + 3.4, z);
          spawnBrick(curveX + 0.5, elevY + 3.4, z);
          spawnQBlock(curveX + 1.85, elevY + 3.4, z, 'coin');
        }

        // Boost Pads
        if (s % 3 === 1) {
          spawnBoostPad(curveX + (s % 2 ? 3.2 : -3.2), elevY, z + 2);
        }

        // Bounce Springs leading to floating Sky Bonus Platforms!
        if (s % 4 === 2) {
          spawnSpring(curveX - 4.4, elevY, z + 2, 19);
          const skyPlat = addMesh(scene, new THREE.BoxGeometry(6.8, 0.9, 9.5), tileMat, curveX - 4.4, elevY + 5.2, z - 6);
          ctx.platforms.push(skyPlat);
          spawnCoin(curveX - 4.4, elevY + 6.4, z - 4);
          spawnCoin(curveX - 4.4, elevY + 6.4, z - 6);
          spawnQBlock(curveX - 4.4, elevY + 8.3, z - 8, 'star');
        }

        // Clear Warp Pipe shortcut!
        if (s === 3 || s === 8) {
          spawnClearPipe(
            [curveX + 4.8, elevY + 1.3, z + 3],
            [curveX + 6.8, elevY + 6.2, z - 8],
            [curveX + 2.0, elevY + 1.6, z - 22]
          );
        }

        // Moving platforms over gaps or side shortcuts
        if (s % 3 === 0) {
          const mov = addMesh(scene, new THREE.BoxGeometry(4.4, 0.85, 5.2), mat(0xff8c42, 0.35, 0.15), curveX + 9.2, elevY + 1.1, z);
          mov.userData = { moving: true, baseX: curveX + 9.2, phase: s * 0.9, amp: 2.2 };
          ctx.platforms.push(mov);
        }

        // Fire-Bar Hazards & Stompable Enemies
        if (s >= 2 && s % 2 === 0) {
          spawnHazardBar(curveX, elevY, z - 2, s);
        }
        if (s >= 2 && s % 3 === 0) {
          spawnFoe(curveX + 2.5, elevY, z + 1, false, s);
        }
      } else {
        // Gap crossing: dual moving stepping platforms + high spring shortcut!
        for (let m = 0; m < 2; m++) {
          const plat = addMesh(scene, new THREE.BoxGeometry(5.2, 0.95, 5.4), mat(0x38d9a9, 0.35, 0.12), (m === 0 ? -3.2 : 3.2), elevY + 0.5, z + (m === 0 ? 3.2 : -3.2));
          plat.userData = { moving: true, baseX: plat.position.x, phase: s + m * 2, amp: 2.6 };
          ctx.platforms.push(plat);
          spawnCoin(plat.position.x, elevY + 1.9, plat.position.z);
        }
      }
    }

    // Checkpoints at 40% and 72%
    spawnCheckpoint(0, 1.0, -Math.round(length * 0.4), 1);
    spawnCheckpoint(0, 1.0, -Math.round(length * 0.72), 2);
  }

  // Boss Citadel Encounter on Boss modes or every 10th Adventure level
  if (mode === 'Boss Citadel' || (mode === 'Adventure 300' && level % 10 === 0)) {
    spawnFoe(0, 0, -length + 14, true, 0);
  }

  // 4. Iconic Goal Flagpole & Crown Podium at -length
  const goalZ = isArenaMode ? -72 : -length;
  const goalGroup = new THREE.Group();
  goalGroup.position.set(0, 0, goalZ);

  if (!isArenaMode) {
    const endPlaza = addMesh(scene, new THREE.BoxGeometry(20, 2.2, 18), tileMat, 0, -1.1, goalZ - 3);
    ctx.platforms.push(endPlaza);

    // Tall Golden Goal Flagpole (Mario 3D World style)
    addMesh(scene, new THREE.CylinderGeometry(1.4, 1.8, 0.7, 16), mat(0xffd738, 0.25, 0.5), 0, 0.35, 0, goalGroup);
    addMesh(scene, new THREE.CylinderGeometry(0.16, 0.16, 11.0, 14), mat(0xffffff, 0.25, 0.45), 0, 5.8, 0, goalGroup);
    addMesh(scene, new THREE.SphereGeometry(0.55, 16, 12), mat(0xffd738, 0.18, 0.7, 0xffaa00), 0, 11.4, 0, goalGroup);
    const goalFlag = addMesh(scene, new THREE.BoxGeometry(2.6, 1.5, 0.1), mat(0x14f195, 0.35, 0.15, 0x0bc978), 1.35, 9.8, 0, goalGroup);
    goalGroup.userData = { goalFlag };
  }

  scene.add(goalGroup);
  ctx.goal = goalGroup;

  return ctx;
}
