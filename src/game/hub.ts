// The Lungomare: the hub the players walk along to choose what to play, seen from the side. The
// scenery is a painted backdrop (design/lungomare-composto.png, made with Gemini); the
// characters walk on the strip of boardwalk in front of its huts. Each minigame has a hut: walk to
// its door and press the action to go in, press again to come out. When every person is inside
// the same hut, a short countdown starts it. No browser here, so Vitest checks the rules in Node.
import type { Mode } from './types';

/** The backdrop and how it sits in the world: its size in pixels, how many world units tall it
 *  stands, and how far the camera looks down at the boardwalk (radians). */
export const BACKDROP = { w: 1493, h: 640, worldH: 12, tilt: 0.35 } as const;
/** World units per backdrop pixel. */
export const PX = BACKDROP.worldH / BACKDROP.h;
/** A backdrop column as a world x (the picture is centred on x = 0). */
export const colToX = (col: number): number => (col - BACKDROP.w / 2) * PX;
/** A backdrop row as the world depth z of the boardwalk drawn there: with the camera looking down
 *  by `tilt`, a point on the ground at depth z shows -z·sin(tilt) above the picture's middle. */
export const rowToZ = (row: number): number => (BACKDROP.h / 2 - row) * PX / -Math.sin(BACKDROP.tilt);

/** Where one can walk: the boardwalk between the huts' feet and its front edge, end to end. */
export const WALK = { x0: colToX(40), x1: colToX(1440), zBack: rowToZ(470), zFront: rowToZ(526) };

/** What a door does: play one minigame, play the island's challenge (all four in turn), open the
 *  options, or take the boat to the next world. */
export type DoorKind = 'game' | 'sfida' | 'opzioni' | 'barca';

/** A door on the Lungomare. */
export interface Door {
  id: string;
  kind: DoorKind;
  /** The minigame a 'game' door plays. */
  game?: Mode;
  /** Its name, shown big over the hut when someone stands at its door, and what one does there. */
  label: string; blurb: string;
  /** Where it stands, in backdrop pixels: the door's middle and its foot; the plaque's middle. */
  col: number; foot: number; plaque: [number, number];
  /** Its colour (CSS), for its name and its counter. */
  color: string;
}

/** The island's Lungomare: the options kiosk at the left, the four huts with the challenge in the
 *  middle, the jetty with the boat to the Foresta at the right. */
export const ISOLA_DOORS: Door[] = [
  { id: 'opzioni', kind: 'opzioni', label: 'Opzioni', blurb: 'Round, bot e volume', col: 150, foot: 470, plaque: [158, 320], color: '#e9b77a' },
  { id: 'ombra', kind: 'game', game: 'ombra', label: 'Ombra contesa', blurb: 'Resta all\'ombra!', col: 372, foot: 466, plaque: [371, 337], color: '#ff9a52' },
  { id: 'palloncino', kind: 'game', game: 'palloncino', label: 'Palloncino', blurb: 'Passalo prima che scoppi!', col: 541, foot: 466, plaque: [540, 336], color: '#ff8fb0' },
  { id: 'sfida', kind: 'sfida', label: "Sfida dell'Isola", blurb: 'Tutti e quattro i giochi', col: 746, foot: 468, plaque: [748, 296], color: '#ffd23f' },
  { id: 'castelli', kind: 'game', game: 'castelli', label: 'Castelli di sabbia', blurb: 'A squadre: costruisci e ruba!', col: 951, foot: 466, plaque: [952, 336], color: '#7ee0b8' },
  { id: 'onde', kind: 'game', game: 'onde', label: 'Onde', blurb: 'Salta le onde!', col: 1131, foot: 466, plaque: [1132, 336], color: '#7cc8ff' },
  { id: 'barca', kind: 'barca', label: 'Foresta', blurb: 'Arriva presto!', col: 1270, foot: 470, plaque: [1338, 392], color: '#c8935a' },
];

/** How close (world units, across) one must stand to a door to go in. */
export const DOOR_REACH = 0.7;

/** The door someone at x can go in by, or null. */
export function doorAt(doors: readonly Door[], x: number): Door | null {
  let best: Door | null = null, bd = DOOR_REACH;
  for (const d of doors) { const dx = Math.abs(colToX(d.col) - x); if (dx <= bd) { bd = dx; best = d; } }
  return best;
}

/** The door every person is inside, when they are all inside the same one; else null. Bots never
 *  count: they only fill the seats. With nobody, nothing is chosen. */
export function consensus(doors: readonly Door[], insides: readonly string[]): Door | null {
  if (!insides.length || !insides[0]) return null;
  if (!insides.every(id => id === insides[0])) return null;
  return doors.find(d => d.id === insides[0]) ?? null;
}

/** How many people are inside each door, for the counters on the huts. */
export function headcount(insides: readonly string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const id of insides) if (id) m.set(id, (m.get(id) ?? 0) + 1);
  return m;
}

/** Keeps a point on the boardwalk. */
export function onWalk(x: number, z: number): [number, number] {
  return [Math.min(WALK.x1, Math.max(WALK.x0, x)), Math.min(WALK.zFront, Math.max(WALK.zBack, z))];
}
