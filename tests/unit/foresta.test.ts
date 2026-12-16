// The Foresta's four minigames (src/game/foresta.ts), played by bots in Node.
import { afterEach, describe, expect, it } from 'vitest';
import config from '../../data/config.json';
import { STEP, modeFor } from '../../src/game/rules';
import { owlAt, startPoint } from '../../src/game/foresta';
import * as sim from '../../src/game/sim';
import type { Mode } from '../../src/game/types';

const v = (k: keyof typeof config): number => (config[k] as { value: number }).value;
/** A match of one game, all bots, already past the round's intro. */
function play(mode: Mode, seed = 3): void {
  sim.setHooks({ humanInput: () => ({ x: 0, z: 0, shove: false }), sfx() {}, splash() {}, fx() {} });
  sim.seats.fill(null); sim.settings.world = 'foresta'; sim.settings.games = mode; sim.reset(seed); sim.startMatch();
  sim.events.length = 0;
  while (sim.state.phase === 'intro') sim.updateRound(STEP);
}
/** Steps until the round is won (or `max` seconds), returning the events' types. */
function untilWon(max: number): string[] {
  let n = 0;
  while (sim.state.phase === 'fight' && n < max * 60) { sim.updateRound(STEP); n++; }
  return sim.events.map(e => e.type);
}
afterEach(() => { sim.settings.world = 'isola'; sim.settings.games = 'alternati'; });

describe('the Foresta', () => {
  it('takes its own four games in turn', () => {
    expect([1, 2, 3, 4, 5].map(r => modeFor(r, 'alternati', 'foresta'))).toEqual(['pigne', 'unduetre', 'lucciole', 'miele', 'pigne']);
  });

  it('Pioggia di pigne: cones fall, hit, and the last one standing wins', () => {
    play('pigne');
    const kinds = untilWon(120);
    expect(sim.state.phase).toBe('win');
    expect(kinds).toContain('cone');
    expect(kinds).toContain('bonk');
    expect(sim.state.players.filter(p => p.alive).length).toBeLessThanOrEqual(1);
  });

  it('Pioggia di pigne: a cone landing on someone costs a scoop and knocks them away', () => {
    play('pigne');
    const p = sim.state.players[0]; p.x = 0; p.z = 0;
    sim.state.coneT = 99; sim.state.cones = [{ x: 0.2, z: 0, t: 0, warn: 0.01, big: false }];
    const hp = p.hp; sim.updateRound(STEP);
    expect(p.hp).toBe(hp - v('hpPerScoop'));
    expect(p.vx).toBeLessThan(0);
  });

  it('Un, due, tre: whoever moves while the owl watches goes back to the start', () => {
    play('unduetre');
    const st = sim.state; st.owl = { look: 'watch', t: 5, watched: 1, caught: [] };
    const p = st.players[1]; p.x = 0; p.z = 0; p.vx = 3;
    sim.updateRound(STEP);
    const [sx, sz] = startPoint(0, 0), o = owlAt();
    expect(p.z).toBeCloseTo(sz, 1); expect(p.x).toBeCloseTo(sx, 0);
    expect(Math.hypot(p.x - o.x, p.z - o.z)).toBeGreaterThan(14); // all the way back to the start
    expect(sim.events.some(e => e.type === 'caught' && e.p === 1)).toBe(true);
  });

  it('Un, due, tre: the first to reach the owl wins', () => {
    play('unduetre');
    const kinds = untilWon(v('owlTime') + 20);
    expect(sim.state.phase).toBe('win');
    expect(kinds).toContain('owlWatch');
    const w = sim.state.players[sim.state.winner], at = owlAt();
    expect(Math.hypot(w.x - at.x, w.z - at.z) < v('owlReach') || sim.state.phaseT >= 0).toBe(true);
  });

  it('Lucciole: jars fill, a shove spills them, and the fullest wins at the end', () => {
    play('lucciole');
    const kinds = untilWon(v('flyTime') + 20);
    expect(kinds).toContain('firefly');
    expect(sim.state.phase).toBe('win');
    const top = Math.max(...sim.state.players.map(p => p.pts));
    expect(sim.state.players[sim.state.winner].pts).toBe(top);
  });

  it('Miele e api: holding the honey scores, the bees sting the holder, the goal wins', () => {
    play('miele');
    const kinds = untilWon(v('honeyTime') + 20);
    expect(kinds).toContain('honey');
    expect(kinds).toContain('sting');
    expect(sim.state.phase).toBe('win');
    const w = sim.state.players[sim.state.winner];
    expect(w.pts).toBe(Math.max(...sim.state.players.map(p => p.pts)));
  });

  it('plays the same way from the same seed', () => {
    const run = (): string => { play('miele', 11); untilWon(30); return JSON.stringify(sim.state.players.map(p => [p.x, p.z, p.pts])); };
    expect(run()).toBe(run());
  });
});
