import * as THREE from 'three';

const materialCache = new Map();

export function clearGraphicsCache() {
  for (const m of materialCache.values()) {
    m.map?.dispose?.();
    m.bumpMap?.dispose?.();
    m.roughnessMap?.dispose?.();
    m.dispose?.();
  }
  materialCache.clear();
}

/**
 * High-resolution 1024x1024 Mario-3D-World checkered turf/tile PBR material
 * with crisp corner bevels, grass/frost micro-details, and bump shading.
 */
export function makeMarioTileMaterial(world) {
  const key = `tile-hq-${world.name}`;
  if (materialCache.has(key)) return materialCache.get(key);

  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const c = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const b = bumpCanvas.getContext('2d');

  const tiles = 4;
  const step = size / tiles;
  for (let gy = 0; gy < tiles; gy++) {
    for (let gx = 0; gx < tiles; gx++) {
      const even = (gx + gy) % 2 === 0;
      const x = gx * step;
      const y = gy * step;
      c.fillStyle = even ? world.groundA : world.groundB;
      c.fillRect(x, y, step, step);

      // Glossy top-left bevel & darker recessed seam
      const grad = c.createLinearGradient(x, y, x + step, y + step);
      grad.addColorStop(0, 'rgba(255,255,255,0.24)');
      grad.addColorStop(0.55, 'rgba(255,255,255,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.22)');
      c.fillStyle = grad;
      c.fillRect(x + 6, y + 6, step - 12, step - 12);

      c.strokeStyle = 'rgba(255,255,255,0.28)';
      c.lineWidth = 4;
      c.strokeRect(x + 5, y + 5, step - 10, step - 10);
      c.strokeStyle = 'rgba(0,0,0,0.26)';
      c.lineWidth = 4;
      c.strokeRect(x + 2, y + 2, step - 4, step - 4);

      b.fillStyle = '#d4d4d4';
      b.fillRect(x + 6, y + 6, step - 12, step - 12);
      b.strokeStyle = '#383838';
      b.lineWidth = 8;
      b.strokeRect(x + 2, y + 2, step - 4, step - 4);
    }
  }

  let seed = 1337;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 3600; i++) {
    const px = rnd() * size;
    const py = rnd() * size;
    const r = 1 + rnd() * 3.2;
    c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.09)';
    c.beginPath();
    c.arc(px, py, r, 0, Math.PI * 2);
    c.fill();
    b.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(64,64,64,0.22)';
    b.fillRect(px, py, 3, 3);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.5, 2.5);
  map.anisotropy = 8;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2.5, 2.5);

  const isGlossy = world.name.includes('Glacier') || world.name.includes('Rainbow') || world.name.includes('Crystal');
  const mat = new THREE.MeshPhysicalMaterial({
    map,
    bumpMap: bump,
    bumpScale: 0.075,
    roughness: isGlossy ? 0.2 : 0.44,
    metalness: isGlossy ? 0.14 : 0.04,
    clearcoat: isGlossy ? 0.92 : 0.28,
    clearcoatRoughness: isGlossy ? 0.12 : 0.26,
    envMapIntensity: isGlossy ? 1.15 : 0.78
  });
  materialCache.set(key, mat);
  return mat;
}

/**
 * Layered rocky cliff-wall material for platform under-bodies so edges pop visually.
 */
export function makeCliffSideMaterial(world) {
  const key = `cliff-${world.name}`;
  if (materialCache.has(key)) return materialCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const c = canvas.getContext('2d');
  c.fillStyle = '#263454';
  c.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 6; row++) {
    const y = row * 86;
    c.fillStyle = row % 2 ? '#2e3f63' : '#212d4a';
    c.fillRect(0, y, 512, 80);
    for (let col = 0; col < 5; col++) {
      const x = col * 104 + (row % 2) * 42;
      c.fillStyle = 'rgba(255,255,255,0.06)';
      c.fillRect(x, y + 6, 92, 68);
      c.strokeStyle = 'rgba(0,0,0,0.35)';
      c.lineWidth = 4;
      c.strokeRect(x, y + 4, 94, 72);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    bumpMap: tex,
    bumpScale: 0.12,
    roughness: 0.78,
    metalness: 0.08
  });
  materialCache.set(key, mat);
  return mat;
}

export function makeQuestionBlockMaterial() {
  if (materialCache.has('qblock')) return materialCache.get('qblock');
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const c = canvas.getContext('2d');

  const grad = c.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#ffe866');
  grad.addColorStop(0.5, '#ffba14');
  grad.addColorStop(1, '#e07d00');
  c.fillStyle = grad;
  c.fillRect(0, 0, 256, 256);

  c.strokeStyle = '#783b00';
  c.lineWidth = 16;
  c.strokeRect(8, 8, 240, 240);
  c.strokeStyle = '#fff8bd';
  c.lineWidth = 6;
  c.strokeRect(20, 20, 216, 216);

  for (const [rx, ry] of [[36, 36], [220, 36], [36, 220], [220, 220]]) {
    c.fillStyle = '#6e3400';
    c.beginPath();
    c.arc(rx, ry, 10, 0, Math.PI * 2);
    c.fill();
  }

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 158px Outfit, Arial, sans-serif';
  c.fillStyle = '#5c2800';
  c.fillText('?', 135, 141);
  c.fillStyle = '#ffffff';
  c.fillText('?', 128, 132);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const mat = new THREE.MeshPhysicalMaterial({
    map: tex,
    roughness: 0.22,
    metalness: 0.28,
    clearcoat: 0.9,
    emissive: 0xff9500,
    emissiveIntensity: 0.22
  });
  materialCache.set('qblock', mat);
  return mat;
}

export function makeBrickBlockMaterial() {
  if (materialCache.has('brick')) return materialCache.get('brick');
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const c = canvas.getContext('2d');
  c.fillStyle = '#7a2f18';
  c.fillRect(0, 0, 256, 256);

  const rows = 4;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 64;
    for (let col = -1; col < 3; col++) {
      const bx = col * 128 + offset;
      const by = r * rowH;
      const g = c.createLinearGradient(bx, by, bx, by + rowH);
      g.addColorStop(0, '#e36b3b');
      g.addColorStop(1, '#a63e1e');
      c.fillStyle = g;
      c.fillRect(bx + 5, by + 5, 118, rowH - 10);
      c.strokeStyle = '#ffba8a';
      c.lineWidth = 3;
      c.strokeRect(bx + 7, by + 7, 114, rowH - 14);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    bumpMap: tex,
    bumpScale: 0.09,
    roughness: 0.62,
    metalness: 0.05
  });
  materialCache.set('brick', mat);
  return mat;
}

export function makeBoostPadMaterial() {
  if (materialCache.has('boost')) return materialCache.get('boost');
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const c = canvas.getContext('2d');
  c.fillStyle = '#091938';
  c.fillRect(0, 0, 256, 256);
  const colors = ['#14f195', '#ffe259', '#ff477e'];
  for (let i = 0; i < 3; i++) {
    const y = 188 - i * 68;
    c.fillStyle = colors[i];
    c.beginPath();
    c.moveTo(28, y + 36);
    c.lineTo(128, y - 24);
    c.lineTo(228, y + 36);
    c.lineTo(194, y + 56);
    c.lineTo(128, y + 12);
    c.lineTo(62, y + 56);
    c.closePath();
    c.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0x14f195,
    emissiveMap: tex,
    emissiveIntensity: 0.72,
    roughness: 0.25
  });
  materialCache.set('boost', mat);
  return mat;
}

export function makeClearPipeMaterial() {
  if (materialCache.has('clearpipe')) return materialCache.get('clearpipe');
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xa6f2ff,
    roughness: 0.05,
    metalness: 0.08,
    transparent: true,
    opacity: 0.44,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    ior: 1.45,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  materialCache.set('clearpipe', mat);
  return mat;
}

export function makeAtmosphericSkyDome(world) {
  const skyGeo = new THREE.SphereGeometry(460, 48, 32);
  const uniforms = {
    uTopColor: { value: new THREE.Color(world.skyTop) },
    uMidColor: { value: new THREE.Color(world.skyMid) },
    uHorizonColor: { value: new THREE.Color(world.skyHorizon) },
    uSunColor: { value: new THREE.Color(world.sunColor) },
    uSunDir: { value: new THREE.Vector3(-0.38, 0.52, -0.76).normalize() },
    uTime: { value: 0 },
    uStarAmount: { value: (world.liquid === 'void' || world.liquid === 'lava') ? 0.88 : 0.08 }
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uStarAmount;
      varying vec3 vWorldDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.45, 0.68, h));
        sky = mix(sky, uTopColor, smoothstep(0.65, 0.96, h));

        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float sunHalo = pow(sunDot, 14.0) * 0.32;
        float sunDisc = smoothstep(0.9968, 0.9993, sunDot) * 1.25;
        sky += uSunColor * (sunHalo + sunDisc);

        // Crisp high clouds well above the horizon so the horizon line stays sharp
        if (dir.y > 0.14 && dir.y < 0.44) {
          float wave = sin(dir.x * 11.0 + uTime * 0.15) * cos(dir.z * 9.0 - uTime * 0.12);
          float band = smoothstep(0.28, 0.88, wave * 0.5 + 0.5) * smoothstep(0.44, 0.2, dir.y) * 0.16;
          sky = mix(sky, vec3(1.0), band);
        }

        if (uStarAmount > 0.05 && dir.y > 0.08) {
          vec3 grid = floor(dir * 190.0);
          float n = hash(grid);
          if (n > 0.991) {
            float twinkle = 0.55 + 0.45 * sin(uTime * 3.2 + n * 120.0);
            sky += vec3(0.95, 0.97, 1.0) * twinkle * uStarAmount * smoothstep(0.08, 0.4, dir.y);
          }
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });

  const dome = new THREE.Mesh(skyGeo, skyMat);
  dome.frustumCulled = false;
  dome.renderOrder = -100;
  return { dome, uniforms };
}

export function makeAnimatedSea(world, length = 340) {
  const geo = new THREE.PlaneGeometry(420, length + 260, 72, 72);
  geo.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 },
    uColorA: { value: new THREE.Color(world.liquidA) },
    uColorB: { value: new THREE.Color(world.liquidB) },
    uIsLava: { value: world.liquid === 'lava' ? 1.0 : 0.0 },
    uIsCloud: { value: world.liquid === 'cloud' ? 1.0 : 0.0 }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: world.liquid !== 'lava',
    opacity: 0.94,
    vertexShader: `
      uniform float uTime;
      uniform float uIsLava;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float freq = uIsLava > 0.5 ? 0.16 : 0.22;
        float amp = uIsLava > 0.5 ? 0.35 : 0.46;
        float w = sin(pos.x * freq + uTime * 1.9) * cos(pos.z * freq + uTime * 1.45) * amp;
        pos.y += w;
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uIsLava;
      uniform float uIsCloud;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vec2 p = vUv * 28.0;
        float ripple = sin(p.x + uTime * 1.8 + sin(p.y * 0.7 - uTime)) * 0.5 + 0.5;
        float caustic = pow(ripple, 3.0);
        vec3 col = mix(uColorA, uColorB, clamp(caustic * 0.62 + (vWave + 0.45) * 0.52, 0.0, 1.0));
        if (uIsLava > 0.5) {
          float crack = smoothstep(0.68, 0.95, ripple);
          col += vec3(1.0, 0.55, 0.1) * crack * 0.8;
        } else if (uIsCloud > 0.5) {
          col = mix(col, vec3(1.0), 0.35);
        } else {
          float sparkle = smoothstep(0.84, 0.98, ripple);
          col += vec3(0.88, 0.98, 1.0) * sparkle * 0.52;
        }
        gl_FragColor = vec4(col, 0.94);
      }
    `
  });

  const sea = new THREE.Mesh(geo, mat);
  sea.position.set(0, -7.2, -length * 0.5);
  sea.frustumCulled = false;
  return { sea, uniforms };
}

export function buildEnvironmentMap(renderer, world) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(world.skyMid);

  const skySphere = new THREE.Mesh(
    new THREE.SphereGeometry(20, 16, 12),
    new THREE.MeshBasicMaterial({ color: world.skyHorizon, side: THREE.BackSide })
  );
  envScene.add(skySphere);

  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(2.8, 12, 12),
    new THREE.MeshBasicMaterial({ color: world.sunColor })
  );
  sunOrb.position.set(-8, 10, -10);
  envScene.add(sunOrb);

  const groundBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshBasicMaterial({ color: world.liquidB, side: THREE.DoubleSide })
  );
  groundBounce.rotation.x = -Math.PI / 2;
  groundBounce.position.y = -8;
  envScene.add(groundBounce);

  const target = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  skySphere.geometry.dispose();
  skySphere.material.dispose();
  sunOrb.geometry.dispose();
  sunOrb.material.dispose();
  groundBounce.geometry.dispose();
  groundBounce.material.dispose();
  return target.texture;
}

export function applyGraphicsQuality(tier, renderer, bloomPass, sun) {
  if (!renderer) return;
  const presets = {
    ultra: { dpr: Math.min(window.devicePixelRatio || 1, 2.0), shadow: 4096, bloom: 0.10 },
    high: { dpr: Math.min(window.devicePixelRatio || 1, 1.5), shadow: 2048, bloom: 0.06 },
    medium: { dpr: Math.min(window.devicePixelRatio || 1, 1.15), shadow: 1024, bloom: 0.03 }
  };
  const cfg = presets[tier] || presets.high;
  renderer.setPixelRatio(cfg.dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (bloomPass) {
    bloomPass.strength = cfg.bloom;
    bloomPass.threshold = 0.94;
  }
  if (sun && sun.shadow && sun.shadow.mapSize.width !== cfg.shadow) {
    sun.shadow.mapSize.set(cfg.shadow, cfg.shadow);
    sun.shadow.map?.dispose?.();
    sun.shadow.map = null;
  }
}
