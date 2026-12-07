// Input: two keyboard sets, two gamepads, and touch (a floating stick on the left half of the
// screen, the shove button on the right half) for G1 on a phone.
import { startAudio } from './audio';
import { H, W, canvas, toggleFullscreen } from './screen';
import type { Input, Player } from './game/types';

export const down = new Set<string>(), hit = new Set<string>();
export const pressed = (code: string): boolean => hit.has(code);
addEventListener('keydown', e => {
  startAudio();
  if (!e.repeat) { down.add(e.code); hit.add(e.code); }
  if (e.code === 'KeyF' && !e.repeat) toggleFullscreen();
  if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Enter') e.preventDefault();
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('pointerdown', () => startAudio());
addEventListener('blur', () => down.clear());

export interface Pad { x: number; z: number; a: boolean; aHit: boolean; on: boolean }
export const pads: Pad[] = [0, 1].map(() => ({ x: 0, z: 0, a: false, aHit: false, on: false }));
export function pollPads(): void {
  const gp = (navigator.getGamepads ? navigator.getGamepads() : []) || [];
  for (let i = 0; i < 2; i++) {
    const g = gp[i], p = pads[i];
    if (!g) { p.on = false; p.x = p.z = 0; p.aHit = false; p.a = false; continue; }
    p.on = true;
    let x = g.axes[0] || 0, z = g.axes[1] || 0;
    if (Math.hypot(x, z) < 0.2) x = z = 0;
    p.x = x; p.z = z;
    const a = !!(g.buttons[0] && g.buttons[0].pressed);
    p.aHit = a && !p.a; p.a = a;
  }
}
export const KEYSETS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', act: ['Space'] },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', act: ['Enter', 'NumpadEnter'] },
];

/** Round on-screen buttons (pause, full screen). They act inside the tap itself, because a
 *  browser only grants full screen during a real gesture, and a tap on one never moves or shoves. */
export interface UiButton { readonly x: number; readonly y: number; readonly r: number; enabled(): boolean; act(): void }
export const uiButtons: UiButton[] = [];
const buttonAt = (x: number, y: number): UiButton | undefined => uiButtons.find(b => b.enabled() && Math.hypot(x - b.x, y - b.y) <= b.r + 6);

export const TOUCH = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
export const touch = { x: 0, z: 0, hit: false, stickId: null as number | null, ox: 0, oy: 0, cx: 0, cy: 0, btnDown: false, used: false };
/** The last tap or click this step, in logical pixels: menus read it. */
export const tap = { on: false, x: 0, y: 0 };
function toLogical(e: PointerEvent): [number, number] { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
canvas.addEventListener('pointerdown', e => {
  const [lx, ly] = toLogical(e);
  const btn = buttonAt(lx, ly);
  if (btn) { e.preventDefault(); startAudio(); if (e.pointerType !== 'mouse') touch.used = true; btn.act(); return; }
  tap.on = true; tap.x = lx; tap.y = ly;
  if (e.pointerType === 'mouse') return;
  e.preventDefault(); startAudio();
  if (!touch.used && !document.fullscreenElement) toggleFullscreen(); // a phone goes full screen on the first tap
  touch.used = true;
  const [x, y] = toLogical(e);
  if (x < W / 2 && touch.stickId === null) { touch.stickId = e.pointerId; touch.ox = touch.cx = x; touch.oy = touch.cy = y; }
  else { touch.hit = true; touch.btnDown = true; }
  try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer cannot be captured */ }
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== touch.stickId) return;
  const [x, y] = toLogical(e); let dx = x - touch.ox, dy = y - touch.oy; const d = Math.hypot(dx, dy), R = 70;
  if (d > R) { touch.ox += dx * (1 - R / d); touch.oy += dy * (1 - R / d); dx = x - touch.ox; dy = y - touch.oy; }
  touch.cx = x; touch.cy = y; touch.x = dx / R; touch.z = dy / R;
  if (Math.hypot(touch.x, touch.z) < 0.18) touch.x = touch.z = 0;
});
const touchUp = (e: PointerEvent): void => { if (e.pointerId === touch.stickId) { touch.stickId = null; touch.x = touch.z = 0; } else touch.btnDown = false; };
canvas.addEventListener('pointerup', touchUp); canvas.addEventListener('pointercancel', touchUp);

/** A person's input for this step, from the device in their seat. */
export function humanInput(p: Player): Input {
  const c = p.ctrl!;
  if (c[0] === 'k') {
    const ks = KEYSETS[+c[1]];
    const x = (down.has(ks.right) ? 1 : 0) - (down.has(ks.left) ? 1 : 0), z = (down.has(ks.down) ? 1 : 0) - (down.has(ks.up) ? 1 : 0);
    return { x, z, shove: ks.act.some(pressed) };
  }
  if (c === 't') return { x: touch.x, z: touch.z, shove: touch.hit };
  const pd = pads[+c[1]]; return { x: pd.x, z: pd.z, shove: pd.aHit };
}

/** Clears the one-step presses at the end of a step. */
export function endStep(): void {
  hit.clear();
  for (const pd of pads) pd.aHit = false;
  touch.hit = false;
  tap.on = false;
}
