import * as THREE from 'three';

/**
 * Pooled / lifecycle-managed 3D VFX system for Mario 3D World & Pudgy Party juice:
 * - Coin & Star bursts
 * - Ground-Pound & Shockwave rings
 * - Dash & Super Star speed trails
 * - Brick shatter debris
 * - Goal Flagpole confetti cannons
 */
export class VfxSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.rings = [];
    this.geoBox = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    this.geoSphere = new THREE.SphereGeometry(0.14, 8, 6);
    this.geoRing = new THREE.RingGeometry(0.45, 0.72, 28);
    this.geoRing.rotateX(-Math.PI / 2);
  }

  clear() {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.mesh.material.dispose();
    }
    for (const r of this.rings) {
      this.scene.remove(r.mesh);
      r.mesh.material.dispose();
    }
    this.particles = [];
    this.rings = [];
  }

  spawnBurst(pos, color = 0xffdf4d, count = 12, speed = 6.5, scale = 1, box = false) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 260) break;
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(box ? this.geoBox : this.geoSphere, mat);
      m.position.set(pos.x, pos.y + 0.35, pos.z);
      m.scale.setScalar(scale * (0.65 + Math.random() * 0.65));
      const angle = Math.random() * Math.PI * 2;
      const up = 2.5 + Math.random() * speed;
      const out = (0.3 + Math.random() * 0.8) * speed;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(angle) * out,
        vy: up,
        vz: Math.sin(angle) * out,
        gravity: 16,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        spin: (Math.random() - 0.5) * 14
      });
    }
  }

  spawnTrail(pos, color = 0x7df5ff, scale = 0.8) {
    if (this.particles.length > 240) return;
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 });
    const m = new THREE.Mesh(this.geoSphere, mat);
    m.position.set(pos.x + (Math.random() - 0.5) * 0.3, pos.y + 0.35 + Math.random() * 0.4, pos.z + (Math.random() - 0.5) * 0.3);
    m.scale.setScalar(scale);
    this.scene.add(m);
    this.particles.push({
      mesh: m,
      vx: (Math.random() - 0.5) * 1.2,
      vy: 0.8 + Math.random() * 1.2,
      vz: (Math.random() - 0.5) * 1.2,
      gravity: 0,
      life: 0.32,
      maxLife: 0.32,
      spin: 0
    });
  }

  spawnShockwave(pos, color = 0xffe066, maxScale = 6.5) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const m = new THREE.Mesh(this.geoRing, mat);
    m.position.set(pos.x, pos.y + 0.12, pos.z);
    m.scale.setScalar(0.5);
    this.scene.add(m);
    this.rings.push({ mesh: m, life: 0.42, maxLife: 0.42, maxScale });
  }

  spawnConfetti(pos, count = 42) {
    const palette = [0xff477e, 0xffd166, 0x06d6a0, 0x118ab2, 0xb565ff, 0xffffff];
    for (let i = 0; i < count; i++) {
      this.spawnBurst(
        { x: pos.x + (Math.random() - 0.5) * 3, y: pos.y + 1.5, z: pos.z + (Math.random() - 0.5) * 2 },
        palette[i % palette.length],
        1,
        8.5,
        1.25,
        true
      );
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * dt;
      const t = Math.max(0, p.life / p.maxLife);
      p.mesh.material.opacity = t;
      p.mesh.scale.multiplyScalar(0.985);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const progress = 1 - r.life / r.maxLife;
      const scale = 0.6 + progress * r.maxScale;
      r.mesh.scale.setScalar(scale);
      r.mesh.material.opacity = (1 - progress) * 0.9;
    }
  }
}
