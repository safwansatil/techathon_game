/**
 * audio.js
 * Sprint 3 — Extended AudioManager with procedural SFX.
 *
 * All sounds are synthesised with the Web Audio API (no files needed).
 *
 * Sprint 3 additions:
 *  playSfx(type) — short one-shot sound effects
 *  Types: collect_crystal, collect_mineral, collect_ice, collect_artifact,
 *         combo, drone_alert, drone_hit, mission_complete, countdown, match_end
 */

class AudioManager {
  constructor() {
    this.context      = null;
    this.masterVolume = 0.55;
    this.muted        = false;

    this.sounds = {};

    // Engine sound state
    this._engineOsc    = null;
    this._engineOsc2   = null;
    this._engineGain   = null;
    this._engineRunning = false;
  }

  // ─── Init ─────────────────────────────────────────────────────────────────

  init() {
    if (this.context) return;
    try {
      this.context = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.warn('[Audio] Web Audio API not supported:', e);
    }
  }

  // ─── SFX ──────────────────────────────────────────────────────────────────

  /**
   * Play a short procedural sound effect.
   * @param {'collect_crystal'|'collect_mineral'|'collect_ice'|'collect_artifact'|
   *         'combo'|'drone_alert'|'drone_hit'|'mission_complete'|
   *         'countdown'|'match_end'} type
   */
  playSfx(type) {
    if (this.muted || !this.context) return;
    const ctx = this.context;
    const now = ctx.currentTime;

    switch (type) {
      case 'collect_crystal':
        this._beep(880, 'sine',   0.12, 0.0, 0.18, now);
        this._beep(1320, 'sine',  0.07, 0.05, 0.15, now);
        break;
      case 'collect_mineral':
        this._beep(440, 'triangle', 0.15, 0.0, 0.22, now);
        this._beep(660, 'triangle', 0.08, 0.06, 0.18, now);
        break;
      case 'collect_ice':
        this._beep(1100, 'sine', 0.10, 0.0,  0.12, now);
        this._beep(1650, 'sine', 0.06, 0.04, 0.14, now);
        this._beep(2200, 'sine', 0.04, 0.08, 0.10, now);
        break;
      case 'collect_artifact':
        this._sweep(200, 800, 'sawtooth', 0.18, 0.6, now);
        this._beep(800, 'sine', 0.12, 0.2, 0.5, now);
        break;
      case 'combo':
        this._beep(660,  'square', 0.08, 0.0,  0.08, now);
        this._beep(880,  'square', 0.08, 0.08, 0.08, now);
        this._beep(1100, 'square', 0.10, 0.16, 0.12, now);
        break;
      case 'drone_alert':
        this._sweep(300, 600, 'square', 0.10, 0.25, now);
        break;
      case 'drone_hit':
        this._noise(0.25, 0.3, now);
        this._beep(150, 'sawtooth', 0.18, 0.0, 0.35, now);
        break;
      case 'mission_complete':
        [523, 659, 784, 1047].forEach((f, i) => {
          this._beep(f, 'sine', 0.13, i * 0.12, 0.18, now);
        });
        break;
      case 'countdown':
        this._beep(440, 'sine', 0.2, 0.0, 0.25, now);
        break;
      case 'countdown_go':
        this._beep(880, 'sine', 0.25, 0.0, 0.4, now);
        this._beep(1100, 'sine', 0.15, 0.1, 0.35, now);
        break;
      case 'match_end':
        [523, 494, 440, 392].forEach((f, i) => {
          this._beep(f, 'sine', 0.14, i * 0.14, 0.20, now);
        });
        break;
      default:
        break;
    }
  }

  // ─── Engine Sound ─────────────────────────────────────────────────────────

  startEngineSound() {
    if (!this.context || this._engineRunning || this.muted) return;
    const ctx = this.context;

    this._engineGain = ctx.createGain();
    this._engineGain.gain.setValueAtTime(0, ctx.currentTime);
    this._engineGain.gain.linearRampToValueAtTime(
      0.08 * this.masterVolume, ctx.currentTime + 0.25
    );

    const filter = ctx.createBiquadFilter();
    filter.type            = 'lowpass';
    filter.frequency.value = 300;
    filter.Q.value         = 1.2;
    this._engineGain.connect(filter);
    filter.connect(ctx.destination);

    this._engineOsc = ctx.createOscillator();
    this._engineOsc.type            = 'sawtooth';
    this._engineOsc.frequency.value = 55;
    this._engineOsc.connect(this._engineGain);
    this._engineOsc.start();

    this._engineOsc2 = ctx.createOscillator();
    this._engineOsc2.type            = 'square';
    this._engineOsc2.frequency.value = 83;
    const g2 = ctx.createGain();
    g2.gain.value = 0.35;
    this._engineOsc2.connect(g2);
    g2.connect(this._engineGain);
    this._engineOsc2.start();

    this._engineRunning = true;
  }

  stopEngineSound() {
    if (!this._engineRunning || !this.context) return;
    const ctx  = this.context;
    const gain = this._engineGain;
    gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.35);
    setTimeout(() => {
      try { this._engineOsc.stop(); this._engineOsc2.stop(); } catch (_) {}
      this._engineOsc = this._engineOsc2 = this._engineGain = null;
      this._engineRunning = false;
    }, 400);
  }

  setEngineSpeed(ratio) {
    if (!this._engineRunning || !this.context) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    const now     = this.context.currentTime;
    this._engineOsc.frequency.setTargetAtTime(55 + clamped * 40, now, 0.1);
    this._engineOsc2.frequency.setTargetAtTime((55 + clamped * 40) * 1.52, now, 0.1);
    this._engineGain.gain.setTargetAtTime((0.06 + clamped * 0.06) * this.masterVolume, now, 0.08);
  }

  // ─── Controls ─────────────────────────────────────────────────────────────

  setMasterVolume(v) { this.masterVolume = Math.max(0, Math.min(1, v)); }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this._engineRunning) this.stopEngineSound();
    return this.muted;
  }

  // ─── Primitive waveforms ──────────────────────────────────────────────────

  /**
   * Play a single tone.
   * @param {number} freq   Hz
   * @param {string} type   OscillatorType
   * @param {number} gain   0-1
   * @param {number} delay  seconds from `at`
   * @param {number} dur    seconds
   * @param {number} at     AudioContext time reference
   */
  _beep(freq, type, gain, delay, dur, at) {
    if (!this.context) return;
    const ctx  = this.context;
    const osc  = ctx.createOscillator();
    const g    = ctx.createGain();
    osc.type            = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, at + delay);
    g.gain.linearRampToValueAtTime(gain * this.masterVolume, at + delay + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, at + delay + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(at + delay);
    osc.stop(at + delay + dur + 0.05);
  }

  /** Frequency sweep */
  _sweep(f0, f1, type, gain, dur, at) {
    if (!this.context) return;
    const ctx = this.context;
    const osc = ctx.createOscillator();
    const g   = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, at);
    osc.frequency.linearRampToValueAtTime(f1, at + dur);
    g.gain.setValueAtTime(gain * this.masterVolume, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  /** White-noise burst */
  _noise(gain, dur, at) {
    if (!this.context) return;
    const ctx      = this.context;
    const frames   = Math.ceil(ctx.sampleRate * dur);
    const buf      = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data     = buf.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain * this.masterVolume, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    src.connect(g);
    g.connect(ctx.destination);
    src.start(at);
    src.stop(at + dur + 0.05);
  }
}
