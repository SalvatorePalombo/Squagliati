// Vitest: the rules in src/game/, run in Node with no browser. Values come from data/config.json.
import { describe, expect, it } from 'vitest';
import config from '../../data/config.json';
import { STEP, balloonRoundIndex, heat, modeFor, inShade, makeRng, meltPerSecond, roundWinner, scoopCount, shadeScale, trailing } from '../../src/game/rules';
import * as sim from '../../src/game/sim';
import type { Cloud } from '../../src/game/types';

const v = (k: keyof typeof config): number => (config[k] as { value: number }).value;
const tune = {
  meltSun: v('meltSun'), meltShade: v('meltShade'), heatRamp: v('heatRamp'), lateSunRound: v('lateSunRound'),
  lateSunMult: v('lateSunMult'), minShade: v('minShade'), shrinkPerRound: v('shrinkPerRound'),
};

describe('makeRng', () => {
  it('repeats the same numbers for the same seed', () => {
    const a = makeRng(7), b = makeRng(7);
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect(first.every(n => n >= 0 && n < 1)).toBe(true);
  });
});

describe('melting', () => {
  it('melts much slower in the shade than in the sun', () => {
    const sun = meltPerSecond(1, false, tune), shade = meltPerSecond(1, true, tune);
    expect(sun).toBeCloseTo(tune.meltSun, 9);
    expect(shade).toBeCloseTo(tune.meltSun * tune.meltShade, 9);
  });
  it('a full gelato in the sun from the start lasts the time the values give', () => {
    let hp = v('hpPerScoop') * 3, t = 0;
    while (hp > 0) { hp -= meltPerSecond(heat(t, 1, tune), false, tune) * STEP; t += STEP; }
    expect(t).toBeGreaterThan(8); // never a wall in the first seconds
    expect(t).toBeLessThan(25);   // and the sun is a real threat
  });
  it('the sun bites harder from the late round on', () => {
    expect(heat(0, tune.lateSunRound, tune)).toBeCloseTo(tune.lateSunMult, 9);
    expect(heat(0, tune.lateSunRound - 1, tune)).toBe(1);
  });
});

describe('shade', () => {
  it('shrinks each round down to its floor', () => {
    expect(shadeScale(1, tune)).toBe(1);
    expect(shadeScale(2, tune)).toBeCloseTo(1 - tune.shrinkPerRound, 9);
    expect(shadeScale(99, tune)).toBe(tune.minShade);
  });
  it('is an ellipse around its centre', () => {
    const c: Cloud = { kind: 'cloud', x: 0, z: 0, vx: 0, vz: 0, cx: 1, cz: 1, rx: 2, rz: 1, px: 0, pz: 0 };
    expect(inShade([c], 2.9, 1)).toBe(true);
    expect(inShade([c], 1, 2.1)).toBe(false);
  });
});

describe('the match', () => {
  it('shows one to four scoops', () => {
    expect(scoopCount(1, 34)).toBe(1);
    expect(scoopCount(102, 34)).toBe(3);
    expect(scoopCount(500, 34)).toBe(4);
  });
  it('helps only whoever trails', () => {
    expect(trailing([0, 0, 0, 0], 34)).toEqual([false, false, false, false]);
    expect(trailing([2, 0, 1, 0], 34)).toEqual([false, true, false, true]);
  });
  it('the last gelato standing wins; if all melt at once, the one with most left', () => {
    expect(roundWinner([{ i: 2 }], [])).toBe(2);
    expect(roundWinner([], [{ i: 0, hp: 1 }, { i: 3, hp: 4 }])).toBe(3);
    expect(roundWinner([{ i: 0 }, { i: 1 }], [])).toBeNull();
  });
  it('four bots play a whole round to a winner', () => {
    sim.seats.fill(null); sim.reset(7); sim.startMatch();
    let n = 0;
    while (sim.state.phase !== 'win' && n < 60 * 100) { sim.updateRound(STEP); n++; }
    expect(sim.state.phase).toBe('win');
    expect(sim.state.players.filter(p => p.wins === 1)).toHaveLength(1);
  });
  it('a landed shove freezes the match for a moment', () => {
    sim.seats.fill(null); sim.reset(7); sim.startMatch(); sim.events.length = 0;
    let n = 0;
    while (!sim.events.some(e => e.type === 'hit') && n < 60 * 100) { sim.updateRound(STEP); n++; }
    expect(sim.state.hitstop).toBeCloseTo(v('hitStop'), 9);
    const before = JSON.stringify(sim.state.players.map(p => [p.x, p.z, p.hp]));
    sim.updateRound(STEP);
    expect(JSON.stringify(sim.state.players.map(p => [p.x, p.z, p.hp]))).toBe(before);
  });
  it('rounds alternate Ombra contesa and Palloncino, starting with the shade', () => {
    expect([1, 2, 3, 4].map(r => modeFor(r, 'alternati'))).toEqual(['ombra', 'palloncino', 'ombra', 'palloncino']);
    expect(modeFor(2, 'ombra')).toBe('ombra');
    expect(balloonRoundIndex(4, 'alternati')).toBe(2);
  });
  it('four bots play a Palloncino round: the balloon gets passed, and it ends with one left', () => {
    sim.seats.fill(null); sim.settings.games = 'palloncino'; sim.reset(7); sim.startMatch(); sim.events.length = 0;
    expect(sim.state.mode).toBe('palloncino');
    expect(sim.state.balloon).not.toBeNull();
    let n = 0;
    while (sim.state.phase !== 'win' && n < 60 * 100) { sim.updateRound(STEP); n++; }
    sim.settings.games = 'alternati';
    const kinds = sim.events.map(e => e.type);
    expect(sim.state.phase).toBe('win');
    expect(kinds).toContain('pass');
    expect(kinds.filter(k => k === 'popped' || k === 'flown').length).toBe(3);
    expect(sim.state.players.filter(p => p.alive)).toHaveLength(1);
  });
  it('bots take characters nobody else has', () => {
    sim.seats.fill(null); sim.seats[0] = 'k0'; sim.chars[0] = 'polpo'; sim.reset(3);
    sim.pickBotChars();
    expect(new Set(sim.chars).size).toBe(4);
    sim.chars[0] = sim.chars[2]; sim.pickBotChars(true); // G1 takes a bot's character: that bot picks again
    expect(new Set(sim.chars).size).toBe(4);
    sim.seats.fill(null);
  });
});
