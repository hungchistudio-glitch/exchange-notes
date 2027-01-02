/* =========================================================
   The interface's sounds (Chi, 2026-11-14: 更科幻風格, 介面音效)

   A handful, synthesised with Web Audio so there is nothing to download, and
   all of them quiet and short, as a ship's console is:

   - tap: a short tick for a button, a link, a tab.
   - warp: a rising sweep of filtered noise, as a Cosmic page jumps in
     (lib/motion/warpArrival.ts).
   - page: a softer, lower swish for a Standard page.
   - reward: two notes up, when cookies land (ENERGY_LANDED_EVENT).
   - scan and lock: the hum of Yumi's iris scan on the way into sign-in,
     and its click as it locks (components/landing/loginTransition.ts).
   - radio, gust and thud: the news page's arrival (Chi, 2026-11-28: 打開
     這頁時應該要有真實打開舊式收音台找訊號的雜音). A shortwave set
     searching while the news loads (static that fades in and out, the dial
     turning, carriers whistling past, a distant station's morse, crackle),
     a clear tone when it locks on, the wind of letters, and a soft thud
     each time Yumi lands (components/discover/NewsWind.tsx).

   On by default in Yumi Cosmic, off in Standard (Chi chose), and either
   can be switched in Settings, for this device. The games keep their own
   sounds and switch (lib/hangyumi/sounds.ts), so nothing here plays on
   their screens.

   The audio context is made inside a tap, the only place iOS lets it
   start, and the session is ambient: it mixes with music and keeps to
   the iPhone's silent switch.
   ========================================================= */

import type { InterfaceMode } from "@/lib/appPreferences";
import { preferAudioSession } from "@/lib/audio/session";
import type { EggVoice } from "@/lib/shop/companionCollection";
import type { CompanionCall, PetCall } from "@/lib/shop/petVoices";
import type { PieceSound } from "@/lib/yumi3d/livingPieces";

export const INTERFACE_SOUNDS_KEY = "interface-sounds";
/** Fired when the switch moves, so every reader of it hears at once. */
export const INTERFACE_SOUNDS_EVENT = "interface-sounds-change";

/** The screens that play their own sounds. */
const OWN_SOUNDS = /^\/(hangyumi|wordvault|starweaver)(\/|$)/;

export function interfaceSoundsChoice(): "on" | "off" | null {
  try {
    const stored = window.localStorage.getItem(INTERFACE_SOUNDS_KEY);
    return stored === "on" || stored === "off" ? stored : null;
  } catch {
    return null;
  }
}

/** On unless switched off; with no choice made, on only in Cosmic. */
export function interfaceSoundsOn(mode: InterfaceMode | string | undefined): boolean {
  const choice = interfaceSoundsChoice();
  if (choice) return choice === "on";
  return mode === "yumi-cosmic";
}

export function setInterfaceSounds(on: boolean) {
  try {
    window.localStorage.setItem(INTERFACE_SOUNDS_KEY, on ? "on" : "off");
  } catch {
    // Private mode: the choice lasts the page.
  }
  window.dispatchEvent(new Event(INTERFACE_SOUNDS_EVENT));
}

function currentMode() {
  return typeof document === "undefined" ? undefined : document.documentElement.dataset.interfaceMode;
}

function allowedHere() {
  return typeof window !== "undefined"
    && !OWN_SOUNDS.test(window.location.pathname)
    && interfaceSoundsOn(currentMode());
}

let context: AudioContext | null = null;
let noise: AudioBuffer | null = null;

/** Call inside a tap: makes or wakes the context. Off, it touches no audio. */
export function unlockInterfaceSounds() {
  if (allowedHere()) wakeAudio();
}

/** Whether the context has been made: from then on, waking it costs nothing. */
export const interfaceSoundsMade = () => context !== null;

/**
 * A pet will be heard soon (its evolution says its new name in its own
 * voice, `petCall`): call inside the tap that asked for it. A phone lets a
 * context start only in a tap, and making one took a third of a second at a
 * phone's speed, which used to fall on the moment the name was said
 * (2026-12-19). Asked for by name, so whether or not interface sounds are on.
 */
export function wakeForPetVoice() {
  wakeAudio();
}

function wakeAudio() {
  // Ambient keeps to the silent switch; never while a microphone is open,
  // where it would leave no input (lib/audio/session.ts).
  preferAudioSession("ambient");
  const Constructor = window.AudioContext
    ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Constructor) return;
  try {
    context ??= new Constructor();
    if (context.state === "suspended") void context.resume();
  } catch {
    context = null;
  }
}

/**
 * Wakes the audio without a tap, but only where the browser says it may
 * (navigator.getAutoplayPolicy, so far Firefox's). The opening plays before
 * anyone has touched the page, and an iPhone allows no sound then: there it
 * stays silent rather than asking and leaving a warning in the console.
 */
export function wakeInterfaceSoundsIfAllowed() {
  const policy = (navigator as Navigator & { getAutoplayPolicy?: (type: string) => string }).getAutoplayPolicy;
  try {
    if (typeof policy === "function" && policy.call(navigator, "audiocontext") === "allowed") unlockInterfaceSounds();
  } catch {
    // An unknown policy is a no.
  }
}

/* A score written down rather than played: a little one's call, read for
   its mouth (petCallNotes). Set only while one is being read. */
let writing: Array<{ at: number; length: number; volume: number; pitch: number }> | null = null;

function tone(frequency: number, at: number, length: number, volume: number, type: OscillatorType = "sine", glideTo?: number) {
  if (writing) { writing.push({ at, length, volume, pitch: frequency }); return; }
  if (!context) return;
  const start = context.currentTime + at;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (glideTo) oscillator.frequency.exponentialRampToValueAtTime(glideTo, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + length + 0.02);
}

/** Half a second of white noise, made once, looped where more is needed. */
function noiseBuffer(audio: AudioContext) {
  if (!noise) {
    noise = audio.createBuffer(1, Math.round(audio.sampleRate * 0.6), audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** Filtered noise whose band sweeps from `from` to `to` Hz. */
function sweep(from: number, to: number, length: number, volume: number, at = 0) {
  // Noise has no pitch: a breath.
  if (writing) { writing.push({ at, length, volume, pitch: -1 }); return; }
  if (!context) return;
  noiseBuffer(context);
  const start = context.currentTime + at;
  const source = context.createBufferSource();
  source.buffer = noise;
  const band = context.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 6;
  band.frequency.setValueAtTime(from, start);
  band.frequency.exponentialRampToValueAtTime(to, start + length);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + length * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(band).connect(gain).connect(context.destination);
  source.start(start);
  source.stop(start + length + 0.02);
}

function play(score: () => void) {
  if (!context || context.state !== "running" || !allowedHere()) return;
  try {
    score();
  } catch {
    // A sound is never worth an error.
  }
}

/*
 * A gust (the news page's arrival, components/discover/NewsWind.tsx): wind
 * through a low band that swells as the front passes and falls away, with
 * a thin whistle over it. Looped noise, so it lasts as long as the gust.
 */
function gust(length: number, volume: number) {
  if (!context) return;
  noiseBuffer(context);
  const start = context.currentTime;
  const end = start + length;
  const body = context.createBufferSource();
  body.buffer = noise;
  body.loop = true;
  const low = context.createBiquadFilter();
  low.type = "bandpass";
  low.Q.value = 0.7;
  low.frequency.setValueAtTime(240, start);
  low.frequency.exponentialRampToValueAtTime(820, start + length * 0.3);
  low.frequency.exponentialRampToValueAtTime(320, end);
  const lowGain = context.createGain();
  lowGain.gain.setValueAtTime(0.0001, start);
  lowGain.gain.exponentialRampToValueAtTime(volume, start + length * 0.22);
  lowGain.gain.setValueAtTime(volume * 0.8, start + length * 0.55);
  lowGain.gain.exponentialRampToValueAtTime(0.0001, end);
  body.connect(low).connect(lowGain).connect(context.destination);
  const whistle = context.createBiquadFilter();
  whistle.type = "bandpass";
  whistle.Q.value = 11;
  whistle.frequency.setValueAtTime(1500, start);
  whistle.frequency.linearRampToValueAtTime(2300, start + length * 0.35);
  whistle.frequency.linearRampToValueAtTime(1200, end);
  const whistleGain = context.createGain();
  whistleGain.gain.setValueAtTime(0.0001, start);
  whistleGain.gain.exponentialRampToValueAtTime(volume * 0.28, start + length * 0.3);
  whistleGain.gain.exponentialRampToValueAtTime(0.0001, end);
  body.connect(whistle).connect(whistleGain).connect(context.destination);
  body.start(start);
  body.stop(end + 0.05);
}

/*
 * Word Yumi's cyclone (Chi, 2026-11-29: 旋風聚合, 有聲音): wind wound round
 * the stage, its band rising as the funnel tightens and quickens, and a
 * whistle that climbs with it, then everything let go as she forms.
 */
function whirl(length: number, volume: number) {
  if (!context) return;
  noiseBuffer(context);
  const start = context.currentTime;
  const end = start + length;
  const body = context.createBufferSource();
  body.buffer = noise;
  body.loop = true;
  const band = context.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 1.4;
  band.frequency.setValueAtTime(260, start);
  band.frequency.exponentialRampToValueAtTime(1500, start + length * 0.75);
  band.frequency.exponentialRampToValueAtTime(600, end);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + length * 0.3);
  gain.gain.setValueAtTime(volume, start + length * 0.7);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  body.connect(band).connect(gain).connect(context.destination);
  const whistle = context.createBiquadFilter();
  whistle.type = "bandpass";
  whistle.Q.value = 14;
  whistle.frequency.setValueAtTime(900, start);
  whistle.frequency.exponentialRampToValueAtTime(2900, start + length * 0.8);
  const whistleGain = context.createGain();
  whistleGain.gain.setValueAtTime(0.0001, start);
  whistleGain.gain.exponentialRampToValueAtTime(volume * 0.22, start + length * 0.6);
  whistleGain.gain.exponentialRampToValueAtTime(0.0001, end);
  body.connect(whistle).connect(whistleGain).connect(context.destination);
  body.start(start);
  body.stop(end + 0.05);
}

/** A radio search, ended by finding the signal or by being stopped. */
export type RadioSearch = {
  /** Found: the static falls away under a clear tone. */
  lock: () => void;
  /** Gone (the page shown, the tab hidden): quiet at once. */
  stop: () => void;
};

const SILENT: RadioSearch = { lock() {}, stop() {} };

/* Morse from a distant station, over and over: CQ DE YUMI. */
const CALL = "-.-. --.-   -.. .   -.-- ..- -- ..";

/*
 * A shortwave set looking for a station. Everything is written ahead on the
 * audio clock, a few seconds of it (the longest a load is given), so no
 * timer has to keep it going and a stalled page cannot leave it stuck:
 *
 * - static: noise through a band that moves as the dial turns, swelling
 *   and fading on two slow, unrelated beats, as a far signal does;
 * - carriers whistling past: a tone that falls to nothing and rises again
 *   as the dial crosses a station;
 * - morse from far away, swimming in and out with the fading;
 * - crackle: short clicks at random.
 *
 * `brief` is the short arrival's: half a second of tuning, then quiet.
 */
function radio(brief: boolean): RadioSearch {
  if (!context) return SILENT;
  const audio = context;
  const buffer = noiseBuffer(audio);
  const t0 = audio.currentTime;
  const horizon = brief ? 0.9 : 13.5;
  const random = Math.random;
  const sources: AudioScheduledSourceNode[] = [];
  const begin = <T extends AudioScheduledSourceNode>(source: T) => {
    sources.push(source);
    source.start(t0);
    return source;
  };

  /* Everything through one fader, which also lets a search that never
     finds anything die away by itself. */
  const out = audio.createGain();
  out.gain.setValueAtTime(0.0001, t0);
  out.gain.exponentialRampToValueAtTime(1, t0 + 0.08);
  out.gain.setValueAtTime(1, t0 + horizon - (brief ? 0.35 : 2.5));
  out.gain.exponentialRampToValueAtTime(0.0001, t0 + horizon);
  out.connect(audio.destination);

  /* A far signal's fading (QSB): two slow beats that never line up. */
  const fading = (base: number, depth: number, rate: number) => {
    const gain = audio.createGain();
    gain.gain.value = base;
    for (const [hz, share] of [[rate, 0.6], [rate * 0.377, 0.4]] as const) {
      const lfo = begin(audio.createOscillator());
      lfo.frequency.value = hz;
      const amount = audio.createGain();
      amount.gain.value = depth * share;
      lfo.connect(amount).connect(gain.gain);
    }
    return gain;
  };

  // The static, through a band the dial moves.
  const hiss = audio.createBufferSource();
  hiss.buffer = buffer;
  hiss.loop = true;
  begin(hiss);
  const high = audio.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 260;
  const band = audio.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.85;
  band.frequency.setValueAtTime(1500, t0);
  for (let t = t0 + 0.12; t < t0 + horizon; t += 0.16 + random() * 0.3) {
    band.frequency.setTargetAtTime(650 + random() * 2700, t, 0.07);
  }
  hiss.connect(high).connect(band).connect(fading(0.026, 0.02, 0.62)).connect(out);

  // Carriers whistling past as the dial crosses them.
  const carrier = begin(audio.createOscillator());
  const carrierGain = audio.createGain();
  carrierGain.gain.setValueAtTime(0.0001, t0);
  carrier.frequency.setValueAtTime(1800, t0);
  for (let t = t0 + (brief ? 0.1 : 0.35); t < t0 + horizon - 0.3; ) {
    const length = brief ? 0.45 : 0.35 + random() * 0.45;
    const from = 1300 + random() * 1500;
    carrier.frequency.setValueAtTime(from, t);
    carrier.frequency.exponentialRampToValueAtTime(70 + random() * 110, t + length * 0.55);
    carrier.frequency.exponentialRampToValueAtTime(from * 0.65, t + length);
    carrierGain.gain.setValueAtTime(0.0001, t);
    carrierGain.gain.exponentialRampToValueAtTime(0.0085, t + length * 0.25);
    carrierGain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    t += length + 0.6 + random() * 1.5;
  }
  carrier.connect(carrierGain).connect(out);

  // A distant station's morse, swimming with the fading.
  if (!brief) {
    const key = begin(audio.createOscillator());
    key.frequency.value = 610 + random() * 90;
    const keyed = audio.createGain();
    keyed.gain.setValueAtTime(0, t0);
    const unit = 0.06;
    for (let at = t0 + 0.7 + random() * 0.5; at < t0 + horizon - 1; at += 0.9 + random() * 1.4) {
      for (const mark of CALL) {
        if (mark === " ") { at += unit * 2; continue; }
        const on = mark === "." ? unit : unit * 3;
        keyed.gain.setTargetAtTime(0.0065, at, 0.004);
        keyed.gain.setTargetAtTime(0, at + on, 0.004);
        at += on + unit;
      }
    }
    key.connect(keyed).connect(fading(0.6, 0.55, 0.41)).connect(out);
  }

  // Crackle: a few milliseconds of noise at a time.
  const click = audio.createBuffer(1, Math.round(audio.sampleRate * 0.008), audio.sampleRate);
  const clickData = click.getChannelData(0);
  for (let i = 0; i < clickData.length; i += 1) clickData[i] = (random() * 2 - 1) * (1 - i / clickData.length) ** 2;
  for (let at = t0 + random() * 0.2; at < t0 + horizon; at += 0.05 + random() * (brief ? 0.12 : 0.32)) {
    const crack = audio.createBufferSource();
    crack.buffer = click;
    const level = audio.createGain();
    level.gain.value = 0.012 + random() * 0.04;
    crack.connect(level).connect(out);
    crack.start(at);
    sources.push(crack);
  }

  let closed = false;
  const close = (seconds: number) => {
    if (closed) return false;
    closed = true;
    const now = audio.currentTime;
    const gain = out.gain as AudioParam & { cancelAndHoldAtTime?: (time: number) => AudioParam };
    if (typeof gain.cancelAndHoldAtTime === "function") gain.cancelAndHoldAtTime(now);
    else {
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(Math.max(0.0001, gain.value), now);
    }
    gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    for (const source of sources) {
      try { source.stop(now + seconds + 0.05); } catch { /* Already stopped. */ }
    }
    return true;
  };
  return {
    lock() {
      if (!close(0.32) || brief) return;
      // A carrier drawn into tune, then the station's two clear pips.
      tone(1240, 0, 0.24, 0.01, "sine", 1000);
      tone(1000, 0.2, 0.09, 0.03);
      tone(1500, 0.33, 0.3, 0.024);
    },
    stop() {
      close(0.12);
    },
  };
}

/* Yumi landing: a low thump that falls in pitch, and the tap of her shell. */
function thud(volume: number) {
  if (!context) return;
  tone(118, 0, 0.2, volume, "sine", 46);
  const start = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context);
  const low = context.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 900;
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume * 0.5, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.04);
  source.connect(low).connect(gain).connect(context.destination);
  source.start(start);
  source.stop(start + 0.06);
}

/* A stone set down hard (a stone element's evolution, EvolutionStage):
   a low knock falling in pitch, and the grit under it. */
function stone(volume: number) {
  if (!context) return;
  tone(96, 0, 0.17, volume, "sine", 44);
  const start = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context);
  const band = context.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1100;
  band.Q.value = 1.1;
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume * 0.55, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.07);
  source.connect(band).connect(gain).connect(context.destination);
  source.start(start);
  source.stop(start + 0.09);
}

/* The boulder: the floor itself answers, a rumble under a deep knock. */
function quake(volume: number) {
  if (!context) return;
  tone(64, 0, 0.42, volume, "sine", 30);
  const start = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context);
  source.loop = true;
  const low = context.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 180;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume * 0.9, start + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);
  source.connect(low).connect(gain).connect(context.destination);
  source.start(start);
  source.stop(start + 0.65);
}

/*
 * A page of the library's book going over (Chi, 2026-11-29: 翻頁聲): a
 * paper flick, a bright band of noise falling fast, and under it the faint
 * thump of the page settling. `volume` follows how fast it was turned.
 */
function leaf(volume: number) {
  if (!context) return;
  noiseBuffer(context);
  const start = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = noise;
  const high = context.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 1400;
  const band = context.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.9;
  band.frequency.setValueAtTime(5400, start);
  band.frequency.exponentialRampToValueAtTime(2200, start + 0.09);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.007);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
  source.connect(high).connect(band).connect(gain).connect(context.destination);
  source.start(start, Math.random() * 0.4);
  source.stop(start + 0.14);
  tone(150, 0.035, 0.06, volume * 0.35, "sine", 90);
}

/* The pieces' sounds: a few tones or a breath of noise each. */
const PIECE_SOUNDS: Record<Exclude<PieceSound, "egg">, () => void> = {
  chime: () => { tone(1760, 0, 0.55, 0.018); tone(2637, 0.01, 0.42, 0.01); tone(3520, 0.07, 0.36, 0.007); },
  bell: () => { tone(988, 0, 0.9, 0.022); tone(1976 * 1.19, 0, 0.5, 0.008); tone(2960, 0.01, 0.3, 0.006); },
  clink: () => { tone(2400, 0, 0.09, 0.018, "triangle"); tone(3150, 0.045, 0.08, 0.012, "triangle"); },
  glass: () => { tone(3300, 0, 0.26, 0.012); tone(4950, 0.012, 0.2, 0.006); },
  bubble: () => { tone(360, 0, 0.12, 0.028, "sine", 880); tone(520, 0.09, 0.1, 0.018, "sine", 1240); },
  pop: () => tone(620, 0, 0.07, 0.028, "sine", 1500),
  crunch: () => { sweep(1400, 3200, 0.1, 0.03); sweep(900, 2600, 0.14, 0.018); },
  rustle: () => sweep(2400, 6200, 0.28, 0.018),
  paper: () => sweep(1700, 3800, 0.16, 0.02),
  felt: () => tone(150, 0, 0.12, 0.04, "sine", 95),
  wood: () => { tone(540, 0, 0.07, 0.034, "triangle", 430); tone(810, 0.005, 0.05, 0.012, "triangle"); },
  tick: () => tone(2900, 0, 0.028, 0.016, "triangle"),
  whir: () => tone(240, 0, 0.32, 0.016, "triangle", 420),
  sizzle: () => sweep(3800, 7400, 0.3, 0.014),
};

/* Whoever is in the egg, heard through its shell (Chi, 2026-12-11: 蛋殼的
   顏色和聲音慢慢透露): soft, and a second long at most. */
const EGG_SOUNDS: Record<EggVoice, () => void> = {
  // The dragon: a small hot breath, then a smaller one.
  puff: () => { sweep(420, 1500, 0.26, 0.05); tone(170, 0.02, 0.24, 0.026, "triangle", 110); sweep(500, 1300, 0.16, 0.03, 0.42); },
  // The phoenix: a chick's two cheeps, and a third to be sure.
  cheep: () => { [0, 0.13, 0.36].forEach((at, i) => tone(2150 + i * 130, at, 0.08, 0.02, "sine", 3000 + i * 160)); },
  // The star whale: one long call from far off, and its answer.
  song: () => { tone(176, 0, 0.62, 0.034, "sine", 330); tone(352, 0.06, 0.5, 0.01, "sine", 640); tone(330, 0.6, 0.6, 0.026, "sine", 208); },
  // The cloud lamb: a bleat that shakes.
  bleat: () => { for (let i = 0; i < 7; i += 1) tone(560 - i * 9, i * 0.062, 0.07, 0.022, "triangle", 500 - i * 9); },
  // The fawn: something stepping on leaves, then a peep.
  leaves: () => { sweep(2300, 5200, 0.15, 0.028); sweep(2000, 4600, 0.18, 0.024, 0.24); tone(940, 0.56, 0.16, 0.016, "sine", 760); },
  // The axolotl: bubbles coming up.
  bubbles: () => { [0, 0.11, 0.2, 0.36, 0.43].forEach((at, i) => tone(330 + i * 70, at, 0.11, 0.028, "sine", 820 + i * 130)); },
  // The parrot: seven quick syllables, each pitched as another language might.
  chatter: () => { [1180, 1480, 1020, 1660, 1320, 1120, 1780].forEach((pitch, i) => tone(pitch, i * 0.105 + (i > 2 ? 0.07 : 0), 0.085, 0.018, "triangle", pitch * (i % 2 ? 0.82 : 1.24))); },
};
/* Each companion's own call, made before it says a word (lib/shop/petVoices.ts;
   Chi, 2026-12-11: 說字前先發出招牌叫聲): cute, short, and soft enough to sit
   under the word that follows. */
const COMPANION_SOUNDS: Record<CompanionCall, () => void> = {
  // The sleepy fox: a yawn that falls away.
  yawn: () => { tone(720, 0, 0.42, 0.024, "triangle", 430); sweep(900, 2200, 0.3, 0.008, 0.06); },
  // The chameleon: a blip, the same blip again, and its tongue.
  copy: () => { tone(880, 0, 0.07, 0.024, "sine", 1180); tone(880, 0.15, 0.07, 0.024, "sine", 1180); sweep(1800, 4200, 0.05, 0.014, 0.3); },
  // The red panda: a little snore and a sleepy "mm".
  snore: () => { for (let i = 0; i < 5; i += 1) tone(190 + i * 6, i * 0.045, 0.05, 0.026, "triangle", 230); tone(620, 0.3, 0.16, 0.014, "sine", 540); },
  // The hermit crab: two clicks of a claw and a knock on its house.
  clack: () => { tone(2700, 0, 0.025, 0.02, "triangle"); tone(2500, 0.07, 0.025, 0.02, "triangle"); tone(520, 0.16, 0.08, 0.026, "triangle", 420); },
  // The goldfish: two bubbles.
  blub: () => { tone(300, 0, 0.1, 0.03, "sine", 720); tone(420, 0.13, 0.09, 0.024, "sine", 980); },
  // The jellyfish: a shimmer that drifts up.
  drift: () => { tone(1300, 0, 0.5, 0.012, "sine", 1620); tone(1950, 0.08, 0.42, 0.006, "sine", 2400); },
  // The bat: two squeaks, very high.
  squeak: () => { tone(3200, 0, 0.06, 0.014, "sine", 3700); tone(3500, 0.1, 0.06, 0.012, "sine", 3000); },
  // The hummingbird: its wings, then a peep.
  whirr: () => { for (let i = 0; i < 9; i += 1) tone(230 + (i % 2) * 40, i * 0.028, 0.026, 0.016, "triangle"); tone(2600, 0.3, 0.07, 0.014, "sine", 3000); },
  // The octopus: a squishy boop, twice: a hug.
  hug: () => { tone(330, 0, 0.16, 0.03, "sine", 240); tone(500, 0.14, 0.14, 0.02, "sine", 380); },
  // The firefly jar: three tiny bells, like lights coming on.
  twinkle: () => { [2093, 2637, 3136].forEach((pitch, i) => tone(pitch, i * 0.08, 0.3, 0.009)); },
  // The snail: one long, unhurried rise.
  slow: () => tone(400, 0, 0.6, 0.018, "sine", 560),
  // The caterpillar: three nibbles of its leaf.
  munch: () => { [0, 0.1, 0.2].forEach(at => sweep(1800, 4200, 0.05, 0.022, at)); },
};
/** How long each call lasts, seconds: the word waits for it. */
const CALL_LENGTH: Record<PetCall, number> = {
  yawn: 0.46, copy: 0.36, snore: 0.46, clack: 0.26, blub: 0.24, drift: 0.52, squeak: 0.18, whirr: 0.38,
  hug: 0.3, twinkle: 0.4, slow: 0.6, munch: 0.26,
  puff: 0.46, cheep: 0.46, song: 1.2, bleat: 0.5, leaves: 0.74, bubbles: 0.56, chatter: 0.88,
};

/**
 * A little one's call, before its word (components/family/CompanionWord.tsx).
 * Asked for by touching it, like its word: it plays whether or not the
 * interface's sounds are on, as the word does. Returns how long it lasts,
 * ms; 0 where nothing can be heard, and the word is said at once.
 */
export function petCall(call: PetCall): number {
  wakeAudio();
  const audio = context;
  if (!audio) return 0;
  const score = () => {
    try { (call in COMPANION_SOUNDS ? COMPANION_SOUNDS[call as CompanionCall] : EGG_SOUNDS[call as EggVoice])(); }
    catch { /* A sound is never worth an error. */ }
  };
  if (audio.state === "running") score();
  else void audio.resume().then(score).catch(() => undefined);
  // The whale's song is long: only its first call is waited for.
  return Math.round(Math.min(0.7, CALL_LENGTH[call]) * 1000);
}

/** Asked for by a touch on a little one, like its call: heard whether or not the interface's sounds are on. */
function asked(score: () => void) {
  wakeAudio();
  const audio = context;
  if (!audio) return;
  const safely = () => { try { score(); } catch { /* A sound is never worth an error. */ } };
  if (audio.state === "running") safely();
  else void audio.resume().then(safely).catch(() => undefined);
}

/**
 * Stroked (components/family/usePetting.ts; Chi, 2026-12-31: 摸摸牠): a hum in
 * its own voice (`pitch`, petVoices.ts) that flutters as a purr does, high and
 * quick for the small ones, low and slow for the whale. `love`: a place it
 * likes best.
 */
export function petPurr(pitch: number, love = false) {
  asked(() => {
    const base = 150 + 120 * pitch, beats = love ? 15 : 9, each = 0.05 + 0.02 / pitch;
    for (let i = 0; i < beats; i += 1) {
      // Swells and falls away; up a little at the end where it likes it.
      const swell = Math.sin(Math.PI * (i + 0.5) / beats), up = love ? 1 + 0.16 * (i / beats) ** 2 : 1;
      tone(base * up, i * each, each * 0.9, 0.026 * swell + 0.002, "triangle", base * up * 0.94);
      if (i % 2 === 0) tone(base * 2 * up, i * each, each * 0.8, 0.007 * swell + 0.001);
    }
  });
}

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
/**
 * Its own song: `beats` notes of the five-note scale, Hz, the same each time
 * and nobody else's (`seed`), home at the end. Sung a beat at a time by the
 * show that carries the reader's words on it (components/family/show/).
 */
export function petTune(pitch: number, seed: number, beats: number): number[] {
  const root = 262 * Math.max(0.8, Math.min(1.7, pitch));
  return Array.from({ length: beats }, (_, i) => root * 2 ** (SCALE[i === beats - 1 ? 0 : (Math.floor(seed / (i * i + 3)) + i * (seed % 3 + 1)) % 5] / 12));
}

/** What is heard of a show, one thing at a time as its moment comes, so that one left half way is silent at once. */
export type ShowSound = "bell" | "note" | "thump" | "low" | "tick" | "soul" | "rush";
/**
 * A sound in one of the bond's seven (Chi, 2027-01-01: 每個動作有自己的聲音).
 * Asked for by a tap on its move: heard whether or not the interface's sounds
 * are on, as its call is. `hz`: how high a bell or a note is; for a rush, how
 * high the wind of its element goes.
 */
export function petShowSound(kind: ShowSound, hz = 880) {
  asked(() => {
    switch (kind) {
      case "bell":
        tone(hz, 0, 0.9, 0.026);
        tone(hz * 2.01, 0.004, 0.42, 0.007);
        tone(hz * 3.02, 0.004, 0.2, 0.003);
        break;
      case "note":
        tone(hz, 0, 0.5, 0.026, "triangle", hz * 0.996);
        tone(hz * 2, 0.01, 0.28, 0.007);
        break;
      case "thump":
        tone(128, 0, 0.26, 0.09, "sine", 46);
        sweep(420, 120, 0.16, 0.02);
        break;
      case "low": tone(196, 0, 0.7, 0.035, "sine", 98); break;
      case "tick": tone(1480, 0, 0.05, 0.02, "triangle", 1100); break;
      case "soul":
        // Up and away, unsteadily.
        for (let i = 0; i < 6; i += 1) tone(420 + i * 62 + (i % 2) * 46, i * 0.085, 0.14, 0.014);
        break;
      case "rush": sweep(hz * 0.35, hz, 0.62, 0.034); break;
    }
  });
}

/** One opening of a little one's mouth in its call: ms from the call's start. */
export type CallNote = { at: number; ms: number; loud: number; pitch: number };

/**
 * A call's notes, for its mouth (lib/shop/petSpeech.ts; Chi, 2026-12-20:
 * 嘴巴應該要對嘴張合): the score read rather than played, so the mouth opens
 * on each note it hears. Notes that start within 45 ms of the one before
 * are one opening (a whirr of wings); `loud` is against the loudest, 0..1;
 * `pitch` is -1 for a breath. Only what is waited for (petCall's length).
 */
export function petCallNotes(call: PetCall): CallNote[] {
  const score = call in COMPANION_SOUNDS ? COMPANION_SOUNDS[call as CompanionCall] : EGG_SOUNDS[call as EggVoice];
  const notes: NonNullable<typeof writing> = [];
  writing = notes;
  try { score(); } catch { /* A sound is never worth an error. */ } finally { writing = null; }
  notes.sort((a, b) => a.at - b.at);
  const merged: typeof notes = [];
  let previous = -Infinity;
  for (const note of notes) {
    const before = merged[merged.length - 1];
    const close = note.at - previous < 0.045;
    previous = note.at;
    if (before && close) {
      before.length = Math.max(before.at + before.length, note.at + note.length) - before.at;
      if (note.volume > before.volume) { before.volume = note.volume; before.pitch = note.pitch; }
      continue;
    }
    merged.push({ ...note });
  }
  const loudest = Math.max(1e-6, ...merged.map(note => note.volume));
  const waited = Math.min(0.7, CALL_LENGTH[call]);
  return merged
    .filter(note => note.at < waited)
    .map(note => ({ at: Math.round(note.at * 1000), ms: Math.round(note.length * 1000), loud: note.volume / loudest, pitch: note.pitch }));
}

/** Nobody to be heard yet: a knuckle on a shell. */
const knockOnShell = () => { tone(620, 0, 0.05, 0.03, "triangle", 420); tone(1240, 0.004, 0.03, 0.01, "triangle"); };

/**
 * The egg's own listening key: asked for by name, so it plays whether or
 * not the interface's sounds are on. An iPhone's silent switch still wins.
 */
export function listenToEgg(voice: EggVoice) {
  wakeAudio();
  const audio = context;
  if (!audio) return;
  const score = () => { try { EGG_SOUNDS[voice](); } catch { /* A sound is never worth an error. */ } };
  if (audio.state === "running") score();
  else void audio.resume().then(score).catch(() => undefined);
}

export const interfaceSounds = {
  /* A page of the library's book going over; `strength` 0–1, how fast it was turned. */
  leaf: (strength: number) => play(() => leaf(0.03 * Math.max(0.2, Math.min(1, strength)))),
  /* A stone set down; `strength` is its mass, 1 for the heaviest. */
  stone: (strength: number) => play(() => stone(0.05 * Math.max(0.15, Math.min(1, strength)))),
  /* Yumi landing last on the library, the heaviest of them. */
  quake: () => play(() => quake(0.07)),
  /*
   * The news page's radio, searching while the stories load (the short
   * arrival's only a moment of tuning). Silent, and still safe to lock or
   * stop, wherever sounds are off or the audio has not been woken by a tap.
   */
  radio: (brief: boolean): RadioSearch => {
    if (!context || context.state !== "running" || !allowedHere()) return SILENT;
    try {
      return radio(brief);
    } catch {
      return SILENT;
    }
  },
  /* Yumi landing on the news page's key; `strength` 1 for the first bounce. */
  thud: (strength: number) => play(() => thud(0.055 * Math.max(0.05, Math.min(1, strength)))),
  /* The news page's gust of letters, for `seconds`. */
  gust: (seconds: number) => play(() => gust(Math.max(0.4, seconds), 0.045)),
  tap: () => play(() => tone(2100, 0, 0.035, 0.025, "triangle")),
  /* A finger on a piece Yumi wears (Chi, 2026-12-09: 碰到會有聲音): each
     kind its own small sound, as quiet as a tap (lib/yumi3d/livingPieces.ts). */
  piece: (sound: Exclude<PieceSound, "egg">) => play(() => PIECE_SOUNDS[sound]()),
  /* A finger on the egg: whoever is in it, once they can be heard. */
  egg: (voice: EggVoice | null) => play(() => (voice ? EGG_SOUNDS[voice] : knockOnShell)()),
  warp: () => play(() => {
    sweep(380, 3200, 0.32, 0.05);
    tone(220, 0, 0.3, 0.018, "sine", 880);
  }),
  page: () => play(() => sweep(300, 1200, 0.22, 0.03)),
  reward: () => play(() => {
    tone(880, 0, 0.16, 0.04);
    tone(1320, 0.09, 0.22, 0.04);
  }),
  /* A pass of Yumi's iris scan into sign-in: a low hum rising, a shimmer over it. */
  scan: () => play(() => {
    tone(150, 0, 0.3, 0.014, "sine", 210);
    sweep(900, 2600, 0.3, 0.012);
  }),
  /* The scan locks: two quick ticks, the second lower, as a latch. */
  lock: () => play(() => {
    tone(2600, 0, 0.02, 0.03, "square");
    tone(1960, 0.045, 0.07, 0.024, "triangle");
  }),
  /* Word Yumi's cyclone, for `seconds`. */
  whirl: (seconds: number) => play(() => whirl(Math.max(0.6, seconds), 0.04)),
  /*
   * Cards landing on Word Yumi, `count` of them at once: paper set down in
   * Standard, a latch clicking home in Cosmic. Softer the more there are,
   * so a crowd is a patter, not a din.
   */
  land: (count: number, cosmic: boolean) => play(() => {
    const volume = 0.016 / Math.sqrt(Math.max(1, count));
    const pitch = 1 + (Math.random() - 0.5) * 0.18;
    if (cosmic) tone(2500 * pitch, 0, 0.016, volume * 1.3, "square");
    else tone(1350 * pitch, 0, 0.03, volume, "triangle", 900 * pitch);
  }),
  /* She has formed: a warm two-note chime, or Cosmic's latch and a high clear tone. */
  formed: (cosmic: boolean) => play(() => {
    if (cosmic) {
      tone(2600, 0, 0.02, 0.026, "square");
      tone(1960, 0.045, 0.07, 0.022, "triangle");
      tone(1568, 0.1, 0.5, 0.02, "sine");
    } else {
      tone(659, 0, 0.3, 0.032);
      tone(988, 0.09, 0.42, 0.028);
    }
  }),
  /* One of Home's keys powering on after the opening, `step` from 0: a
     relay's click, each a little higher, as a console coming up. */
  power: (step: number) => play(() => {
    const pitch = 1 + Math.min(6, step) * 0.12;
    tone(2300 * pitch, 0, 0.014, 0.016, "square");
    tone(880 * pitch, 0.01, 0.09, 0.012, "sine", 1320 * pitch);
  }),
  /* The opening's cut to its next material, `step` from 0: a glassy tick,
     each a little higher, short enough to sit on the cut (Yumi Material). */
  cut: (step: number) => play(() => {
    const pitch = 1 + Math.min(4, step) * 0.09;
    tone(3200 * pitch, 0, 0.012, 0.02, "square");
    tone(1500 * pitch, 0.004, 0.06, 0.014, "triangle", 980 * pitch);
  }),
  /* Yumi landing at the end of the opening: a low settle and a clear note. */
  settle: (cosmic: boolean) => play(() => {
    tone(150, 0, 0.2, 0.04, "sine", 72);
    tone(cosmic ? 1568 : 988, 0.03, 0.42, 0.016, "sine");
  }),
  /* The shop's scan ring passing over a piece for `seconds` (dressScan.ts):
     a hum rising with it and a fine shimmer over it. */
  dress: (seconds: number) => play(() => {
    const length = Math.max(0.3, Math.min(1.4, seconds));
    tone(170, 0, length, 0.012, "sine", 250);
    sweep(1100, 3000, length, 0.01);
  }),
  /* The piece is on: a soft latch and a clear note (Cosmic's glassier). */
  dressed: (cosmic: boolean) => play(() => {
    tone(cosmic ? 2400 : 1500, 0, 0.018, 0.022, cosmic ? "square" : "triangle");
    tone(cosmic ? 1568 : 1046, 0.05, 0.34, 0.016, "sine");
  }),
  /* Knocking from inside an egg, harder as it opens (lib/starweaver/hatching.ts). */
  knock: (strength: number) => play(() => {
    tone(520 + 220 * strength, 0, 0.03, 0.03 * strength, "triangle", 300);
    tone(2700, 0.02, 0.012, 0.018 * strength, "square");
  }),
  /* It hatched: the shell giving, then three small notes up. */
  hatched: () => play(() => {
    tone(1900, 0, 0.02, 0.034, "square", 900);
    tone(1046, 0.08, 0.12, 0.026, "sine");
    tone(1318, 0.17, 0.12, 0.026, "sine");
    tone(1760, 0.26, 0.34, 0.026, "sine", 1860);
  }),
  /* An energy capsule clicking open (EnergyReward): a tick and a small chime. */
  capsule: () => play(() => {
    tone(3400, 0, 0.018, 0.026, "square");
    tone(1760, 0.012, 0.07, 0.022, "triangle");
  }),
};

/** The elements a tap ticks for. */
export const SOUNDING = 'button, a[href], [role="button"], [role="tab"], [role="radio"], [role="switch"], [role="menuitem"], summary';
