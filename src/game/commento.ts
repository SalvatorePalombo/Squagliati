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
  ombra:      { face: 'furbo', rank: 0, texts: ['Il sole è acceso. Chi si squaglia per primo?', 'Ombra per pochi. Gli altri? Gelato fuso!', 'Ho alzato il sole al massimo. Prego!'] },
  palloncino: { face: 'furbo', rank: 0, texts: ['Il palloncino scoppierà. A chi? Hehehe…', 'Passatelo, se avete il coraggio!', 'Scommetto che scoppia in faccia al più lento!'] },
  castelli:   { face: 'furbo', rank: 0, texts: ['Costruite pure. Tanto ve li distruggono!', 'Squadre! Fate finta di andare d\'accordo!', 'Castelli di sabbia… come i vostri sogni!'] },
  onde:       { face: 'furbo', rank: 0, texts: ['Ho ordinato onde enormi. Buon bagno!', 'Chi sa nuotare? Nessuno? Perfetto!', 'Il mare ha fame stasera!'] },
  pigne:      { face: 'furbo', rank: 0, texts: ['Piovono pigne! Ombrelli vietati!', 'Guardate in alto… o meglio, a terra!', 'Ho scosso gli alberi. Divertitevi!'] },
  unduetre:   { face: 'furbo', rank: 0, texts: ['Un, due, tre… e chi si muove ricomincia!', 'Il gufo vede tutto. Anche voi.', 'Piano piano, lumache!'] },
  lucciole:   { face: 'furbo', rank: 0, texts: ['Spengo il sole! Acchiappate le lucciole!', 'Barattoli pieni, cuori vuoti!', 'Di notte si ruba meglio, eh?'] },
  miele:      { face: 'furbo', rank: 0, texts: ['Il miele è vostro… le api no!', 'Chi tiene il vaso viene punto. Bello!', 'Ronzii in arrivo!'] },
  bonk:       { face: 'risucchio', rank: 1, texts: ['Pigna in testa a {chi}! Toc!', '{chi} colpito! Che mira, natura!', 'Bonk! {chi} vede le stelline!'] },
  caught:     { face: 'furbo', rank: 1, texts: ['{chi} si è mosso! Tutto da capo!', 'Visto! {chi}, torna indietro!', '{chi}, il gufo non perdona!'] },
  sting:      { face: 'risucchio', rank: 1, texts: ['Le api pungono {chi}! Ahia!', '{chi} punto sul sedere! Hahaha!', 'Bzzz! {chi} molla il miele!'] },
  bonked:     { face: 'risucchio', rank: 2, texts: ['{chi} è fuori! Troppe pigne!', 'Addio {chi}, sepolto di pigne!'] },
  sea:        { face: 'risucchio', rank: 1, texts: ['{chi} affoga in diretta! Che ascolti!', 'Bagnetto per {chi}! Sapone incluso!', '{chi} in acqua… i pesci ringraziano!', 'Glu glu glu, {chi}!'] },
  swamped:    { face: 'risucchio', rank: 1, texts: ['{chi} spazzato via come una briciola!', 'L\'onda si mangia {chi}! Gnam!', '{chi}, il mare ti odia!'] },
  stomp:      { face: 'furbo', rank: 1, texts: ['{chi} spiaccicato come una frittella!', 'Calpestato! {chi}, rialzati… se puoi!', '{chi} fa da tappeto! Hahaha!'] },
  tensione:   { face: 'furbo', rank: 1, texts: ['Ultimi secondi! Qualcuno piangerà!', 'Tic tac… sento odore di sconfitta!', 'Sbrigatevi, lumache!'] },
  melted:     { face: 'risucchio', rank: 2, texts: ['{chi} è una pozzanghera! Che tristezza!', 'Addio {chi}! Qualcuno prenda una cannuccia!', '{chi} squagliato! Lo serviamo in coppetta?'] },
  popped:     { face: 'risucchio', rank: 2, texts: ['BUM! {chi} si è fatto saltare!', '{chi} esploso! Che spettacolo!', 'Scoppiato in faccia a {chi}! Bellissimo!'] },
  flown:      { face: 'risucchio', rank: 2, texts: ['{chi} vola via! Non tornare!', 'Ciao ciao {chi}! Mandaci una cartolina!', '{chi} decolla! Volo di sola andata!'] },
  roundWin:   { face: 'presentatore', rank: 3, texts: ['Round a {chi}! Fortuna, ovviamente.', '{chi} vince il round. Gli altri? Imbarazzanti!', 'Applausi per {chi}! E fischi per tutti gli altri!'] },
  matchWin:   { face: 'presentatore', rank: 4, texts: ['{chi} VINCE! Gli altri restano nella mia collezione!', 'Campione: {chi}! Ma non illuderti…', '{chi} vince! Gli altri? Nel vetro per sempre!'] },
};

/** Which entry an event calls for, and the index of the player (or team) it is about. */
export function lineKey(e: GameEvent): { key: string; who: number; team: boolean } | null {
  switch (e.type) {
    case 'round': return typeof e.mode === 'string' && e.mode in LINES ? { key: e.mode, who: -1, team: false } : null;
    case 'stomp': return { key: 'stomp', who: e.on as number, team: false };
    case 'bonk': return e.cone ? { key: 'bonk', who: e.on as number, team: false } : null;
    case 'caught': case 'sting': case 'bonked': return { key: e.type, who: e.p as number, team: false };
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
