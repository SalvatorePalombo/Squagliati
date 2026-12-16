import { describe, expect, it } from 'vitest';
import { makeCrowd, react, reactionTo, tension } from '../../src/game/crowd';
import type { State } from '../../src/game/types';

const GAP = 1.6;
describe('the studio audience', () => {
  it('laughs at a fall, goes "ooh" when someone is out, applauds a round and roars at the match', () => {
    expect(reactionTo({ type: 'sea', p: 0 })).toBe('risata');
    expect(reactionTo({ type: 'swamped', p: 1 })).toBe('risata');
    expect(reactionTo({ type: 'popped', p: 2 })).toBe('ooh');
    expect(reactionTo({ type: 'roundWin', p: 1 })).toBe('applausi');
    expect(reactionTo({ type: 'matchWin', p: 1 })).toBe('boato');
    expect(reactionTo({ type: 'shove', p: 0 })).toBeNull(); // a plain shove earns nothing
  });
  it('laughs once at a pile of splashes, but never holds back a bigger reaction', () => {
    const c = makeCrowd();
    expect(react(c, 'risata', 10, GAP)).toBe(true);
    expect(react(c, 'risata', 10.5, GAP)).toBe(false); // too soon for another laugh
    expect(react(c, 'applausi', 10.6, GAP)).toBe(true); // the round is won: applause anyway
    expect(react(c, 'risata', 11, GAP)).toBe(false);    // nothing smaller over the applause
    expect(react(c, 'risata', 10.7 + GAP, GAP)).toBe(true); // the gap is over
  });
  it('goes "uuuh" once, in the last seconds of a timed round', () => {
    const c = makeCrowd(), st = { mode: 'castelli', phase: 'fight', phaseT: 50, round: 1 } as State;
    expect(tension(c, st, 60, 5)).toBe(false);
    st.phaseT = 56; expect(tension(c, st, 60, 5)).toBe(true);
    st.phaseT = 57; expect(tension(c, st, 60, 5)).toBe(false); // once a round
    st.round = 2; st.phaseT = 56; expect(tension(c, st, 60, 5)).toBe(true);
    expect(tension(makeCrowd(), { ...st, mode: 'onde' } as State, 0, 5)).toBe(false); // no clock, no countdown
  });
});
