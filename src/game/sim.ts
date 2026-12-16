// The match: rounds, shades, gelati, shoves, melting and the bots. No browser: sounds, splashes
// and people's input come in through hooks, so Vitest can play whole rounds in Node.
import { tune } from '../config';
import { CAST_OF, CHARS, CHAR_NAME } from './palette';
import { BOT_LEVEL, STEP, balloonRoundIndex, castleWinner, cloudSpeed as cloudSpeedOf, heat, inShade, makeRng, matchWinner, meltPerSecond, modeFor, teamsByStanding, waveHits, wavePace, roundWinner, shadeScale as shadeScaleOf, trailing } from './rules';
import { DOORS_OF, WALKS, doorAt, onWalk } from './hub';
import * as foresta from './foresta';
import type { Castle, CharKind, Wave, Cloud, Ctrl, FxName, GameEvent, Input, OutReason, Player, Settings, SfxName, Shade, State, Umbrella } from './types';

export interface Hooks {
  humanInput(p: Player): Input;
  sfx(name: SfxName, i?: number): void;
  splash(p: Player): void;
  fx(name: FxName, a: Player, b?: Player): void;
}
let hooks: Hooks = { humanInput: () => ({ x: 0, z: 0, shove: false }), sfx() {}, splash() {}, fx() {} };
export function setHooks(h: Hooks): void { hooks = h; }

/** What the options menu sets; defaults from data/config.json. */
/** The path of the world being played. */
const walk = () => WALKS[settings.world];
export const settings: Settings = { wins: tune.winsToMatch, games: 'alternati', bots: 'normali', volume: tune.volume, world: 'isola' };

/** Seats 0..3: who drives each character. null is a bot. */
export const seats: Ctrl[] = [null, null, null, null];
/** Each seat's character. */
export const chars: CharKind[] = ['gelato', 'granchio', 'coccodrillo', 'polpo'];

/** Bots take a character at random, one nobody else has: in the Foresta one of its inhabitants
 *  (they are at home there), elsewhere anyone playable. With onlyClashes, only bots whose
 *  character someone else now has pick again. */
export function pickBotChars(onlyClashes = false): void {
  const taken = new Set(chars.filter((_, i) => seats[i]));
  for (let i = 0; i < 4; i++) {
    if (seats[i]) continue;
    if (onlyClashes && !taken.has(chars[i])) { taken.add(chars[i]); continue; }
    const free = (settings.world === 'foresta' ? CAST_OF.foresta : CHARS).filter(c => !taken.has(c));
    chars[i] = free[Math.floor(rng() * free.length)];
    taken.add(chars[i]);
  }
}
/** Anything a run should see; a check empties it. */
export const events: GameEvent[] = [];
export let state: State;
export let rng: () => number = makeRng(1);
let seedNow = 1;
/** What the Foresta's rules (./foresta.ts) get to work with. */
const fctx: foresta.Ctx = {
  get state() { return state; }, get settings() { return settings; }, get rng() { return rng; }, events,
  sfx: (n, i) => hooks.sfx(n, i), kill: (p, why) => killPlayer(p, why),
};
const FOREST = new Set(['pigne', 'unduetre', 'lucciole', 'miele']);
const inForest = (): boolean => FOREST.has(state.mode);

/** A fresh state from the seed (the title's, or a new match's). */
export function reset(seed: number = seedNow): void {
  seedNow = seed; rng = makeRng(seed);
  state = { t: 0, score: 0, gained: '', phase: 'title', mode: 'ombra', balloon: null, balloonGap: 0, castles: [], teams: [], winners: [], buckets: [], throws: [], bucketT: 0, waves: [], waveT: 0, phaseT: 0, round: 0, players: [], shades: [], drips: [], msg: '', winner: -1, sunAng: -0.8, cones: [], coneT: 0, owl: { look: 'away', t: 0, watched: 0, caught: [] }, flies: [], flyT: 0, honey: null, swarm: null };
}
reset();

export function makePlayer(i: number): Player {
  const a = Math.PI / 4 + i * Math.PI / 2, r = 4.6;
  return {
    i, ctrl: seats[i], char: chars[i], bot: seats[i] ? null : { t: rng() * 0.2, ix: 0, iz: 0, shove: false, aim: 0, tx: 0, tz: 0, shade: -1 },
    tag: seats[i] ? 'G' + (i + 1) : 'BOT', name: CHAR_NAME[chars[i]],
    x: Math.cos(a) * r, z: Math.sin(a) * r, vx: 0, vz: 0, fx: -Math.cos(a), fz: -Math.sin(a),
    hp: 0, hpMax: 0, alive: true, cool: 0, dash: 0, hitSet: null, stun: 0, squash: 0, sea: 0, inShade: false, dripT: 0, wins: 0, helped: false, outAt: 0, lift: 0, out: null, carry: 0, dig: 0, digOn: -1, air: 0, vy: 0, swept: 0, pound: false, inside: '', pts: 0, ptsAt: 0,
  };
}
/** The Lungomare: everyone on the boardwalk in front of the challenge's hut, facing the camera. */
export function startHub(): void {
  reset();
  state.players = [0, 1, 2, 3].map(makePlayer);
  const people = state.players.filter(p => p.ctrl);
  people.forEach((p, k) => { p.x = (k - (people.length - 1) / 2) * 1.6; });
  state.players.forEach(p => { p.z = (walk().zBack + walk().zFront) / 2; p.fx = 0; p.fz = 1; p.hp = p.hpMax = tune.hpPerScoop * 3; p.cool = 0; });
  state.phase = 'hub';
}
/** Everyone comes out of the huts (after the options or the boat), a step in front of the door. */
export function leaveHuts(): void {
  for (const p of state.players) if (p.inside) { p.inside = ''; p.z = walk().zBack + 0.8; p.squash = 0.4; }
}
/** One step on the boardwalk: people and bots walk (and may shove); the action at a door goes in or out. */
export function updateHub(dt: number): void {
  state.t += dt; state.phaseT += dt;
  updatePlayers(dt, false);
}
export function startMatch(): void {
  reset();
  state.players = [0, 1, 2, 3].map(makePlayer);
  state.phase = 'intro';
  newRound();
  events.push({ type: 'match', humans: seats.filter(Boolean).length });
}
const shadeScale = (): number => shadeScaleOf(state.round, tune);
const cloudSpeed = (): number => cloudSpeedOf(state.round, tune);
function blankShape() { return { cx: 0, cz: 0, rx: 1, rz: 1, px: 0, pz: 0 }; }
export function newCloud(x = 0, z = 0): Cloud { return { kind: 'cloud', x, z, vx: 0, vz: 0, ...blankShape() }; }
export function newUmbrella(x: number, z: number, wait: number): Umbrella {
  return { kind: 'umb', x, z, fromX: 0, fromZ: 0, toX: 0, toZ: 0, hop: -1, wait, tilt: 0, ...blankShape() };
}
function respawnCloud(c: Cloud, inside: boolean): void {
  const R = tune.arenaRadius;
  if (inside) {
    const a = rng() * Math.PI * 2, r = rng() * R * 0.45; c.x = Math.cos(a) * r; c.z = Math.sin(a) * r;
  } else {
    const a = rng() * Math.PI * 2; c.x = Math.cos(a) * (R + tune.cloudSize + 0.5); c.z = Math.sin(a) * (R + tune.cloudSize + 0.5);
  }
  const ta = rng() * Math.PI * 2, tr = rng() * R * 0.55;
  let dx = Math.cos(ta) * tr - c.x, dz = Math.sin(ta) * tr - c.z;
  if (inside) { const b = rng() * Math.PI * 2; dx = Math.cos(b); dz = Math.sin(b); }
  const d = Math.hypot(dx, dz) || 1, sp = cloudSpeed() * (0.85 + rng() * 0.3);
  c.vx = dx / d * sp; c.vz = dz / d * sp;
}
export function newRound(): void {
  state.round++;
  state.phase = 'intro'; state.phaseT = 0; state.winner = -1; state.winners = []; state.sunAng = -0.8;
  state.mode = modeFor(state.round, settings.games, settings.world);
  // a tie-break between team-mates level on the target is a round for one winner, never a team one
  if (state.mode === 'castelli' && tiedOnTarget()) state.mode = settings.games === 'castelli' ? 'ombra' : modeFor(state.round + 1, 'alternati');
  const ombra = state.mode === 'ombra';
  const ps = state.players;
  const help = trailing(ps.map(p => p.wins), tune.trailingBonus);
  ps.forEach((p, i) => {
    const a = Math.PI / 4 + i * Math.PI / 2, r = 4.6;
    p.x = Math.cos(a) * r; p.z = Math.sin(a) * r; p.vx = p.vz = 0; p.fx = -Math.cos(a); p.fz = -Math.sin(a);
    p.helped = help[i];
    p.hpMax = tune.hpPerScoop * 3 + (p.helped && (ombra || state.mode === 'onde') ? tune.hpPerScoop : 0); p.hp = p.hpMax;
    p.alive = true; p.cool = 0.4; p.dash = 0; p.stun = 0; p.squash = 0; p.sea = 0; p.inShade = false; p.outAt = 0; p.lift = 0; p.out = null; p.carry = 0; p.dig = 0; p.digOn = -1; p.air = 0; p.vy = 0; p.swept = 0; p.pound = false;
  });
  state.drips.length = 0;
  state.balloon = null;
  state.castles = []; state.teams = []; state.buckets = []; state.throws = []; state.waves = [];
  state.cones = []; state.flies = []; state.honey = null; state.swarm = null;
  if (inForest()) {
    state.shades = [];
    state.msg = foresta.startRound(fctx);
    events.push({ type: 'round', n: state.round, mode: state.mode });
    return;
  }
  if (state.mode === 'onde') {
    state.shades = []; state.waveT = tune.waveFirst;
    state.msg = 'SALTA LE ONDE!';
    events.push({ type: 'round', n: state.round, mode: state.mode });
    return;
  }
  if (state.mode === 'castelli') {
    state.shades = [];
    // two teams of two, a castle each on opposite sides; the pairing is the trailing player's help
    state.teams = teamsByStanding(ps.map(p => p.wins), ps.map(() => rng()));
    state.castles = [-1, 1].map(sx => ({ x: sx * tune.castleDist, z: 0, lvl: 0, at: 0 }));
    const side = [0, 0];
    ps.forEach(p => {
      const t = state.teams[p.i], k = side[t]++, sx = t ? 1 : -1;
      p.helped = false; p.x = sx * (tune.castleDist - 2); p.z = k ? 2.2 : -2.2; p.fx = -sx; p.fz = 0;
    });
    for (let k = 0; k < tune.bucketCount; k++) spawnBucket();
    state.bucketT = tune.bucketEvery;
    state.msg = 'A SQUADRE: COSTRUITE IL CASTELLO!';
    events.push({ type: 'round', n: state.round, mode: state.mode });
    return;
  }
  if (!ombra) {
    state.shades = [];
    giveBalloon();
    state.msg = 'PASSA IL PALLONCINO!';
    events.push({ type: 'round', n: state.round, mode: state.mode });
    return;
  }
  const c0 = newCloud(), c1 = newCloud();
  respawnCloud(c0, true); respawnCloud(c1, false);
  const ua = rng() * Math.PI * 2, ur = rng() * 3;
  const u = newUmbrella(Math.cos(ua) * ur, Math.sin(ua) * ur, tune.umbrellaHopEvery * 0.6);
  state.shades = [c0, c1, u];
  updateShadeShapes();
  state.msg = 'STAI ALL\'OMBRA!';
  events.push({ type: 'round', n: state.round, mode: state.mode });
}
export function updateShadeShapes(): void {
  const k = shadeScale(), la = tune.botLookAhead;
  for (const s of state.shades) {
    if (s.kind === 'cloud') {
      s.cx = s.x; s.cz = s.z; s.rx = tune.cloudSize * k; s.rz = tune.cloudSize * 0.7 * k;
      s.px = s.cx + s.vx * la; s.pz = s.cz + s.vz * la;
    } else {
      const off = Math.sin(state.sunAng) * 0.45;
      s.cx = s.x + off; s.cz = s.z + 0.25; s.rx = s.rz = tune.umbrellaSize * k;
      s.px = s.hop >= 0 ? s.toX + off : s.cx; s.pz = s.hop >= 0 ? s.toZ + 0.25 : s.cz;
      if (s.hop < 0 && s.wait < la) { s.px = s.cx; s.pz = s.cz; }
    }
  }
}
function updateShades(dt: number): void {
  const R = tune.arenaRadius;
  state.sunAng = Math.min(0.9, state.sunAng + dt * 0.022);
  for (const s of state.shades) {
    if (s.kind === 'cloud') {
      s.x += s.vx * dt; s.z += s.vz * dt;
      const d = Math.hypot(s.x, s.z);
      if (d > R + tune.cloudSize + 1 && s.x * s.vx + s.z * s.vz > 0) respawnCloud(s, false);
    } else if (s.hop < 0) {
      s.wait -= dt;
      if (s.wait <= 0) {
        let tx: number, tz: number, tries = 0;
        do { const a = rng() * Math.PI * 2, r = 1.5 + rng() * (R - 3.5); tx = Math.cos(a) * r; tz = Math.sin(a) * r; tries++; }
        while (Math.hypot(tx - s.x, tz - s.z) < 3.5 && tries < 10);
        s.fromX = s.x; s.fromZ = s.z; s.toX = tx; s.toZ = tz; s.hop = 0;
        events.push({ type: 'umbrella' });
      }
    } else {
      s.hop += dt / tune.umbrellaHopTime;
      const e = s.hop >= 1 ? 1 : s.hop * s.hop * (3 - 2 * s.hop);
      s.x = s.fromX + (s.toX - s.fromX) * e; s.z = s.fromZ + (s.toZ - s.fromZ) * e;
      s.tilt = Math.sin(Math.min(1, s.hop) * Math.PI) * 0.35;
      if (s.hop >= 1) { s.hop = -1; s.tilt = 0; s.wait = Math.max(3, tune.umbrellaHopEvery * (1 - 0.06 * (state.round - 1))); }
    }
  }
  updateShadeShapes();
}

// ---- Bots ---------------------------------------------------------------------------------------
function botThink(p: Player): void {
  const b = p.bot!, R = tune.arenaRadius, lvl = BOT_LEVEL[settings.bots];
  if (state.phase === 'hub') { botHub(p); return; }
  if (state.mode === 'onde') { botWaves(p); return; } // a jump needs timing to the frame
  if (inForest()) { foresta.botStep(fctx, p); return; }
  b.t -= STEP; if (b.t > 0) return; b.t = tune.botThink * lvl.think * (0.8 + rng() * 0.4);
  if (state.mode === 'palloncino') { botBalloon(p); return; }
  if (state.mode === 'castelli') { botCastle(p); return; }
  const ps = state.players;
  let best = -1, bs = 1e9;
  state.shades.forEach((s: Shade, k: number) => {
    const occ = ps.filter(o => o !== p && o.alive && !o.sea && ((o.x - s.px) / s.rx) ** 2 + ((o.z - s.pz) / s.rz) ** 2 <= 1.1).length;
    const edge = Math.hypot(s.px, s.pz) > R - 0.8 ? 4 : 0;
    const sc = Math.hypot(s.px - p.x, s.pz - p.z) + occ * 2.0 - (s.rx + s.rz) * 0.5 + edge - (k === b.shade ? 1.2 : 0);
    if (sc < bs) { bs = sc; best = k; }
  });
  b.shade = best;
  const s = state.shades[best];
  // stand a little off-centre so four bots do not stack on one point
  const off = (p.i - 1.5) * 0.25;
  b.tx = s.px + off; b.tz = s.pz - off * 0.5;
  const d = Math.hypot(b.tx - p.x, b.tz - p.z);
  b.ix = d > 0.3 ? (b.tx - p.x) / d : 0; b.iz = d > 0.3 ? (b.tz - p.z) / d : 0;
  const r = Math.hypot(p.x, p.z);
  if (r > R - 1.3) { b.ix -= p.x / r * 0.8; b.iz -= p.z / r * 0.8; }
  // shove: whoever holds the shade I want, or whoever is right next to me in it
  let tgt: Player | null = null, td = tune.botShoveRange * lvl.range;
  for (const o of ps) {
    if (o === p || !o.alive || o.sea) continue;
    const od = Math.hypot(o.x - p.x, o.z - p.z);
    if (od < td && (o.inShade || od < 1.1)) { tgt = o; td = od; }
  }
  b.shove = false;
  if (tgt && p.cool <= 0 && (!p.inShade || rng() < 0.55)) {
    b.shove = true; b.aim = Math.atan2(tgt.z - p.z, tgt.x - p.x) + (rng() - 0.5) * 2 * tune.botAimError * lvl.aim;
  }
}
/** Palloncino: the holder chases the nearest one it may pass to; everyone else keeps away. */
function botBalloon(p: Player): void {
  const b = p.bot!, R = tune.arenaRadius, lvl = BOT_LEVEL[settings.bots], bl = state.balloon, ps = state.players;
  const r = Math.hypot(p.x, p.z) || 1;
  let ix = 0, iz = 0; b.shove = false;
  if (bl && bl.holder === p.i) {
    ix = b.ix; iz = b.iz; // a hesitating holder keeps going the way it was
    let tgt: Player | null = null, td = 1e9;
    for (const o of ps) {
      if (o === p || !o.alive || o.sea > 0 || (o.i === bl.lastFrom && bl.immune > 0)) continue;
      const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < td) { td = d; tgt = o; }
    }
    if (tgt && rng() >= tune.botChaseLag) {
      const tx = tgt.x + tgt.vx * 0.25, tz = tgt.z + tgt.vz * 0.25, d = Math.hypot(tx - p.x, tz - p.z) || 1;
      ix = (tx - p.x) / d; iz = (tz - p.z) / d;
      if (td < tune.botShoveRange * lvl.range && p.cool <= 0) { b.shove = true; b.aim = Math.atan2(tgt.z - p.z, tgt.x - p.x) + (rng() - 0.5) * 2 * tune.botAimError * lvl.aim; }
    }
    if (p.lift > 0.3) { ix -= p.x / r * p.lift * 1.5; iz -= p.z / r * p.lift * 1.5; }
  } else {
    const c = bl ? ps[bl.holder] : null;
    if (c && c.alive) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 1, w = Math.max(0, 1 - d / 7);
      ix = dx / d * w; iz = dz / d * w;
      if (d < 1.4 && p.cool <= 0 && rng() < 0.35) { b.shove = true; b.aim = Math.atan2(c.z - p.z, c.x - p.x) + (rng() - 0.5) * 2 * tune.botAimError * lvl.aim; }
    }
    if (r > R - 2.2) { ix -= p.x / r * 1.2; iz -= p.z / r * 1.2; }
  }
  b.ix = ix; b.iz = iz;
}
/** On the Lungomare the bots stroll up and down, now and then stopping for a look: they never choose. */
function botHub(p: Player): void {
  const b = p.bot!; b.shove = false;
  b.t -= STEP;
  if (b.t <= 0) {
    b.t = 1.5 + rng() * 3;
    if (rng() < 0.35) { b.tx = p.x; b.tz = p.z; } // a pause
    else { const W = walk(); b.tx = W.x0 + 1 + rng() * (W.x1 - W.x0 - 2); b.tz = W.zBack + rng() * (W.zFront - W.zBack); }
  }
  const d = Math.hypot(b.tx - p.x, b.tz - p.z);
  b.ix = d > 0.3 ? (b.tx - p.x) / d * 0.45 : 0; b.iz = d > 0.3 ? (b.tz - p.z) / d * 0.45 : 0;
}
/** Castelli: carry buckets home (throwing from range), stop a rival digging at home, knock
 *  buckets off rival carriers, and dig the rival castle when the buckets are taken. */
function botCastle(p: Player): void {
  const b = p.bot!, R = tune.arenaRadius, lvl = BOT_LEVEL[settings.bots], ps = state.players, cs = state.castles;
  const team = state.teams[p.i], mine = cs[team], theirs = cs[1 - team];
  const mate = ps.find(o => o !== p && state.teams[o.i] === team)!;
  const rival = (o: Player): boolean => o.alive && o.sea <= 0 && state.teams[o.i] !== team;
  const aimAt = (o: { x: number; z: number }): number => Math.atan2(o.z - p.z, o.x - p.x) + (rng() - 0.5) * 2 * tune.botAimError * lvl.aim;
  b.shove = false;
  if (p.dig > 0) { b.ix = b.iz = 0; return; }
  let tx = p.x, tz = p.z;
  const near = (o: Player): number => Math.hypot(o.x - p.x, o.z - p.z);
  if (p.carry) {
    tx = mine.x; tz = mine.z;
    const d = Math.hypot(mine.x - p.x, mine.z - p.z);
    if (d > tune.throwDist * 0.75 && d < tune.throwDist * 1.1 && p.cool <= 0 && rng() < 0.5) { b.shove = true; b.aim = Math.atan2(mine.z - p.z, mine.x - p.x) + (rng() - 0.5) * tune.botAimError * lvl.aim * 0.6; }
  } else {
    const digger = ps.find(o => rival(o) && o.dig > 0 && o.digOn === team);
    const carrier = ps.filter(o => rival(o) && o.carry > 0).sort((a, c) => near(a) - near(c))[0];
    // the closer of the two goes home when a rival digs there
    if (digger && (near(digger) <= Math.hypot(mate.x - digger.x, mate.z - digger.z) || mate.carry || !mate.alive)) {
      tx = digger.x; tz = digger.z;
      if (near(digger) < tune.botShoveRange * lvl.range && p.cool <= 0) { b.shove = true; b.aim = aimAt(digger); }
    } else if (carrier && near(carrier) < 4) {
      tx = carrier.x + carrier.vx * 0.3; tz = carrier.z + carrier.vz * 0.3;
      if (near(carrier) < tune.botShoveRange * lvl.range && p.cool <= 0) { b.shove = true; b.aim = aimAt(carrier); }
    } else {
      // the nearest bucket my team-mate is not already closer to; with none, dig at their castle
      let bd = 1e9;
      for (const k of state.buckets) {
        const d = Math.hypot(k.x - p.x, k.z - p.z), dm = mate.carry ? 1e9 : Math.hypot(k.x - mate.x, k.z - mate.z);
        if (dm < d - 0.5 && state.buckets.length > 1) continue;
        if (d < bd) { bd = d; tx = k.x; tz = k.z; }
      }
      const dc = Math.hypot(theirs.x - p.x, theirs.z - p.z);
      if (theirs.lvl > 0 && (bd > 1e8 || dc < bd * tune.botDigWill)) {
        tx = theirs.x; tz = theirs.z;
        if (dc < tune.castleReach + tune.bodyRadius && p.cool <= 0) b.shove = true;
      } else if (bd > 1e8) { tx = (mine.x + theirs.x) / 2; tz = 0; } // wait in the middle for the next bucket
      // a rival in the way gets a shove now and then
      for (const o of ps) if (rival(o) && near(o) < 1.1 && p.cool <= 0 && !b.shove && rng() < 0.3) { b.shove = true; b.aim = aimAt(o); }
    }
  }
  const d = Math.hypot(tx - p.x, tz - p.z);
  b.ix = d > 0.2 ? (tx - p.x) / d : 0; b.iz = d > 0.2 ? (tz - p.z) / d : 0;
  const r = Math.hypot(p.x, p.z);
  if (r > R - 1.0) { b.ix -= p.x / r * 0.8; b.iz -= p.z / r * 0.8; }
}
/** Onde: step out of a high wave's strip, jump a low wave just before it arrives, keep off the
 *  rim, and now and then jump onto a rival close by. */
function botWaves(p: Player): void {
  const b = p.bot!, R = tune.arenaRadius, lvl = BOT_LEVEL[settings.bots];
  b.shove = false;
  if (p.air > 0) { // mid-jump it keeps the way it took off, and pounds when a rival is close below
    // only on an attack jump (b.shade 1), and once: when the target is close but not underneath
    if (b.shade === 1 && !p.pound && p.vy < 0) for (const o of state.players) {
      if (o === p || !o.alive || o.sea > 0 || o.air > 0) continue;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d > tune.stompReach * 0.8 && d < tune.slamReach) { b.shade = 0; if (rng() < 0.6 * lvl.range) b.shove = true; break; }
    }
    return;
  }
  let ix = -p.x * 0.12, iz = -p.z * 0.12; // drift back towards the middle
  let threat = false;
  for (const w of state.waves) {
    const c = Math.cos(w.ang), sn = Math.sin(w.ang);
    const along = p.x * c + p.z * sn, across = -p.x * sn + p.z * c, eta = (along - w.s) / w.speed;
    if (eta < 0 || eta > (w.fumble.includes(p.i) ? 0.3 : tune.botReact / lvl.think)) continue; // easy bots notice late; a fumbled wave too late
    if (w.kind === 'high') {
      if (Math.abs(across - w.off) > w.half + 0.7) continue;
      threat = true;
      // out of the strip by the nearer side that stays on the island
      let side = across >= w.off ? 1 : -1;
      const tx = -sn * (w.off + side * (w.half + 1)), tz = c * (w.off + side * (w.half + 1));
      if (Math.hypot(tx + c * along, tz + sn * along) > R - 0.8) side = -side;
      ix = -sn * side * 1.5; iz = c * side * 1.5;
    } else if (!w.fumble.includes(p.i) && eta < tune.botJumpLead * (0.75 + rng() * 0.5) && p.air <= 0) {
      threat = true; b.shove = true; b.shade = 0; // a jump over a wave, not an attack
    }
  }
  // a low wave due at them within a second: they will jump it, so do not jump at them now
  const jumpsSoon = (o: Player): boolean => state.waves.some(w => {
    if (w.kind !== 'low') return false;
    const eta = (o.x * Math.cos(w.ang) + o.z * Math.sin(w.ang) - w.s) / w.speed; return eta > 0 && eta < 1;
  });
  b.t -= STEP; // in Onde b.t is the wait until the next attack jump
  if (!threat && p.air <= 0 && p.cool <= 0 && b.t <= 0) { // a rival close by: jump on them
    for (const o of state.players) {
      if (o === p || !o.alive || o.sea > 0 || o.air > 0 || jumpsSoon(o)) continue;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      // a jump carries about its own length forward: take off that far short of them, aiming where they will be
      if (d > 1.2 && d < 3.2) {
        b.t = tune.botAttackGap * (0.6 + rng() * 0.8) / lvl.range;
        const air = 2 * tune.jumpSpeed / tune.gravity, tx = o.x + o.vx * air - p.x, tz = o.z + o.vz * air - p.z, l = Math.hypot(tx, tz) || 1;
        const k = Math.min(1, l / (tune.moveSpeed * air)); // ease off the stick so the jump lands on them, not past
        ix = tx / l * k; iz = tz / l * k; b.shove = true; b.shade = 1; b.ix = ix; b.iz = iz; return;
      }
    }
  }
  const r = Math.hypot(p.x, p.z);
  if (r > R - 1.5) { ix -= p.x / r; iz -= p.z / r; }
  b.ix = ix; b.iz = iz;
}
function botInput(p: Player): Input {
  botThink(p);
  const b = p.bot!, sh = b.shove; b.shove = false;
  return { x: b.ix, z: b.iz, shove: sh, aim: sh ? b.aim : null };
}

// ---- Bodies ------------------------------------------------------------------------------------
function updatePlayers(dt: number, frozen: boolean): void {
  const ps = state.players, R = tune.arenaRadius, rad = tune.bodyRadius;
  for (const p of ps) {
    p.squash = Math.max(0, p.squash - dt * 2.5);
    if (!p.alive) continue;
    if (p.sea > 0) {
      p.sea -= dt;
      if (p.sea <= 0) {
        const r = Math.hypot(p.x, p.z) || 1; p.x = p.x / r * (R - 1.4); p.z = p.z / r * (R - 1.4); p.vx = p.vz = 0; p.squash = 0.4;
        const back = foresta.respawnAt(fctx, p); if (back) [p.x, p.z] = back;
        if (p.hp <= 0) killPlayer(p, state.mode === 'onde' ? 'washed' : state.mode === 'pigne' ? 'bonked' : 'melted');
      }
      continue;
    }
    p.cool = Math.max(0, p.cool - dt);
    const inp: Input = frozen ? { x: 0, z: 0, shove: false } : (p.bot ? botInput(p) : hooks.humanInput(p));
    if (state.phase === 'hub' && !p.ctrl) continue; // the Lungomare is the people's: the bots wait off stage
    if (state.phase === 'hub') { // the Lungomare: in by a door, out again; inside, nothing moves
      if (p.inside) { if (inp.shove) { p.inside = ''; p.z = walk().zBack + 0.8; p.squash = 0.4; hooks.sfx('menu'); events.push({ type: 'out', p: p.i }); } continue; }
      const d = inp.shove && p.stun <= 0 ? doorAt(DOORS_OF[settings.world], p.x) : null;
      if (d) { p.inside = d.id; p.vx = p.vz = 0; hooks.sfx('join', p.i); events.push({ type: 'in', p: p.i, door: d.id }); continue; }
    }
    let ix = inp.x, iz = inp.z; const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
    if (state.mode === 'onde') updateJump(p, dt, inp.shove);
    if (p.swept > 0) { // carried off by a high wave: no say until the sea
      p.swept -= dt;
    } else if (p.stun > 0) {
      p.stun -= dt; const f = Math.exp(-tune.friction * dt); p.vx *= f; p.vz *= f;
    } else if (p.dash > 0) {
      p.dash -= dt; const f = Math.exp(-2 * dt); p.vx *= f; p.vz *= f;
    } else if (p.dig > 0) { // digging: rooted until the sand comes out
      p.vx = p.vz = 0; p.dig -= dt;
      if (p.dig <= 0) finishDig(p);
    } else if (inp.shove && p.cool <= 0 && state.mode === 'castelli' && (p.carry > 0 || digTarget(p) >= 0)) {
      if (p.carry > 0) throwBucket(p, inp, ix, iz, il); else startDig(p, digTarget(p));
    } else if (inp.shove && p.cool <= 0 && state.mode !== 'onde') {
      let dx: number, dz: number;
      if (inp.aim != null) { dx = Math.cos(inp.aim); dz = Math.sin(inp.aim); }
      else if (il > 0.1) { dx = ix / Math.min(1, il); dz = iz / Math.min(1, il); const l = Math.hypot(dx, dz); dx /= l; dz /= l; }
      else { dx = p.fx; dz = p.fz; }
      p.vx = dx * tune.shoveDash; p.vz = dz * tune.shoveDash; p.fx = dx; p.fz = dz;
      p.dash = tune.shoveTime; p.cool = tune.shoveCooldown; p.hitSet = new Set(); p.squash = 0.25;
      hooks.sfx('shove'); hooks.fx('shove', p); events.push({ type: 'shove', p: p.i });
    } else {
      const holds = state.balloon !== null && state.balloon.holder === p.i;
      const spd = tune.moveSpeed * foresta.speedOf(fctx, p) * (state.mode === 'palloncino' ? (p.helped ? tune.trailingSpeed : 1) * (holds ? tune.holderSpeed : 1) : 1) * (p.carry > 0 ? tune.carrySpeed : 1);
      const tx = ix * spd, tz = iz * spd;
      let dx = tx - p.vx, dz = tz - p.vz; const dl = Math.hypot(dx, dz), mx = tune.accel * dt;
      if (dl > mx) { dx *= mx / dl; dz *= mx / dl; }
      p.vx += dx; p.vz += dz;
    }
    p.x += p.vx * dt; p.z += p.vz * dt;
    const sp = Math.hypot(p.vx, p.vz);
    if (sp > 0.6 && p.stun <= 0) { const k = Math.min(1, dt * 12); p.fx += (p.vx / sp - p.fx) * k; p.fz += (p.vz / sp - p.fz) * k; const fl = Math.hypot(p.fx, p.fz) || 1; p.fx /= fl; p.fz /= fl; }
  }
  // bodies: bumps, shove hits, the umbrella pole
  const live = ps.filter(p => p.alive && p.sea <= 0 && !p.inside && (state.phase !== 'hub' || p.ctrl)); // someone inside a hut, or a bot, is off the boardwalk
  const hitBy = (S: Player, T: Player, nx: number, nz: number): boolean => {
    if (S.dash > 0 && !S.hitSet!.has(T.i) && !mates(S, T)) {
      S.hitSet!.add(T.i); dropBucket(T); T.dig = 0; T.digOn = -1; T.vx = nx * tune.shoveForce; T.vz = nz * tune.shoveForce; T.stun = tune.stunTime; T.squash = 0.45;
      S.vx *= 0.25; S.vz *= 0.25; S.dash = 0; state.hitstop = tune.hitStop;
      hooks.sfx('hit'); hooks.fx('hit', S, T); events.push({ type: 'hit', by: S.i, on: T.i });
      if (inForest()) foresta.shoved(fctx, S, T);
      const bl = state.balloon;
      if (state.mode === 'palloncino' && bl && bl.holder === S.i && !(T.i === bl.lastFrom && bl.immune > 0)) passBalloon(S, T);
      return true;
    }
    return false;
  };
  for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) {
    const A = live[a], B = live[b];
    if (Math.abs(A.air - B.air) > 0.5) continue; // one jumps over the other
    let dx = B.x - A.x, dz = B.z - A.z;
    const d = Math.hypot(dx, dz);
    if (d >= rad * 2 || d === 0) continue;
    dx /= d; dz /= d; const push = (rad * 2 - d) / 2;
    A.x -= dx * push; A.z -= dz * push; B.x += dx * push; B.z += dz * push;
    const h1 = hitBy(A, B, dx, dz), h2 = hitBy(B, A, -dx, -dz);
    const bl = state.balloon;
    if (!h1 && !h2 && state.mode === 'palloncino' && bl) { // in Palloncino a touch passes it too
      if (bl.holder === A.i && !(B.i === bl.lastFrom && bl.immune > 0)) passBalloon(A, B);
      else if (bl.holder === B.i && !(A.i === bl.lastFrom && bl.immune > 0)) passBalloon(B, A);
    }
    if (!h1 && !h2) {
      const bb = tune.bumpBounce * 0.5;
      A.vx -= dx * bb; A.vz -= dz * bb; B.vx += dx * bb; B.vz += dz * bb;
    }
  }
  if (state.phase === 'hub') for (const p of live) [p.x, p.z] = onWalk(p.x, p.z, walk()); // the boardwalk's ends and edges
  for (const c of state.castles) for (const p of live) { // castles are solid
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = rad + tune.castleRadius;
    if (d < m && d > 0) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; }
  }
  const u = state.shades[2];
  if (u) for (const p of live) {
    const dx = p.x - u.x, dz = p.z - u.z, d = Math.hypot(dx, dz), m = rad + 0.12;
    if (d < m && d > 0) { p.x = u.x + dx / d * m; p.z = u.z + dz / d * m; }
  }
  for (const p of live) {
    if (state.phase !== 'hub' && Math.hypot(p.x, p.z) > R + 0.15) { // off the beach: into the sea, or carried off by the balloon (the Lungomare has its own edges)
      const bl = state.balloon;
      if (state.mode === 'palloncino' && bl && bl.holder === p.i && p.lift > tune.liftDrift) {
        state.balloon = null; state.balloonGap = tune.balloonGap; killPlayer(p, 'flown'); continue;
      }
      if (p.carry > 0) { p.carry = 0; events.push({ type: 'bucketLost', p: p.i }); } p.dig = 0; p.swept = 0; p.air = 0; p.vy = 0;
      p.sea = tune.seaRespawn; if (state.mode === 'ombra') p.hp -= tune.seaPenalty; if (state.mode === 'onde') p.hp -= tune.hpPerScoop; p.vx = p.vz = 0; p.dash = 0; p.stun = 0;
      if (inForest()) foresta.fellIn(fctx, p);
      hooks.sfx('splash'); events.push({ type: 'sea', p: p.i });
      hooks.splash(p);
    }
  }
}
function killPlayer(p: Player, why: OutReason = 'melted'): void {
  p.alive = false; p.out = why; p.outAt = state.phaseT; p.vx = p.vz = 0;
  if (why === 'melted') { p.hp = 0; hooks.sfx('melt'); hooks.fx('melted', p); }
  else if (why === 'flown') hooks.sfx('flown');
  events.push({ type: why, p: p.i });
}

// ---- Palloncino -----------------------------------------------------------------------------
function giveBalloon(): void {
  const alive = state.players.filter(p => p.alive);
  if (alive.length < 2) return;
  const h = alive[Math.floor(rng() * alive.length)];
  const k = Math.max(0.6, 1 - tune.fuseShrink * (balloonRoundIndex(state.round, settings.games) - 1));
  const fuse = (tune.fuseMin + rng() * (tune.fuseMax - tune.fuseMin)) * k;
  state.balloon = { holder: h.i, fuse, t: 0, lastFrom: -1, immune: 0, tickT: 0 };
  events.push({ type: 'balloon', p: h.i });
}
function passBalloon(S: Player, T: Player): void {
  const bl = state.balloon!;
  bl.holder = T.i; bl.lastFrom = S.i; bl.immune = tune.passImmune;
  hooks.sfx('pass'); hooks.fx('pass', T); events.push({ type: 'pass', from: S.i, to: T.i });
}
function updateBalloon(dt: number): void {
  const ps = state.players, bl = state.balloon;
  for (const p of ps) if (!bl || bl.holder !== p.i) p.lift = Math.max(0, p.lift - dt * 2);
  if (!bl) { state.balloonGap -= dt; if (state.balloonGap <= 0) giveBalloon(); return; }
  const h = ps[bl.holder];
  bl.t += dt; bl.immune = Math.max(0, bl.immune - dt);
  if (h.sea <= 0) h.lift = Math.min(1, h.lift + dt / tune.liftTime);
  if (h.lift > tune.liftDrift && h.sea <= 0) { // the wind takes a floating gelato out to sea
    const r = Math.hypot(h.x, h.z) || 1, k = (h.lift - tune.liftDrift) / (1 - tune.liftDrift);
    h.x += h.x / r * k * tune.driftSpeed * dt; h.z += h.z / r * k * tune.driftSpeed * dt;
  }
  const left = bl.fuse - bl.t; bl.tickT -= dt;
  if (left < bl.fuse * 0.4 && bl.tickT <= 0) { hooks.sfx('tick'); bl.tickT = Math.max(0.12, left * 0.25); }
  if (bl.t >= bl.fuse) {
    hooks.sfx('pop'); hooks.fx('pop', h);
    state.balloon = null; state.balloonGap = tune.balloonGap;
    killPlayer(h, 'popped');
  }
}
// ---- Castelli di sabbia: two teams of two ----------------------------------------------------
/** Team-mates in Castelli: their shoves and buckets never hurt each other. */
function mates(a: Player, b: Player): boolean { return state.mode === 'castelli' && state.teams[a.i] === state.teams[b.i]; }
/** Buckets appear only in the middle of the beach, so both teams meet there. */
function spawnBucket(): void {
  for (let tries = 0; tries < 12; tries++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * tune.bucketSpread, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (state.buckets.some(b => Math.hypot(b.x - x, b.z - z) < 1)) continue;
    state.buckets.push({ x, z, v: 1 }); return;
  }
}
function raise(c: Castle, by: number): void { c.lvl = Math.max(0, c.lvl + by); c.at = state.phaseT; }
/** A carrier hit lets the bucket fall at their feet; stolen sand keeps its worth. */
function dropBucket(p: Player): void {
  if (p.carry <= 0) return;
  state.buckets.push({ x: p.x + (rng() - 0.5) * 0.6, z: p.z + (rng() - 0.5) * 0.6, v: p.carry });
  p.carry = 0;
  hooks.fx('drop', p); events.push({ type: 'drop', p: p.i });
}
/** The rival castle this player stands at with sand to take, or -1. */
function digTarget(p: Player): number {
  const t = 1 - state.teams[p.i], c = state.castles[t];
  return c && c.lvl > 0 && Math.hypot(c.x - p.x, c.z - p.z) < tune.castleReach + tune.bodyRadius ? t : -1;
}
function startDig(p: Player, on: number): void {
  p.dig = tune.digTime; p.digOn = on; p.cool = tune.shoveCooldown; p.vx = p.vz = 0;
  hooks.sfx('dig'); hooks.fx('dig', p); events.push({ type: 'dig', p: p.i, on });
}
/** The dig comes out: a level less for them, and sand worth stealValue in hand. */
function finishDig(p: Player): void {
  const c = state.castles[p.digOn];
  p.dig = 0;
  if (c && c.lvl > 0) { raise(c, -1); p.carry = tune.stealValue; hooks.fx('dig', p); events.push({ type: 'dug', p: p.i, on: p.digOn }); }
  p.digOn = -1;
}
function throwBucket(p: Player, inp: Input, ix: number, iz: number, il: number): void {
  let dx: number, dz: number;
  if (inp.aim != null) { dx = Math.cos(inp.aim); dz = Math.sin(inp.aim); }
  else if (il > 0.1) { const l = Math.hypot(ix, iz); dx = ix / l; dz = iz / l; }
  else { dx = p.fx; dz = p.fz; }
  state.throws.push({ by: p.i, v: p.carry, x0: p.x, z0: p.z, dx, dz, t: 0, x: p.x, z: p.z });
  p.carry = 0; p.cool = tune.shoveCooldown; p.fx = dx; p.fz = dz; p.squash = 0.2;
  hooks.sfx('throw'); events.push({ type: 'throw', p: p.i });
}
function pour(p: Player, v: number): void {
  const c = state.castles[state.teams[p.i]];
  raise(c, v);
  hooks.sfx('pour', p.i); hooks.fx('pour', p); events.push({ type: 'pour', p: p.i, v, lvl: c.lvl });
}
function updateCastles(dt: number): void {
  const ps = state.players, cs = state.castles, reach = tune.castleReach + tune.bodyRadius;
  state.bucketT -= dt;
  if (state.bucketT <= 0) { state.bucketT = tune.bucketEvery; if (state.buckets.length < tune.bucketCount) spawnBucket(); }
  for (const p of ps) {
    if (!p.alive || p.sea > 0 || p.dig > 0) continue;
    if (p.carry > 0) { const c = cs[state.teams[p.i]]; if (Math.hypot(c.x - p.x, c.z - p.z) < reach) { const v = p.carry; p.carry = 0; pour(p, v); } continue; }
    if (p.stun > 0) continue;
    const k = state.buckets.findIndex(b => Math.hypot(b.x - p.x, b.z - p.z) < tune.pickReach);
    if (k >= 0) { p.carry = state.buckets[k].v; state.buckets.splice(k, 1); hooks.sfx('pass', p.i); events.push({ type: 'pick', p: p.i }); }
  }
  // buckets in the air: a rival hit is stunned and spills; a landing at the thrower's castle
  // counts as poured, anywhere else the bucket lies on the sand
  for (let n = state.throws.length - 1; n >= 0; n--) {
    const f = state.throws[n], by = ps[f.by];
    f.t += dt / tune.throwTime;
    const u = Math.min(1, f.t);
    f.x = f.x0 + f.dx * tune.throwDist * u; f.z = f.z0 + f.dz * tune.throwDist * u;
    let done = false;
    if (u > 0.25) for (const o of ps) {
      if (o.i === f.by || mates(by, o) || !o.alive || o.sea > 0 || Math.hypot(o.x - f.x, o.z - f.z) > tune.bodyRadius + 0.3) continue;
      dropBucket(o); o.dig = 0; o.digOn = -1; o.stun = tune.throwStun; o.squash = 0.45; o.vx = f.dx * 3; o.vz = f.dz * 3;
      hooks.sfx('hit'); hooks.fx('hit', by, o); events.push({ type: 'bonk', by: f.by, on: o.i });
      state.buckets.push({ x: f.x, z: f.z, v: f.v }); done = true; break;
    }
    const home = cs[state.teams[f.by]];
    if (!done && Math.hypot(home.x - f.x, home.z - f.z) < tune.castleReach) { pour(by, f.v); done = true; }
    if (!done && u >= 1) {
      if (Math.hypot(f.x, f.z) < tune.arenaRadius - 0.3) state.buckets.push({ x: f.x, z: f.z, v: f.v });
      else events.push({ type: 'bucketLost', p: f.by });
      done = true;
    }
    if (done) state.throws.splice(n, 1);
  }
}
// ---- Onde ---------------------------------------------------------------------------------
/** The jump: the action button lifts a character off the sand; landing on someone stuns them. */
function updateJump(p: Player, dt: number, press: boolean): void {
  if (p.air <= 0 && press && p.cool <= 0 && p.stun <= 0 && p.swept <= 0) {
    p.vy = tune.jumpSpeed; p.air = 0.001; p.cool = tune.jumpCooldown; p.squash = 0.2;
    hooks.sfx('jump', p.i); events.push({ type: 'jump', p: p.i });
  }
  if (p.air <= 0) return;
  // pressed again in the air, past the first part of the rise: a ground pound, straight down
  if (press && !p.pound && p.vy < tune.jumpSpeed * 0.75) { p.pound = true; p.vy = -tune.poundSpeed; p.vx *= 0.3; p.vz *= 0.3; p.squash = 0.3; hooks.sfx('jump', p.i); }
  p.vy -= tune.gravity * dt; p.air += p.vy * dt;
  if (p.pound) { p.vx *= Math.exp(-6 * dt); p.vz *= Math.exp(-6 * dt); }
  if (p.air > 0) return;
  const fall = -p.vy, pound = p.pound;
  p.air = 0; p.vy = 0; p.squash = pound ? 0.55 : 0.35; p.pound = false;
  if (fall < tune.jumpSpeed * 0.8) return; // the bounce off a stomp never stomps again
  if (pound) slam(p);
  for (const o of state.players) { // a stomp: whoever is right underneath is flattened
    if (o === p || !o.alive || o.sea > 0 || o.air > 0.2 || o.stun > 0 || o.swept > 0 || Math.hypot(o.x - p.x, o.z - p.z) > tune.stompReach) continue;
    o.stun = tune.stompStun; o.squash = 0.6; o.vx *= 0.2; o.vz *= 0.2;
    const d = Math.hypot(p.x - o.x, p.z - o.z) || 1;
    p.vy = tune.jumpSpeed * 0.55; p.air = 0.001; p.vx = (p.x - o.x) / d * 3; p.vz = (p.z - o.z) / d * 3; // and the stomper bounces off to the side
    hooks.sfx('hit'); hooks.fx('hit', p, o); events.push({ type: 'stomp', by: p.i, on: o.i });
    break;
  }
}
/** A ground pound lands: a ring of sand shoves everyone on the ground nearby away and rattles
 *  them, so they cannot jump straight away. Whoever is right underneath is stomped instead. */
function slam(p: Player): void {
  hooks.fx('slam', p); hooks.sfx('slam'); events.push({ type: 'pound', p: p.i });
  for (const o of state.players) {
    if (o === p || !o.alive || o.sea > 0 || o.air > 0.3 || o.swept > 0) continue;
    const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
    if (d <= tune.stompReach || d > tune.slamReach) continue;
    const k = 1 - (d - tune.stompReach) / (tune.slamReach - tune.stompReach);
    o.vx += dx / d * tune.slamPush * k; o.vz += dz / d * tune.slamPush * k; o.stun = Math.max(o.stun, tune.slamStun); o.squash = Math.max(o.squash, 0.3);
    events.push({ type: 'slam', by: p.i, on: o.i });
  }
}
function spawnWave(speed: number): void {
  const R = tune.arenaRadius, high = rng() < tune.highChance;
  const ang = rng() * Math.PI * 2;
  const w: Wave = { ang, kind: high ? 'high' : 'low', off: high ? (rng() * 2 - 1) * R * 0.55 : 0, half: high ? tune.waveBand * (1 + tune.bandGrow * state.phaseT) : 99, s: -(R + tune.waveLead * speed), speed, hit: [], fumble: state.players.filter(p => p.bot && rng() < BOT_LEVEL[settings.bots].miss).map(p => p.i) };
  state.waves.push(w);
  hooks.sfx('wave'); events.push({ type: 'wave', kind: w.kind });
}
function updateWaves(dt: number): void {
  const R = tune.arenaRadius, pace = wavePace(state.phaseT, tune);
  state.waveT -= dt;
  if (state.waveT <= 0) {
    state.waveT = pace.every * (0.8 + rng() * 0.4);
    spawnWave(pace.speed);
    if (state.phaseT > tune.doubleAfter && rng() < 0.4) spawnWave(pace.speed * 0.9);
  }
  for (let n = state.waves.length - 1; n >= 0; n--) {
    const w = state.waves[n], s0 = w.s;
    w.s += w.speed * dt;
    const c = Math.cos(w.ang), sn = Math.sin(w.ang);
    for (const p of state.players) {
      if (!p.alive || p.sea > 0 || p.swept > 0 || w.hit.includes(p.i)) continue;
      if (!waveHits(w, s0, w.s, p.x, p.z, p.air, tune.jumpClear)) continue;
      if (w.kind === 'high') { // carried along to the sea
        const along = p.x * c + p.z * sn;
        p.vx = c * w.speed * 1.25; p.vz = sn * w.speed * 1.25; p.swept = (R + 1 - along) / (w.speed * 1.25) + 0.1; p.air = 0; p.vy = 0;
      } else { // a low wave drags you a stretch: near the rim, into the sea
        p.vx = c * w.speed; p.vz = sn * w.speed; p.swept = tune.lowDrag / w.speed; p.stun = tune.lowStun;
      }
      p.squash = 0.5; p.dash = 0; w.hit.push(p.i);
      hooks.sfx('splash'); events.push({ type: 'swamped', p: p.i, kind: w.kind });
    }
    if (w.s > R + 4) state.waves.splice(n, 1);
  }
}
function updateMelt(dt: number): void {
  const mult = heat(state.phaseT, state.round, tune);
  state.heat = mult;
  for (const p of state.players) {
    if (!p.alive || p.sea > 0) continue;
    p.inShade = inShade(state.shades, p.x, p.z);
    p.hp -= meltPerSecond(mult, p.inShade, tune) * dt;
    if (!p.inShade) {
      p.dripT -= dt;
      if (p.dripT <= 0) {
        p.dripT = 0.2;
        state.drips.push({ x: p.x + (rng() - 0.5) * 0.5, z: p.z + (rng() - 0.5) * 0.5, r: 0.1 + rng() * 0.12, c: p.i, t: 0 });
        if (state.drips.length > MAX_DRIPS) state.drips.shift();
      }
    }
    if (p.hp <= 0) killPlayer(p);
  }
  for (const d of state.drips) d.t += dt;
}
/** The most drips kept on the sand (the world draws one mesh each). */
export const MAX_DRIPS = 160;

// ---- Rounds and the match ----------------------------------------------------------------------
export type MatchEnd = 'match' | null;
function endRound(w: number, team: number[] = w >= 0 ? [w] : []): void {
  state.winner = w; state.winners = team; state.phase = 'win'; state.phaseT = 0;
  for (const i of team) state.players[i].wins++;
  hooks.sfx('win'); events.push({ type: 'roundWin', p: w, team });
}
/** Two or more level on the most wins, at or past the target: the next round settles it. */
function tiedOnTarget(): boolean {
  const ws = state.players.map(p => p.wins), top = Math.max(...ws);
  return top >= settings.wins && ws.filter(w => w === top).length > 1;
}
/** One step of the match. Returns 'match' when someone has just won it. */
export function updateRound(dt: number): MatchEnd {
  if (state.hitstop && state.hitstop > 0) { state.hitstop -= dt; return null; } // the freeze after a hit
  state.phaseT += dt; state.t += dt;
  const ps = state.players;
  if (state.phase === 'intro') {
    updatePlayers(dt, true);
    if (state.phaseT >= (state.mode === 'castelli' ? tune.teamIntroTime : tune.introTime)) { state.phase = 'fight'; state.phaseT = 0; state.msg = ''; hooks.sfx('go'); }
  } else if (state.phase === 'fight') {
    const before = ps.filter(p => p.alive).map(p => ({ i: p.i, hp: p.hp }));
    if (state.mode === 'castelli') {
      updatePlayers(dt, false); updateCastles(dt);
      if (state.phaseT >= tune.castleTime) {
        const t = castleWinner(state.castles), team = ps.filter(p => state.teams[p.i] === t).map(p => p.i);
        endRound(team[0], team);
      }
      return null;
    }
    if (inForest()) {
      updatePlayers(dt, false);
      const w = foresta.step(fctx, dt);
      if (w >= 0) endRound(w);
      else if (ps.every(p => !p.alive)) endRound(roundWinner([], before) ?? -1); // the last ones out together: the healthier
      return null;
    }
    if (state.mode === 'onde') { updateWaves(dt); updatePlayers(dt, false); }
    else if (state.mode === 'ombra') { updateShades(dt); updatePlayers(dt, false); updateMelt(dt); }
    else { updateBalloon(dt); updatePlayers(dt, false); }
    const alive = ps.filter(p => p.alive);
    const w = roundWinner(alive, before);
    if (w !== null) endRound(w);
    else if (state.phaseT > 90) { alive.sort((a, b) => b.hp - a.hp); endRound(alive[0].i); }
  } else if (state.phase === 'win') {
    updatePlayers(dt, true);
    if (state.phaseT >= tune.winnerTime) {
      const m = matchWinner(ps.map(p => p.wins), settings.wins), w = m >= 0 ? ps[m] : null;
      if (w) {
        state.winner = w.i;
        state.gained = `${w.name} (${w.tag}) vince la partita!`; state.score = w.wins;
        events.push({ type: 'matchWin', p: w.i });
        return 'match';
      }
      state.phase = 'board'; state.phaseT = 0;
    }
  } else if (state.phase === 'board') {
    if (state.phaseT >= tune.boardTime) newRound();
  }
  return null;
}
