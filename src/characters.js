import * as THREE from 'three';

const HERO_PALETTES = {
  'Pudgy Pengu': { body: 0x3596eb, pants: 0xf6fbff, skin: 0xf6fbff, accent: 0xff9f2e, trim: 0xd93a54 },
  'Plumber Ace': { body: 0xe6293d, pants: 0x2255cc, skin: 0xf4cfa8, accent: 0xffd23f, trim: 0xffffff },
  'Pudgy Santa': { body: 0xd6243d, pants: 0x99192b, skin: 0xf5d4b8, accent: 0xffd23f, trim: 0xffffff },
  'Toadie Cap': { body: 0x2b6fe8, pants: 0xf6f7ed, skin: 0xf5d6b5, accent: 0xff3b52, trim: 0xffd747 },
  'Elf Sprinter': { body: 0x219e57, pants: 0x156638, skin: 0xf5d2b2, accent: 0xffd23f, trim: 0xd9384e },
  'Reindeer Dash': { body: 0x9e633b, pants: 0x6b4024, skin: 0xb8784c, accent: 0xffd23f, trim: 0xeb3142 },
  'Aurora Princess': { body: 0xff73b9, pants: 0xf5c8e4, skin: 0xf7d8c6, accent: 0xffdf61, trim: 0x6ce9ff },
  'Dino Buddy': { body: 0x32c259, pants: 0xf5f9ec, skin: 0x39d463, accent: 0xff5436, trim: 0xffdd54 },
  'Nutcracker Bot': { body: 0x2a3b6e, pants: 0x1a2647, skin: 0x45f5d2, accent: 0xffd23f, trim: 0x14f195 },
  'Blaze Tiger': { body: 0xff8a24, pants: 0xffe6b3, skin: 0xffa040, accent: 0xff304f, trim: 0x241c18 },
  'Gold Kong': { body: 0x80492b, pants: 0xffca3a, skin: 0xd99b66, accent: 0xffe46b, trim: 0xe33b3b },
  'Grinch Boss': { body: 0x50b844, pants: 0x29782a, skin: 0x68d457, accent: 0xff3856, trim: 0xffffff }
};

const COSMETIC_OVERRIDES = {
  'Santa Crimson': 0xd92642,
  'Pudgy Ice Blue': 0x55c4ff,
  'Super Gold': 0xffc83b,
  'Cyber Solana': 0x9945ff,
  'Emerald Mint': 0x14f195,
  'Cosmic Ruby': 0xff4066
};

function makeMat(color, roughness = 0.42, metalness = 0.08, emissive = 0) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
    emissive,
    emissiveIntensity: emissive ? 0.35 : 0
  });
}

function addPart(geo, mat, x, y, z, parent, castShadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function addNameplate(group, label, { isPlayer = false, verifiedWallet = false } = {}) {
  if (typeof document === 'undefined' || !document.createElement('canvas').getContext) return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 112);

  ctx.fillStyle = isPlayer ? 'rgba(20, 42, 85, 0.92)' : 'rgba(10, 20, 42, 0.85)';
  ctx.strokeStyle = isPlayer ? '#ffe066' : verifiedWallet ? '#14f195' : 'rgba(215, 240, 255, 0.8)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 96, 26);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px Outfit, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const badge = verifiedWallet ? '◈ ' : '';
  ctx.fillText(`${badge}${String(label).toUpperCase().slice(0, 16)}`, 256, 56);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: true, depthWrite: false }));
  sprite.scale.set(isPlayer ? 2.1 : 1.85, 0.45, 1);
  sprite.position.set(0, 3.05, 0);
  group.add(sprite);
  return sprite;
}

/**
 * Builds an expressive Mario-3D-World / Pudgy-Party / Santa-Season articulated mascot character.
 */
export function makeHeroModel(name = 'Pudgy Pengu', cosmetic = 'Classic Kingdom', castShadows = true, nftAuraColor = null) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const pal = HERO_PALETTES[name] || HERO_PALETTES['Pudgy Pengu'];
  const primaryColor = COSMETIC_OVERRIDES[cosmetic] || pal.body;

  const bodyMat = makeMat(primaryColor, 0.38, 0.08);
  const pantsMat = makeMat(pal.pants, 0.48, 0.06);
  const skinMat = makeMat(pal.skin, 0.55, 0.02);
  const accentMat = makeMat(pal.accent, 0.3, 0.22);
  const trimMat = makeMat(pal.trim, 0.4, 0.1);
  const gloveMat = makeMat(0xffffff, 0.45, 0.04);
  const darkMat = makeMat(0x162030, 0.32, 0.1);

  const isPenguin = name === 'Pudgy Pengu';
  const isMecha = name === 'Nutcracker Bot';
  const isSanta = name === 'Pudgy Santa';

  const torso = addPart(
    new THREE.SphereGeometry(isPenguin || isSanta ? 0.54 : 0.46, 24, 18),
    isPenguin ? bodyMat : (isSanta ? bodyMat : pantsMat),
    0, 0.92, 0, rig, castShadows
  );
  torso.scale.set(isPenguin || isSanta ? 1.12 : 1.04, 1.12, isPenguin ? 1.06 : 0.96);

  if (isPenguin) {
    const belly = addPart(new THREE.SphereGeometry(0.45, 20, 16), trimMat, 0, 0.88, 0.16, rig, false);
    belly.scale.set(0.92, 0.98, 0.72);
    const scarf = addPart(new THREE.TorusGeometry(0.42, 0.11, 10, 24), trimMat, 0, 1.42, 0, rig, castShadows);
    scarf.rotation.x = Math.PI / 2;
    addPart(new THREE.BoxGeometry(0.18, 0.42, 0.1), trimMat, 0.25, 1.18, 0.32, rig, false).rotation.z = -0.2;
  } else if (isSanta) {
    // Fluffy Santa fur trim, belt + gold buckle
    const hem = addPart(new THREE.TorusGeometry(0.5, 0.11, 10, 28), trimMat, 0, 0.56, 0, rig, castShadows);
    hem.rotation.x = Math.PI / 2;
    addPart(new THREE.CylinderGeometry(0.51, 0.51, 0.16, 20), darkMat, 0, 0.9, 0, rig, false);
    addPart(new THREE.BoxGeometry(0.24, 0.22, 0.14), accentMat, 0, 0.9, 0.47, rig, false);
    addPart(new THREE.BoxGeometry(0.12, 0.65, 0.08), trimMat, 0, 1.05, 0.47, rig, false);
  } else {
    const chest = addPart(new THREE.SphereGeometry(0.43, 20, 16), bodyMat, 0, 1.12, 0, rig, castShadows);
    chest.scale.set(1.02, 0.84, 0.96);
    for (const sx of [-0.17, 0.17]) {
      addPart(new THREE.SphereGeometry(0.065, 10, 8), accentMat, sx, 0.98, 0.41, rig, false);
    }
  }

  const headY = isPenguin || isSanta ? 1.68 : 1.72;
  const head = addPart(new THREE.SphereGeometry(0.39, 28, 22), isPenguin ? bodyMat : skinMat, 0, headY, 0.03, rig, castShadows);
  head.scale.set(1.04, 0.96, 0.98);

  if (isMecha) {
    const visorMat = makeMat(0x14f195, 0.1, 0.4, 0x14f195);
    addPart(new THREE.BoxGeometry(0.56, 0.19, 0.2), visorMat, 0, headY + 0.02, 0.33, rig, false);
    addPart(new THREE.CylinderGeometry(0.36, 0.36, 0.25, 16), darkMat, 0, headY + 0.38, 0, rig, castShadows);
    addPart(new THREE.BoxGeometry(0.42, 0.48, 0.24), accentMat, 0, 1.05, -0.4, rig, castShadows);
  } else {
    for (const side of [-1, 1]) {
      const eyeWhite = addPart(new THREE.SphereGeometry(0.092, 12, 10), gloveMat, side * 0.14, headY + 0.05, 0.35, rig, false);
      eyeWhite.scale.set(0.85, 1.15, 0.65);
      addPart(new THREE.SphereGeometry(0.054, 10, 8), darkMat, side * 0.14, headY + 0.05, 0.395, rig, false);
      addPart(new THREE.SphereGeometry(0.02, 8, 8), gloveMat, side * 0.125, headY + 0.075, 0.435, rig, false);
    }
  }

  if (isPenguin) {
    const beak = addPart(new THREE.ConeGeometry(0.11, 0.26, 12), accentMat, 0, headY - 0.04, 0.44, rig, false);
    beak.rotation.x = Math.PI / 2;
    // Santa-season Pudgy beanie!
    const beanie = addPart(new THREE.SphereGeometry(0.37, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), trimMat, 0, headY + 0.08, -0.02, rig, castShadows);
    beanie.rotation.x = -0.15;
    addPart(new THREE.SphereGeometry(0.13, 12, 10), gloveMat, 0, headY + 0.46, -0.06, rig, false);
  } else if (isSanta) {
    // Santa Hat + fluffy beard!
    const rim = addPart(new THREE.TorusGeometry(0.37, 0.11, 10, 24), trimMat, 0, headY + 0.26, 0, rig, castShadows);
    rim.rotation.x = Math.PI / 2;
    const hat = addPart(new THREE.ConeGeometry(0.34, 0.78, 16), bodyMat, 0, headY + 0.62, -0.04, rig, castShadows);
    hat.rotation.z = -0.22;
    addPart(new THREE.SphereGeometry(0.14, 12, 10), trimMat, -0.16, headY + 0.96, -0.04, rig, false);
    const beard = addPart(new THREE.SphereGeometry(0.29, 16, 12), trimMat, 0, headY - 0.24, 0.2, rig, false);
    beard.scale.set(1.15, 0.85, 0.85);
  } else if (name === 'Plumber Ace') {
    addPart(new THREE.SphereGeometry(0.39, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), bodyMat, 0, headY + 0.07, 0.01, rig, castShadows);
    const brim = addPart(new THREE.CylinderGeometry(0.37, 0.41, 0.06, 20, 1, false, -Math.PI * 0.45, Math.PI * 0.9), bodyMat, 0, headY + 0.12, 0.16, rig, false);
    brim.rotation.x = 0.15;
    addPart(new THREE.SphereGeometry(0.1, 12, 10), skinMat, 0, headY - 0.02, 0.42, rig, false);
    addPart(new THREE.BoxGeometry(0.28, 0.07, 0.09), darkMat, 0, headY - 0.1, 0.39, rig, false);
  } else if (name === 'Elf Sprinter') {
    for (const side of [-1, 1]) {
      const ear = addPart(new THREE.ConeGeometry(0.11, 0.42, 8), skinMat, side * 0.46, headY + 0.05, 0, rig, castShadows);
      ear.rotation.z = -side * 0.95;
    }
    const hat = addPart(new THREE.ConeGeometry(0.34, 0.65, 14), bodyMat, 0, headY + 0.54, 0, rig, castShadows);
    hat.rotation.z = 0.1;
    addPart(new THREE.SphereGeometry(0.11, 10, 8), accentMat, 0.08, headY + 0.86, 0, rig, false);
  } else if (name === 'Reindeer Dash') {
    addPart(new THREE.SphereGeometry(0.12, 12, 10), trimMat, 0, headY - 0.03, 0.42, rig, false);
    for (const side of [-1, 1]) {
      const horn = addPart(new THREE.CylinderGeometry(0.04, 0.06, 0.48, 8), accentMat, side * 0.22, headY + 0.48, 0, rig, castShadows);
      horn.rotation.z = -side * 0.22;
    }
  } else if (name === 'Toadie Cap') {
    const cap = addPart(new THREE.SphereGeometry(0.52, 24, 16), gloveMat, 0, headY + 0.26, 0, rig, castShadows);
    cap.scale.set(1.06, 0.72, 1.06);
    for (const [sx, sy, sz] of [[0, 0.55, 0], [0.36, 0.25, 0.22], [-0.36, 0.25, 0.22], [0, 0.25, -0.38]]) {
      addPart(new THREE.SphereGeometry(0.16, 12, 10), accentMat, sx, headY + sy, sz, rig, false);
    }
  } else if (name === 'Aurora Princess') {
    const crown = addPart(new THREE.CylinderGeometry(0.22, 0.18, 0.22, 8), accentMat, 0, headY + 0.4, 0.02, rig, castShadows);
    crown.rotation.y = Math.PI / 8;
    const cape = addPart(new THREE.ConeGeometry(0.45, 0.9, 12), trimMat, 0, 1.0, -0.25, rig, castShadows);
    cape.rotation.x = 0.2;
  } else if (name === 'Dino Buddy') {
    const snout = addPart(new THREE.SphereGeometry(0.22, 16, 12), skinMat, 0, headY - 0.03, 0.34, rig, castShadows);
    snout.scale.set(1.1, 0.85, 1.2);
    for (let i = 0; i < 3; i++) {
      addPart(new THREE.ConeGeometry(0.1, 0.24, 8), accentMat, 0, headY + 0.22 - i * 0.26, -0.34 - i * 0.08, rig, false).rotation.x = -0.7;
    }
  } else if (name === 'Blaze Tiger') {
    for (const side of [-1, 1]) {
      addPart(new THREE.ConeGeometry(0.14, 0.28, 8), bodyMat, side * 0.26, headY + 0.38, 0.02, rig, castShadows).rotation.z = -side * 0.25;
    }
    addPart(new THREE.SphereGeometry(0.11, 12, 10), accentMat, 0, 1.38, 0.42, rig, false);
  } else if (name === 'Gold Kong' || name === 'Grinch Boss') {
    for (const side of [-1, 1]) {
      const horn = addPart(new THREE.ConeGeometry(0.11, 0.42, 10), accentMat, side * 0.27, headY + 0.36, 0.04, rig, castShadows);
      horn.rotation.z = -side * 0.35;
    }
    if (name === 'Gold Kong') {
      addPart(new THREE.CylinderGeometry(0.24, 0.2, 0.2, 8), accentMat, 0, headY + 0.42, 0.02, rig, castShadows);
    } else {
      const hat = addPart(new THREE.ConeGeometry(0.32, 0.6, 12), accentMat, 0, headY + 0.5, 0, rig, castShadows);
      hat.rotation.z = 0.22;
    }
  }

  const arms = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.48, 1.18, 0);
    rig.add(pivot);
    const sleeve = addPart(new THREE.CapsuleGeometry(0.125, 0.34, 6, 10), bodyMat, side * 0.04, -0.16, 0, pivot, castShadows);
    sleeve.rotation.z = side * -0.22;
    addPart(new THREE.SphereGeometry(0.15, 12, 10), isPenguin ? bodyMat : gloveMat, side * 0.08, -0.4, 0.02, pivot, castShadows);
    arms.push(pivot);
  }

  const legs = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.2, 0.54, 0);
    rig.add(pivot);
    addPart(new THREE.CapsuleGeometry(0.135, 0.26, 6, 10), pantsMat, 0, -0.14, 0, pivot, castShadows);
    const boot = addPart(new THREE.SphereGeometry(0.21, 14, 12), isPenguin ? accentMat : darkMat, 0, -0.36, 0.08, pivot, castShadows);
    boot.scale.set(0.92, 0.72, 1.32);
    legs.push(pivot);
  }

  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 24),
    new THREE.MeshBasicMaterial({ color: 0x030816, transparent: true, opacity: 0.52, depthWrite: false })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  shadowDisc.renderOrder = 2;
  root.add(shadowDisc);

  // Crisp glowing ring under your own character so you always track yourself in 24-player crowds
  if (castShadows) {
    const playerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.86, 28),
      new THREE.MeshBasicMaterial({ color: 0x14f195, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
    );
    playerRing.rotation.x = -Math.PI / 2;
    playerRing.position.y = 0.04;
    playerRing.renderOrder = 3;
    root.add(playerRing);
  }

  const auraRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.06, 8, 28),
    new THREE.MeshBasicMaterial({ color: nftAuraColor || 0xffe44d, transparent: true, opacity: 0.85 })
  );
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = 0.85;
  auraRing.visible = Boolean(nftAuraColor);
  root.add(auraRing);

  root.userData = {
    rig, torso, head, arms, legs, shadowDisc, auraRing,
    nftAuraColor,
    squashY: 1,
    wasGrounded: true,
    emoteSprite: null
  };
  return root;
}

export function showCharacterEmote(group, text) {
  if (!group || typeof document === 'undefined') return;
  if (group.userData.emoteSprite) {
    group.remove(group.userData.emoteSprite);
    group.userData.emoteSprite.material.map?.dispose();
    group.userData.emoteSprite.material.dispose();
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.strokeStyle = '#1b356e';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(12, 12, 232, 94, 34);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f1f47';
  ctx.font = '900 44px Outfit, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 60);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(1.55, 0.78, 1);
  sprite.position.set(0, 3.7, 0);
  group.add(sprite);
  group.userData.emoteSprite = sprite;
  group.userData.emoteTimer = 2.4;
}

export function animateCharacter(group, { vx = 0, vy = 0, vz = 0, grounded = true, dashTimer = 0, groundPound = false, spinTimer = 0, starTimer = 0, shielded = false, dt = 0.016, gameTime = 0 }) {
  const u = group?.userData;
  if (!u || !u.rig) return;

  if (grounded && !u.wasGrounded) u.squashY = 0.66;
  else if (!grounded && u.wasGrounded && vy > 2) u.squashY = 1.3;
  u.wasGrounded = grounded;
  u.squashY = THREE.MathUtils.damp(u.squashY, 1.0, 14, dt);

  const invXZ = 1 / Math.sqrt(Math.max(0.5, u.squashY));
  u.rig.scale.set(invXZ, u.squashY, invXZ);

  const horizSpeed = Math.hypot(vx, vz);
  const moving = horizSpeed > 0.45;
  const strideFreq = dashTimer > 0 ? 25 : 16;
  const strideAmp = Math.min(0.92, 0.28 + horizSpeed * 0.058);

  if (groundPound) {
    u.rig.rotation.x += dt * 24;
  } else if (dashTimer > 0 && !grounded) {
    // Horizontal Air-Dive pose!
    u.rig.rotation.x = THREE.MathUtils.damp(u.rig.rotation.x, 0.95, 16, dt);
    u.rig.rotation.y += dt * 16;
  } else if (spinTimer > 0) {
    // Double-jump somersault spin!
    u.rig.rotation.x += dt * 18;
    u.rig.rotation.y = THREE.MathUtils.damp(u.rig.rotation.y, 0, 12, dt);
  } else {
    u.rig.rotation.x = THREE.MathUtils.damp(u.rig.rotation.x, grounded ? (moving ? 0.16 : 0) : THREE.MathUtils.clamp(-vy * 0.035, -0.35, 0.28), 14, dt);
    u.rig.rotation.y = THREE.MathUtils.damp(u.rig.rotation.y, 0, 14, dt);
  }

  u.legs?.forEach((leg, i) => {
    leg.rotation.x = grounded && moving
      ? Math.sin(gameTime * strideFreq + i * Math.PI) * strideAmp
      : (!grounded ? (i === 0 ? -0.45 : 0.35) : THREE.MathUtils.damp(leg.rotation.x, 0, 14, dt));
  });
  u.arms?.forEach((arm, i) => {
    arm.rotation.x = grounded && moving
      ? Math.sin(gameTime * strideFreq + i * Math.PI + Math.PI) * strideAmp * 0.85
      : (!grounded ? -0.9 : THREE.MathUtils.damp(arm.rotation.x, Math.sin(gameTime * 2.5 + i) * 0.08, 12, dt));
  });

  if (u.auraRing) {
    if (starTimer > 0) {
      u.auraRing.visible = true;
      u.auraRing.material.color.setHSL((gameTime * 2.2) % 1, 1.0, 0.6);
      u.auraRing.rotation.z += dt * 6;
      u.auraRing.scale.setScalar(1.15 + Math.sin(gameTime * 16) * 0.12);
    } else if (shielded) {
      u.auraRing.visible = true;
      u.auraRing.material.color.setHex(0x62f2ff);
      u.auraRing.rotation.z += dt * 2;
      u.auraRing.scale.setScalar(1.0);
    } else if (u.nftAuraColor) {
      u.auraRing.visible = true;
      u.auraRing.material.color.setHex(u.nftAuraColor);
      u.auraRing.rotation.z += dt * 1.6;
      u.auraRing.scale.setScalar(0.95 + Math.sin(gameTime * 4) * 0.05);
    } else {
      u.auraRing.visible = false;
    }
  }

  if (u.emoteSprite && u.emoteTimer > 0) {
    u.emoteTimer -= dt;
    u.emoteSprite.position.y = 3.7 + Math.sin(gameTime * 6) * 0.08;
    if (u.emoteTimer <= 0) {
      group.remove(u.emoteSprite);
      u.emoteSprite.material.map?.dispose();
      u.emoteSprite.material.dispose();
      u.emoteSprite = null;
    }
  }
}
