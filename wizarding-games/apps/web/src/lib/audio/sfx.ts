"use client";

/**
 * Ambiance sonore du duel, entièrement synthétisée dans le navigateur (Web Audio) :
 * aucun enregistrement, aucune musique existante. Les navigateurs exigent un geste de
 * l'utilisateur avant de jouer du son : l'écran principal affiche un bouton « Activer le son ».
 */

type Listener = () => void;
/** « hall » : Grande Salle (salon, cérémonies, entractes) ; « battle » : pendant une épreuve. */
export type AmbienceKind = "hall" | "battle";
const MUTE_KEY = "wg:muted";

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambience: { kind: AmbienceKind; stop: () => void } | null = null;
  /** Ambiance voulue par l'écran, jouée dès que le son est débloqué. */
  private wanted: AmbienceKind | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private readonly listeners = new Set<Listener>();
  muted = typeof localStorage !== "undefined" && localStorage.getItem(MUTE_KEY) === "1";
  private lastPlay = new Map<string, number>();

  /** Vrai quand le son peut réellement sortir (contexte démarré par un geste). */
  get running(): boolean {
    return this.ctx?.state === "running";
  }

  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  private emit(): void {
    for (const l of this.listeners) l();
  }

  /** À appeler depuis un clic : crée ou réveille le contexte audio. */
  async unlock(): Promise<void> {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.8;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp).connect(this.ctx.destination);
      this.ctx.onstatechange = () => this.emit();
    }
    if (this.ctx.state !== "running") await this.ctx.resume().catch(() => undefined);
    if (this.ctx.state === "running" && this.wanted && !this.ambience) this.setAmbience(this.wanted);
    this.emit();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch {
      // stockage indisponible
    }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 0.8, this.ctx.currentTime, 0.05);
    this.emit();
  }

  /** Ambiance de fond : retenue tant que le son n'est pas débloqué, puis jouée aussitôt. */
  setAmbience(kind: AmbienceKind | null): void {
    this.wanted = kind;
    if (this.ambience && this.ambience.kind !== kind) {
      this.ambience.stop();
      this.ambience = null;
    }
    if (!kind || this.ambience) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    this.ambience = kind === "hall" ? this.hallAmbience(ctx) : this.battleAmbience(ctx);
  }

  /** Grande Salle : accord majeur doux et tintements de fées au hasard (composition originale). */
  private hallAmbience(ctx: AudioContext): { kind: AmbienceKind; stop: () => void } {
    const out = ctx.createGain();
    out.gain.value = 0;
    out.gain.setTargetAtTime(0.13, ctx.currentTime, 1.2);
    out.connect(this.master!);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    filter.connect(out);
    const nodes: AudioScheduledSourceNode[] = [];
    for (const [f, g] of [
      [130.8, 0.5],
      [196, 0.35],
      [246.9, 0.25],
      [329.6, 0.18],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 10;
      const gain = ctx.createGain();
      gain.gain.value = g * 0.3;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.05 + Math.random() * 0.08;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = g * 0.15;
      lfo.connect(lfoGain).connect(gain.gain);
      o.connect(gain).connect(filter);
      o.start();
      lfo.start();
      nodes.push(o, lfo);
    }
    // Tintements : gamme pentatonique, une note toutes les 1,5 à 4 s.
    const notes = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7];
    let timer: ReturnType<typeof setTimeout> | null = null;
    const twinkle = () => {
      if (!this.muted && ctx.state === "running") {
        const t = ctx.currentTime;
        const f = notes[Math.floor(Math.random() * notes.length)]!;
        this.bell(f, t, 0.05, 2.2);
        if (Math.random() < 0.35) this.bell(f * 1.5, t + 0.18, 0.035, 1.8);
      }
      timer = setTimeout(twinkle, 1500 + Math.random() * 2500);
    };
    timer = setTimeout(twinkle, 1200);
    return {
      kind: "hall",
      stop: () => {
        if (timer) clearTimeout(timer);
        out.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
        setTimeout(() => nodes.forEach((n) => n.stop()), 2000);
      },
    };
  }

  /** Épreuves : nappe grave et souffle de vent. */
  private battleAmbience(ctx: AudioContext): { kind: AmbienceKind; stop: () => void } {
    const out = ctx.createGain();
    out.gain.value = 0;
    out.gain.setTargetAtTime(0.16, ctx.currentTime, 1.5);
    out.connect(this.master!);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    filter.connect(out);
    const nodes: AudioScheduledSourceNode[] = [];
    // Accord mineur suspendu, légèrement désaccordé : mystère.
    for (const [f, g] of [
      [55, 0.5],
      [82.4, 0.32],
      [110.3, 0.22],
      [130.8, 0.12],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 12;
      const gain = ctx.createGain();
      gain.gain.value = g * 0.25;
      o.connect(gain).connect(filter);
      o.start();
      nodes.push(o);
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();
    nodes.push(lfo);
    // Vent : bruit filtré qui ondule.
    const wind = ctx.createBufferSource();
    wind.buffer = this.noise(ctx);
    wind.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 400;
    band.Q.value = 0.7;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.18;
    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.13;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 250;
    windLfo.connect(windLfoGain).connect(band.frequency);
    wind.connect(band).connect(windGain).connect(out);
    wind.start();
    windLfo.start();
    nodes.push(wind, windLfo);
    return {
      kind: "battle",
      stop: () => {
        out.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
        setTimeout(() => nodes.forEach((n) => n.stop()), 2000);
      },
    };
  }

  /** Départ d'un sort : sifflement dont la hauteur dépend du sort. */
  cast(spell: string): void {
    const ctx = this.ready("cast", 30);
    if (!ctx) return;
    const t = ctx.currentTime;
    const base = spell === "stupefix" ? 900 : spell === "confringo" ? 220 : 1300;
    const o = ctx.createOscillator();
    o.type = spell === "confringo" ? "sawtooth" : "triangle";
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * (spell === "confringo" ? 0.5 : 2.2), t + 0.25);
    this.envelope(o, t, 0.12, 0.3);
    this.noiseBurst(t, 0.25, spell === "confringo" ? 600 : 3000, 0.12);
  }

  /** Impact sur un sorcier : choc sourd + crépitement. */
  hit(): void {
    const ctx = this.ready("hit", 40);
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.25);
    this.envelope(o, t, 0.5, 0.3);
    this.noiseBurst(t, 0.18, 2500, 0.25);
  }

  /** Bouclier qui arrête un sort : tintement cristallin. */
  block(): void {
    const ctx = this.ready("block", 40);
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const f of [1568, 2349, 3136]) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      this.envelope(o, t, 0.08, 0.7);
    }
  }

  /** Étincelles (sorts qui se croisent, sort contre un mur). */
  sparks(strong = false): void {
    const ctx = this.ready("sparks", 30);
    if (!ctx) return;
    const t = ctx.currentTime;
    for (let i = 0; i < (strong ? 6 : 3); i++) this.noiseBurst(t + i * 0.035, 0.05, 5000 + Math.random() * 3000, strong ? 0.25 : 0.12);
  }

  /** Explosion de Confringo. */
  boom(): void {
    const ctx = this.ready("boom", 60);
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(30, t + 0.8);
    this.envelope(o, t, 0.9, 0.9);
    this.noiseBurst(t, 0.9, 900, 0.55);
  }

  /** Élimination : cloche grave qui descend. */
  ko(): void {
    const ctx = this.ready("ko", 80);
    if (!ctx) return;
    const t = ctx.currentTime;
    [392, 311, 233].forEach((f, i) => this.bell(f, t + i * 0.16, 0.25, 1.4));
  }

  /** Compte à rebours : un tic par seconde, plus aigu au départ. */
  tick(final = false): void {
    const ctx = this.ready(final ? "go" : "tick", 300);
    if (!ctx) return;
    const t = ctx.currentTime;
    if (final) {
      // Gong d'ouverture du duel.
      [130.8, 196, 261.6].forEach((f) => this.bell(f, t, 0.35, 2.6));
      this.noiseBurst(t, 0.6, 1800, 0.2);
    } else this.bell(880, t, 0.22, 0.4);
  }

  /** Annonce du vainqueur : arpège ascendant (composition originale). */
  victory(): void {
    const ctx = this.ready("victory", 1000);
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [261.6, 329.6, 392, 523.3, 659.3, 784, 1046.5];
    notes.forEach((f, i) => this.bell(f, t + i * 0.11, 0.2, 1.6));
    [523.3, 659.3, 784].forEach((f) => this.bell(f, t + 0.9, 0.18, 2.5));
  }

  /** Un sorcier entre dans la Grande Salle : deux notes claires. */
  join(): void {
    const ctx = this.ready("join", 150);
    if (!ctx) return;
    const t = ctx.currentTime;
    this.bell(784, t, 0.12, 0.9);
    this.bell(1174.7, t + 0.1, 0.1, 1.1);
  }

  /** Acclamation : petite gerbe d'étincelles joyeuse. */
  cheer(): void {
    const ctx = this.ready("cheer", 90);
    if (!ctx) return;
    const t = ctx.currentTime;
    this.noiseBurst(t, 0.25, 4000, 0.12);
    this.bell(1046.5 + Math.random() * 400, t, 0.06, 0.6);
  }

  /** Présentation : carillon doux. */
  chime(): void {
    const ctx = this.ready("chime", 120);
    if (!ctx) return;
    const t = ctx.currentTime;
    [659.3, 784, 987.8].forEach((f, i) => this.bell(f, t + i * 0.09, 0.12, 1.2));
  }

  // ---------------------------------------------------------------- interne

  /** Contexte prêt à jouer (et anti-rafale : un même son au plus toutes les `minGapMs`). */
  private ready(key?: string, minGapMs = 0): AudioContext | null {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running" || this.muted) return null;
    if (key) {
      const now = performance.now();
      if (now - (this.lastPlay.get(key) ?? 0) < minGapMs) return null;
      this.lastPlay.set(key, now);
    }
    return ctx;
  }

  private envelope(o: OscillatorNode, t: number, peak: number, dur: number): void {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private bell(f: number, t: number, peak: number, dur: number): void {
    const ctx = this.ctx!;
    for (const [mult, amp] of [
      [1, 1],
      [2.76, 0.35],
      [5.4, 0.12],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f * mult;
      this.envelope(o, t, peak * amp, dur / mult ** 0.3);
    }
  }

  private noise(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuffer) {
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    return this.noiseBuffer;
  }

  private noiseBurst(t: number, dur: number, freq: number, peak: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise(ctx);
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }
}

export const sfx = new Sfx();
