"use client";

/** Tiny Web Audio synth — zero audio files. Muted until the user opts in. */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  enabled = false;

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (on) {
      this.ensure();
      this.blip(880, 0.06, "sine", 0.15);
    }
  }

  private blip(freq: number, dur: number, type: OscillatorType, gain: number, when = 0, slideTo?: number) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Crisp clock tick; pitch rises in the final 5 seconds. */
  tick(urgent: boolean) {
    if (!this.enabled) return;
    this.blip(urgent ? 1760 : 1180, 0.035, "square", urgent ? 0.12 : 0.07);
  }

  /** Celebratory synth arpeggio. */
  chime(mega = false) {
    if (!this.enabled) return;
    const notes = mega ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.blip(f, 0.45, "triangle", 0.18, i * 0.075);
      this.blip(f * 2, 0.25, "sine", 0.05, i * 0.075);
    });
  }

  /** Low bass thud + noise crack. */
  thud() {
    if (!this.enabled) return;
    this.blip(140, 0.5, "sine", 0.6, 0, 38);
    this.blip(70, 0.35, "triangle", 0.35, 0.01, 30);
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const len = Math.floor(ctx.sampleRate * 0.12);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    g.gain.value = 0.25;
    src.buffer = buf;
    src.connect(g).connect(this.master);
    src.start();
  }

  pop() {
    if (!this.enabled) return;
    this.blip(600 + Math.random() * 300, 0.07, "sine", 0.06, 0, 1200);
  }
}

export const sound = new SoundEngine();
