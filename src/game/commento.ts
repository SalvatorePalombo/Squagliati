// The Gorgo's commentary during a match: a short line for what just happened, in a speech bubble
// beside his portrait. Pure logic: which line, with which face, and when it is too soon for
// another. main.ts draws the bubble, src/audio.ts says it in Gorgo-speak.
import type { GameEvent } from './types';

/** His faces (assets/gorgo/faccia-*.webp). */
export type Face = 'normale' | 'presentatore' | 'furbo' | 'risucchio';
/** One line: what he says, the face he says it with, and how big a moment it is (a bigger one
 *  talks over a smaller one; a smaller one waits). */
export interface Line { text: string; face: Face; rank: number }

/** What he can say, by event; {chi} is who it happened to. */
export const LINES: Record<string, { face: Face; rank: number; texts: string[] }> = {
  ombra:      { face: 'presentatore', rank: 0, texts: ['Cercate l\'ombra, o vi squagliate!', 'Il sole picchia! Tutti all\'ombra!'] },
  palloncino: { face: 'furbo', rank: 0, texts: ['Passatevi il palloncino… se ci riuscite!', 'Chi tiene il palloncino? Hehehe!'] },
  castelli:   { face: 'presentatore', rank: 0, texts: ['Squadre pronte! Difendete i castelli!', 'Secchielli in mano, si costruisce!'] },
  onde:       { face: 'furbo', rank: 0, texts: ['Arrivano le onde! Saltate!', 'Mare mosso stasera, eh?'] },
  sea:        { face: 'risucchio', rank: 1, texts: ['Splash! {chi} fa il bagno!', 'Che tuffo, {chi}!', '{chi} in acqua! Hahaha!'] },
  swamped:    { face: 'risucchio', rank: 1, texts: ['L\'onda si prende {chi}!', '{chi} travolto dall\'onda!'] },
  stomp:      { face: 'furbo', rank: 1, texts: ['{chi} fatto a frittella!', 'Schiacciato! Povero {chi}!'] },
  tensione:   { face: 'furbo', rank: 1, texts: ['Ultimi secondi!', 'Tic tac, tic tac…'] },
  melted:     { face: 'risucchio', rank: 2, texts: ['{chi} si è squagliato!', 'Addio {chi}… tutto sciolto!'] },
  popped:     { face: 'risucchio', rank: 2, texts: ['BUM! Il palloncino di {chi}!', 'Scoppiato in faccia a {chi}!'] },
  flown:      { face: 'risucchio', rank: 2, texts: ['{chi} vola via! Ciao ciao!', 'Arrivederci, {chi}!'] },
  roundWin:   { face: 'presentatore', rank: 3, texts: ['Round a {chi}!', '{chi} si prende il round!'] },
  matchWin:   { face: 'presentatore', rank: 4, texts: ['{chi} VINCE! Applausi!', 'Campione della serata: {chi}!'] },
};

/** Which entry an event calls for, and the index of the player (or team) it is about. */
export function lineKey(e: GameEvent): { key: string; who: number; team: boolean } | null {
  switch (e.type) {
    case 'round': return typeof e.mode === 'string' && e.mode in LINES ? { key: e.mode, who: -1, team: false } : null;
    case 'stomp': return { key: 'stomp', who: e.on as number, team: false };
    case 'roundWin': return (e.p as number) >= 0 ? { key: 'roundWin', who: e.p as number, team: false } : { key: 'roundWin', who: e.team as number, team: true };
    case 'sea': case 'swamped': case 'melted': case 'popped': case 'flown': case 'matchWin': return { key: e.type, who: e.p as number, team: false };
    default: return null;
  }
}

/** The line for `key` about `who` (a name already), avoiding `last`; `pick(n)` chooses 0..n-1. */
export function lineFor(key: string, who: string, last: string, pick: (n: number) => number): Line {
  const L = LINES[key], fresh = L.texts.map(t => t.replace('{chi}', who)).filter(t => t !== last);
  return { text: fresh[pick(fresh.length)], face: L.face, rank: L.rank };
}

/** On screen this long (s), and a smaller line waits this long after one. */
export const SHOW = 2.6;
/** The bubble now: its line and when it started. */
export interface Talk { line: Line | null; at: number }
/** Whether a line of `rank` may start at `now`: over a smaller or finished one, never over a bigger
 *  one still showing; one no bigger waits until the current has been read. */
export function mayTalk(t: Talk, rank: number, now: number): boolean {
  if (!t.line || now - t.at >= SHOW) return true;
  return rank > t.line.rank;
}
