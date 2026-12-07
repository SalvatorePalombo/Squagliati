// The game's state and entities: plain data, no browser.

/** Who drives a seat: keyboard set 0 or 1, gamepad 0 or 1, touch, or nobody (a bot). */
export type Ctrl = 'k0' | 'k1' | 'p0' | 'p1' | 't' | null;

/** One step's intent for a gelato. aim (radians) is set by bots when they shove. */
export interface Input { x: number; z: number; shove: boolean; aim?: number | null }

export interface Bot { t: number; ix: number; iz: number; shove: boolean; aim: number; tx: number; tz: number; shade: number }

/** The cast: every seat picks one; bots get one at random. */
export type CharKind = 'gelato' | 'granchio' | 'pinguino' | 'cocco' | 'paperella' | 'polpo' | 'coccodrillo';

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
}

export type OutReason = 'melted' | 'popped' | 'flown';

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
export type Mode = 'ombra' | 'palloncino';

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

export type Phase = 'title' | 'lineup' | 'intro' | 'fight' | 'win' | 'board';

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
  phaseT: number;
  round: number;
  players: Player[];
  shades: Shade[];
  drips: Drip[];
  msg: string;
  winner: number;
  /** The sun's sweep across the sky, radians. */
  sunAng: number;
  /** Time left in the freeze after a landed shove, s. */
  hitstop?: number;
  /** The current melt multiplier, for the HUD. */
  heat?: number;
}

export interface GameEvent { type: string; [k: string]: unknown }

export type SfxName = 'join' | 'shove' | 'hit' | 'splash' | 'melt' | 'win' | 'go' | 'pass' | 'pop' | 'tick' | 'flown' | 'menu';
/** Moments the view and sound dress up: a shove's dash, a landed hit, a gelato melted away. */
export type FxName = 'shove' | 'hit' | 'melted' | 'pop' | 'pass';

/** What the options menu sets. */
export type Games = 'alternati' | 'ombra' | 'palloncino';
export type BotLevel = 'facili' | 'normali' | 'tosti';
export interface Settings { wins: number; games: Games; bots: BotLevel; volume: number }
