import { VehicleKind } from './types';

/**
 * Procedural Web Audio synthesizer for Vice Shore:
 * ocean surf, footsteps, vehicle engines, horn, chimes, and Vice Synth Radio.
 */
export class BeachAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private surfGain: GainNode | null = null;
  private surfFilter: BiquadFilterNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private radioGain: GainNode | null = null;
  private radioTimer: number | null = null;
  private radioEnabled = false;
  private radioStep = 0;
  private muted = false;
  private initialized = false;
  private lastStepTime = 0;

  public init(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);

      this.setupOceanSurf();
      this.setupVehicleEngine();
      this.setupRadio();
      this.initialized = true;
    } catch {
      // AudioContext blocked or unavailable
    }
  }

  private setupOceanSurf(): void {
    if (!this.ctx || !this.masterGain) return;

    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.025 * white) / 1.025;
      data[i] = lastOut * 3.2;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    this.surfFilter = this.ctx.createBiquadFilter();
    this.surfFilter.type = 'lowpass';
    this.surfFilter.frequency.value = 420;
    this.surfFilter.Q.value = 0.7;

    this.surfGain = this.ctx.createGain();
    this.surfGain.gain.value = 0.14;

    source.connect(this.surfFilter);
    this.surfFilter.connect(this.surfGain);
    this.surfGain.connect(this.masterGain);
    source.start();
  }

  private setupVehicleEngine(): void {
    if (!this.ctx || !this.masterGain) return;

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;

    this.engineSubOsc = this.ctx.createOscillator();
    this.engineSubOsc.type = 'triangle';
    this.engineSubOsc.frequency.value = 27.5;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc.connect(filter);
    this.engineSubOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc.start();
    this.engineSubOsc.start();
  }

  private setupRadio(): void {
    if (!this.ctx || !this.masterGain) return;
    this.radioGain = this.ctx.createGain();
    this.radioGain.gain.value = 0.18;
    this.radioGain.connect(this.masterGain);

    const chords = [
      [220, 261.63, 329.63, 392.0], // Am7
      [174.61, 220, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
      [164.81, 196.0, 246.94, 329.63], // Em7
    ];

    this.radioTimer = window.setInterval(() => {
      if (!this.ctx || !this.radioGain || !this.radioEnabled || this.muted) return;
      const now = this.ctx.currentTime;
      const bar = Math.floor(this.radioStep / 4) % chords.length;
      const beat = this.radioStep % 4;
      const chord = chords[bar];

      // Warm synthwave arpeggio note
      const noteFreq = chord[beat] * (beat === 3 ? 2 : 1);
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(noteFreq, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(980, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.radioGain);
      osc.start(now);
      osc.stop(now + 0.44);

      // Soft bass pulse on beat 0 & 2
      if (beat === 0 || beat === 2) {
        const bass = this.ctx.createOscillator();
        bass.type = 'sine';
        bass.frequency.setValueAtTime(chord[0] * 0.5, now);
        const bg = this.ctx.createGain();
        bg.gain.setValueAtTime(0.001, now);
        bg.gain.linearRampToValueAtTime(0.14, now + 0.02);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        bass.connect(bg);
        bg.connect(this.radioGain);
        bass.start(now);
        bass.stop(now + 0.36);
      }

      this.radioStep += 1;
    }, 340);
  }

  public setRadioEnabled(enabled: boolean): void {
    this.init();
    this.radioEnabled = enabled;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateSurfModulation(time: number, shoreProximity: number): void {
    if (!this.ctx || !this.surfFilter || !this.surfGain || this.muted) return;
    const wave = 0.5 + 0.5 * Math.sin(time * 0.85);
    const proximityBoost = 0.45 + 0.9 * Math.max(0, Math.min(1, shoreProximity));
    const targetFreq = (250 + wave * 420) * proximityBoost;
    const targetGain = (0.06 + wave * 0.11) * proximityBoost;

    this.surfFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.15);
    this.surfGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.15);
  }

  public updateEngineSound(active: boolean, kind: VehicleKind, speedRatio: number): void {
    if (!this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineGain) return;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      return;
    }

    const baseFreq = kind === 'bike' ? 70 : kind === 'supercar' ? 62 : kind === 'suv' ? 42 : 48;
    const span = kind === 'bike' ? 115 : kind === 'supercar' ? 125 : 80;
    const freq = baseFreq + Math.min(1.4, Math.abs(speedRatio)) * span;
    this.engineOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.06);
    this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, this.ctx.currentTime, 0.06);
    this.engineGain.gain.setTargetAtTime(0.06 + Math.min(1, Math.abs(speedRatio)) * 0.075, this.ctx.currentTime, 0.08);
  }

  public playHorn(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [370, 466.16].forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.25);
    });
  }

  public playAmbulanceSiren(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const tones = [660, 520, 660, 520];
    tones.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.14;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.085, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.14);
    });
  }

  public playPoliceSiren(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.24].forEach((offset) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(560, t);
      osc.frequency.exponentialRampToValueAtTime(1180, t + 0.11);
      osc.frequency.exponentialRampToValueAtTime(560, t + 0.22);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1900, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  public playCameraShutter(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playFootstep(inWater: boolean, isRunning: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStepTime < (isRunning ? 0.22 : 0.34)) return;
    this.lastStepTime = now;

    const duration = inWater ? 0.14 : 0.07;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, inWater ? 1.5 : 2.5);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = inWater ? 1100 + Math.random() * 400 : 520 + Math.random() * 180;
    filter.Q.value = inWater ? 1.1 : 1.8;

    const gain = this.ctx.createGain();
    gain.gain.value = isRunning ? 0.14 : 0.085;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playChime(kind: 'treasure' | 'phone'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = kind === 'treasure' ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];

    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.06;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public dispose(): void {
    if (this.radioTimer !== null) {
      clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
