// Sound: Web Audio tones, started on the first gesture, mute on M.
import { tune } from './config';
import { audioContext } from './hook';
import type { SfxName } from './game/types';

let audio: { ac: AudioContext; out: GainNode } | null = null;
export let muted = false;

export function startAudio(): void {
  if (!audio) {
    const ac = audioContext();
    const out = ac.createGain(); out.gain.value = muted ? 0 : volume;
    out.connect(ac.destination); audio = { ac, out };
  }
  if (audio.ac.state === 'suspended') void audio.ac.resume();
}
let volume = tune.volume;
export function setMuted(m: boolean): void { muted = m; if (audio) audio.out.gain.value = m ? 0 : volume; }
/** The menu's volume, 0..1. */
export function setVolume(v: number): void { volume = v; setMuted(muted); }

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.3, slide = 0): void {
  if (!audio || muted) return;
  const t = audio.ac.currentTime, o = audio.ac.createOscillator(), g = audio.ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.out); o.start(t); o.stop(t + dur);
}

let noiseBuf: AudioBuffer | null = null;
/** A burst of filtered noise: thuds, whooshes and splashes. */
function noise(dur: number, type: BiquadFilterType, f0: number, f1: number, vol: number, delay = 0): void {
  if (!audio || muted) return;
  const ac = audio.ac;
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ac.currentTime + delay, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf; f.type = type; f.Q.value = 1.2;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(audio.out); src.start(t); src.stop(t + dur);
}

export function sfx(name: SfxName, i = 0): void {
  switch (name) {
    case 'join': tone(440 + i * 110, 0.12, 'triangle', 0.25); break;
    case 'shove': noise(0.16, 'bandpass', 600, 2400, 0.35); tone(180, 0.08, 'triangle', 0.1, 90); break;
    case 'hit': // a soft, heavy thud with a squeaky boing on top
      noise(0.18, 'lowpass', 900, 120, 0.7); tone(95, 0.22, 'sine', 0.5, -45);
      tone(620, 0.14, 'triangle', 0.12, 380); break;
    case 'splash': noise(0.55, 'highpass', 900, 3500, 0.45); noise(0.3, 'lowpass', 500, 150, 0.3, 0.05); tone(520, 0.25, 'sine', 0.12, -380); break;
    case 'melt': // a sad slide down and a wet splat
      tone(520, 0.45, 'triangle', 0.2, -360); noise(0.2, 'lowpass', 700, 200, 0.45, 0.35); break;
    case 'win': [523, 659, 784, 1046].forEach((f, k) => setTimeout(() => tone(f, 0.16, 'square', 0.15), k * 110)); break;
    case 'go': tone(880, 0.2, 'triangle', 0.22); tone(1320, 0.25, 'triangle', 0.12); break;
    case 'pass': tone(500, 0.12, 'triangle', 0.22, 500); noise(0.08, 'bandpass', 2000, 3000, 0.15); break;
    case 'pop': noise(0.25, 'highpass', 2500, 800, 0.9); noise(0.2, 'lowpass', 400, 80, 0.7); tone(70, 0.2, 'sine', 0.5, -30); break;
    case 'tick': tone(1250, 0.04, 'square', 0.07); break;
    case 'flown': tone(380, 0.9, 'sine', 0.22, 1300); break;
    case 'menu': tone(660, 0.05, 'triangle', 0.15); break;
    case 'pour': noise(0.3, 'lowpass', 1200, 300, 0.35); [392, 523, 659].forEach((f, k) => setTimeout(() => tone(f + i * 20, 0.1, 'triangle', 0.16), 60 + k * 70)); break;
    case 'dig': noise(0.35, 'bandpass', 900, 500, 0.3); break;
    case 'slam': noise(0.22, 'lowpass', 500, 120, 0.4); tone(90, 0.16, 'sine', 0.3, -40); break;
    case 'jump': tone(330 + i * 30, 0.14, 'triangle', 0.18, 420); break;
    case 'wave': noise(1.1, 'lowpass', 300, 900, 0.35); noise(0.6, 'highpass', 1800, 3000, 0.12, 0.4); break;
    case 'throw': tone(300, 0.22, 'sine', 0.14, 500); noise(0.15, 'highpass', 1500, 2500, 0.1); break;
    // the Foresta
    case 'cone': noise(0.12, 'lowpass', 700, 150, 0.55); tone(140, 0.12, 'triangle', 0.3, -60); noise(0.25, 'highpass', 3000, 1500, 0.12, 0.05); break; // a woody thunk and rustling needles
    case 'whistle': tone(1400, 0.12, 'sine', 0.14, 400); setTimeout(() => tone(1100, 0.22, 'sine', 0.14, -300), 140); break; // the owl's "hoo-hoo"
    case 'firefly': tone(1800 + i * 120, 0.07, 'sine', 0.1); setTimeout(() => tone(2400 + i * 120, 0.09, 'sine', 0.08), 60); break; // a tiny chime
    case 'buzz': tone(220, 0.3, 'sawtooth', 0.05, 30); break;
    case 'sting': tone(900, 0.08, 'square', 0.12, 600); noise(0.15, 'bandpass', 2500, 1500, 0.3); tone(240, 0.35, 'sawtooth', 0.07, 40); break; // ouch, and the bees buzzing off
  }
}

// ---- The intro: its sounds and a little music-box tune ---------------------------------------
/** A note at `at` seconds from now. */
function note(freq: number, at: number, dur: number, type: OscillatorType, vol: number, dest?: AudioNode): void {
  if (!audio || muted) return;
  const t = audio.ac.currentTime + at, o = audio.ac.createOscillator(), g = audio.ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(dest ?? audio.out); o.start(t); o.stop(t + dur + 0.05);
}
const hz = (semi: number): number => 261.63 * 2 ** (semi / 12); // semitones from middle C
/** The intro's sounds, by moment. */
export function introSfx(name: 'twinkle' | 'hmm' | 'shake' | 'slurp' | 'thud' | 'applause' | 'wink' | 'fanfare' | 'whoosh' | 'crowd'): void {
  switch (name) {
    case 'twinkle': [24, 28, 31, 36].forEach((s, k) => note(hz(s), k * 0.09, 0.5, 'sine', 0.08)); break;
    case 'hmm': note(hz(-12), 0, 0.5, 'triangle', 0.12); note(hz(-14), 0.45, 0.7, 'triangle', 0.12); break;
    case 'shake': for (let k = 0; k < 8; k++) noise(0.08, 'highpass', 5000, 7000, 0.18, k * 0.1); break;
    case 'slurp': noise(1.3, 'bandpass', 300, 3200, 0.5); tone(140, 1.2, 'sawtooth', 0.12, 900); break;
    case 'thud': noise(0.25, 'lowpass', 600, 80, 0.8); tone(90, 0.3, 'sine', 0.5, -40); break;
    case 'applause': for (let k = 0; k < 60; k++) noise(0.05, 'bandpass', 1800 + Math.random() * 1500, 2500, 0.05 + Math.random() * 0.1, Math.random() * 2.6); break;
    case 'wink': tone(1400, 0.12, 'sine', 0.12, 600); break;
    case 'fanfare': [[0, 0], [4, 0.15], [7, 0.3], [12, 0.45], [7, 0.62], [12, 0.75]].forEach(([s, at], k) => note(hz(s + 12), at, k === 5 ? 1.0 : 0.22, 'square', 0.09)); break;
    case 'whoosh': noise(0.7, 'bandpass', 400, 2400, 0.3); break;
    case 'crowd': // a crowd shouting: many voices' noise swelling, under a cheer
      for (let k = 0; k < 6; k++) noise(1.1, 'bandpass', 500 + k * 180, 900 + k * 200, 0.22, k * 0.02);
      for (let k = 0; k < 40; k++) noise(0.06, 'bandpass', 2000 + Math.random() * 1500, 2600, 0.08, 0.3 + Math.random() * 2); break;
  }
}
// ---- The studio audience (src/game/crowd.ts decides when) ------------------------------------
/** One voice in the crowd: a buzzy tone through a vowel-shaped filter, its pitch sliding from f0 to
 *  f1. With `beats`, it is cut into syllables ("ha-ha-ha") that many voices together make a laugh. */
function voice(at: number, dur: number, f0: number, f1: number, vowel: number, vol: number, beats = 0): void {
  if (!audio || muted) return;
  const ac = audio.ac, t = ac.currentTime + at, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  o.detune.value = (Math.random() - 0.5) * 60;
  f.type = 'bandpass'; f.frequency.value = vowel; f.Q.value = 2.2;
  g.gain.setValueAtTime(0.0001, t);
  if (beats) { // syllables: each a quick swell and a drop, fading towards the end
    const step = dur / beats;
    for (let k = 0; k < beats; k++) {
      const s = t + k * step, v = vol * (1 - k / (beats + 1));
      g.gain.exponentialRampToValueAtTime(v, s + step * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, s + step * 0.9);
    }
  } else { g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  o.connect(f).connect(g).connect(audio.out); o.start(t); o.stop(t + dur + 0.05);
}
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
/** The crowd's reactions: a laugh, an "ooooh", applause, a roar, or the "uuuh" of the last seconds. */
export function crowdSfx(r: 'tensione' | 'risata' | 'ooh' | 'applausi' | 'boato'): void {
  switch (r) {
    case 'risata': // a dozen voices laughing out of step, higher and lower, "ha-ha-ha" falling away
      for (let k = 0; k < 12; k++) { const p = rnd(170, 420); voice(rnd(0, 0.25), rnd(0.9, 1.4), p, p * 0.8, rnd(700, 1100), 0.05, 4 + Math.floor(rnd(0, 3))); }
      noise(1.2, 'bandpass', 1400, 900, 0.06); break;
    case 'ooh': // "ooooh": low round voices sliding down, then a few claps for who goes out
      for (let k = 0; k < 10; k++) { const p = rnd(150, 320); voice(rnd(0, 0.12), rnd(1.1, 1.5), p * 1.15, p * 0.82, rnd(380, 520), 0.06); }
      for (let k = 0; k < 18; k++) noise(0.05, 'bandpass', 1800 + Math.random() * 1500, 2500, 0.05 + Math.random() * 0.06, 0.9 + Math.random() * 1.2);
      break;
    case 'applausi':
      for (let k = 0; k < 50; k++) noise(0.05, 'bandpass', 1800 + Math.random() * 1500, 2500, 0.05 + Math.random() * 0.09, Math.random() * 2);
      for (let k = 0; k < 5; k++) { const p = rnd(260, 480); voice(rnd(0, 0.3), rnd(0.5, 0.8), p, p * 1.3, rnd(800, 1200), 0.04); } // a few "yay!"
      break;
    case 'boato': // a roar: the applause, many voices cheering upwards, and a whistle
      for (let k = 0; k < 6; k++) noise(1.4, 'bandpass', 500 + k * 180, 900 + k * 200, 0.18, k * 0.02);
      for (let k = 0; k < 70; k++) noise(0.05, 'bandpass', 2000 + Math.random() * 1500, 2600, 0.06 + Math.random() * 0.08, 0.2 + Math.random() * 2.6);
      for (let k = 0; k < 10; k++) { const p = rnd(220, 460); voice(rnd(0, 0.3), rnd(1, 1.6), p, p * 1.35, rnd(700, 1200), 0.05); }
      tone(1800, 0.25, 'sine', 0.06, 900); setTimeout(() => tone(1500, 0.4, 'sine', 0.06, -500), 280); break;
    case 'tensione': // "uuuuh": voices rising slowly, held under the last seconds
      for (let k = 0; k < 10; k++) { const p = rnd(140, 260); voice(rnd(0, 0.3), rnd(2.4, 3.2), p, p * 1.25, rnd(320, 450), 0.045); }
      break;
  }
}
/** The Gorgo talking in his own tongue: a babble of short low syllables, as many as the line needs. */
export function gorgoBlah(letters: number): void {
  const n = Math.max(3, Math.min(9, Math.round(letters / 4)));
  for (let k = 0; k < n; k++) { const p = rnd(130, 210); voice(k * 0.085, 0.11, p * 1.1, p * 0.9, rnd(550, 900), 0.09); }
}
/** A drum hit at `at`: kick, snare or a timpani boom, on the music's bus. */
function drum(kind: 'kick' | 'snare' | 'timp', at: number, vol: number, dest: AudioNode): void {
  if (!audio || muted) return;
  const ac = audio.ac, t = ac.currentTime + at;
  if (kind === 'snare') { // a noise burst
    if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 1500;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    src.connect(f).connect(g).connect(dest); src.start(t); src.stop(t + 0.2); return;
  }
  const o = ac.createOscillator(), g = ac.createGain(), f0 = kind === 'kick' ? 120 : 75, dur = kind === 'kick' ? 0.25 : 0.9;
  o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.4, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
/** The intro's score, in three parts, timed to its panels: a music-box waltz for the quiet worlds
 *  (0–11 s), a creeping menace while the Gorgo shakes the globe and slurps (11.5–22 s), and a
 *  bouncy party-game jingle when he presents the show (27–35 s). The function it returns fades
 *  it all out (when the intro is skipped). */
export function introMusic(): () => void {
  if (!audio || muted) return () => {};
  const bus = audio.ac.createGain(); bus.connect(audio.out);
  // 1. music box: C, Am, F, G in 3/4
  { const beat = 0.42, chords = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]];
    const tune = [12, 16, 19, 16, 14, 12, 11, 14, 16, 17, 16, 14, 12, 7, 9, 11];
    for (let bar = 0; bar * 3 * beat < 10.8; bar++) {
      const c = chords[bar % 4], at = bar * 3 * beat;
      note(hz(c[0] - 12), at, beat * 0.9, 'triangle', 0.09, bus);
      note(hz(c[1]), at + beat, beat * 0.6, 'sine', 0.04, bus); note(hz(c[2]), at + 2 * beat, beat * 0.6, 'sine', 0.04, bus);
      for (let k = 0; k < 3; k++) if ((bar * 3 + k) % 2 === 0) note(hz(tune[(bar * 2 + (k >> 1)) % tune.length]), at + k * beat, beat * 1.4, 'sine', 0.06, bus);
    } }
  // 2. menace: D minor, a low pulse that speeds up, a creeping chromatic line, timpani
  { const start = 11.5, end = 21.6; let at = start, k = 0;
    const creep = [2, 3, 2, 1, 2, 3, 5, 6, 5, 3, 2, 1];
    while (at < end) {
      const step = Math.max(0.22, 0.5 - (at - start) * 0.03); // the pulse quickens
      note(hz(-22), at, step * 0.9, 'sawtooth', 0.05, bus); note(hz(-10), at, step * 0.8, 'triangle', 0.04, bus);
      if (k % 4 === 0) note(hz(creep[(k / 4) % creep.length] - 2), at, step * 3.6, 'sawtooth', 0.025, bus);
      if (k % 8 === 0) drum('timp', at, 0.35, bus);
      at += step; k++;
    }
    note(hz(-21), end - 0.2, 1.2, 'sawtooth', 0.05, bus); drum('timp', end - 0.2, 0.5, bus); } // a last dark sting
  // 3. party jingle: bright, 140 bpm, bouncy octave bass, a square-wave tune, drums; it builds for
  //    10 beats, lands a "ta-da!" right on the crowd's SQUAGLIATELA! (31.45 s), then bounces out
  { const beat = 60 / 140, shout = 31.45, start = shout - 10 * beat;
    const bass = [0, 0, 7, 7, 5, 5, 7, 7, 2, 7, 0, 0, 5, 5, 7, 0];
    const tune = [12, 16, 19, 24, 21, 19, 16, 19, 21, 23, 24, 21, 19, 16, 19, 24];
    for (let i = 0; i < 16; i++) {
      if (i === 10) continue; // the ta-da's beat
      const at = start + i * beat;
      note(hz(bass[i] - 12), at, beat * 0.45, 'triangle', 0.1, bus); note(hz(bass[i]), at + beat / 2, beat * 0.35, 'triangle', 0.06, bus);
      note(hz(tune[i]), at, beat * 0.8, 'square', 0.045, bus);
      drum(i % 2 ? 'snare' : 'kick', at, i % 2 ? 0.12 : 0.4, bus);
      if (i === 8 || i === 9) [0.25, 0.5, 0.75].forEach(f => drum('snare', at + beat * f, 0.1, bus)); // a roll into it
    }
    [0, 4, 7, 12, 16].forEach(s => note(hz(s), shout, 1.0, 'square', 0.045, bus)); drum('kick', shout, 0.55, bus); drum('snare', shout, 0.22, bus);
    const end = start + 16 * beat; [0, 4, 7, 12].forEach(s => note(hz(s), end, 1.4, 'square', 0.04, bus)); drum('kick', end, 0.5, bus); }
  const a = audio;
  return () => { const t = a.ac.currentTime; bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0, t + 0.4); setTimeout(() => bus.disconnect(), 600); };
}
