// Vitest: the rules in src/game/, run in Node with no browser. Values come from data/config.json.
import { describe, expect, it } from 'vitest';
import config from '../../data/config.json';
import { STEP, balloonRoundIndex, castleWinner, matchWinner, teamsByStanding, wavePace, waveHits, heat, modeFor, inShade, makeRng, meltPerSecond, roundWinner, scoopCount, shadeScale, trailing } from '../../src/game/rules';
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
  it('the tallest castle wins, and a tie goes to whoever got there first', () => {
    expect(castleWinner([{ lvl: 2, at: 5 }, { lvl: 4, at: 30 }, { lvl: 4, at: 12 }, { lvl: 0, at: 0 }])).toBe(2);
    expect(castleWinner([{ lvl: 1, at: 3 }, { lvl: 0, at: 0 }])).toBe(0);
  });
  it('a low wave is jumped, a high one only hits inside its strip', () => {
    const low = { ang: 0, kind: 'low' as const, off: 0, half: 0 }, high = { ang: 0, kind: 'high' as const, off: 2, half: 1 };
    expect(waveHits(low, 0.9, 1.1, 1, 5, 0, 0.4)).toBe(true);   // on the sand: hit
    expect(waveHits(low, 0.9, 1.1, 1, 5, 0.8, 0.4)).toBe(false); // in the air: it passes under
    expect(waveHits(low, 1.1, 1.3, 1, 5, 0, 0.4)).toBe(false);   // the front already went by
    expect(waveHits(high, 0.9, 1.1, 1, 2.5, 3, 0.4)).toBe(true); // in the strip, even mid-jump
    expect(waveHits(high, 0.9, 1.1, 1, -1, 0, 0.4)).toBe(false); // outside the strip
  });
  it('waves come faster and closer together as the round goes on', () => {
    const t = { waveEvery: 3, waveEveryMin: 1.2, waveRamp: 0.03, waveSpeed: 5 };
    expect(wavePace(0, t).every).toBe(3);
    expect(wavePace(100, t).every).toBe(1.2);
    expect(wavePace(50, t).speed).toBeGreaterThan(wavePace(0, t).speed);
  });
  it('four bots play an Onde round: they jump, some get washed off, and one is left', () => {
    sim.seats.fill(null); sim.settings.games = 'onde'; sim.reset(5); sim.startMatch(); sim.events.length = 0;
    expect(sim.state.mode).toBe('onde');
    let n = 0;
    while (sim.state.phase !== 'win' && n < 60 * 100) { sim.updateRound(STEP); n++; }
    sim.settings.games = 'alternati';
    const kinds = sim.events.map(e => e.type);
    expect(sim.state.phase).toBe('win');
    expect(kinds).toContain('jump');
    expect(kinds).toContain('wave');
    expect(kinds.filter(k => k === 'washed').length).toBe(3);
  });
  it('a ground pound shoves the ones nearby away and rattles them; a plain landing does not', () => {
    const setup = (): void => {
      sim.seats.fill(null); sim.settings.games = 'onde'; sim.reset(9); sim.startMatch();
      const st = sim.state; st.phase = 'fight'; st.phaseT = 0; st.waveT = 99;
      st.players.forEach((p, i) => { p.bot = null; p.x = 20 + i * 5; p.z = 0; p.vx = p.vz = 0; }); // the rest out of the way
      const [a, b] = st.players; a.x = 0; a.z = 0; b.x = 1.6; b.z = 0; a.air = 1; a.vy = 0;
    };
    let press = false;
    sim.setHooks({ humanInput: () => ({ x: 0, z: 0, shove: press }), sfx() {}, splash() {}, fx() {} });
    setup(); sim.events.length = 0; sim.state.players[0].ctrl = 'k0'; // a plain landing
    for (let n = 0; n < 60; n++) sim.updateRound(STEP);
    expect(sim.events.some(e => e.type === 'slam')).toBe(false);
    setup(); sim.events.length = 0; press = true; sim.updateRound(STEP); press = false; // the pound
    for (let n = 0; n < 60; n++) sim.updateRound(STEP);
    sim.settings.games = 'alternati';
    expect(sim.events.some(e => e.type === 'pound')).toBe(true);
    expect(sim.events.some(e => e.type === 'slam' && e.on === 1)).toBe(true);
  });
  it('teams pair the leader with the last, second with third', () => {
    expect(teamsByStanding([2, 0, 1, 1], [0, 0, 0, 0])).toEqual([0, 0, 1, 1]);
    expect(teamsByStanding([0, 3, 1, 2], [0, 0, 0, 0])).toEqual([0, 0, 1, 1]);
    const t = teamsByStanding([0, 0, 0, 0], [0.9, 0.1, 0.5, 0.3]);
    expect(t.filter(x => x === 0).length).toBe(2);
    expect(t[1]).toBe(t[0]); // the first and last coin flips play together
  });
  it('the match needs one player alone on top: team-mates level on the target play on', () => {
    expect(matchWinner([3, 1, 3, 0], 3)).toBe(-1);
    expect(matchWinner([4, 1, 3, 0], 3)).toBe(0);
    expect(matchWinner([2, 2, 1, 0], 3)).toBe(-1);
  });
  it('four bots play a Castelli round: buckets get poured and it ends on time with a winner', () => {
    sim.seats.fill(null); sim.settings.games = 'castelli'; sim.reset(11); sim.startMatch(); sim.events.length = 0;
    expect(sim.state.mode).toBe('castelli');
    let n = 0;
    while (sim.state.phase !== 'win' && n < 60 * 100) { sim.updateRound(STEP); n++; }
    sim.settings.games = 'alternati';
    const kinds = sim.events.map(e => e.type);
    expect(sim.state.phase).toBe('win');
    expect(kinds.filter(k => k === 'pour').length).toBeGreaterThan(4);
    const team = castleWinner(sim.state.castles);
    expect(sim.state.castles[team].lvl).toBeGreaterThan(0);
    expect(sim.state.winners.length).toBe(2);
    expect(sim.state.winners.every(i => sim.state.teams[i] === team)).toBe(true);
    expect(sim.state.players.filter(p => p.wins === 1).length).toBe(2);
  });
  it('rounds take the three minigames in turn, starting with the shade', () => {
    expect([1, 2, 3, 4, 5].map(r => modeFor(r, 'alternati'))).toEqual(['ombra', 'palloncino', 'castelli', 'onde', 'ombra']);
    expect(modeFor(2, 'ombra')).toBe('ombra');
    expect(balloonRoundIndex(6, 'alternati')).toBe(2);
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
