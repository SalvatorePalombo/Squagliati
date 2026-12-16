// The Foresta's four minigames (design/game-brief.md, Foresta): Pioggia di pigne, Un, due, tre…
// Gufo!, Lucciole, Miele e api. Their rules and their bots, on the shared state; the moving,
// shoving and falling in the stream stay in sim.ts, which calls in here through a Ctx so these
// can be played in Node like the rest. Every number is in data/config.json.
import { tune } from '../config';
import { BOT_LEVEL, STEP } from './rules';
import type { Cone, GameEvent, OutReason, Player, Settings, SfxName, State } from './types';

/** What the Foresta's rules need from the match. */
export interface Ctx {
  state: State;
  settings: Settings;
  rng: () => number;
  events: GameEvent[];
  sfx(name: SfxName, i?: number): void;
  kill(p: Player, why: OutReason): void;
}

const R = (): number => tune.arenaRadius;
const live = (st: State): Player[] => st.players.filter(p => p.alive && p.sea <= 0);
const toward = (p: Player, x: number, z: number, stop = 0.3): [number, number] => {
  const d = Math.hypot(x - p.x, z - p.z); return d > stop ? [(x - p.x) / d, (z - p.z) / d] : [0, 0];
};

// ---- Setting a round up ---------------------------------------------------------------------
/** The owl's perch: on a stump at the right-hand edge, in full view (the back of the arena is
 *  under the scores). The race runs across the screen, from the left. */
export const owlAt = (): { x: number; z: number } => ({ x: R() - 0.9, z: 0 });
/** How far from the owl the start line is. */
export const startDist = (): number => 2 * R() - 2.5;
/** The start line is an arc round the owl, so every place on it is as far from it. A point on it,
 *  in line with (x, z) as seen from the owl. */
export function startPoint(x: number, z: number): [number, number] {
  const o = owlAt(), D = startDist(), a = Math.max(-0.3, Math.min(0.3, Math.atan2(z - o.z, o.x - x)));
  return [o.x - Math.cos(a) * D, o.z + Math.sin(a) * D];
}

/** Places everyone and sets the round's things up; returns the line shown at its start. */
export function startRound(c: Ctx): string {
  const st = c.state;
  st.cones = []; st.coneT = tune.coneEvery; st.flies = []; st.flyT = 0; st.honey = null; st.swarm = null;
  st.owl = { look: 'away', t: tune.owlAwayMin, watched: 0, caught: [] };
  for (const p of st.players) { p.pts = 0; p.ptsAt = 0; }
  switch (st.mode) {
    case 'unduetre': // all on the start line facing the owl
      st.players.forEach((p, k) => { const o = owlAt(), a = (k - 1.5) * 0.17; [p.x, p.z] = startPoint(o.x - Math.cos(a), o.z + Math.sin(a)); p.fx = 1; p.fz = 0; });
      return 'UN, DUE, TRE… GUFO!';
    case 'lucciole':
      for (let k = 0; k < tune.flyCount; k++) spawnFly(c);
      return 'ACCHIAPPA LE LUCCIOLE!';
    case 'miele':
      st.honey = { holder: -1, x: 0, z: 0, vx: 0, vz: 0, free: 0 };
      st.swarm = { x: 0, z: -R() - 1, wait: tune.swarmWait };
      return 'PRENDI IL MIELE, SCAPPA DALLE API!';
    default:
      return 'ATTENTO ALLE PIGNE!';
  }
}

/** Where someone who fell in the stream comes back: the start line in Un, due, tre (from the
 *  beginning!), else the bank where they fell. */
export function respawnAt(c: Ctx, p: Player): [number, number] | null {
  return c.state.mode === 'unduetre' ? startPoint(p.x, p.z) : null;
}

/** What a fall in the stream costs here: a scoop in Pioggia di pigne, a share of the jar in
 *  Lucciole, the pot in Miele e api. */
export function fellIn(c: Ctx, p: Player): void {
  const st = c.state;
  if (st.mode === 'pigne') p.hp -= tune.hpPerScoop;
  if (st.mode === 'lucciole') spill(c, p, -1);
  if (st.mode === 'miele' && st.honey && st.honey.holder === p.i) dropHoney(c, p, 0, 0);
}

/** A shove that lands: in Lucciole the hit one spills fireflies; in Miele the honey changes hands. */
export function shoved(c: Ctx, by: Player, on: Player): void {
  const st = c.state;
  if (st.mode === 'lucciole') spill(c, on, by.i);
  if (st.mode === 'miele' && st.honey && st.honey.holder === on.i && st.honey.free <= 0) {
    st.honey.holder = by.i; st.honey.free = tune.passImmune; // a stolen pot is safe for a moment if (st.swarm) st.swarm.wait = Math.max(st.swarm.wait, tune.swarmWait * 0.5);
    c.sfx('pass', by.i); c.events.push({ type: 'steal', by: by.i, on: on.i });
  }
}

/** Speed factors: Un, due, tre is played on tiptoe; in Miele the pot is heavy. */
export function speedOf(c: Ctx, p: Player): number {
  if (c.state.mode === 'unduetre') return tune.owlSpeed;
  return c.state.mode === 'miele' && c.state.honey?.holder === p.i ? tune.honeySpeed : 1;
}

// ---- One step of each -------------------------------------------------------------------------
/** One step of the round's own rules. Returns the round's winner (-1 none yet). */
export function step(c: Ctx, dt: number): number {
  switch (c.state.mode) {
    case 'pigne': return stepCones(c, dt);
    case 'unduetre': return stepOwl(c, dt);
    case 'lucciole': return stepFlies(c, dt);
    case 'miele': return stepHoney(c, dt);
    default: return -1;
  }
}

/** s between cones at time t of the round: shorter as it goes on. */
export const coneGap = (t: number): number => Math.max(tune.coneEveryMin, tune.coneEvery - tune.coneRamp * t);

function stepCones(c: Ctx, dt: number): number {
  const st = c.state;
  st.coneT -= dt;
  if (st.coneT <= 0) { st.coneT = coneGap(st.phaseT) * (0.7 + c.rng() * 0.6); st.cones.push(newCone(c)); }
  for (let n = st.cones.length - 1; n >= 0; n--) {
    const k = st.cones[n]; k.t += dt;
    if (k.t < k.warn) continue;
    land(c, k); st.cones.splice(n, 1);
  }
  const alive = st.players.filter(p => p.alive);
  return alive.length === 1 ? alive[0].i : -1;
}
/** A new cone: aimed where someone will be, or anywhere on the grass; big ones later on. */
function newCone(c: Ctx): Cone {
  const st = c.state, big = st.phaseT > tune.coneBigAfter && c.rng() < tune.coneBigChance;
  const warn = tune.coneWarn * (big ? 1.3 : 1), targets = live(st);
  let x: number, z: number;
  if (targets.length && c.rng() < tune.coneAim) {
    const p = targets[Math.floor(c.rng() * targets.length)];
    x = p.x + p.vx * warn * 0.5 + (c.rng() - 0.5); z = p.z + p.vz * warn * 0.5 + (c.rng() - 0.5);
  } else { const a = c.rng() * Math.PI * 2, r = Math.sqrt(c.rng()) * (R() - 0.8); x = Math.cos(a) * r; z = Math.sin(a) * r; }
  const r = Math.hypot(x, z), m = R() - 0.6; if (r > m) { x *= m / r; z *= m / r; }
  return { x, z, t: 0, warn, big };
}
/** The radius a cone hits. */
export const coneSize = (k: Cone): number => tune.coneRadius * (k.big ? tune.coneBigSize : 1);
function land(c: Ctx, k: Cone): void {
  c.sfx('cone'); c.events.push({ type: 'cone', x: k.x, z: k.z, big: k.big });
  for (const p of live(c.state)) {
    const dx = p.x - k.x, dz = p.z - k.z, d = Math.hypot(dx, dz);
    if (d > coneSize(k) + tune.bodyRadius * 0.5 || p.air > 0.6) continue;
    p.hp -= tune.hpPerScoop; p.stun = tune.coneStun; p.squash = 0.6;
    const nx = d > 0.05 ? dx / d : Math.cos(c.rng() * 6.28), nz = d > 0.05 ? dz / d : Math.sin(c.rng() * 6.28);
    p.vx = nx * tune.conePush; p.vz = nz * tune.conePush;
    c.sfx('hit'); c.events.push({ type: 'bonk', on: p.i, cone: true });
    if (p.hp <= 0) c.kill(p, 'bonked');
  }
}

function stepOwl(c: Ctx, dt: number): number {
  const st = c.state, o = st.owl, at = owlAt();
  o.t -= dt;
  if (o.t <= 0) {
    if (o.look === 'away') { o.look = 'turn'; o.t = tune.owlTurn; c.sfx('whistle'); c.events.push({ type: 'owlTurn' }); }
    else if (o.look === 'turn') { o.look = 'watch'; o.t = tune.owlWatchMin + c.rng() * (tune.owlWatchMax - tune.owlWatchMin); o.watched = 0; o.caught = []; c.events.push({ type: 'owlWatch' }); }
    else { o.look = 'away'; o.t = tune.owlAwayMin + c.rng() * (tune.owlAwayMax - tune.owlAwayMin); c.events.push({ type: 'owlAway' }); }
  }
  if (o.look === 'watch') {
    o.watched += dt;
    if (o.watched > tune.owlGrace) for (const p of live(st)) {
      if (o.caught.includes(p.i) || Math.hypot(p.vx, p.vz) <= tune.owlStill) continue;
      o.caught.push(p.i);
      // seen! back to the start line, from the beginning
      [p.x, p.z] = startPoint(p.x, p.z); p.vx = p.vz = 0; p.dash = 0; p.stun = tune.owlCaughtStun; p.squash = 0.5;
      c.sfx('whistle'); c.events.push({ type: 'caught', p: p.i });
    }
  }
  // the first to reach the owl wins; when time runs out, the nearest
  let best = -1, bd = 1e9;
  for (const p of live(st)) { const d = Math.hypot(p.x - at.x, p.z - at.z); if (d < bd) { bd = d; best = p.i; } }
  if (bd < tune.owlReach) return best;
  return st.phaseT >= tune.owlTime ? best : -1;
}

/** A new firefly, anywhere over the grass. */
function spawnFly(c: Ctx): void {
  const a = c.rng() * Math.PI * 2, r = Math.sqrt(c.rng()) * (R() - 1.2);
  c.state.flies.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, vx: 0, vz: 0, ph: c.rng() * 6.28, free: 0, from: -1 });
}
/** Someone spills a share of their jar: the fireflies burst out around them (who caused it cannot
 *  catch them straight away). by -1: the stream did it. */
function spill(c: Ctx, p: Player, by: number): void {
  const n = Math.min(p.pts, Math.max(p.pts > 0 ? 1 : 0, Math.floor(p.pts * tune.flyDrop)));
  if (!n) return;
  p.pts -= n;
  for (let k = 0; k < n; k++) {
    const a = c.rng() * Math.PI * 2, sp = 2.5 + c.rng() * 2;
    let x = p.x, z = p.z; const r = Math.hypot(x, z), m = R() - 1; if (r > m) { x *= m / r; z *= m / r; }
    c.state.flies.push({ x, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, ph: c.rng() * 6.28, free: tune.flyFree, from: by });
  }
  c.sfx('firefly'); c.events.push({ type: 'spill', p: p.i, n, by });
}
function stepFlies(c: Ctx, dt: number): number {
  const st = c.state;
  st.flyT -= dt;
  if (st.flyT <= 0 && st.flies.length < tune.flyCount) { st.flyT = tune.flyEvery; spawnFly(c); }
  for (let n = st.flies.length - 1; n >= 0; n--) {
    const f = st.flies[n];
    f.free -= dt; // below 0 anyone may catch it; below -flyFree, who spilled it too
    // drift: a slow wander, the burst of a spill dying away, kept over the grass
    f.ph += dt * (0.6 + (n % 3) * 0.2);
    const k = Math.exp(-3 * dt);
    f.vx = f.vx * k + Math.cos(f.ph) * tune.flySpeed * (1 - k); f.vz = f.vz * k + Math.sin(f.ph * 1.3) * tune.flySpeed * (1 - k);
    f.x += f.vx * dt; f.z += f.vz * dt;
    const r = Math.hypot(f.x, f.z), m = R() - 0.8; if (r > m) { f.x *= m / r; f.z *= m / r; f.ph += Math.PI; }
    if (f.free > 0) continue;
    for (const p of live(st)) {
      if (p.stun > 0 || Math.hypot(p.x - f.x, p.z - f.z) > tune.flyReach) continue;
      if (f.from === p.i && f.free > -tune.flyFree) continue; // not straight back into the jar it came from
      p.pts++; p.ptsAt = st.phaseT; st.flies.splice(n, 1);
      c.sfx('firefly', p.i); c.events.push({ type: 'firefly', p: p.i, n: p.pts });
      break;
    }
  }
  return st.phaseT >= tune.flyTime ? leader(c) : -1;
}
/** The most points; level, whoever got there first; nobody scored, anyone. */
function leader(c: Ctx): number {
  const ps = c.state.players.filter(p => p.alive);
  const top = Math.max(...ps.map(p => p.pts));
  const level = ps.filter(p => p.pts === top).sort((a, b) => a.ptsAt - b.ptsAt);
  return top > 0 ? level[0].i : level[Math.floor(c.rng() * level.length)].i;
}

/** The pot leaves the holder: flung (dx, dz) by a sting, or left where they were (0, 0). */
function dropHoney(c: Ctx, p: Player, dx: number, dz: number): void {
  const h = c.state.honey!;
  h.holder = -1; h.x = p.x; h.z = p.z; h.vx = dx * tune.honeyToss; h.vz = dz * tune.honeyToss; h.free = tune.honeyFree;
  const r = Math.hypot(h.x, h.z), m = R() - 1; if (r > m) { h.x *= m / r; h.z *= m / r; }
}
function stepHoney(c: Ctx, dt: number): number {
  const st = c.state, h = st.honey!, sw = st.swarm!;
  h.free = Math.max(0, h.free - dt);
  if (h.holder >= 0) {
    const p = st.players[h.holder];
    if (!p.alive || p.sea > 0) dropHoney(c, p, 0, 0);
    else { h.x = p.x; h.z = p.z; p.pts += dt; p.ptsAt = st.phaseT; if (p.pts >= tune.honeyGoal) return p.i; }
  } else { // lying on the grass: it slides to a stop, and whoever touches it takes it
    const k = Math.exp(-4 * dt); h.vx *= k; h.vz *= k; h.x += h.vx * dt; h.z += h.vz * dt;
    const r = Math.hypot(h.x, h.z), m = R() - 1; if (r > m) { h.x *= m / r; h.z *= m / r; h.vx = h.vz = 0; }
    if (h.free <= 0) for (const p of live(st)) {
      if (p.stun > 0 || Math.hypot(p.x - h.x, p.z - h.z) > tune.pickReach) continue;
      h.holder = p.i; sw.wait = Math.max(sw.wait, tune.swarmWait * 0.6);
      c.sfx('pass', p.i); c.events.push({ type: 'honey', p: p.i }); break;
    }
  }
  // the swarm: after a pause it chases the honey, wherever it is, and stings whoever holds it
  sw.wait = Math.max(0, sw.wait - dt);
  if (sw.wait <= 0) {
    const dx = h.x - sw.x, dz = h.z - sw.z, d = Math.hypot(dx, dz), sp = tune.swarmSpeed * (h.holder >= 0 ? 1 : 0.5);
    if (d > 0.05) { sw.x += dx / d * Math.min(d, sp * dt); sw.z += dz / d * Math.min(d, sp * dt); }
    if (h.holder >= 0 && d < tune.swarmReach) {
      const p = st.players[h.holder], a = c.rng() * Math.PI * 2;
      p.stun = tune.stingStun; p.squash = 0.6; p.vx = p.vz = 0;
      dropHoney(c, p, Math.cos(a), Math.sin(a)); sw.wait = tune.swarmWait;
      c.sfx('sting'); c.events.push({ type: 'sting', p: p.i });
    }
  }
  if (st.phaseT >= tune.honeyTime) return leader(c);
  return -1;
}

// ---- Bots ----------------------------------------------------------------------------------------
/** A bot's step in a Foresta game: where it heads (b.ix, b.iz) and whether it shoves. */
export function botStep(c: Ctx, p: Player): void {
  const b = p.bot!, st = c.state, lvl = BOT_LEVEL[c.settings.bots];
  if (st.mode === 'unduetre') { botOwl(c, p); return; } // stopping needs timing to the frame
  b.t -= STEP; if (b.t > 0) return; b.t = tune.botThink * lvl.think * (0.8 + c.rng() * 0.4);
  let ix = 0, iz = 0; b.shove = false;
  const others = live(st).filter(o => o !== p);
  const near = others.reduce<Player | null>((a, o) => (!a || Math.hypot(o.x - p.x, o.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? o : a), null);
  const shoveAt = (o: Player | null, range = tune.botShoveRange * lvl.range): void => {
    if (o && p.cool <= 0 && Math.hypot(o.x - p.x, o.z - p.z) < range) { b.shove = true; b.aim = Math.atan2(o.z - p.z, o.x - p.x) + (c.rng() - 0.5) * 2 * tune.botAimError * lvl.aim; }
  };
  if (st.mode === 'pigne') { // out from under the shadows; shove whoever is near into one
    for (const k of st.cones) {
      const d = Math.hypot(p.x - k.x, p.z - k.z), m = coneSize(k) + 1.2;
      if (d < m && c.rng() > lvl.miss) { const w = (m - d) / m * 2; ix += (p.x - k.x) / (d || 1) * w; iz += (p.z - k.z) / (d || 1) * w; }
    }
    if (Math.hypot(ix, iz) < 0.2) { [ix, iz] = toward(p, Math.cos(p.i * 1.7 + st.phaseT * 0.3) * 3, Math.sin(p.i * 1.7 + st.phaseT * 0.3) * 3); ix *= 0.5; iz *= 0.5; }
    shoveAt(near);
  } else if (st.mode === 'lucciole') { // the nearest firefly it may catch; shove anyone with a fuller jar
    const f = st.flies.filter(q => q.free <= 0).reduce<{ x: number; z: number } | null>((a, q) => (!a || Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? q : a), null);
    if (f) [ix, iz] = toward(p, f.x, f.z, 0.1);
    shoveAt(others.filter(o => o.pts > 0).sort((a, o) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(o.x - p.x, o.z - p.z))[0] ?? null);
  } else if (st.mode === 'miele') {
    const h = st.honey!, sw = st.swarm!;
    if (h.holder === p.i) { // keep away from the bees and from everyone else
      const fx = p.x - sw.x, fz = p.z - sw.z, fd = Math.hypot(fx, fz) || 1; ix = fx / fd * 1.4; iz = fz / fd * 1.4;
      for (const o of others) { const d = Math.hypot(p.x - o.x, p.z - o.z) || 1; if (d < 3) { ix += (p.x - o.x) / d; iz += (p.z - o.z) / d; } }
      const r = Math.hypot(p.x, p.z), m = R() * 0.55; if (r > m) { ix -= p.x / r * (r - m) * 0.8; iz -= p.z / r * (r - m) * 0.8; } // and round the middle, never at the stream
    } else { // after the honey, and shove whoever holds it
      [ix, iz] = toward(p, h.x, h.z, 0.1);
      if (h.holder >= 0) shoveAt(st.players[h.holder]);
    }
  }
  const r = Math.hypot(p.x, p.z);
  if (r > R() - 1.5) { ix -= p.x / r; iz -= p.z / r; }
  b.ix = ix; b.iz = iz;
}
/** Un, due, tre: walk at the owl while it looks away; stop when it turns, after a reaction time
 *  drawn each turn (a worse bot is slower, and sometimes too slow: caught). */
function botOwl(c: Ctx, p: Player): void {
  const b = p.bot!, st = c.state, o = st.owl, lvl = BOT_LEVEL[c.settings.bots], at = owlAt();
  if (o.look === 'away') b.tx = -1; // b.tx: the reaction drawn for this turn (-1: none yet)
  else if (b.tx < 0) b.tx = tune.owlTurn * (0.3 + c.rng() * (0.5 + lvl.miss * 3));
  const since = o.look === 'turn' ? tune.owlTurn - o.t : o.look === 'watch' ? tune.owlTurn + o.watched : 0;
  const go = o.look === 'away' || since < b.tx;
  [b.ix, b.iz] = go ? toward(p, at.x, at.z, 0.1) : [0, 0];
  b.shove = false;
  // now and then, a shove at a neighbour just as the owl starts turning
  if (o.look === 'turn' && p.cool <= 0 && since < 0.1) {
    const n = live(st).find(q => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < tune.botShoveRange * lvl.range);
    if (n && c.rng() < 0.3) { b.shove = true; b.aim = Math.atan2(n.z - p.z, n.x - p.x); }
  }
}
