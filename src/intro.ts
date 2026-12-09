// The intro: six illustrated panels played like a little film (~35 s). Each panel has a slow
// camera move, captions typed in at the bottom of a letterbox, and its own touch: snow in the
// globes, a dark spotlight, the shaken globe, a SLUUURP! burst, the contestants dropping onto the
// stage, confetti, the Gorgo's face (his body is drawn faceless) winking, and the logo lighting
// up on the sign. The panels are Gemini illustrations (design/intro/); the story is in
// design/game-brief.md#storia. Drawing only: main.ts runs the clock, the sounds and the skip.
import { ctx, text, TITLE_FONT } from './screen';
import mondi from './models/intro-mondi';
import annoia from './models/intro-annoia';
import pesca from './models/intro-pesca';
import risucchio from './models/intro-risucchio';
import benvenuti from './models/intro-benvenuti';
import squagliatela from './models/intro-squagliatela';
import facciaNormale from './models/faccia-normale';
import facciaPresentatore from './models/faccia-presentatore';

const img = (src: string): HTMLImageElement => { const i = new Image(); i.src = src; return i; };
const PIC = { w: 1344, h: 756 }; // every panel's size in pixels
const faces = { normale: img(facciaNormale), presentatore: img(facciaPresentatore) };

/** A camera on a panel at time u (0..1 through it): zoom, the image point at the screen's middle
 *  (0..1), a tilt in radians, and a nudge in screen pixels. */
interface Cam { zoom: number; cx: number; cy: number; rot?: number; dx?: number; dy?: number }
interface Line { text: string; at: number; gorgo?: boolean }
interface Panel { pic: HTMLImageElement; start: number; dur: number; cam(u: number, s: number): Cam; lines: Line[]; extra?(s: number, W: number, H: number): void; inPic?(s: number): void }

const ease = (u: number): number => u * u * (3 - 2 * u);
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;
/** A bouncy landing: 0 → 1 with a little bounce, over `d` seconds. */
const bounce = (s: number, d: number): number => {
  const u = Math.min(1, s / d);
  return 1 - Math.abs(Math.cos(u * Math.PI * 2.5)) * (1 - u) ** 2;
};
/** A pseudo-random number for particle i (the same every frame). */
const rnd = (i: number, k: number): number => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

function snow(s: number, W: number, H: number, n: number, speed: number): void {
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < n; i++) {
    const x = (rnd(i, 1) * W + Math.sin(s * 1.3 + i) * 18) % W, y = ((rnd(i, 2) * H + s * speed * (0.6 + rnd(i, 3))) % (H + 20)) - 10, r = 1.5 + rnd(i, 4) * 2.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}
function confetti(s: number, W: number, H: number): void {
  const cols = ['#ff5b8a', '#ffd23f', '#4cc7d0', '#9d6bff', '#ff8a3a', '#7be06b'];
  for (let i = 0; i < 90; i++) {
    const x = rnd(i, 1) * W + Math.sin(s * 2 + i) * 25, y = (rnd(i, 2) * H * 1.2 + s * (110 + rnd(i, 3) * 90)) % (H + 40) - 20;
    ctx.save(); ctx.translate(x, y); ctx.rotate(s * (2 + rnd(i, 4) * 4) + i);
    ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(-5, -3, 10, 6); ctx.restore();
  }
}

export const PANELS: Panel[] = [
  { // 1. the worlds in their globes
    pic: img(mondi), start: 0, dur: 6,
    cam: u => ({ zoom: lerp(1.18, 1.02, ease(u)), cx: lerp(0.42, 0.5, u), cy: 0.5 }),
    lines: [{ text: 'Esistono tanti mondi. Piccoli, tranquilli…', at: 0.6 }, { text: '…e chiusi nel vetro.', at: 3.4 }],
    extra: (s, W, H) => snow(s, W, H, 70, 26),
  },
  { // 2. someone collects them, and is bored
    pic: img(annoia), start: 6, dur: 5.5,
    cam: u => ({ zoom: lerp(1.0, 1.22, ease(u)), cx: lerp(0.5, 0.36, ease(u)), cy: lerp(0.5, 0.46, u) }),
    lines: [{ text: 'Qualcuno li colleziona.', at: 0.4 }, { text: 'E si annoia.', at: 2.8 }],
    extra: (s, W, H) => { // the room goes dark round the Gorgo, like a spotlight closing in
      const k = Math.min(1, s / 2.5), g = ctx.createRadialGradient(W * 0.38, H * 0.45, H * (0.55 - 0.2 * k), W * 0.38, H * 0.45, W * 0.75);
      g.addColorStop(0, 'rgba(12,4,24,0)'); g.addColorStop(1, `rgba(12,4,24,${0.75 * k})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    },
  },
  { // 3. he picks a globe and shakes it
    pic: img(pesca), start: 11.5, dur: 5.5,
    cam: (u, s) => {
      const shaking = s > 1.4 && s < 3.4, a = shaking ? Math.sin(s * 38) * 9 * (1 - Math.abs(s - 2.4)) : 0;
      return { zoom: lerp(1.04, 1.3, ease(u)), cx: lerp(0.48, 0.46, u), cy: lerp(0.5, 0.56, u), dx: a, rot: a * 0.002 };
    },
    lines: [{ text: '«Stasera a SQUAGLIATELA!…', at: 0.3, gorgo: true }, { text: '…peschiamo dei concorrenti!»', at: 2.4, gorgo: true }],
    extra: (s, W, H) => { if (s > 1.4) snow(s, W, H, Math.min(110, (s - 1.4) * 90), 60); },
  },
  { // 4. SLUUURP!
    pic: img(risucchio), start: 17, dur: 5,
    cam: (u, s) => ({ zoom: lerp(1.35, 1.02, ease(u)), cx: 0.5, cy: 0.5, rot: Math.sin(s * 3) * 0.025 * (1 - u) }),
    lines: [],
    extra: (s, W, H) => {
      if (s < 0.5) return;
      const p = bounce(s - 0.5, 0.9), size = 150 * p;
      ctx.save(); ctx.translate(W / 2, H * 0.42); ctx.rotate(-0.12 + Math.sin(s * 8) * 0.03);
      text('SLUUURP!', 0, 0, Math.max(1, Math.round(size)), '#ffe14a', 'center', '#7a1f8f');
      ctx.restore();
    },
  },
  { // 5. the contestants land in the studio
    pic: img(benvenuti), start: 22, dur: 5,
    cam: (u, s) => ({ zoom: lerp(1.12, 1.03, ease(u)), cx: 0.5, cy: 0.55, dy: -(1 - bounce(s, 0.9)) * 600 }),
    lines: [{ text: '«Benvenuti in studio, concorrenti!»', at: 1.0, gorgo: true }],
    extra: (s, W, H) => { // a puff of stars where they land
      if (s < 0.6 || s > 2.2) return;
      const k = (s - 0.6) / 1.6;
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2, r = 60 + k * 260;
        ctx.globalAlpha = 1 - k; ctx.fillStyle = '#fff3b0';
        ctx.beginPath(); ctx.arc(W / 2 + Math.cos(a) * r * 1.6, H * 0.7 + Math.sin(a) * r * 0.4, 6 * (1 - k) + 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  },
  { // 6. vincete… e SQUAGLIATELA!
    pic: img(squagliatela), start: 27, dur: 8,
    cam: u => ({ zoom: lerp(1.25, 1.04, ease(Math.min(1, u * 1.6))), cx: 0.5, cy: lerp(0.4, 0.48, ease(Math.min(1, u * 1.6))) }),
    lines: [{ text: '«Volete tornare a casa?', at: 0.5, gorgo: true }, { text: 'Vincete… e SQUAGLIATELA!»', at: 2.8, gorgo: true }],
    inPic: s => {
      // the Gorgo's face on his faceless body: smiling, then the wink
      const f = s > 2.6 ? faces.presentatore : faces.normale;
      if (f.complete && f.naturalWidth) { const w = 150, h = w * f.naturalHeight / f.naturalWidth; ctx.drawImage(f, 688 - w / 2, 318 - h / 2, w, h); }
      // the logo lights up on the sign
      if (s > 4.4) {
        const p = bounce(s - 4.4, 0.8), size = Math.round(52 * p);
        if (size > 0) { ctx.save(); ctx.translate(672, 150); ctx.font = `${size}px ${TITLE_FONT}`; text('SQUAGLIATELA!', 0, 0, size, '#e0507a', 'center', '#3a1d55'); ctx.restore(); }
      }
    },
    extra: (s, W, H) => { if (s > 4.4) confetti(s - 4.4, W, H); },
  },
];
/** The intro's length in seconds. */
export const INTRO_LENGTH = 35;
/** Sounds, by time: main.ts plays each as the clock passes it. */
export const INTRO_CUES: { at: number; name: 'twinkle' | 'hmm' | 'shake' | 'slurp' | 'thud' | 'applause' | 'wink' | 'fanfare' | 'whoosh' }[] = [
  { at: 0.4, name: 'twinkle' }, { at: 3.6, name: 'twinkle' }, { at: 8.6, name: 'hmm' }, { at: 12.9, name: 'shake' },
  { at: 17.3, name: 'slurp' }, { at: 22.6, name: 'thud' }, { at: 23.0, name: 'applause' }, { at: 29.6, name: 'wink' },
  { at: 31.4, name: 'fanfare' }, { at: 31.6, name: 'applause' },
];

const FADE = 0.6;
function drawPanel(p: Panel, t: number, W: number, H: number, alpha: number): void {
  const s = t - p.start, u = Math.max(0, Math.min(1, s / p.dur)), c = p.cam(u, s);
  const base = Math.max(W / PIC.w, H / PIC.h), k = base * c.zoom;
  // keep the picture covering the screen whatever the camera asks
  const hw = W / 2 / k, hh = H / 2 / k;
  const cx = Math.max(hw, Math.min(PIC.w - hw, c.cx * PIC.w)), cy = Math.max(hh, Math.min(PIC.h - hh, c.cy * PIC.h));
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.translate(W / 2 + (c.dx ?? 0), H / 2 + (c.dy ?? 0)); ctx.rotate(c.rot ?? 0); ctx.scale(k * 1.02, k * 1.02); ctx.translate(-cx, -cy);
  if (p.pic.complete && p.pic.naturalWidth) ctx.drawImage(p.pic, 0, 0, PIC.w, PIC.h); else { ctx.fillStyle = '#1a0a28'; ctx.fillRect(0, 0, PIC.w, PIC.h); }
  p.inPic?.(s);
  ctx.restore();
  ctx.save(); ctx.globalAlpha = alpha; p.extra?.(s, W, H); ctx.restore();
}
/** Draws the intro at time t (seconds) on a W×H screen. */
export function drawIntro(t: number, W: number, H: number): void {
  ctx.fillStyle = '#0d0516'; ctx.fillRect(0, 0, W, H);
  const i = PANELS.findIndex(p => t < p.start + p.dur), cur = PANELS[i < 0 ? PANELS.length - 1 : i];
  drawPanel(cur, t, W, H, 1);
  const next = PANELS[i + 1];
  if (next && t > next.start - FADE) drawPanel(next, t, W, H, (t - (next.start - FADE)) / FADE);
  // the film's frame: a soft vignette and letterbox bars
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.72);
  v.addColorStop(0, 'rgba(10,3,20,0)'); v.addColorStop(1, 'rgba(10,3,20,.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  const bar = H * 0.09; ctx.fillStyle = '#0d0516'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
  // the caption: the newest line typed in, Gorgo's lines in gold
  const p = next && t > next.start - FADE * 0.5 ? next : cur;
  const line = [...p.lines].reverse().find(l => t - p.start >= l.at);
  if (line) {
    const shown = line.text.slice(0, Math.floor((t - p.start - line.at) * 34));
    text(shown, W / 2, H - bar - 40, 32, line.gorgo ? '#ffd23f' : '#fff7e8', 'center', 'rgba(13,5,22,.9)');
  }
  // fade in from black, and out at the end
  const fade = Math.max(0, 1 - t / 0.8, (t - (INTRO_LENGTH - 0.8)) / 0.8);
  if (fade > 0) { ctx.fillStyle = `rgba(13,5,22,${Math.min(1, fade)})`; ctx.fillRect(0, 0, W, H); }
}
