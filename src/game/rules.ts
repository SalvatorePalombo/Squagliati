// The core loop's pure rules: no browser, no state of their own, so Vitest runs them in Node.
import type { Games, Mode, Shade, WorldId } from './types';

/** Simulation step in seconds: motion is per second, never per frame. */
export const STEP = 1 / 60;

/** A seeded random number generator (mulberry32). Every gameplay random call reads one. */
export function makeRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ShadeTune { minShade: number; shrinkPerRound: number }
/** How big the shade is this round: it shrinks each round down to a floor. */
export function shadeScale(round: number, t: ShadeTune): number {
  return Math.max(t.minShade, 1 - t.shrinkPerRound * (round - 1));
}

export interface CloudTune { cloudSpeed: number; speedPerRound: number }
/** Cloud speed this round: faster each round. */
export function cloudSpeed(round: number, t: CloudTune): number {
  return t.cloudSpeed * (1 + t.speedPerRound * (round - 1));
}

export interface HeatTune { heatRamp: number; lateSunRound: number; lateSunMult: number }
/** The melt multiplier: it grows with the round's time, and late rounds bite harder. */
export function heat(phaseT: number, round: number, t: HeatTune): number {
  return (1 + t.heatRamp * phaseT) * (round >= t.lateSunRound ? t.lateSunMult : 1);
}

export interface MeltTune { meltSun: number; meltShade: number }
/** hp lost per second: the sun's rate times the heat, a small share of it in the shade. */
export function meltPerSecond(mult: number, inShade: boolean, t: MeltTune): number {
  return t.meltSun * mult * (inShade ? t.meltShade : 1);
}

/** True when the point is inside any shade's ellipse. */
export function inShade(shades: readonly Shade[], x: number, z: number): boolean {
  for (const s of shades) { const dx = (x - s.cx) / s.rx, dz = (z - s.cz) / s.rz; if (dx * dx + dz * dz <= 1) return true; }
  return false;
}

/** Scoops shown for an hp: at least one while alive, at most four. */
export function scoopCount(hp: number, hpPerScoop: number): number {
  return Math.min(4, Math.max(1, Math.ceil(hp / hpPerScoop)));
}

/** Who gets the trailing player's help: those on the fewest wins, when someone is ahead. */
export function trailing(wins: readonly number[], bonus: number): boolean[] {
  const minW = Math.min(...wins), maxW = Math.max(...wins);
  return wins.map(w => maxW > minW && w === minW && bonus > 0);
}

/** The round's winner: the last one standing, else the highest hp among those who just melted. */
export function roundWinner(alive: readonly { i: number }[], before: readonly { i: number; hp: number }[]): number | null {
  if (alive.length === 1) return alive[0].i;
  if (alive.length === 0) { const b = [...before].sort((a, c) => c.hp - a.hp); return b.length ? b[0].i : -1; }
  return null;
}

/** Each world's minigames, in the order 'alternati' takes them. */
export const ROTATIONS: Record<WorldId, readonly Mode[]> = {
  isola: ['ombra', 'palloncino', 'castelli', 'onde'],
  foresta: ['pigne', 'unduetre', 'lucciole', 'miele'],
};
/** The Isola's, kept under its old name. */
export const ROTATION = ROTATIONS.isola;

/** Which minigame a round plays: one chosen, or the world's in turn from its first. */
export function modeFor(round: number, games: Games, world: WorldId = 'isola'): Mode {
  if (games !== 'alternati') return games;
  const r = ROTATIONS[world];
  return r[(round - 1) % r.length];
}

/** How many Palloncino rounds have been played up to this one (1 for the first). */
export function balloonRoundIndex(round: number, games: Games): number {
  let n = 0;
  for (let r = 1; r <= round; r++) if (modeFor(r, games) === 'palloncino') n++;
  return n;
}

export interface WaveTune { waveEvery: number; waveEveryMin: number; waveRamp: number; waveSpeed: number }
/** Onde: seconds between waves and their speed (+2% a second), both pressing harder as the round goes on. */
export function wavePace(phaseT: number, t: WaveTune): { every: number; speed: number } {
  return { every: Math.max(t.waveEveryMin, t.waveEvery - t.waveRamp * phaseT), speed: t.waveSpeed * (1 + 0.02 * phaseT) };
}

/** Onde: does the wave's front cross this point between s0 and s1, and is the point in its path?
 *  A low wave misses whoever is up in the air above `clear`. */
export function waveHits(w: { ang: number; kind: 'low' | 'high'; off: number; half: number }, s0: number, s1: number, x: number, z: number, air: number, clear: number): boolean {
  const along = x * Math.cos(w.ang) + z * Math.sin(w.ang), across = -x * Math.sin(w.ang) + z * Math.cos(w.ang);
  if (!(along > s0 && along <= s1)) return false;
  if (w.kind === 'high') return Math.abs(across - w.off) <= w.half;
  return air < clear;
}

/** Castelli's teams: first with last against second with third by wins, so whoever trails
 *  gets the leader as a partner. Equal wins are put in order by the coin flips in `coin`. */
export function teamsByStanding(wins: readonly number[], coin: readonly number[]): number[] {
  const order = wins.map((w, i) => i).sort((a, b) => wins[b] - wins[a] || coin[a] - coin[b]);
  const t = [0, 0, 0, 0];
  t[order[0]] = 0; t[order[3]] = 0; t[order[1]] = 1; t[order[2]] = 1;
  return t;
}

/** Who has won the match: the one player alone on the most wins, once that reaches the target.
 *  Two level on top (team-mates winning together) play on: -1. */
export function matchWinner(wins: readonly number[], target: number): number {
  const top = Math.max(...wins);
  if (top < target) return -1;
  const at = wins.map((w, i) => w === top ? i : -1).filter(i => i >= 0);
  return at.length === 1 ? at[0] : -1;
}

/** Castelli's winner: the tallest castle; on a tie, whoever got to that height first. */
export function castleWinner(castles: readonly { lvl: number; at: number }[]): number {
  let best = -1;
  castles.forEach((c, i) => {
    const b = best >= 0 ? castles[best] : null;
    if (!b || c.lvl > b.lvl || (c.lvl === b.lvl && c.at < b.at)) best = i;
  });
  return best;
}

/** Bot settings: how often they think, how wide they aim, how far they shove, how often they miss a wave. */
export const BOT_LEVEL = {
  facili: { think: 1.8, aim: 2, range: 0.8, miss: 0.4 },
  normali: { think: 1, aim: 1, range: 1, miss: 0.22 },
  tosti: { think: 0.6, aim: 0.5, range: 1.15, miss: 0.1 },
} as const;
