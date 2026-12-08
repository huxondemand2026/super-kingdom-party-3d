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
 * Mario 3D World style vibrant checkered tile PBR material with procedural bump & roughness maps.
 */
export function makeMarioTileMaterial(world) {
  const key = `tile-${world.name}`;
  if (materialCache.has(key)) return materialCache.get(key);

  const size = 512;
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

      // Soft inner highlight & beveled seam like Nintendo Switch 3D World tiles
      const grad = c.createLinearGradient(x, y, x + step, y + step);
      grad.addColorStop(0, 'rgba(255,255,255,0.22)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.16)');
      c.fillStyle = grad;
      c.fillRect(x + 4, y + 4, step - 8, step - 8);

      c.strokeStyle = 'rgba(255,255,255,0.22)';
      c.lineWidth = 3;
      c.strokeRect(x + 3, y + 3, step - 6, step - 6);
      c.strokeStyle = 'rgba(0,0,0,0.18)';
      c.lineWidth = 2;
      c.strokeRect(x + 1, y + 1, step - 2, step - 2);

      // Matching bump & micro-grain
      b.fillStyle = '#cfcfcf';
      b.fillRect(x + 4, y + 4, step - 8, step - 8);
      b.strokeStyle = '#555555';
      b.lineWidth = 5;
      b.strokeRect(x + 1, y + 1, step - 2, step - 2);
    }
  }

  let seed = 1337;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 1600; i++) {
    const px = rnd() * size;
    const py = rnd() * size;
    const r = 0.6 + rnd() * 2.2;
    c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.08)';
    c.beginPath();
    c.arc(px, py, r, 0, Math.PI * 2);
    c.fill();

    b.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.2)' : 'rgba(80,80,80,0.2)';
    b.fillRect(px, py, 2, 2);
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

  const isIceOrRainbow = world.name.includes('Glacier') || world.name.includes('Rainbow') || world.name.includes('Crystal');
  const mat = new THREE.MeshPhysicalMaterial({
    map,
    bumpMap: bump,
    bumpScale: 0.06,
    roughness: isIceOrRainbow ? 0.22 : 0.48,
    metalness: isIceOrRainbow ? 0.14 : 0.04,
    clearcoat: isIceOrRainbow ? 0.9 : 0.32,
    clearcoatRoughness: isIceOrRainbow ? 0.14 : 0.28,
    envMapIntensity: isIceOrRainbow ? 1.25 : 0.85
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
  grad.addColorStop(0, '#ffe45e');
  grad.addColorStop(0.5, '#ffbb1c');
  grad.addColorStop(1, '#e88a00');
  c.fillStyle = grad;
  c.fillRect(0, 0, 256, 256);

  c.strokeStyle = '#9c5200';
  c.lineWidth = 14;
  c.strokeRect(7, 7, 242, 242);
  c.strokeStyle = '#fff5b0';
  c.lineWidth = 5;
  c.strokeRect(18, 18, 220, 220);

  // Corner rivets
  for (const [rx, ry] of [[34, 34], [222, 34], [34, 222], [222, 222]]) {
    c.fillStyle = '#8a4600';
    c.beginPath();
    c.arc(rx, ry, 10, 0, Math.PI * 2);
    c.fill();
  }

  // Crisp ? glyph with drop shadow
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 155px Outfit, Arial, sans-serif';
  c.fillStyle = '#733500';
  c.fillText('?', 134, 140);
  c.fillStyle = '#fffdf0';
  c.fillText('?', 128, 132);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const mat = new THREE.MeshPhysicalMaterial({
    map: tex,
    roughness: 0.25,
    metalness: 0.3,
    clearcoat: 0.85,
    emissive: 0xff9b00,
    emissiveIntensity: 0.24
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
  c.fillStyle = '#a8472a';
  c.fillRect(0, 0, 256, 256);

  const rows = 4;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 64;
    for (let col = -1; col < 3; col++) {
      const bx = col * 128 + offset;
      const by = r * rowH;
      const g = c.createLinearGradient(bx, by, bx, by + rowH);
      g.addColorStop(0, '#d96a3f');
      g.addColorStop(1, '#9c3e22');
      c.fillStyle = g;
      c.fillRect(bx + 4, by + 4, 120, rowH - 8);
      c.strokeStyle = '#ffab78';
      c.lineWidth = 3;
      c.strokeRect(bx + 6, by + 6, 116, rowH - 12);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    bumpMap: tex,
    bumpScale: 0.08,
    roughness: 0.68,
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
  c.fillStyle = '#0e2447';
  c.fillRect(0, 0, 256, 256);
  const colors = ['#38f9d7', '#ffe259', '#ff4b7d'];
  for (let i = 0; i < 3; i++) {
    const y = 188 - i * 68;
    c.fillStyle = colors[i];
    c.beginPath();
    c.moveTo(32, y + 36);
    c.lineTo(128, y - 22);
    c.lineTo(224, y + 36);
    c.lineTo(192, y + 54);
    c.lineTo(128, y + 12);
    c.lineTo(64, y + 54);
    c.closePath();
    c.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0x35f5dc,
    emissiveMap: tex,
    emissiveIntensity: 0.85,
    roughness: 0.25
  });
  materialCache.set('boost', mat);
  return mat;
}

export function makeClearPipeMaterial() {
  if (materialCache.has('clearpipe')) return materialCache.get('clearpipe');
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xbef6ff,
    roughness: 0.06,
    metalness: 0.08,
    transparent: true,
    opacity: 0.46,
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

/**
 * Custom GLSL Atmospheric Sky Dome with smooth zenith-horizon gradient, glowing sun halo & subtle stars.
 */
export function makeAtmosphericSkyDome(world) {
  const skyGeo = new THREE.SphereGeometry(420, 48, 32);
  const uniforms = {
    uTopColor: { value: new THREE.Color(world.skyTop) },
    uMidColor: { value: new THREE.Color(world.skyMid) },
    uHorizonColor: { value: new THREE.Color(world.skyHorizon) },
    uSunColor: { value: new THREE.Color(world.sunColor) },
    uSunDir: { value: new THREE.Vector3(-0.38, 0.52, -0.76).normalize() },
    uTime: { value: 0 },
    uStarAmount: { value: (world.liquid === 'void' || world.liquid === 'lava') ? 0.85 : 0.05 }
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
        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.42, 0.68, h));
        sky = mix(sky, uTopColor, smoothstep(0.65, 0.98, h));

        // Sun disc & Mie-style warm atmospheric glow
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float sunHalo = pow(sunDot, 12.0) * 0.38;
        float sunDisc = smoothstep(0.9965, 0.9992, sunDot) * 1.35;
        sky += uSunColor * (sunHalo + sunDisc);

        // High-altitude twinkling stars for night/cosmic/magma worlds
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

/**
 * Custom GLSL Animated Water / Lava / Cloud Sea surrounding the floating 3D islands.
 */
export function makeAnimatedSea(world, length = 320) {
  const geo = new THREE.PlaneGeometry(360, length + 220, 72, 72);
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
    opacity: 0.92,
    vertexShader: `
      uniform float uTime;
      uniform float uIsLava;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float freq = uIsLava > 0.5 ? 0.16 : 0.24;
        float amp = uIsLava > 0.5 ? 0.35 : 0.48;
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
        vec2 p = vUv * 26.0;
        float ripple = sin(p.x + uTime * 1.8 + sin(p.y * 0.7 - uTime)) * 0.5 + 0.5;
        float caustic = pow(ripple, 3.0);
        vec3 col = mix(uColorA, uColorB, clamp(caustic * 0.65 + (vWave + 0.45) * 0.55, 0.0, 1.0));
        if (uIsLava > 0.5) {
          float crack = smoothstep(0.68, 0.95, ripple);
          col += vec3(1.0, 0.55, 0.1) * crack * 0.75;
        } else if (uIsCloud > 0.5) {
          col = mix(col, vec3(1.0), 0.35);
        } else {
          // Sunlit sparkling specular foam
          float sparkle = smoothstep(0.84, 0.98, ripple);
          col += vec3(0.85, 0.97, 1.0) * sparkle * 0.55;
        }
        gl_FragColor = vec4(col, 0.92);
      }
    `
  });

  const sea = new THREE.Mesh(geo, mat);
  sea.position.set(0, -6.2, -length * 0.5);
  sea.frustumCulled = false;
  return { sea, uniforms };
}

/**
 * Generates an HDR-like PMREM environment cubemap from the current world's palette.
 */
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
