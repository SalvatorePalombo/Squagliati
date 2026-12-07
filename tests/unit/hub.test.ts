// The Lungomare's rules: the door someone can go in by, all the people in one hut, the boardwalk.
import { describe, expect, it } from 'vitest';
import * as sim from '../../src/game/sim';
import { STEP } from '../../src/game/rules';
import { BACKDROP, ISOLA_DOORS, WALK, colToX, consensus, doorAt, headcount, onWalk, rowToZ } from '../../src/game/hub';

const door = (id: string) => ISOLA_DOORS.find(d => d.id === id)!;

describe('the Lungomare', () => {
  it('maps the backdrop: its middle at x 0, lower rows nearer the camera', () => {
    expect(colToX(BACKDROP.w / 2)).toBe(0);
    expect(rowToZ(526)).toBeGreaterThan(rowToZ(470));
    expect(WALK.zFront).toBeGreaterThan(WALK.zBack);
  });
  it('finds the door in front of someone, and none between doors', () => {
    expect(doorAt(ISOLA_DOORS, colToX(door('onde').col) + 0.3)?.id).toBe('onde');
    expect(doorAt(ISOLA_DOORS, (colToX(door('ombra').col) + colToX(door('palloncino').col)) / 2)).toBeNull();
  });
  it('chooses a hut only when every person is inside it', () => {
    expect(consensus(ISOLA_DOORS, ['onde'])?.id).toBe('onde');
    expect(consensus(ISOLA_DOORS, ['onde', 'onde'])?.id).toBe('onde');
    expect(consensus(ISOLA_DOORS, ['onde', 'ombra'])).toBeNull();
    expect(consensus(ISOLA_DOORS, ['onde', ''])).toBeNull();
    expect(consensus(ISOLA_DOORS, [])).toBeNull();
  });
  it('counts the people inside each hut', () => {
    const c = headcount(['onde', 'onde', '']);
    expect(c.get('onde')).toBe(2);
    expect(c.size).toBe(1);
  });
  it('keeps everyone on the boardwalk', () => {
    expect(onWalk(-100, 0)).toEqual([WALK.x0, WALK.zBack]);
    expect(onWalk(100, 100)).toEqual([WALK.x1, WALK.zFront]);
  });
  it('on the boardwalk nobody falls into the island\'s sea, and a person can go in by a door', () => {
    sim.seats.fill(null); sim.seats[0] = 'k0'; sim.startHub();
    const me = sim.state.players[0], onde = door('onde');
    let press = false;
    sim.setHooks({ humanInput: () => ({ x: 0, z: 0, shove: press }), sfx() {}, splash() {}, fx() {} });
    me.x = colToX(onde.col);
    for (let n = 0; n < 120; n++) sim.updateHub(STEP);
    expect(me.sea).toBe(0);
    expect(Math.abs(me.x - colToX(onde.col))).toBeLessThan(0.5); // still at the door (a passing bot may nudge)
    press = true; sim.updateHub(STEP); press = false;
    expect(me.inside).toBe('onde');
    sim.seats.fill(null);
  });
  it('every minigame has its own door, and the doors are far enough apart to tell', () => {
    const games = ISOLA_DOORS.filter(d => d.kind === 'game').map(d => d.game);
    expect(new Set(games)).toEqual(new Set(['ombra', 'palloncino', 'castelli', 'onde']));
    const xs = ISOLA_DOORS.map(d => colToX(d.col)).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(1.5);
  });
});
