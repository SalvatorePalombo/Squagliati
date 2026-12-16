// The game's state and entities: plain data, no browser.

/** Who drives a seat: keyboard set 0 or 1, gamepad 0 or 1, touch, or nobody (a bot). */
export type Ctrl = 'k0' | 'k1' | 'p0' | 'p1' | 't' | null;

/** One step's intent for a gelato. aim (radians) is set by bots when they shove. */
export interface Input { x: number; z: number; shove: boolean; aim?: number | null }

export interface Bot { t: number; ix: number; iz: number; shove: boolean; aim: number; tx: number; tz: number; shade: number }

/** The cast: every seat picks one; bots get one at random. */
export type CharKind = 'gelato' | 'granchio' | 'pinguino' | 'cocco' | 'paperella' | 'polpo' | 'coccodrillo'
  | 'riccio' | 'gufo' | 'scoiattolo' | 'volpe' | 'rana' | 'lumaca';
/** The worlds that can be played (src/game/mondi.ts has them all, open or not). */
export type WorldId = 'isola' | 'foresta';

export interface Player {
  i: number;
  ctrl: Ctrl;
  char: CharKind;
  bot: Bot | null;
  /** 'G1'..'G4' for a person, 'BOT' otherwise. */
  tag: string;
  name: string;
  x: number; z: number; vx: number; vz: number;
  /** Facing, a unit vector. */
  fx: number; fz: number;
  hp: number; hpMax: number;
  alive: boolean;
  /** Shove cooldown, s. */
  cool: number;
  /** Time left in the shove dash, s. */
  dash: number;
  hitSet: Set<number> | null;
  stun: number;
  squash: number;
  /** Time left in the sea, s (0 = on the beach). */
  sea: number;
  inShade: boolean;
  dripT: number;
  wins: number;
  /** Started this round with the trailing player's extra scoop. */
  helped: boolean;
  outAt: number;
  /** How high the balloon has lifted them, 0..1 (Palloncino). */
  lift: number;
  /** Why they are out of the round. */
  out: OutReason | null;
  /** Castelli: the bucket in hand, as the levels it is worth (0 = empty-handed). */
  carry: number;
  /** Castelli: time left digging at someone's castle, s (0 = not digging), and whose. */
  dig: number; digOn: number;
  /** Onde: height off the sand and vertical speed (a jump); s left being carried off by a high wave. */
  air: number; vy: number; swept: number;
  /** Onde: diving down in a ground pound (the action pressed again mid-air). */
  pound: boolean;
  /** On the Lungomare: the id of the hut they went into ('' = out on the boardwalk). */
  inside: string;
  /** Lucciole: fireflies in the jar; Miele: seconds holding the honey. ptsAt: when they last
   *  reached their count (an earlier one wins a tie). */
  pts: number; ptsAt: number;
}

export type OutReason = 'melted' | 'popped' | 'flown' | 'washed' | 'bonked';

/** What every shade has once its shape is worked out: centre, radii, and where it will be. */
interface ShadeShape { cx: number; cz: number; rx: number; rz: number; px: number; pz: number }
export interface Cloud extends ShadeShape { kind: 'cloud'; x: number; z: number; vx: number; vz: number }
export interface Umbrella extends ShadeShape {
  kind: 'umb'; x: number; z: number;
  fromX: number; fromZ: number; toX: number; toZ: number;
  /** Progress of a move 0..1, or -1 when standing. */
  hop: number;
  wait: number;
  tilt: number;
}
export type Shade = Cloud | Umbrella;

export interface Drip { x: number; z: number; r: number; c: number; t: number }

/** Which minigame a round plays. */
export type Mode = 'ombra' | 'palloncino' | 'castelli' | 'onde' // the Isola
  | 'pigne' | 'unduetre' | 'lucciole' | 'miele';                     // the Foresta

/** Onde: a wave crossing the island along (cos ang, sin ang). s is its front, measured along
 *  that line from the middle; a low one spans everything and is jumped, a high one covers the
 *  strip within `half` of `off` (measured across) and must be dodged. */
export interface Wave { ang: number; kind: 'low' | 'high'; off: number; half: number; s: number; speed: number; /** Who it already hit: once each. */ hit: number[]; /** Bots that will not see this one coming. */ fumble: number[] }

/** Castelli: each seat's sand castle, built a level per bucket. at is when it last changed. */
export interface Castle { x: number; z: number; lvl: number; at: number }
/** A bucket of sand lying on the beach, worth v levels (2 for sand dug from a rival castle). */
export interface Bucket { x: number; z: number; v: number }
/** A bucket in the air, thrown by `by` along (dx, dz); t runs 0..1 over the flight. */
export interface Throw { by: number; v: number; x0: number; z0: number; dx: number; dz: number; t: number; x: number; z: number }

/** Pioggia di pigne: a pine cone falling on (x, z); its shadow warns for `warn` s, t counts up. */
export interface Cone { x: number; z: number; t: number; warn: number; big: boolean }
/** Un, due, tre… Gufo!: where the owl looks. 'away' anyone may move; 'turn' it is turning
 *  round (a warning); 'watch' whoever moves is sent back. t counts down to the next. */
export interface Owl { look: 'away' | 'turn' | 'watch'; t: number; watched: number; /** Sent back during this watch: once each. */ caught: number[] }
/** Lucciole: a firefly drifting over the grass; it cannot be caught before `free` reaches 0
 *  (just dropped), nor by `from` for a little longer. */
export interface Fly { x: number; z: number; vx: number; vz: number; ph: number; free: number; from: number }
/** Miele e api: the honey pot (held, or lying on the grass and sliding to a stop) and the swarm. */
export interface Honey { holder: number; x: number; z: number; vx: number; vz: number; free: number }
export interface Swarm { x: number; z: number; wait: number }

export interface Balloon {
  holder: number;
  /** s it lasts; t counts up to it. */
  fuse: number;
  t: number;
  /** Who passed it last, and how long they stay immune. */
  lastFrom: number;
  immune: number;
  tickT: number;
}

export type Phase = 'title' | 'lineup' | 'studio' | 'intro' | 'fight' | 'win' | 'board' | 'hub';

export interface State {
  t: number;
  score: number;
  /** The ending's line: who won the match. */
  gained: string;
  phase: Phase;
  mode: Mode;
  /** The balloon in play, or null between a pop and the next one. */
  balloon: Balloon | null;
  /** s until the next balloon appears. */
  balloonGap: number;
  /** Castelli: the castles (one a team), loose buckets, buckets in the air, s to the next bucket. */
  castles: Castle[];
  /** Castelli: each seat's team, 0 or 1 (empty outside Castelli). */
  teams: number[];
  /** Everyone who won the round: one player, or a team of two. */
  winners: number[];
  buckets: Bucket[];
  throws: Throw[];
  bucketT: number;
  /** Onde: the waves out there, and s until the next one. */
  waves: Wave[];
  waveT: number;
  phaseT: number;
  round: number;
  players: Player[];
  shades: Shade[];
  drips: Drip[];
  msg: string;
  winner: number;
  /** The Foresta's minigames: falling cones and s to the next; the owl; the fireflies and s to
   *  the next; the honey and its swarm. */
  cones: Cone[]; coneT: number;
  owl: Owl;
  flies: Fly[]; flyT: number;
  honey: Honey | null; swarm: Swarm | null;
  /** The sun's sweep across the sky, radians. */
  sunAng: number;
  /** Time left in the freeze after a landed shove, s. */
  hitstop?: number;
  /** The current melt multiplier, for the HUD. */
  heat?: number;
}

export interface GameEvent { type: string; [k: string]: unknown }

export type SfxName = 'join' | 'shove' | 'hit' | 'splash' | 'melt' | 'win' | 'go' | 'pass' | 'pop' | 'tick' | 'flown' | 'menu' | 'pour' | 'dig' | 'throw' | 'jump' | 'wave' | 'slam'
  | 'cone' | 'whistle' | 'firefly' | 'buzz' | 'sting';
/** Moments the view and sound dress up: a shove's dash, a landed hit, a gelato melted away. */
export type FxName = 'shove' | 'hit' | 'melted' | 'pop' | 'pass' | 'pour' | 'dig' | 'drop' | 'slam';

/** What the options menu sets. */
export type Games = 'alternati' | Mode;
export type BotLevel = 'facili' | 'normali' | 'tosti';
/** world: where the match is played; its minigames take turns when games is 'alternati'. */
export interface Settings { wins: number; games: Games; bots: BotLevel; volume: number; world: WorldId }
