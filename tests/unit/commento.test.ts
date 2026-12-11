import { describe, expect, it } from 'vitest';
import { LINES, lineFor, lineKey, mayTalk, SHOW } from '../../src/game/commento';

describe('the Gorgo\'s commentary', () => {
  it('knows who an event is about: the one squashed, the team that won a round', () => {
    expect(lineKey({ type: 'stomp', by: 0, on: 2 })).toEqual({ key: 'stomp', who: 2, team: false });
    expect(lineKey({ type: 'roundWin', p: -1, team: 1 })).toEqual({ key: 'roundWin', who: 1, team: true });
    expect(lineKey({ type: 'round', n: 1, mode: 'onde' })?.key).toBe('onde');
    expect(lineKey({ type: 'shove', p: 0 })).toBeNull();
  });
  it('puts the name in and never says the same line twice running', () => {
    const first = lineFor('sea', 'Polpo', '', () => 0);
    expect(first.text).toContain('Polpo');
    const next = lineFor('sea', 'Polpo', first.text, () => 0);
    expect(next.text).not.toBe(first.text);
  });
  it('lets a bigger moment talk over a smaller one, and a smaller one wait', () => {
    const t = { line: lineFor('sea', 'Cocco', '', () => 0), at: 10 };
    expect(mayTalk(t, LINES.sea.rank, 11)).toBe(false);
    expect(mayTalk(t, LINES.roundWin.rank, 11)).toBe(true);
    expect(mayTalk(t, LINES.sea.rank, 10.01 + SHOW)).toBe(true);
  });
  it('has at least two lines for every moment', () => {
    for (const L of Object.values(LINES)) expect(L.texts.length).toBeGreaterThan(1);
  });
});
