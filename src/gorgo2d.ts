// The Gorgo commenting a match: his portrait (the faceless bust from the Gemini sheet, with one of
// his face stickers on it) pops up under the scores with a speech bubble. src/game/commento.ts
// picks the line; this draws it on the overlay canvas.
import { FONT, W, ctx, rrect } from './screen';
import { SHOW, type Face, type Talk } from './game/commento';
import bustoUrl from './models/gorgo-busto';
import facciaNormale from './models/faccia-normale';
import facciaPresentatore from './models/faccia-presentatore';
import facciaFurbo from './models/faccia-furbo';
import facciaRisucchio from './models/faccia-risucchio';

const img = (src: string): HTMLImageElement => { const i = new Image(); i.src = src; return i; };
const bust = img(bustoUrl);
const faces: Record<Face, HTMLImageElement> = { normale: img(facciaNormale), presentatore: img(facciaPresentatore), furbo: img(facciaFurbo), risucchio: img(facciaRisucchio) };
/** On the bust (440 × 460 px): where the face goes and how wide. */
const FACE = { x: 225, y: 238, w: 190 };
/** Letters typed per second in the bubble. */
const TYPE = 34;

/** Draws the Gorgo saying `talk`'s line at time `now`, his portrait `h` tall with its top-left at
 *  (x, y). He slides in, bobs, and his face bounces while the line is being typed. */
export function drawGorgoTalk(talk: Talk, now: number, x: number, y: number, h: number): void {
  const line = talk.line, s = now - talk.at;
  if (!line || s < 0 || s >= SHOW || !bust.complete || !bust.naturalWidth) return;
  const inK = Math.min(1, s / 0.25), outK = Math.min(1, (SHOW - s) / 0.3), k = Math.min(inK, outK);
  const ease = 1 - (1 - k) ** 3, w = h * bust.naturalWidth / bust.naturalHeight, sc = h / bust.naturalHeight;
  const typed = Math.min(line.text.length, Math.floor(s * TYPE)), talking = typed < line.text.length;
  ctx.save(); ctx.globalAlpha = k;
  ctx.translate(x - (1 - ease) * (w + 20), y + Math.sin(now * 2.4) * 3); // slides in from the left
  ctx.drawImage(bust, 0, 0, w, h);
  const f = faces[line.face];
  if (f.complete && f.naturalWidth) {
    const fw = FACE.w * sc, fh = fw * f.naturalHeight / f.naturalWidth, bounce = talking ? 1 + Math.abs(Math.sin(s * 16)) * 0.06 : 1;
    ctx.save(); ctx.translate(FACE.x * sc, FACE.y * sc); ctx.scale(1, bounce); ctx.drawImage(f, -fw / 2, -fh / 2, fw, fh); ctx.restore();
  }
  // the bubble, its tail pointing at his mouth
  let size = Math.max(16, h * 0.15);
  ctx.font = `600 ${size}px ${FONT}`;
  const room = W - x - w * 0.92 - 24 - size * 1.4, full = ctx.measureText(line.text).width;
  if (full > room) { size *= room / full; ctx.font = `600 ${size}px ${FONT}`; } // a long line on a narrow screen: smaller type
  const tw = ctx.measureText(line.text).width, bx = w * 0.92, by = h * 0.18, bw = tw + size * 1.4, bh = size * 2.1;
  ctx.beginPath(); ctx.moveTo(bx + 6, by + bh * 0.55); ctx.lineTo(w * 0.7, h * 0.52); ctx.lineTo(bx + 6, by + bh * 0.85); ctx.closePath();
  ctx.fillStyle = '#fff7e8'; ctx.fill();
  rrect(bx, by, bw, bh, bh / 2.4, '#fff7e8', '#2b1a12');
  ctx.fillStyle = '#2b1a12'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(line.text.slice(0, typed), bx + size * 0.7, by + bh / 2 + 1);
  ctx.restore();
}
