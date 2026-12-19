/**
 * Procedural WebAudio synthesizer (zero external audio files, zero 404s).
 * Routes ambient drone + UI blips + transition whooshes through one master gain.
 */
class ClinicAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private started = false;
  private enabled = false;

  private ensure() {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setEnabled(on: boolean) {
    this.enabled = on;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;

    if (on && !this.started) {
      this.started = true;
      this.startAmbient(ctx);
    }

    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(on ? 0.24 : 0, now, 0.14);
  }

  private startAmbient(ctx: AudioContext) {
    if (!this.master) return;
    const g = ctx.createGain();
    g.gain.value = 0.08;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 260;

    const freqs = [55, 82.41, 110.2];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = f === 55 ? "sine" : "triangle";
      osc.frequency.value = f;
      osc.connect(filter);
      osc.start();
    }

    filter.connect(g);
    g.connect(this.master);
    this.ambientGain = g;
  }

  public duck(isLightSection: boolean) {
    if (!this.ctx || !this.ambientGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    this.ambientGain.gain.setTargetAtTime(isLightSection ? 0.035 : 0.08, now, 0.25);
  }

  public blip(freq = 540, duration = 0.06) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.28, now + duration);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public whoosh() {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.28);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.24);
    filter.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.27);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
  }
}

export const audio = new ClinicAudio();
