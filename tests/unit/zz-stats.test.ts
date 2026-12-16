import { it } from 'vitest';
import { STEP } from '../../src/game/rules';
import * as sim from '../../src/game/sim';
import type { Mode } from '../../src/game/types';
it('stats', () => {
  for (const mode of ['pigne', 'unduetre', 'lucciole', 'miele'] as Mode[]) for (const bots of ['facili', 'normali', 'tosti'] as const) {
    const lens: number[] = [], counts: Record<string, number> = {}; const wins = [0, 0, 0, 0];
    for (let seed = 1; seed <= 12; seed++) {
      sim.seats.fill(null); sim.settings.world = 'foresta'; sim.settings.games = mode; sim.settings.bots = bots; sim.reset(seed); sim.startMatch(); sim.events.length = 0;
      let n = 0, ft = 0; while (sim.state.phase !== 'win' && n < 60 * 200) { sim.updateRound(STEP); n++; if (sim.state.phase === 'fight') ft = sim.state.phaseT; }
      lens.push(+ft.toFixed(0)); wins[sim.state.winner]++;
      for (const e of sim.events) counts[e.type] = (counts[e.type] ?? 0) + 1;
    }
    const want = ['cone', 'bonk', 'caught', 'owlWatch', 'firefly', 'spill', 'honey', 'sting', 'steal', 'sea', 'hit'];
    console.log(mode, bots, 'len', Math.min(...lens), Math.round(lens.reduce((a, b) => a + b) / lens.length), Math.max(...lens), 'wins', wins.join(','), want.filter(k => counts[k]).map(k => `${k}:${(counts[k] / 12).toFixed(1)}`).join(' '));
  }
  sim.settings.bots = 'normali';
});
