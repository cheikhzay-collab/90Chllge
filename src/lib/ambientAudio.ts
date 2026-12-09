export type AmbientSoundId = 'none' | 'rain' | 'brown' | 'wind' | 'waves';

export interface AmbientSoundOption {
  id: AmbientSoundId;
  label: string;
  description: string;
}

export const AMBIENT_SOUND_OPTIONS: AmbientSoundOption[] = [
  { id: 'none', label: 'بدون صوت', description: 'هدوء تام أثناء الجلسة' },
  { id: 'rain', label: 'مطر هادئ', description: 'زخّات مطر ناعمة للتركيز' },
  { id: 'brown', label: 'ضوضاء بنية', description: 'تردد دافئ لعزل التشتيت' },
  { id: 'wind', label: 'نسيم هادئ', description: 'هواء لطيف يريح الذهن' },
  { id: 'waves', label: 'موج البحر', description: 'مدّ وجزر بطيء ومنتظم' },
];

class OfflineAmbientEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeSources: AudioScheduledSourceNode[] = [];
  private currentSound: AmbientSoundId = 'none';
  private volume = 0.35;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, kind: 'pink' | 'brown', seconds = 4): AudioBuffer {
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      if (kind === 'brown') {
        let last = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.02 * white) / 1.02;
          data[i] = Math.max(-1, Math.min(1, last * 3.2));
        }
      } else {
        // Paul Kellet refined pink noise filter
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          const out = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
          b6 = white * 0.115926;
          data[i] = Math.max(-1, Math.min(1, out));
        }
      }
    }
    return buffer;
  }

  public start(soundId: AmbientSoundId, volumeLevel?: number): void {
    if (typeof volumeLevel === 'number') {
      this.volume = Math.max(0, Math.min(1, volumeLevel));
    }

    if (soundId === 'none') {
      this.stop();
      return;
    }

    if (this.currentSound === soundId && this.masterGain && this.ctx) {
      this.setVolume(this.volume);
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }

    this.stopImmediate();

    const ctx = this.ensureContext();
    if (!ctx) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(
      Math.max(0.001, this.volume * 0.55),
      ctx.currentTime + 0.45
    );
    master.connect(ctx.destination);
    this.masterGain = master;
    this.currentSound = soundId;

    const sources: AudioScheduledSourceNode[] = [];
    const nodes: AudioNode[] = [master];

    if (soundId === 'brown') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'brown', 5);
      src.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 380;

      src.connect(lowpass);
      lowpass.connect(master);
      src.start();
      sources.push(src);
      nodes.push(lowpass);
    } else if (soundId === 'rain') {
      // Layer 1: Steady gentle rain wash
      const wash = ctx.createBufferSource();
      wash.buffer = this.createNoiseBuffer(ctx, 'pink', 5);
      wash.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 950;
      bp.Q.value = 0.65;

      const washGain = ctx.createGain();
      washGain.gain.value = 0.7;

      // Layer 2: Soft low-end roof rumble
      const low = ctx.createBufferSource();
      low.buffer = this.createNoiseBuffer(ctx, 'brown', 5);
      low.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;

      const lowGain = ctx.createGain();
      lowGain.gain.value = 0.45;

      wash.connect(bp);
      bp.connect(washGain);
      washGain.connect(master);

      low.connect(lp);
      lp.connect(lowGain);
      lowGain.connect(master);

      wash.start();
      low.start();
      sources.push(wash, low);
      nodes.push(bp, washGain, lp, lowGain);
    } else if (soundId === 'wind') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'pink', 6);
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 1.6;

      // Gentle slow sweep LFO
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 170;

      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      src.connect(filter);
      filter.connect(master);

      src.start();
      lfo.start();
      sources.push(src, lfo);
      nodes.push(filter, lfoGain);
    } else if (soundId === 'waves') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'pink', 6);
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 520;

      const swellGain = ctx.createGain();
      swellGain.gain.value = 0.55;

      // Slow ocean wave cadence (~0.11 Hz = ~9s per wave)
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.35;

      lfo.connect(lfoDepth);
      lfoDepth.connect(swellGain.gain);

      src.connect(lp);
      lp.connect(swellGain);
      swellGain.connect(master);

      src.start();
      lfo.start();
      sources.push(src, lfo);
      nodes.push(lp, swellGain, lfoDepth);
    }

    this.activeSources = sources;
    this.activeNodes = nodes;
  }

  public setVolume(volumeLevel: number): void {
    this.volume = Math.max(0, Math.min(1, volumeLevel));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        Math.max(0.0001, this.volume * 0.55),
        this.ctx.currentTime,
        0.08
      );
    }
  }

  public stop(): void {
    if (!this.ctx || !this.masterGain) {
      this.stopImmediate();
      return;
    }
    const ctx = this.ctx;
    const oldMaster = this.masterGain;
    const oldSources = [...this.activeSources];
    const oldNodes = [...this.activeNodes];

    this.masterGain = null;
    this.activeSources = [];
    this.activeNodes = [];
    this.currentSound = 'none';

    try {
      oldMaster.gain.cancelScheduledValues(ctx.currentTime);
      oldMaster.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
    } catch {
      // ignore
    }

    window.setTimeout(() => {
      for (const s of oldSources) {
        try {
          s.stop();
        } catch {
          // ignore
        }
      }
      for (const n of oldNodes) {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
    }, 320);
  }

  private stopImmediate(): void {
    for (const s of this.activeSources) {
      try {
        s.stop();
      } catch {
        // ignore
      }
    }
    for (const n of this.activeNodes) {
      try {
        n.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeSources = [];
    this.activeNodes = [];
    this.masterGain = null;
    this.currentSound = 'none';
  }
}

export const ambientAudio = new OfflineAmbientEngine();

export function playTransitionChime(variant: 'focusDone' | 'restDone' | 'quick'): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const notes =
      variant === 'focusDone'
        ? [523.25, 659.25, 783.99] // Bright ascending C-E-G
        : variant === 'restDone'
          ? [659.25, 587.33, 523.25] // Calm descending E-D-C
          : [587.33, 783.99];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const startAt = ctx.currentTime + i * 0.19;
      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.14, startAt + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + 0.7);
    });
  } catch {
    // Autoplay blocked
  }
}
