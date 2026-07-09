// Web Audio API Synthesized Sound Effects Engine
// All sounds are purely code-generated — no external audio files.

class AudioSynth {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    // Lazy-initialized to bypass SSR issues in Next.js
  }

  private init() {
    if (this.ctx) return;
    if (typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
  }

  public setMuted(val: boolean) {
    this.muted = val;
    if (!val && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public isMuted() {
    return this.muted;
  }

  // Ensures the AudioContext is live before scheduling any nodes.
  private getCtx(): AudioContext | null {
    this.init();
    if (!this.ctx || this.muted) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  /**
   * Helper: Create a single oscillator with a gain envelope, fully self-contained.
   * The oscillator and gain node are connected to destination and scheduled to
   * disconnect automatically after `duration` seconds to prevent memory leaks.
   */
  private scheduleOscillator(
    type: OscillatorType,
    freq: number,
    duration: number,
    gainValues: number[],
    gainTimes: number[],
    freqEnvelope?: { targetFreq: number; endTime: number; type: 'exp' | 'lin' }
  ): { osc: OscillatorNode; gain: GainNode } | null {
    const ctx = this.getCtx();
    if (!ctx) return null;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    if (freqEnvelope) {
      const endT = ctx.currentTime + freqEnvelope.endTime;
      if (freqEnvelope.type === 'exp') {
        osc.frequency.exponentialRampToValueAtTime(freqEnvelope.targetFreq, endT);
      } else {
        osc.frequency.linearRampToValueAtTime(freqEnvelope.targetFreq, endT);
      }
    }

    // Gain envelope
    gain.gain.setValueAtTime(0, ctx.currentTime);
    for (let i = 0; i < gainValues.length; i++) {
      gain.gain.linearRampToValueAtTime(gainValues[i], ctx.currentTime + gainTimes[i]);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);

    // Clean disconnect after playback to release graph memory
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };

    return { osc, gain };
  }

  // ─────────────────────────────────────────────────────────────
  // SOUND EFFECTS
  // ─────────────────────────────────────────────────────────────

  // 1. Menu Hover — soft sine blip
  public playHover() {
    this.scheduleOscillator(
      'sine',
      660,
      0.08,
      [0.08, 0],
      [0.01, 0.08]
    );
  }

  // 2. Select Click — crisp chirp
  public playSelect() {
    this.scheduleOscillator(
      'sine',
      880,
      0.15,
      [0.12, 0.08, 0],
      [0.02, 0.06, 0.15]
    );
  }

  /**
   * 3. JUMP CHIME
   * A crisp, pleasant synth chime using a triangle wave that sweeps rapidly
   * upward in pitch. A second sine layer at a higher octave adds shimmer.
   * Tight attack, very short decay — no popping on rapid consecutive jumps.
   */
  public playJump() {
    const ctx = this.getCtx();
    if (!ctx) return;

    // Primary layer: triangle wave, sweeps 220 Hz → 1100 Hz
    const primary = this.scheduleOscillator(
      'triangle',
      220,
      0.22,
      [0, 0.18, 0.07, 0],
      [0.005, 0.018, 0.09, 0.22],
      { targetFreq: 1100, endTime: 0.18, type: 'exp' }
    );

    // Shimmer layer: sine one octave higher, shorter decay
    if (primary) {
      this.scheduleOscillator(
        'sine',
        440,
        0.14,
        [0, 0.06, 0],
        [0.005, 0.02, 0.14],
        { targetFreq: 1320, endTime: 0.12, type: 'exp' }
      );
    }
  }

  /**
   * 4. CRASH / EXPLOSION
   * A dramatic, low-frequency dampened crunch using three layers:
   *   a) White noise through a lowpass filter — the "body" of the explosion.
   *   b) Sawtooth at a low pitch decaying steeply — the initial crunch impact.
   *   c) Square sub-bass pulse — adds physical punch/weight.
   * All gain curves are exponential so the sound dies sharply, not gradually.
   */
  public playCrash() {
    const ctx = this.getCtx();
    if (!ctx) return;

    const t = ctx.currentTime;
    const totalDuration = 0.55;

    // — Layer A: Filtered white noise —
    const bufferSize = Math.ceil(ctx.sampleRate * totalDuration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = buffer;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.setValueAtTime(900, t);
    noiseFilter.frequency.exponentialRampToValueAtTime(60, t + 0.45);
    noiseFilter.Q.setValueAtTime(1.2, t);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.35, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);

    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noiseSource.start(t);
    noiseSource.stop(t + totalDuration);
    noiseSource.onended = () => {
      noiseSource.disconnect();
      noiseFilter.disconnect();
      noiseGain.disconnect();
    };

    // — Layer B: Sawtooth crunch impact —
    this.scheduleOscillator(
      'sawtooth',
      140,
      0.3,
      [0, 0.22, 0.05, 0],
      [0.005, 0.01, 0.12, 0.3],
      { targetFreq: 28, endTime: 0.28, type: 'exp' }
    );

    // — Layer C: Square sub-bass punch —
    this.scheduleOscillator(
      'square',
      80,
      0.18,
      [0, 0.14, 0],
      [0.005, 0.008, 0.18],
      { targetFreq: 35, endTime: 0.16, type: 'exp' }
    );
  }

  /**
   * 5. AVOIDANCE REWARD CHORD
   * A rewarding, harmonious, high-pitched major triad chord progression.
   * Plays a C-major triad (C5–E5–G5) with each note voiced using a triangle
   * wave for a "pastel" quality, then resolves up to a C6 octave note.
   * Notes fan in with a slight stagger for a harp-like arpeggio feel.
   * A parallel sine layer on each note adds warmth without harshness.
   */
  public playReward() {
    const ctx = this.getCtx();
    if (!ctx) return;

    // C-major triad: C5, E5, G5, then resolve to C6
    const notes: Array<{ freq: number; delay: number; duration: number; peak: number }> = [
      { freq: 523.25, delay: 0,    duration: 0.55, peak: 0.13 }, // C5
      { freq: 659.25, delay: 0.06, duration: 0.55, peak: 0.11 }, // E5
      { freq: 783.99, delay: 0.12, duration: 0.55, peak: 0.11 }, // G5
      { freq: 1046.50, delay: 0.22, duration: 0.50, peak: 0.14 }, // C6 — resolution
    ];

    notes.forEach(({ freq, delay, duration, peak }) => {
      setTimeout(() => {
        // Triangle layer — airy, pastel timbre
        this.scheduleOscillator(
          'triangle',
          freq,
          duration,
          [0, peak, peak * 0.5, 0],
          [0.015, 0.04, duration * 0.55, duration]
        );

        // Sine sub-layer — adds warmth (lower gain)
        this.scheduleOscillator(
          'sine',
          freq,
          duration,
          [0, peak * 0.45, 0],
          [0.015, 0.05, duration]
        );
      }, delay * 1000);
    });
  }

  // 6. Checkpoint Pylon (C-major ascending arpeggio)
  public playCheckpoint() {
    const ctx = this.getCtx();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.scheduleOscillator(
          'sine',
          freq,
          0.2,
          [0, 0.1, 0],
          [0.02, 0.06, 0.2]
        );
      }, idx * 80);
    });
  }

  // 7. Laser Wall Place — sawtooth pitch sweep down
  public playLaser() {
    this.scheduleOscillator(
      'sawtooth',
      1200,
      0.22,
      [0, 0.06, 0.03, 0],
      [0.005, 0.02, 0.1, 0.22],
      { targetFreq: 180, endTime: 0.2, type: 'exp' }
    );
  }

  // 8. Error Buzzer — low sawtooth buzz
  public playError() {
    this.scheduleOscillator(
      'sawtooth',
      110,
      0.25,
      [0, 0.15, 0.1, 0],
      [0.005, 0.02, 0.15, 0.25]
    );
  }

  // 9. Timeout Alarm — pulsed square wave alert
  public playTimeout() {
    this.scheduleOscillator(
      'square',
      220,
      0.15,
      [0, 0.1, 0],
      [0.01, 0.02, 0.15]
    );
    setTimeout(() => {
      this.scheduleOscillator(
        'square',
        180,
        0.15,
        [0, 0.1, 0],
        [0.01, 0.02, 0.15]
      );
    }, 180);
  }

  /**
   * 10. Victory / Game Win — extended C-major ascending fanfare.
   * Wider spread than playReward, four notes up to C6 with longer sustain.
   * Used on full game-win screen (separate from the in-level reward chord).
   */
  public playSuccess() {
    const ctx = this.getCtx();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.scheduleOscillator(
          'sine',
          freq,
          0.45,
          [0, 0.12, 0.08, 0],
          [0.015, 0.05, 0.22, 0.45]
        );
      }, idx * 120);
    });
  }
}

const SoundFX = new AudioSynth();
export default SoundFX;
