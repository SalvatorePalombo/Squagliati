// The match: rounds, shades, gelati, shoves, melting and the bots. No browser: sounds, splashes
// and people's input come in through hooks, so Vitest can play whole rounds in Node.
import { tune } from '../config';
import { CHARS, CHAR_NAME } from './palette';
import { BOT_LEVEL, STEP, balloonRoundIndex, cloudSpeed as cloudSpeedOf, heat, inShade, makeRng, meltPerSecond, modeFor, roundWinner, shadeScale as shadeScaleOf, trailing } from './rules';
import type { CharKind, Cloud, Ctrl, FxName, GameEvent, Input, OutReason, Player, Settings, SfxName, Shade, State, Umbrella } from './types';

export interface Hooks {
  humanInput(p: Player): Input;
  sfx(name: SfxName, i?: number): void;
  splash(p: Player): void;
  fx(name: FxName, a: Player, b?: Player): void;
}
let hooks: Hooks = { humanInput: () => ({ x: 0, z: 0, shove: false }), sfx() {}, splash() {}, fx() {} };
export function setHooks(h: Hooks): void { hooks = h; }

/** What the options menu sets; defaults from data/config.json. */
export const settings: Settings = { wins: tune.winsToMatch, games: 'alternati', bots: 'normali', volume: tune.volume };

/** Seats 0..3: who drives each character. null is a bot. */
export const seats: Ctrl[] = [null, null, null, null];
/** Each seat's character. */
export const chars: CharKind[] = ['gelato', 'granchio', 'coccodrillo', 'polpo'];

/** Bots take a character at random, one nobody else has. With onlyClashes, only bots whose
 *  character someone else now has pick again. */
export function pickBotChars(onlyClashes = false): void {
  const taken = new Set(chars.filter((_, i) => seats[i]));
  for (let i = 0; i < 4; i++) {
    if (seats[i]) continue;
    if (onlyClashes && !taken.has(chars[i])) { taken.add(chars[i]); continue; }
    const free = CHARS.filter(c => !taken.has(c));
    chars[i] = free[Math.floor(rng() * free.length)];
    taken.add(chars[i]);
  }
}
/** Anything a run should see; a check empties it. */
export const events: GameEvent[] = [];
export let state: State;
export let rng: () => number = makeRng(1);
let seedNow = 1;

/** A fresh state from the seed (the title's, or a new match's). */
export function reset(seed: number = seedNow): void {
  seedNow = seed; rng = makeRng(seed);
  state = { t: 0, score: 0, gained: '', phase: 'title', mode: 'ombra', balloon: null, balloonGap: 0, phaseT: 0, round: 0, players: [], shades: [], drips: [], msg: '', winner: -1, sunAng: -0.8 };
}
reset();

export function makePlayer(i: number): Player {
  const a = Math.PI / 4 + i * Math.PI / 2, r = 4.6;
  return {
    i, ctrl: seats[i], char: chars[i], bot: seats[i] ? null : { t: rng() * 0.2, ix: 0, iz: 0, shove: false, aim: 0, tx: 0, tz: 0, shade: -1 },
    tag: seats[i] ? 'G' + (i + 1) : 'BOT', name: CHAR_NAME[chars[i]],
    x: Math.cos(a) * r, z: Math.sin(a) * r, vx: 0, vz: 0, fx: -Math.cos(a), fz: -Math.sin(a),
    hp: 0, hpMax: 0, alive: true, cool: 0, dash: 0, hitSet: null, stun: 0, squash: 0, sea: 0, inShade: false, dripT: 0, wins: 0, helped: false, outAt: 0, lift: 0, out: null,
  };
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
  state.phase = 'intro'; state.phaseT = 0; state.winner = -1; state.sunAng = -0.8;
  state.mode = modeFor(state.round, settings.games);
  const ombra = state.mode === 'ombra';
  const ps = state.players;
  const help = trailing(ps.map(p => p.wins), tune.trailingBonus);
  ps.forEach((p, i) => {
    const a = Math.PI / 4 + i * Math.PI / 2, r = 4.6;
    p.x = Math.cos(a) * r; p.z = Math.sin(a) * r; p.vx = p.vz = 0; p.fx = -Math.cos(a); p.fz = -Math.sin(a);
    p.helped = help[i];
    p.hpMax = tune.hpPerScoop * 3 + (p.helped && ombra ? tune.trailingBonus : 0); p.hp = p.hpMax;
    p.alive = true; p.cool = 0.4; p.dash = 0; p.stun = 0; p.squash = 0; p.sea = 0; p.inShade = false; p.outAt = 0; p.lift = 0; p.out = null;
  });
  state.drips.length = 0;
  state.balloon = null;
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
  b.t -= STEP; if (b.t > 0) return; b.t = tune.botThink * lvl.think * (0.8 + rng() * 0.4);
  if (state.mode === 'palloncino') { botBalloon(p); return; }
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
        if (p.hp <= 0) killPlayer(p);
      }
      continue;
    }
    p.cool = Math.max(0, p.cool - dt);
    const inp: Input = frozen ? { x: 0, z: 0, shove: false } : (p.bot ? botInput(p) : hooks.humanInput(p));
    let ix = inp.x, iz = inp.z; const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
    if (p.stun > 0) {
      p.stun -= dt; const f = Math.exp(-tune.friction * dt); p.vx *= f; p.vz *= f;
    } else if (p.dash > 0) {
      p.dash -= dt; const f = Math.exp(-2 * dt); p.vx *= f; p.vz *= f;
    } else if (inp.shove && p.cool <= 0) {
      let dx: number, dz: number;
      if (inp.aim != null) { dx = Math.cos(inp.aim); dz = Math.sin(inp.aim); }
      else if (il > 0.1) { dx = ix / Math.min(1, il); dz = iz / Math.min(1, il); const l = Math.hypot(dx, dz); dx /= l; dz /= l; }
      else { dx = p.fx; dz = p.fz; }
      p.vx = dx * tune.shoveDash; p.vz = dz * tune.shoveDash; p.fx = dx; p.fz = dz;
      p.dash = tune.shoveTime; p.cool = tune.shoveCooldown; p.hitSet = new Set(); p.squash = 0.25;
      hooks.sfx('shove'); hooks.fx('shove', p); events.push({ type: 'shove', p: p.i });
    } else {
      const holds = state.balloon !== null && state.balloon.holder === p.i;
      const spd = tune.moveSpeed * (state.mode === 'palloncino' ? (p.helped ? tune.trailingSpeed : 1) * (holds ? tune.holderSpeed : 1) : 1);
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
  const live = ps.filter(p => p.alive && p.sea <= 0);
  const hitBy = (S: Player, T: Player, nx: number, nz: number): boolean => {
    if (S.dash > 0 && !S.hitSet!.has(T.i)) {
      S.hitSet!.add(T.i); T.vx = nx * tune.shoveForce; T.vz = nz * tune.shoveForce; T.stun = tune.stunTime; T.squash = 0.45;
      S.vx *= 0.25; S.vz *= 0.25; S.dash = 0; state.hitstop = tune.hitStop;
      hooks.sfx('hit'); hooks.fx('hit', S, T); events.push({ type: 'hit', by: S.i, on: T.i });
      const bl = state.balloon;
      if (state.mode === 'palloncino' && bl && bl.holder === S.i && !(T.i === bl.lastFrom && bl.immune > 0)) passBalloon(S, T);
      return true;
    }
    return false;
  };
  for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) {
    const A = live[a], B = live[b];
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
  const u = state.shades[2];
  if (u) for (const p of live) {
    const dx = p.x - u.x, dz = p.z - u.z, d = Math.hypot(dx, dz), m = rad + 0.12;
    if (d < m && d > 0) { p.x = u.x + dx / d * m; p.z = u.z + dz / d * m; }
  }
  for (const p of live) {
    if (Math.hypot(p.x, p.z) > R + 0.15) { // off the beach: into the sea, or carried off by the balloon
      const bl = state.balloon;
      if (state.mode === 'palloncino' && bl && bl.holder === p.i && p.lift > tune.liftDrift) {
        state.balloon = null; state.balloonGap = tune.balloonGap; killPlayer(p, 'flown'); continue;
      }
      p.sea = tune.seaRespawn; if (state.mode === 'ombra') p.hp -= tune.seaPenalty; p.vx = p.vz = 0; p.dash = 0; p.stun = 0;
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
function endRound(w: number): void {
  state.winner = w; state.phase = 'win'; state.phaseT = 0;
  if (w >= 0) state.players[w].wins++;
  hooks.sfx('win'); events.push({ type: 'roundWin', p: w });
}
/** One step of the match. Returns 'match' when someone has just won it. */
export function updateRound(dt: number): MatchEnd {
  if (state.hitstop && state.hitstop > 0) { state.hitstop -= dt; return null; } // the freeze after a hit
  state.phaseT += dt; state.t += dt;
  const ps = state.players;
  if (state.phase === 'intro') {
    updatePlayers(dt, true);
    if (state.phaseT >= tune.introTime) { state.phase = 'fight'; state.phaseT = 0; state.msg = ''; hooks.sfx('go'); }
  } else if (state.phase === 'fight') {
    const before = ps.filter(p => p.alive).map(p => ({ i: p.i, hp: p.hp }));
    if (state.mode === 'ombra') { updateShades(dt); updatePlayers(dt, false); updateMelt(dt); }
    else { updateBalloon(dt); updatePlayers(dt, false); }
    const alive = ps.filter(p => p.alive);
    const w = roundWinner(alive, before);
    if (w !== null) endRound(w);
    else if (state.phaseT > 90) { alive.sort((a, b) => b.hp - a.hp); endRound(alive[0].i); }
  } else if (state.phase === 'win') {
    updatePlayers(dt, true);
    if (state.phaseT >= tune.winnerTime) {
      const w = state.winner >= 0 ? ps[state.winner] : null;
      if (w && w.wins >= settings.wins) {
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
