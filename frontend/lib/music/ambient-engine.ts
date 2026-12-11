import type { SoundscapeId } from "@/lib/music/music-types";

/**
 * Pure Web Audio API ambient study soundscape engine.
 * Zero external network dependencies, zero iframes, plays smoothly in background
 * across route changes and tabs with gentle fade-in / fade-out transitions.
 */
export class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeIntervals: number[] = [];
  private currentVolume = 0.6;
  private isMuted = false;
  private playing = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private clearActiveGraph(): void {
    for (const id of this.activeIntervals) {
      window.clearInterval(id);
    }
    this.activeIntervals = [];

    for (const node of this.activeNodes) {
      try {
        if ("stop" in node && typeof (node as OscillatorNode).stop === "function") {
          (node as OscillatorNode).stop();
        }
      } catch {
        // Already stopped
      }
      try {
        node.disconnect();
      } catch {
        // Already disconnected
      }
    }
    this.activeNodes = [];
  }

  private createNoiseBuffer(
    ctx: AudioContext,
    type: "pink" | "brown",
    seconds = 4,
  ): AudioBuffer {
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const out = buffer.getChannelData(ch);
      if (type === "brown") {
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          out[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = out[i];
          out[i] *= 2.4;
        }
      } else {
        let b0 = 0,
          b1 = 0,
          b2 = 0,
          b3 = 0,
          b4 = 0,
          b5 = 0,
          b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
          b6 = white * 0.115926;
        }
      }
    }
    return buffer;
  }

  private buildSoundscape(
    ctx: AudioContext,
    dest: AudioNode,
    id: SoundscapeId,
  ): void {
    const track = <T extends AudioNode>(node: T): T => {
      this.activeNodes.push(node);
      return node;
    };

    if (id === "brown-noise") {
      const src = track(ctx.createBufferSource());
      src.buffer = this.createNoiseBuffer(ctx, "brown", 5);
      src.loop = true;

      const filter = track(ctx.createBiquadFilter());
      filter.type = "lowpass";
      filter.frequency.value = 420;

      const gain = track(ctx.createGain());
      gain.gain.value = 0.55;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start();
      return;
    }

    if (id === "soft-rain") {
      const src = track(ctx.createBufferSource());
      src.buffer = this.createNoiseBuffer(ctx, "pink", 5);
      src.loop = true;

      const bandpass = track(ctx.createBiquadFilter());
      bandpass.type = "bandpass";
      bandpass.frequency.value = 950;
      bandpass.Q.value = 0.55;

      const lowpass = track(ctx.createBiquadFilter());
      lowpass.type = "lowpass";
      lowpass.frequency.value = 2600;

      // Subtle rolling thunder / deep rain bed
      const bed = track(ctx.createBufferSource());
      bed.buffer = this.createNoiseBuffer(ctx, "brown", 5);
      bed.loop = true;
      const bedFilter = track(ctx.createBiquadFilter());
      bedFilter.type = "lowpass";
      bedFilter.frequency.value = 240;
      const bedGain = track(ctx.createGain());
      bedGain.gain.value = 0.25;

      const rainGain = track(ctx.createGain());
      rainGain.gain.value = 0.52;

      src.connect(bandpass);
      bandpass.connect(lowpass);
      lowpass.connect(rainGain);
      rainGain.connect(dest);

      bed.connect(bedFilter);
      bedFilter.connect(bedGain);
      bedGain.connect(dest);

      src.start();
      bed.start();
      return;
    }

    if (id === "deep-focus") {
      // Warm harmonic pad in Dmaj9 (D3, A3, E4, F#4) with slow breathing filter
      const freqs = [146.83, 220.0, 329.63, 369.99];
      const filter = track(ctx.createBiquadFilter());
      filter.type = "lowpass";
      filter.frequency.value = 620;
      filter.Q.value = 0.7;

      const lfo = track(ctx.createOscillator());
      lfo.type = "sine";
      lfo.frequency.value = 0.08;
      const lfoGain = track(ctx.createGain());
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      const mix = track(ctx.createGain());
      mix.gain.value = 0.24;
      filter.connect(mix);
      mix.connect(dest);

      freqs.forEach((f, i) => {
        const osc = track(ctx.createOscillator());
        osc.type = i % 2 === 0 ? "sine" : "triangle";
        osc.frequency.value = f;
        osc.detune.value = (i - 1.5) * 4;
        const g = track(ctx.createGain());
        g.gain.value = i === 0 ? 0.35 : 0.2;
        osc.connect(g);
        g.connect(filter);
        osc.start();
      });
      return;
    }

    if (id === "night-library") {
      // Cozy quiet room noise + ultra-soft warm low-mid shimmer
      const room = track(ctx.createBufferSource());
      room.buffer = this.createNoiseBuffer(ctx, "brown", 5);
      room.loop = true;
      const roomFilter = track(ctx.createBiquadFilter());
      roomFilter.type = "lowpass";
      roomFilter.frequency.value = 260;
      const roomGain = track(ctx.createGain());
      roomGain.gain.value = 0.32;
      room.connect(roomFilter);
      roomFilter.connect(roomGain);
      roomGain.connect(dest);
      room.start();

      const shimmerFreqs = [130.81, 196.0, 293.66]; // C3, G3, D4
      const padFilter = track(ctx.createBiquadFilter());
      padFilter.type = "lowpass";
      padFilter.frequency.value = 480;
      const padGain = track(ctx.createGain());
      padGain.gain.value = 0.14;
      padFilter.connect(padGain);
      padGain.connect(dest);

      shimmerFreqs.forEach((f, i) => {
        const osc = track(ctx.createOscillator());
        osc.type = "sine";
        osc.frequency.value = f;
        osc.detune.value = i * 3 - 3;
        osc.connect(padFilter);
        osc.start();
      });
      return;
    }

    if (id === "lofi-chill") {
      // Soft vinyl warmth + gentle mellow Rhodes-style chord progression
      const vinyl = track(ctx.createBufferSource());
      vinyl.buffer = this.createNoiseBuffer(ctx, "pink", 4);
      vinyl.loop = true;
      const vinylFilter = track(ctx.createBiquadFilter());
      vinylFilter.type = "bandpass";
      vinylFilter.frequency.value = 1400;
      const vinylGain = track(ctx.createGain());
      vinylGain.gain.value = 0.08;
      vinyl.connect(vinylFilter);
      vinylFilter.connect(vinylGain);
      vinylGain.connect(dest);
      vinyl.start();

      const chords = [
        [220.0, 261.63, 329.63, 392.0], // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.66, 349.23], // G6
        [164.81, 196.0, 246.94, 293.66], // Em7
      ];
      let step = 0;

      const playChord = () => {
        if (!this.ctx || !this.playing) return;
        const now = this.ctx.currentTime;
        const notes = chords[step % chords.length];
        step += 1;

        const chordFilter = this.ctx.createBiquadFilter();
        chordFilter.type = "lowpass";
        chordFilter.frequency.value = 900;
        chordFilter.connect(dest);

        notes.forEach((freq, idx) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          osc.type = "triangle";
          osc.frequency.value = freq;
          osc.detune.value = (idx - 1.5) * 5;

          const env = this.ctx.createGain();
          env.gain.setValueAtTime(0.0001, now);
          env.gain.linearRampToValueAtTime(0.075, now + 0.35);
          env.gain.exponentialRampToValueAtTime(0.001, now + 3.6);

          osc.connect(env);
          env.connect(chordFilter);
          osc.start(now);
          osc.stop(now + 3.7);
        });
      };

      playChord();
      const intervalId = window.setInterval(playChord, 3800);
      this.activeIntervals.push(intervalId);
      return;
    }

    if (id === "soft-piano") {
      // Gentle generative felt-piano notes in C major pentatonic
      const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
      const bass = [130.81, 146.83, 164.81, 196.0];
      let tick = 0;

      const playNote = () => {
        if (!this.ctx || !this.playing) return;
        const now = this.ctx.currentTime;
        const freq = scale[(tick * 3 + Math.floor(Math.random() * 2)) % scale.length];

        const filter = this.ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 1100;
        filter.connect(dest);

        const triggerTone = (f: number, peak: number, dur: number) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          osc.type = "sine";
          osc.frequency.value = f;

          const env = this.ctx.createGain();
          env.gain.setValueAtTime(0.0001, now);
          env.gain.linearRampToValueAtTime(peak, now + 0.08);
          env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

          osc.connect(env);
          env.connect(filter);
          osc.start(now);
          osc.stop(now + dur + 0.05);
        };

        triggerTone(freq, 0.14, 3.2);
        if (tick % 3 === 0) {
          triggerTone(bass[(tick / 3) % bass.length], 0.11, 4.2);
        }
        tick += 1;
      };

      playNote();
      const intervalId = window.setInterval(playNote, 1900);
      this.activeIntervals.push(intervalId);
    }
  }

  private applyTargetGain(fadeSeconds = 0.25): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.playing && !this.isMuted ? this.currentVolume : 0;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(target, now + fadeSeconds);
  }

  public async play(id: SoundscapeId): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        // Ignore resume errors in headless environments
      }
    }
    this.clearActiveGraph();
    this.playing = true;
    this.buildSoundscape(ctx, this.masterGain, id);
    this.applyTargetGain(0.4);
  }

  public pause(): void {
    this.playing = false;
    this.applyTargetGain(0.2);
    window.setTimeout(() => {
      if (!this.playing) {
        this.clearActiveGraph();
      }
    }, 240);
  }

  public setVolume(volumePercent: number): void {
    this.currentVolume = Math.max(0, Math.min(1, volumePercent / 100));
    this.applyTargetGain(0.1);
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    this.applyTargetGain(0.1);
  }

  public destroy(): void {
    this.playing = false;
    this.clearActiveGraph();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
