/**
 * Polyphonic Web Audio synthesizer for Super Kingdom Party 3D:
 * Upbeat Mario-3D-World-inspired big-band/marimba loop + crisp gameplay & PvP SFX.
 */
export class SoundEngine {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.musicTimer = null;
    this.step = 0;
  }

  ensureCtx() {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  tone(freq = 440, duration = 0.09, type = 'triangle', volume = 0.08, slideTo = null) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {}
  }

  jump(doubleJump = false) {
    this.tone(doubleJump ? 490 : 350, 0.14, 'triangle', 0.09, doubleJump ? 920 : 680);
  }

  dash() {
    this.tone(240, 0.12, 'sawtooth', 0.055, 520);
  }

  groundPound() {
    this.tone(160, 0.22, 'sawtooth', 0.12, 48);
    setTimeout(() => this.tone(95, 0.16, 'square', 0.08, 42), 35);
  }

  coin() {
    this.tone(987.77, 0.06, 'square', 0.055);
    setTimeout(() => this.tone(1318.5, 0.16, 'square', 0.055), 55);
  }

  blockBump() {
    this.tone(523.25, 0.07, 'triangle', 0.09);
    setTimeout(() => this.tone(783.99, 0.11, 'triangle', 0.08), 50);
  }

  powerup() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, i) => setTimeout(() => this.tone(n, 0.11, 'triangle', 0.085), i * 55));
  }

  spring() {
    this.tone(280, 0.24, 'sine', 0.11, 1020);
  }

  pipe() {
    this.tone(220, 0.3, 'sine', 0.09, 880);
  }

  bonk() {
    this.tone(210, 0.14, 'square', 0.1, 75);
  }

  victory() {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    const times = [0, 95, 190, 285, 430, 560];
    fanfare.forEach((f, i) => setTimeout(() => this.tone(f, i === 5 ? 0.42 : 0.12, 'triangle', 0.1), times[i]));
  }

  startMusic() {
    if (!this.enabled) return;
    this.stopMusic();
    // Upbeat Kingdom Party brass/marimba groove
    const lead = [
      659.25, 0, 783.99, 880, 0, 783.99, 659.25, 587.33,
      523.25, 587.33, 659.25, 0, 783.99, 880, 1046.5, 0,
      880, 0, 783.99, 659.25, 698.46, 783.99, 659.25, 523.25,
      587.33, 659.25, 783.99, 0, 659.25, 587.33, 523.25, 0
    ];
    const bass = [130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0, 164.81, 0, 196.0, 0, 174.61, 0, 196.0, 0];
    this.step = 0;
    this.musicTimer = setInterval(() => {
      if (!this.enabled) return;
      const n = lead[this.step % lead.length];
      const b = bass[this.step % bass.length];
      if (n > 0) this.tone(n, 0.13, 'triangle', 0.042);
      if (b > 0) this.tone(b, 0.16, 'sine', 0.048);
      this.step++;
    }, 175);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
