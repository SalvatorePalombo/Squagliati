// Seat colours (three.js hex and CSS, and a darker rim) and the cast of characters.
import type { CharKind, WorldId } from './types';

export const PCOL = [0xff6f91, 0x52d8a8, 0xffd23f, 0x8f7bff];
export const PCSS = ['#ff6f91', '#52d8a8', '#ffd23f', '#9d8cff'];
/** Castelli's two teams: colour (three.js, CSS) and name. */
export const TCOL = [0xff8a3d, 0x3dbdff];
export const TCSS = ['#ff9a52', '#4cc6ff'];
export const TNAME = ['Squadra Arancio', 'Squadra Azzurra'];
export const PDARK = [0xc94468, 0x2ea67b, 0xd9a514, 0x5f4fd1];

/** Each world's inhabitants (design/game-brief.md, Storia): a world's become playable everywhere
 *  once it has been won. */
export const CAST_OF: Record<WorldId, CharKind[]> = {
  isola: ['gelato', 'granchio', 'coccodrillo', 'pinguino', 'cocco', 'paperella', 'polpo'],
  foresta: ['riccio', 'gufo', 'scoiattolo', 'volpe', 'rana', 'lumaca'],
};
/** Everyone, in the order the character select shows them. */
export const ALL_CHARS: CharKind[] = [...CAST_OF.isola, ...CAST_OF.foresta];
/** Who can be picked now: the Isola's, plus every won world's. Set by unlockCast. */
export const CHARS: CharKind[] = [...CAST_OF.isola];
/** Makes the inhabitants of the won worlds playable (the select and the bots both use CHARS). */
export function unlockCast(won: readonly WorldId[]): void {
  CHARS.length = 0; CHARS.push(...CAST_OF.isola);
  for (const w of won) if (w !== 'isola') CHARS.push(...CAST_OF[w]);
}
export const CHAR_NAME: Record<CharKind, string> = {
  gelato: 'Gelato', granchio: 'Granchio', pinguino: 'Pinguino', cocco: 'Cocco', paperella: 'Paperella', polpo: 'Polpo', coccodrillo: 'Coccodrillo',
  riccio: 'Riccio', gufo: 'Gufo', scoiattolo: 'Scoiattolo', volpe: 'Volpe', rana: 'Rana', lumaca: 'Lumaca',
};
