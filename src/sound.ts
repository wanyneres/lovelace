// Sons ambientes gerados na hora com WebAudio (sem arquivos de áudio, funciona offline).
import { useSyncExternalStore } from "react";
import type { SoundKind } from "./types";

export const SOUNDS: { kind: SoundKind; label: string; emoji: string }[] = [
  { kind: "chuva", label: "Chuva", emoji: "🌧" },
  { kind: "ondas", label: "Ondas", emoji: "🌊" },
  { kind: "vento", label: "Vento", emoji: "🍃" },
  { kind: "marrom", label: "Ruído marrom", emoji: "🟤" },
  { kind: "branco", label: "Ruído branco", emoji: "⚪" },
];

/** Preenche `out` com ruído branco ou marrom (integral do branco, grave e suave), sempre em [-1, 1]. */
export function fillNoise(type: "white" | "brown", out: Float32Array, rand: () => number = Math.random) {
  let last = 0;
  for (let i = 0; i < out.length; i++) {
    const w = rand() * 2 - 1;
    if (type === "white") out[i] = w;
    else {
      last = (last + 0.02 * w) / 1.02; // filtro passa-baixa de 1ª ordem sobre o ruído branco
      out[i] = last * 3.5; // compensa a perda de ganho
    }
  }
  if (type === "brown") for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, out[i]));
}

// ---------- estado tocando/parado (para a interface) ----------
type Snap = { playing: boolean; kind: SoundKind | null; volume: number };
let snap: Snap = { playing: false, kind: null, volume: 0.4 };
const subs = new Set<() => void>();
const publish = (s: Partial<Snap>) => ((snap = { ...snap, ...s }), subs.forEach((f) => f()));
export const useAmbient = () =>
  useSyncExternalStore(
    (cb) => (subs.add(cb), () => subs.delete(cb)),
    () => snap,
  );

// ---------- motor de áudio ----------
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let stopCurrent: (() => void) | null = null;

function noiseSource(c: AudioContext, type: "white" | "brown") {
  const buf = c.createBuffer(1, c.sampleRate * 5, c.sampleRate);
  fillNoise(type, buf.getChannelData(0));
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  return src;
}

function build(c: AudioContext, kind: SoundKind, out: AudioNode) {
  const nodes: AudioScheduledSourceNode[] = [];
  const filter = (type: BiquadFilterType, f: number, q = 0.7) => {
    const b = c.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const lfo = (hz: number, depth: number, target: AudioParam) => {
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.value = hz;
    g.gain.value = depth;
    o.connect(g).connect(target);
    o.start();
    nodes.push(o);
  };
  const gain = (v: number) => {
    const g = c.createGain();
    g.gain.value = v;
    return g;
  };
  if (kind === "chuva") {
    const s = noiseSource(c, "white"); nodes.push(s);
    s.connect(filter("highpass", 700)).connect(filter("lowpass", 7500)).connect(gain(0.7)).connect(out);
  } else if (kind === "ondas") {
    const s = noiseSource(c, "brown"); nodes.push(s);
    const swell = gain(0.55);
    lfo(0.11, 0.4, swell.gain);
    s.connect(filter("lowpass", 900)).connect(swell).connect(out);
  } else if (kind === "vento") {
    const s = noiseSource(c, "white"); nodes.push(s);
    const band = filter("bandpass", 500, 0.8);
    lfo(0.07, 280, band.frequency);
    s.connect(band).connect(gain(1.4)).connect(out);
  } else if (kind === "marrom") {
    const s = noiseSource(c, "brown"); nodes.push(s);
    s.connect(gain(0.8)).connect(out);
  } else {
    const s = noiseSource(c, "white"); nodes.push(s);
    s.connect(gain(0.3)).connect(out);
  }
  nodes.forEach((n) => n instanceof AudioBufferSourceNode && n.start());
  return () => nodes.forEach((n) => { try { n.stop(); } catch { /* já parado */ } });
}

/** Começa a tocar `kind` (troca o som atual, se houver). Precisa ser chamada por um clique do usuário. */
export async function playAmbient(kind: SoundKind, volume: number) {
  ctx ??= new AudioContext();
  if (!master) (master = ctx.createGain()).connect(ctx.destination);
  await ctx.resume();
  stopCurrent?.();
  master.gain.value = Math.max(0, Math.min(1, volume)) * 0.6;
  stopCurrent = build(ctx, kind, master);
  publish({ playing: true, kind, volume });
}

export function setAmbientVolume(volume: number) {
  if (master && ctx) master.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)) * 0.6, ctx.currentTime, 0.05);
  publish({ volume });
}

export function stopAmbient() {
  stopCurrent?.();
  stopCurrent = null;
  publish({ playing: false });
}
