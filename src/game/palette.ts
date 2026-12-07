// Seat colours (three.js hex and CSS, and a darker rim) and the cast of characters.
import type { CharKind } from './types';

export const PCOL = [0xff6f91, 0x52d8a8, 0xffd23f, 0x8f7bff];
export const PCSS = ['#ff6f91', '#52d8a8', '#ffd23f', '#9d8cff'];
/** Castelli's two teams: colour (three.js, CSS) and name. */
export const TCOL = [0xff8a3d, 0x3dbdff];
export const TCSS = ['#ff9a52', '#4cc6ff'];
export const TNAME = ['Squadra Arancio', 'Squadra Azzurra'];
export const PDARK = [0xc94468, 0x2ea67b, 0xd9a514, 0x5f4fd1];

/** The cast, in the order the character select shows it. */
export const CHARS: CharKind[] = ['gelato', 'granchio', 'coccodrillo', 'pinguino', 'cocco', 'paperella', 'polpo'];
export const CHAR_NAME: Record<CharKind, string> = {
  gelato: 'Gelato', granchio: 'Granchio', pinguino: 'Pinguino', cocco: 'Cocco', paperella: 'Paperella', polpo: 'Polpo', coccodrillo: 'Coccodrillo',
};
