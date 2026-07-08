// Web Audio API Retro Sound Effects Synthesizer

class AudioSynth {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    // Lazy initialize to bypass SSR issues in Next.js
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
    // Resume audio context if unmuting
    if (!val && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public isMuted() {
    return this.muted;
  }

  private createOscillator(
    type: OscillatorType,
    freq: number,
    duration: number,
    gainValues: number[],
    gainTimes: number[]
  ) {
    this.init();
    if (!this.ctx || this.muted) return null;

    // Resume context if browser suspended it due to user gesture policy
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    // Set up gain envelope (volume)
    gainNode.gain.setValueAtTime(0, this.ctx.currentTime);
    
    let timeOffset = 0;
    for (let i = 0; i < gainValues.length; i++) {
      gainNode.gain.linearRampToValueAtTime(
        gainValues[i], 
        this.ctx.currentTime + gainTimes[i]
      );
    }

    osc.start();
    osc.stop(this.ctx.currentTime + duration);

    return { osc, gainNode };
  }

  // --- SOUND EFFECTS ---

  // 1. Menu Hover (short sine beep)
  public playHover() {
    this.createOscillator(
      'sine', 
      660, 
      0.08, 
      [0.08, 0], 
      [0.01, 0.08]
    );
  }

  // 2. Select Click (sharp chirp)
  public playSelect() {
    this.createOscillator(
      'sine', 
      880, 
      0.15, 
      [0.12, 0.08, 0], 
      [0.02, 0.06, 0.15]
    );
  }

  // 3. Drone Jump (upward frequency slide)
  public playJump() {
    const res = this.createOscillator(
      'triangle',
      180,
      0.18,
      [0.15, 0.1, 0],
      [0.02, 0.08, 0.18]
    );

    if (res && this.ctx) {
      // Sweep frequency up
      res.osc.frequency.exponentialRampToValueAtTime(
        620,
        this.ctx.currentTime + 0.15
      );
    }
  }

  // 4. Explosion / Crash (White noise + bandpass filter)
  public playCrash() {
    this.init();
    if (!this.ctx || this.muted) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const bufferSize = this.ctx.sampleRate * 0.45; // 0.45 seconds buffer
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Populate buffer with random values (white noise)
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseNode = this.ctx.createBufferSource();
    noiseNode.buffer = buffer;

    // Filter to make it sound deeper and crash-like
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.4);

    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.4);

    noiseNode.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    noiseNode.start();
    noiseNode.stop(this.ctx.currentTime + 0.45);
  }

  // 5. Checkpoint Pylon crossed (Major arpeggio)
  public playCheckpoint() {
    this.init();
    if (!this.ctx || this.muted) return;

    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.createOscillator(
          'sine', 
          freq, 
          0.2, 
          [0.1, 0], 
          [0.05, 0.2]
        );
      }, idx * 80);
    });
  }

  // 6. Laser Wall Place (Pitch sweep down)
  public playLaser() {
    const res = this.createOscillator(
      'sawtooth',
      1200,
      0.22,
      [0.06, 0.03, 0],
      [0.02, 0.1, 0.22]
    );

    if (res && this.ctx) {
      res.osc.frequency.exponentialRampToValueAtTime(
        180,
        this.ctx.currentTime + 0.2
      );
    }
  }

  // 7. Error Buzzer / Illegal move (Low frequency buzz)
  public playError() {
    this.createOscillator(
      'sawtooth',
      110,
      0.25,
      [0.15, 0.1, 0],
      [0.02, 0.15, 0.25]
    );
  }

  // 8. Timeout Alarm (Low-high pulsing alerts)
  public playTimeout() {
    this.createOscillator(
      'square',
      220,
      0.15,
      [0.1, 0],
      [0.02, 0.15]
    );
    setTimeout(() => {
      this.createOscillator(
        'square',
        180,
        0.15,
        [0.1, 0],
        [0.02, 0.15]
      );
    }, 180);
  }

  // 9. Victory Chime (C-major ascending triad arpeggio + vibrato)
  public playSuccess() {
    this.init();
    if (!this.ctx || this.muted) return;

    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.createOscillator(
          'sine', 
          freq, 
          0.4, 
          [0.12, 0.08, 0], 
          [0.05, 0.2, 0.4]
        );
      }, idx * 120);
    });
  }
}

const SoundFX = new AudioSynth();
export default SoundFX;
