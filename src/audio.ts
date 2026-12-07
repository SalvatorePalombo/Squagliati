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
  }
}
