// The 2D overlay over the 3D world: logical size, fitting to the window, and the drawing kit
// (text, rounded boxes, stars, scoop and sun icons). Every figure is drawn, never an emoji.

/** Logical height is fixed; the logical width follows the window, so the game fills any screen. */
export const H = 720;
export let W = 1280;
/** Fredoka for everything (src/fonts.ts loads it); the system font only until it is ready. */
export const FONT = '"Fredoka", "Trebuchet MS", "Verdana", sans-serif';
/** Luckiest Guy for titles and big messages: any text drawn from this size up. */
export const TITLE_FONT = '"Luckiest Guy", "Fredoka", "Trebuchet MS", sans-serif';
export const TITLE_SIZE = 34;

export const wrap = document.getElementById('wrap') as HTMLDivElement;
export const world = document.getElementById('world') as HTMLCanvasElement;
export const canvas = document.getElementById('game') as HTMLCanvasElement;
export const ctx = canvas.getContext('2d')!;

/** Fits both canvases to the window; onSize sizes the 3D renderer to match. */
export function fit(onSize: (cssW: number, cssH: number) => void): void {
  const cw = Math.max(1, innerWidth), ch = Math.max(1, innerHeight);
  W = Math.round(H * cw / ch);
  const s = ch / H, r = s * (devicePixelRatio || 1);
  canvas.width = Math.round(W * r); canvas.height = Math.round(H * r);
  for (const c of [canvas, world]) { c.style.width = cw + 'px'; c.style.height = ch + 'px'; }
  wrap.style.width = cw + 'px'; wrap.style.height = ch + 'px';
  ctx.setTransform(r, 0, 0, r, 0, 0);
  onSize(cw, ch);
}

/** Full screen where the browser allows it (a click, a tap or a key must start it). */
export function toggleFullscreen(): void {
  try {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  } catch { /* not allowed here: the game still fills the window */ }
}

export function text(s: string, x: number, y: number, size: number, c: string, align: CanvasTextAlign = 'center', outline: string | null = null): void {
  ctx.font = size >= TITLE_SIZE ? `${size}px ${TITLE_FONT}` : `600 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (outline) { ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = outline; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = c; ctx.fillText(s, x, y);
}
export function rrect(x: number, y: number, w: number, h: number, r: number, fill?: string | null, stroke?: string): void {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}
/** A little gold cup, for the cups won in a hut. */
export function cup2d(x: number, y: number, r: number): void {
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#7a4a10'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y - r); ctx.quadraticCurveTo(x + r, y + r * 0.3, x, y + r * 0.4); ctx.quadraticCurveTo(x - r, y + r * 0.3, x - r, y - r); ctx.fill(); ctx.stroke();
  ctx.fillRect(x - r * 0.15, y + r * 0.35, r * 0.3, r * 0.5); ctx.fillRect(x - r * 0.55, y + r * 0.8, r * 1.1, r * 0.3);
}
export function star2d(x: number, y: number, r: number, fill: string): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = 'rgba(60,30,10,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
}
/** A scoop with a drip: the HUD's life icon. */
export function scoopIcon(x: number, y: number, r: number, fill: string): void {
  ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.95, Math.PI * 0.05);
  ctx.lineTo(x + r * 0.9, y + r * 0.35); ctx.quadraticCurveTo(x + r * 0.55, y + r * 0.2, x + r * 0.35, y + r * 0.5);
  ctx.quadraticCurveTo(x + r * 0.2, y + r * 1.05, x + r * 0.02, y + r * 0.5); ctx.quadraticCurveTo(x - r * 0.4, y + r * 0.3, x - r * 0.9, y + r * 0.4);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = 'rgba(60,30,10,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
}
/** A small arrow pointing left (-1) or right (1). */
export function arrow2d(x: number, y: number, dir: number, r: number, fill: string): void {
  ctx.beginPath(); ctx.moveTo(x + dir * r, y); ctx.lineTo(x - dir * r * 0.6, y - r); ctx.lineTo(x - dir * r * 0.6, y + r); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
}
/** A balloon on a string: the HUD's Palloncino icon. */
export function balloonIcon(x: number, y: number, r: number): void {
  ctx.beginPath(); ctx.moveTo(x, y + r * 1.1); ctx.quadraticCurveTo(x + r * 0.5, y + r * 1.8, x - r * 0.2, y + r * 2.4);
  ctx.strokeStyle = '#fff7e8'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.85, r * 1.05, 0, 0, Math.PI * 2); ctx.fillStyle = '#ff4f6d'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.4, r * 0.18, r * 0.3, -0.5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill();
}
/** A curling wave, for the HUD. */
export function waveIcon(x: number, y: number, r: number): void {
  ctx.beginPath(); ctx.moveTo(x - r * 1.3, y + r * 0.7);
  ctx.quadraticCurveTo(x - r * 0.6, y - r * 1.1, x + r * 0.5, y - r * 0.6);
  ctx.quadraticCurveTo(x - r * 0.1, y - r * 0.2, x + r * 0.2, y + r * 0.2);
  ctx.quadraticCurveTo(x + r * 0.8, y + r * 0.7, x + r * 1.3, y + r * 0.7); ctx.closePath();
  ctx.fillStyle = '#4cc6ff'; ctx.fill(); ctx.strokeStyle = '#fff7e8'; ctx.lineWidth = 1.5; ctx.stroke();
}
/** A little beach bucket with sand heaped in it, for the HUD. */
export function bucketIcon(x: number, y: number, r: number, color: string): void {
  ctx.beginPath(); ctx.ellipse(x, y - r * 0.55, r * 0.95, r * 0.45, 0, Math.PI, 0); ctx.fillStyle = '#e9ad48'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - r, y - r * 0.55); ctx.lineTo(x + r, y - r * 0.55); ctx.lineTo(x + r * 0.7, y + r); ctx.lineTo(x - r * 0.7, y + r); ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - r * 0.55, r * 1.05, Math.PI * 1.1, Math.PI * 1.9); ctx.strokeStyle = '#fff7e8'; ctx.lineWidth = 1.5; ctx.stroke();
}
export function sun2d(x: number, y: number, r: number, heat: number): void {
  ctx.save(); ctx.translate(x, y);
  for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.fillStyle = heat > 1.25 ? '#ff7a2f' : '#ffb52e'; ctx.beginPath(); ctx.moveTo(r * 0.9, -r * 0.18); ctx.lineTo(r * 1.5, 0); ctx.lineTo(r * 0.9, r * 0.18); ctx.fill(); }
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = '#ffd23f'; ctx.fill();
  ctx.fillStyle = '#7a3b10'; ctx.fillRect(-r * 0.45, -r * 0.2, r * 0.3, r * 0.14); ctx.fillRect(r * 0.15, -r * 0.2, r * 0.3, r * 0.14);
  ctx.beginPath(); ctx.arc(0, r * 0.15, r * 0.4, 0.2, Math.PI - 0.2); ctx.strokeStyle = '#7a3b10'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}
/** A glowing firefly, for the Lucciole HUD. */
export function firefly2d(x: number, y: number, r: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2);
  g.addColorStop(0, 'rgba(255,250,170,1)'); g.addColorStop(0.35, 'rgba(255,240,120,.8)'); g.addColorStop(1, 'rgba(255,240,120,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fffbd0'; ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, Math.PI * 2); ctx.fill();
}
/** A honey pot, for the Miele HUD. */
export function honey2d(x: number, y: number, r: number): void {
  ctx.fillStyle = '#e0a030'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.15, r, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a0602a'; ctx.fillRect(x - r * 0.65, y - r * 1.05, r * 1.3, r * 0.4);
  ctx.fillStyle = '#ffd46a'; ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.1, r * 0.22, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
}
/** A leaf, for the Foresta's games. */
export function leaf2d(x: number, y: number, r: number): void {
  ctx.fillStyle = '#7ec84a'; ctx.beginPath(); ctx.moveTo(x - r * 1.2, y + r * 0.6);
  ctx.quadraticCurveTo(x - r * 0.9, y - r * 1.1, x + r * 1.2, y - r * 0.7); ctx.quadraticCurveTo(x + r * 0.6, y + r * 0.9, x - r * 1.2, y + r * 0.6); ctx.fill();
  ctx.strokeStyle = '#3f7a2a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - r * 1.1, y + r * 0.5); ctx.lineTo(x + r * 0.9, y - r * 0.5); ctx.stroke();
}
