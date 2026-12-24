/**
 * QuietFlow Web Audio API Synthesizer
 * - Zero external audio files
 * - Soft wooden fish (木鱼), water droplet (水滴), gentle chime & breathing cue
 * - Continuous Brown / Pink / Low-frequency Ambient noise shield with smooth gain ramping
 */

export type NoiseChannel = 'brown' | 'pink' | 'ambient';

interface NoiseNodeBundle {
  source: AudioBufferSourceNode;
  gain: GainNode;
  filter: BiquadFilterNode;
}

class QuietAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private noiseNodes: Partial<Record<NoiseChannel, NoiseNodeBundle>> = {};
  private noiseVolumes: Record<NoiseChannel, number> = {
    brown: 0,
    pink: 0,
    ambient: 0,
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    (['brown', 'pink', 'ambient'] as NoiseChannel[]).forEach((ch) => {
      const node = this.noiseNodes[ch];
      if (node) {
        const target = muted ? 0 : this.scaledNoiseGain(ch, this.noiseVolumes[ch]);
        node.gain.gain.cancelScheduledValues(now);
        node.gain.gain.setTargetAtTime(target, now, 0.12);
      }
    });
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /** Soft wooden fish (木鱼) tactile tap for numbers / clicks */
  public playWoodTap(pitchScale = 1): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    const baseFreq = 390 * pitchScale;
    osc.frequency.setValueAtTime(baseFreq * 1.18, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.045);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(baseFreq * 2.1, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.02, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.16);
    overtone.stop(now + 0.08);
  }

  /** Gentle water droplet (水滴) for positive confirmation / matches */
  public playWaterDrop(high = false): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    const startF = high ? 540 : 440;
    const endF = high ? 820 : 640;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + 0.11);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /** Ultra-soft low muted nudge (never harsh or alarming) for gentle misclick/conflict */
  public playSoftNudge(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(215, now);
    osc.frequency.exponentialRampToValueAtTime(175, now + 0.14);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  /** Warm meditative completion chord (e.g. game finish, 5-min flow threshold, breath cycle) */
  public playCalmChime(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freqs = [329.63, 440, 523.25]; // E4, A4, C5 soft open voicing
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.07;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.045, start + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.4);
    });
  }

  /** Gentle breath phase cue */
  public playBreathCue(phase: 'inhale1' | 'inhale2' | 'exhale'): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';

    if (phase === 'inhale1') {
      osc.frequency.setValueAtTime(261.63, now);
      osc.frequency.linearRampToValueAtTime(329.63, now + 0.35);
    } else if (phase === 'inhale2') {
      osc.frequency.setValueAtTime(329.63, now);
      osc.frequency.linearRampToValueAtTime(392.0, now + 0.25);
    } else {
      osc.frequency.setValueAtTime(349.23, now);
      osc.frequency.linearRampToValueAtTime(220.0, now + 0.55);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.7);
  }

  private scaledNoiseGain(channel: NoiseChannel, level: number): number {
    const clamped = Math.max(0, Math.min(1, level));
    // Perceptual curve + gentle ceiling for HSP comfort
    const curved = clamped * clamped;
    if (channel === 'brown') return curved * 0.42;
    if (channel === 'pink') return curved * 0.22;
    return curved * 0.16;
  }

  private createNoiseBuffer(ctx: AudioContext, channel: NoiseChannel): AudioBuffer {
    const seconds = 6;
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      if (channel === 'brown') {
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 3.2;
        }
      } else if (channel === 'pink') {
        // Paul Kellet's pink noise algorithm
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
          b6 = white * 0.115926;
        }
      } else {
        // Soft low-frequency ambient cushion
        for (let i = 0; i < length; i++) {
          data[i] = (Math.random() * 2 - 1) * 0.55;
        }
      }

      // Crossfade last 0.15s with start for seamless loop without clicks
      const fadeSamples = Math.floor(sampleRate * 0.15);
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        const endIdx = length - fadeSamples + i;
        data[endIdx] = data[endIdx] * (1 - t) + data[i] * t;
      }
    }
    return buffer;
  }

  private ensureNoiseChannel(channel: NoiseChannel): NoiseNodeBundle | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (this.noiseNodes[channel]) return this.noiseNodes[channel]!;

    const buffer = this.createNoiseBuffer(ctx, channel);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    if (channel === 'brown') {
      filter.type = 'lowpass';
      filter.frequency.value = 340;
    } else if (channel === 'pink') {
      filter.type = 'lowpass';
      filter.frequency.value = 1150;
    } else {
      filter.type = 'bandpass';
      filter.frequency.value = 360;
      filter.Q.value = 0.65;
    }

    const gain = ctx.createGain();
    gain.gain.value = 0;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    const bundle: NoiseNodeBundle = { source, gain, filter };
    this.noiseNodes[channel] = bundle;
    return bundle;
  }

  public setNoiseVolume(channel: NoiseChannel, volume: number): void {
    this.noiseVolumes[channel] = Math.max(0, Math.min(1, volume));
    if (volume > 0) {
      const node = this.ensureNoiseChannel(channel);
      if (!node || !this.ctx) return;
      const now = this.ctx.currentTime;
      const target = this.muted ? 0 : this.scaledNoiseGain(channel, volume);
      node.gain.gain.cancelScheduledValues(now);
      node.gain.gain.setTargetAtTime(target, now, 0.15);
    } else {
      const node = this.noiseNodes[channel];
      if (!node || !this.ctx) return;
      const now = this.ctx.currentTime;
      node.gain.gain.cancelScheduledValues(now);
      node.gain.gain.setTargetAtTime(0, now, 0.15);
    }
  }

  public getNoiseVolumes(): Record<NoiseChannel, number> {
    return { ...this.noiseVolumes };
  }

  public stopAllNoise(): void {
    (['brown', 'pink', 'ambient'] as NoiseChannel[]).forEach((ch) => {
      this.setNoiseVolume(ch, 0);
    });
  }
}

export const audioEngine = new QuietAudioEngine();
