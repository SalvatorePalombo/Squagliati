// The worlds of the story: each a snow globe on one of the six golden pedestals of the Gorgo's
// studio. Only the open ones can be played; the others show "Presto!" for now.

/** A world: its name, the colour of its globe while there is no picture, and whether it is open. */
export interface World { id: string; name: string; tint: string; open: boolean }
/** In the order of the pedestals, left to right. */
export const WORLDS: World[] = [
  { id: 'isola', name: 'Isola', tint: '#ffd23f', open: true },
  { id: 'foresta', name: 'Foresta', tint: '#4caf50', open: false },
  { id: 'neve', name: 'Neve', tint: '#cfeaff', open: false },
  { id: 'deserto', name: 'Deserto', tint: '#e8b060', open: false },
  { id: 'dolci', name: 'Dolcelandia', tint: '#ff8fc8', open: false },
  { id: 'abissi', name: 'Abissi', tint: '#3a7bd5', open: false },
];
/** The next world along from `i` in direction `d` (wrapping round). */
export const stepWorld = (i: number, d: number): number => (i + d + WORLDS.length) % WORLDS.length;
