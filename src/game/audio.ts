import { GameEventType } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;

  private enabled = true;
  private musicVol = 0.45;
  private sfxVol = 0.7;
  private started = false;
  private stepTimer = 0;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
      this.startAmbientDrone();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setSettings(
    enabled: boolean,
    musicVolume: number,
    sfxVolume: number
  ): void {
    this.enabled = enabled;
    this.musicVol = musicVolume;
    this.sfxVol = sfxVolume;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) {
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.enabled ? 1 : 0, now, 0.05);
    this.musicGain.gain.setTargetAtTime(this.musicVol * 0.28, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol * 0.55, now, 0.04);
  }

  private startAmbientDrone(): void {
    if (!this.ctx || !this.musicGain || this.started) return;
    this.started = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    filter.Q.value = 1.4;
    filter.connect(this.musicGain);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.value = 65.41; // C2
    osc1.connect(filter);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = 98.0; // G2
    osc2.connect(filter);

    const osc3 = this.ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.value = 196.0; // G3
    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.25;
    osc3.connect(subGain);
    subGain.connect(filter);

    osc1.start();
    osc2.start();
    osc3.start();
    this.droneOsc1 = osc1;
    this.droneOsc2 = osc2;
    this.droneFilter = filter;
  }

  public setAtmosphereMode(gravityChanged: boolean, timeFrozen: boolean): void {
    if (!this.ctx || !this.droneOsc1 || !this.droneOsc2 || !this.droneFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    const baseFreq = gravityChanged ? 73.42 : 65.41; // D2 vs C2
    const fifthFreq = gravityChanged ? 110.0 : 98.0;
    this.droneOsc1.frequency.setTargetAtTime(baseFreq, now, 0.4);
    this.droneOsc2.frequency.setTargetAtTime(fifthFreq, now, 0.4);
    this.droneFilter.frequency.setTargetAtTime(
      timeFrozen ? 190 : gravityChanged ? 460 : 340,
      now,
      0.3
    );
  }

  public playFootstep(dt: number, speed: number, grounded: boolean): void {
    if (!this.enabled || !grounded || speed < 1.2) {
      this.stepTimer = 0;
      return;
    }
    this.stepTimer += dt * speed;
    if (this.stepTimer > 2.8) {
      this.stepTimer = 0;
      this.tone(
        130 + (Math.random() - 0.5) * 20,
        75,
        0.05,
        'sine',
        0.12
      );
    }
  }

  public playEvent(type: GameEventType): void {
    if (!this.enabled) return;
    if (!this.ctx) return;

    switch (type) {
      case 'jump':
        this.tone(240, 520, 0.14, 'triangle', 0.28);
        break;
      case 'land':
        this.tone(145, 65, 0.1, 'sine', 0.24);
        break;
      case 'gravity_shift':
        this.tone(180, 440, 0.35, 'sawtooth', 0.2);
        this.tone(540, 320, 0.42, 'sine', 0.24);
        break;
      case 'duplicate':
        this.tone(523.25, 523.25, 0.14, 'sine', 0.25);
        setTimeout(() => this.tone(659.25, 659.25, 0.18, 'triangle', 0.24), 70);
        break;
      case 'vanish':
        this.tone(440, 140, 0.28, 'sawtooth', 0.25);
        break;
      case 'shadow_shift':
        this.tone(220, 330, 0.26, 'triangle', 0.24);
        break;
      case 'time_toggle':
        this.tone(680, 340, 0.28, 'sine', 0.24);
        break;
      case 'world_rotate':
        this.tone(110, 220, 0.45, 'triangle', 0.28);
        setTimeout(() => this.tone(330, 440, 0.3, 'sine', 0.22), 110);
        break;
      case 'plate_press':
        this.tone(392, 587.33, 0.2, 'triangle', 0.26);
        break;
      case 'rule_break':
        this.tone(196, 185, 0.38, 'sawtooth', 0.26);
        setTimeout(() => this.tone(587, 311, 0.35, 'square', 0.15), 90);
        break;
      case 'death':
        this.tone(240, 62, 0.38, 'sawtooth', 0.3);
        break;
      case 'victory': {
        const chord = [261.63, 329.63, 392.0, 523.25, 587.33];
        chord.forEach((f, idx) => {
          setTimeout(() => this.tone(f, f * 1.01, 0.48, 'triangle', 0.22), idx * 75);
        });
        break;
      }
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    wave: OscillatorType,
    volume: number
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, freqEnd),
      now + duration
    );

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
}
