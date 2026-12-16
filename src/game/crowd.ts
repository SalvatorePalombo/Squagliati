// The studio audience round the arena: which reaction a game event earns, and when it is too soon
// for another. Pure logic, no drawing or sound: src/crowd3d.ts draws them, src/audio.ts voices them.
import type { GameEvent, State } from './types';

/** What the crowd does, from the smallest to the biggest. */
export type Reaction = 'tensione' | 'risata' | 'ooh' | 'applausi' | 'boato';
export const RANK: Record<Reaction, number> = { tensione: 0, risata: 1, ooh: 2, applausi: 3, boato: 4 };

/** The reaction one game event earns, or null if the crowd lets it pass. */
export function reactionTo(e: GameEvent): Reaction | null {
  switch (e.type) {
    case 'sea': case 'swamped': case 'stomp': return 'risata'; // a splash or a squashing: laughter
    case 'caught': case 'sting': return 'risata';               // sent back to the start, stung by the bees
    case 'bonk': return e.cone ? 'risata' : null;              // a pine cone on the head
    case 'melted': case 'popped': case 'flown': case 'bonked': return 'ooh';  // someone is out: a long "ooooh"
    case 'roundWin': return 'applausi';
    case 'matchWin': return 'boato';
    default: return null;
  }
}

/** The crowd's mood: its last reaction and when it came, in seconds of match time. */
export interface Crowd { last: Reaction | null; at: number; tensed: number }
export function makeCrowd(): Crowd { return { last: null, at: -1e9, tensed: -1 }; }

/** Whether `r` plays at time `now`: a bigger reaction always does; one no bigger than the last
 *  waits `gap` seconds, so a pile of splashes earns one laugh, not five. Records it if it plays. */
export function react(c: Crowd, r: Reaction, now: number, gap: number): boolean {
  if (c.last && RANK[r] <= RANK[c.last] && now - c.at < gap) return false;
  c.last = r; c.at = now; return true;
}

/** The "uuuh" of the last seconds of a timed round (roundTime 0: this game has no clock): once per round. */
export function tension(c: Crowd, st: State, roundTime: number, lead: number): boolean {
  if (roundTime <= 0 || st.phase !== 'fight' || lead <= 0) return false;
  if (st.phaseT < roundTime - lead || st.phaseT >= roundTime || c.tensed === st.round) return false;
  c.tensed = st.round; return true;
}
