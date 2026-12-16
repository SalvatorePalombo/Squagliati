// Squagliatela!: characters snatched from their worlds by the Gorgo play his show's party games to get home.
// The page: scenes, the HUD and the loop. The match is in game/sim.ts, its pure rules in
// game/rules.ts, the 3D beach in world.ts; what the checks drive is in hook.ts.
import { CONFIG, tune } from './config';
import { crowdSfx, gorgoBlah, introMusic, introSfx, muted, setMuted, setVolume, sfx, startAudio } from './audio';
import { INTRO_CUES, INTRO_LENGTH, drawIntro } from './intro';
const CUES = [...INTRO_CUES].sort((x, y) => x.at - y.at);
import { loadFonts } from './fonts';
import { clock, install, manual, params, seedFrom } from './hook';
import { KEYSETS, TOUCH, endStep, humanInput, pads, pollPads, pressed, tap, touch, uiButtons, down, hit } from './input';
import { FONT, H, TITLE_FONT, W, arrow2d, balloonIcon, firefly2d, honey2d, leaf2d, bucketIcon, cup2d, waveIcon, ctx, fit, rrect, star2d, sun2d, text, toggleFullscreen } from './screen';
import { backdropScale, backdropToScreen, charTop, closeCamera, fx, hubFocus, render3d, sizeRenderer, splashAt, toScreen } from './world';
import { DOORS_OF, colToX, consensus, doorAt, headcount, type Door } from './game/hub';
import { PEDESTALS_PX, SIGN_PX, pixelScale, pixelToScreen } from './studio';
import { WORLDS, stepWorld } from './game/mondi';
import palleUrl from './models/palle';
import { CHARS, PCSS, TCSS, TNAME, unlockCast } from './game/palette';
import { STEP } from './game/rules';
import * as sim from './game/sim';
import { RANK, makeCrowd, react, reactionTo, tension, type Reaction } from './game/crowd';
import { cheer } from './crowd3d';
import { LINES, lineFor, lineKey, mayTalk, type Talk } from './game/commento';
import { drawGorgoTalk } from './gorgo2d';
import type { BotLevel, Ctrl, Games, Mode, WorldId } from './game/types';

const TITLE = 'SQUAGLIATELA!';
/** The controls in one line, for the title's bottom strip. */
const CONTROLS_LINE = 'G1: WASD e Spazio · G2: frecce e Invio · G3 e G4: gamepad, levetta e A · P pausa · M audio · F schermo intero · O opzioni';
const CONTROLS_TOUCH = 'Levetta a sinistra, azione a destra · P pausa · F schermo intero';
const CONTROLS = [
  'G1: WASD per muoversi, Spazio per l\'azione (spingi, lancia, scava, salta)',
  'G2: frecce per muoversi, Invio per l\'azione',
  'G3 e G4: gamepad, levetta e tasto A',
  'P: pausa · M: audio · F: schermo intero · O: opzioni',
];

// ---- Options: kept in this browser only ------------------------------------------------------
const GAMES: Games[] = ['alternati', 'ombra', 'palloncino', 'castelli', 'onde', 'pigne', 'unduetre', 'lucciole', 'miele'];
const BOTS: BotLevel[] = ['facili', 'normali', 'tosti'];
const BOTS_NAME: Record<BotLevel, string> = { facili: 'Facili', normali: 'Normali', tosti: 'Tosti' };
const SAVE_KEY = 'squagliati.settings'; // keeps the old name: players keep their saved options
function loadSettings(): void {
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!v) return;
    if (Number.isInteger(v.wins) && v.wins >= 1 && v.wins <= 5) sim.settings.wins = v.wins;
    if (GAMES.includes(v.games)) sim.settings.games = v.games;
    if (BOTS.includes(v.bots)) sim.settings.bots = v.bots;
    if (typeof v.volume === 'number' && v.volume >= 0 && v.volume <= 1) sim.settings.volume = v.volume;
  } catch { /* no storage here: the defaults stand */ }
}
function saveSettings(): void { try { localStorage.setItem(SAVE_KEY, JSON.stringify(sim.settings)); } catch { /* not kept */ } }
const cycle = <T,>(list: T[], v: T, d: number): T => list[(list.indexOf(v) + d + list.length) % list.length];
const OPTION_ROWS = [
  { label: 'Round da vincere', show: () => `${sim.settings.wins}`, change: (d: number) => { sim.settings.wins = Math.min(5, Math.max(1, sim.settings.wins + d)); } },
  { label: 'Bot', show: () => BOTS_NAME[sim.settings.bots], change: (d: number) => { sim.settings.bots = cycle(BOTS, sim.settings.bots, d); } },
  { label: 'Intro', show: () => 'Rivedi', change: () => { saveSettings(); startIntro(); } },
  { label: 'Volume', show: () => `${Math.round(sim.settings.volume * 100)}%`, change: (d: number) => { sim.settings.volume = Math.round(Math.min(1, Math.max(0, sim.settings.volume + d * 0.1)) * 10) / 10; setVolume(sim.settings.volume); } },
];
let optSel = 0, optPadY = 0, optPadX = 0;
const OPT = { w: 640, rowH: 64, top: 200 };
const optLeft = (): number => W / 2 - OPT.w / 2;
const optButton = (): { x: number; y: number; w: number; h: number } => ({ x: W - 210, y: 196, w: 180, h: 48 });
const inBox = (b: { x: number; y: number; w: number; h: number }): boolean => tap.on && tap.x >= b.x && tap.x <= b.x + b.w && tap.y >= b.y && tap.y <= b.y + b.h;
function summary(): string { const st = sim.settings; return `Primo a ${st.wins} · Bot ${BOTS_NAME[st.bots].toLowerCase()}`; }

sim.setHooks({ humanInput, sfx, splash: splashAt, fx });
const { seats, events } = sim;
let joinT = -1;
let scene = '';

// ---- HUD -------------------------------------------------------------------------------------
function drawLabels(): void {
  for (const p of sim.state.players) {
    if (p.inside || (sim.state.phase === 'hub' && !p.ctrl)) continue; // in a hut: its tag is on the door; bots are off the Lungomare
    if (p.sea > 0 && p.sea > tune.seaRespawn - 0.2) continue;
    if (p.out === 'flown') continue;
    const top = p.alive ? charTop(p, sim.state) + 0.25 + p.lift * 1.6 + p.air : 1.2;
    const [sx, sy] = toScreen(p.x, top + (p.sea > 0 ? -1.4 : 0), p.z);
    const c = PCSS[p.i], w = p.tag === 'BOT' ? 52 : 40;
    rrect(sx - w / 2, sy - 30, w, 24, 8, 'rgba(40,20,10,.75)', c);
    text(p.tag, sx, sy - 18, 16, c);
    ctx.beginPath(); ctx.moveTo(sx - 7, sy - 6); ctx.lineTo(sx + 7, sy - 6); ctx.lineTo(sx, sy + 2); ctx.closePath(); ctx.fillStyle = c; ctx.fill();
    if (!p.alive) text(p.out === 'popped' ? 'scoppiato!' : p.out === 'washed' ? 'travolto!' : p.char === 'gelato' ? 'squagliato' : 'cotto!', sx, sy + 16, 16, '#fff', 'center', 'rgba(40,20,10,.8)');
  }
}
/** Castelli: each team castle's height floats above it, in the team's colour. */
function drawCastleLabels(): void {
  const st = sim.state;
  if (st.mode !== 'castelli') return;
  st.castles.forEach((c, i) => {
    const [sx, sy] = toScreen(c.x, 0, c.z + 1.25);
    rrect(sx - 30, sy - 4, 60, 32, 10, 'rgba(40,20,10,.8)', TCSS[i]);
    text(`${c.lvl}`, sx, sy + 12, 22, TCSS[i]);
  });
}
const MODE_NAME: Record<Mode, string> = { ombra: 'Ombra contesa', palloncino: 'Palloncino', castelli: 'Castelli di sabbia', onde: 'Onde', pigne: 'Pioggia di pigne', unduetre: 'Un, due, tre… Gufo!', lucciole: 'Lucciole', miele: 'Miele e api' };
/** The Gorgo's portrait and bubble, under the scores on the left. */
function drawGorgo(): void {
  const k = Math.min(1, W / 1240);
  drawGorgoTalk(talk, sim.state.t, 14, 84 * k + 4, Math.min(150, H * 0.2));
}
function drawHud(): void {
  // the four cards need 1240 logical px: on a narrower screen the card row scales down to fit
  const k = Math.min(1, W / 1240), HW = W / k;
  ctx.save(); ctx.scale(k, k);
  const st = sim.state, ps = st.players, cw = 292, gap = 12, x0 = (HW - (cw * 4 + gap * 3)) / 2;
  ps.forEach((p, i) => {
    const x = x0 + i * (cw + gap), y = 10;
    rrect(x, y, cw, 64, 12, 'rgba(48,24,12,.72)', p.alive ? PCSS[i] : 'rgba(255,255,255,.25)');
    rrect(x + 8, y + 8, 10, 48, 5, PCSS[i]);
    text(`${p.name} · ${p.tag}`, x + 28, y + 21, 18, '#fff7e8', 'left');
    for (let k = 0; k < sim.settings.wins; k++) star2d(x + cw - 22 - (sim.settings.wins - 1 - k) * 26, y + 21, 10, k < p.wins ? '#ffd23f' : 'rgba(255,255,255,.18)');
    const hps = tune.hpPerScoop, n = Math.ceil(p.hpMax / hps);
    const bl = st.balloon, holds = st.mode === 'palloncino' && bl && bl.holder === p.i && p.alive;
    if (st.mode === 'castelli') { // the team, and the bucket in hand (x2 for stolen sand)
      const t = st.teams[i] ?? 0;
      rrect(x + 28, y + 36, 128, 22, 8, TCSS[t]);
      text(TNAME[t].replace('Squadra ', 'Sq. '), x + 92, y + 47, 15, '#2b1a12');
      if (p.carry > 0) { bucketIcon(x + 170, y + 46, 10, PCSS[i]); if (p.carry > 1) text('x2', x + 184, y + 47, 14, '#ffd23f', 'left'); }
    } else if (st.mode === 'palloncino') {
      if (holds) { // the balloon and how high it has lifted them
        balloonIcon(x + 38, y + 44, 10);
        rrect(x + 58, y + 40, 120, 12, 6, 'rgba(255,255,255,.15)');
        rrect(x + 58, y + 40, 6 + 114 * p.lift, 12, 6, p.lift > tune.liftDrift ? '#ff7a5c' : '#9fd8ff');
      }
    } else if (st.mode === 'lucciole') { // the jar: how many fireflies
      firefly2d(x + 40, y + 46, 8);
      text(`${p.pts}`, x + 56, y + 47, 20, '#fff27a', 'left');
    } else if (st.mode === 'miele') { // the honey: seconds held, towards the goal
      honey2d(x + 38, y + 46, 9);
      rrect(x + 58, y + 40, 150, 12, 6, 'rgba(255,255,255,.15)');
      rrect(x + 58, y + 40, 6 + 144 * Math.min(1, p.pts / tune.honeyGoal), 12, 6, '#ffc23d');
    } else if (st.mode === 'unduetre') { // nothing to lose here but ground: no bars
    } else for (let k = 0; k < n; k++) { // freshness, one segment a scoop's worth
      const f = Math.max(0, Math.min(1, (p.hp - k * hps) / hps));
      rrect(x + 30 + k * 34, y + 40, 30, 12, 5, 'rgba(255,255,255,.15)');
      if (f > 0) rrect(x + 30 + k * 34, y + 40, Math.max(8, 30 * f), 12, 5, PCSS[i]);
    }
    const out = p.out === 'popped' ? 'scoppiato' : p.out === 'flown' ? 'volato via' : p.out === 'washed' ? 'travolto' : p.out === 'bonked' ? 'pignato' : p.char === 'gelato' ? 'sciolto' : 'cotto';
    const forest = st.mode === 'pigne' ? (p.stun > 0 ? 'bonk!' : '')
      : st.mode === 'unduetre' ? (p.stun > 0 ? 'si ricomincia!' : '')
      : st.mode === 'lucciole' ? (p.stun > 0 ? 'rovesciato!' : '')
      : st.mode === 'miele' ? (st.honey?.holder === p.i ? 'scappa!' : p.stun > 0 ? 'punto!' : '') : null;
    const status = !p.alive ? out : p.sea > 0 ? 'in acqua!' : forest !== null ? forest : st.mode === 'onde'
      ? (p.air > 0 ? (p.pound ? 'schianto!' : 'in volo!') : p.swept > 0 ? 'travolto!' : p.stun > tune.slamStun + 0.01 ? 'schiacciato!' : p.stun > 0 ? 'frastornato!' : '')
      : st.mode === 'castelli'
      ? (p.dig > 0 ? 'scava…' : p.carry > 0 ? 'portalo!' : p.stun > 0 ? 'bonk!' : '')
      : st.mode === 'palloncino'
      ? (holds ? 'passalo!' : bl && bl.lastFrom === p.i && bl.immune > 0 ? 'al sicuro' : '')
      : p.inShade ? 'all\'ombra' : (st.phase === 'fight' ? 'al sole!' : '');
    text(status, x + cw - 14, y + 46, 16, p.inShade || (st.mode === 'palloncino' && !holds) ? '#9fc4ff' : '#ffb36b', 'right');
    if (p.helped) { // a gold tab under the card, so it never crowds the status line
      rrect(x + 22, y + 60, 112, 24, 8, '#ffd23f', 'rgba(60,30,10,.6)');
      text(st.mode === 'palloncino' ? 'più veloce' : 'più resistente', x + 78, y + 72, 15, '#3a1d08');
    }
  });
  ctx.restore();
  rrect(W / 2 - 175, H - 50, 350, 38, 12, 'rgba(48,24,12,.6)');
  if (st.mode === 'pigne' || st.mode === 'unduetre') leaf2d(W / 2 - 148, H - 31, 10); else if (st.mode === 'lucciole') firefly2d(W / 2 - 148, H - 31, 8); else if (st.mode === 'miele') honey2d(W / 2 - 148, H - 31, 9);
  else if (st.mode === 'ombra') sun2d(W / 2 - 148, H - 31, 11, st.heat || 1); else if (st.mode === 'castelli') bucketIcon(W / 2 - 148, H - 31, 10, '#ffd23f'); else if (st.mode === 'onde') waveIcon(W / 2 - 148, H - 31, 10); else balloonIcon(W / 2 - 148, H - 33, 10);
  text(`Round ${st.round} · ${MODE_NAME[st.mode]}`, W / 2 + 14, H - 31, 19, '#fff7e8');
  if (st.mode === 'unduetre' && st.phase === 'fight') { // the owl's mood, big: go, careful, freeze
    const o = st.owl, [word, col] = o.look === 'away' ? ['VIA!', '#7ee07a'] : o.look === 'turn' ? ['UN, DUE, TRE…', '#ffd23f'] : ['FERMI!', '#ff5a4a'];
    const pulse = o.look === 'watch' ? 1 + Math.sin(st.t * 12) * 0.04 : 1;
    text(word, W / 2, 128, Math.round(44 * pulse), col, 'center', '#2b1a12');
  }
  const clock = roundClock(st.mode);
  if (clock && st.mode !== 'castelli' && st.phase === 'fight') {
    const left = Math.max(0, Math.ceil(clock - st.phaseT));
    rrect(W / 2 - 60, 92, 120, 46, 14, 'rgba(48,24,12,.78)', left <= 10 ? '#ff7a5c' : '#ffd23f');
    text(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, W / 2, 115, 30, left <= 10 ? '#ff7a5c' : '#fff7e8');
  }
  if (st.mode === 'castelli' && st.phase === 'fight') { // the clock: castles are judged when it runs out
    const left = Math.max(0, Math.ceil(tune.castleTime - st.phaseT));
    rrect(W / 2 - 60, 92, 120, 46, 14, 'rgba(48,24,12,.78)', left <= 10 ? '#ff7a5c' : '#ffd23f');
    text(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, W / 2, 115, 30, left <= 10 ? '#ff7a5c' : '#fff7e8');
  }
}
function bigMsg(s: string, color: string, sub?: string): void {
  text(s, W / 2, H / 2 - 20, 64, color, 'center', 'rgba(60,25,10,.85)');
  if (sub) text(sub, W / 2, H / 2 + 36, 26, '#fff7e8', 'center', 'rgba(60,25,10,.85)');
}
/** Castelli's intro line: who plays with whom. */
function teamsLine(): string {
  const st = sim.state, names = (t: number): string => st.players.filter(p => st.teams[p.i] === t).map(p => `${p.name} (${p.tag})`).join(' + ');
  return `${names(0)}  contro  ${names(1)}`;
}
function drawBoard(): void {
  const ps = sim.state.players;
  rrect(W / 2 - 300, H / 2 - 170, 600, 340, 24, 'rgba(48,24,12,.86)', '#ffd23f');
  text('Classifica', W / 2, H / 2 - 128, 36, '#ffd23f');
  const order = [...ps].sort((a, b) => b.wins - a.wins);
  order.forEach((p, k) => {
    const y = H / 2 - 66 + k * 58;
    rrect(W / 2 - 250, y - 22, 500, 46, 12, 'rgba(255,255,255,.07)');
    rrect(W / 2 - 232, y - 9, 24, 18, 9, PCSS[p.i]);
    text(`${p.name} · ${p.tag}`, W / 2 - 194, y, 22, '#fff7e8', 'left');
    for (let s = 0; s < sim.settings.wins; s++) star2d(W / 2 + 136 + s * 32, y, 13, s < p.wins ? '#ffd23f' : 'rgba(255,255,255,.18)');
  });
  const minW = Math.min(...ps.map(q => q.wins));
  if (Math.max(...ps.map(q => q.wins)) > minW) text('Chi è ultimo ha un aiuto nel prossimo round', W / 2, H / 2 + 150, 18, '#ffe9a8');
}
function drawTouch(): void {
  if (!touch.used || !sim.state.players.some(p => p.ctrl === 't')) return;
  ctx.globalAlpha = 0.55;
  if (touch.stickId !== null) {
    ctx.beginPath(); ctx.arc(touch.ox, touch.oy, 70, 0, Math.PI * 2); ctx.strokeStyle = '#fff7e8'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.arc(touch.ox + touch.x * 70, touch.oy + touch.z * 70, 30, 0, Math.PI * 2); ctx.fillStyle = PCSS[0]; ctx.fill();
  } else text('trascina qui per muoverti', 190, H - 90, 18, '#fff7e8', 'center', 'rgba(40,20,10,.8)');
  ctx.beginPath(); ctx.arc(W - 150, H - 140, touch.btnDown ? 62 : 70, 0, Math.PI * 2); ctx.fillStyle = PCSS[0]; ctx.fill();
  const me = sim.state.players.find(p => p.ctrl === 't');
  ctx.globalAlpha = 1; text(sim.state.mode === 'onde' ? 'SALTA' : sim.state.mode === 'castelli' && me && me.carry > 0 ? 'LANCIA' : sim.state.mode === 'castelli' ? 'AZIONE' : 'SPINGI', W - 150, H - 140, 24, '#2b1a12');
}

// ---- On-screen buttons: pause and full screen ----------------------------------------------------
const BTN_R = 28;
const fsBeside = (): boolean => scene === 'play' || scene === 'pause' || scene === 'hub';
const fsButton = {
  // beside the pause button in a match and on the Lungomare; top-right corner everywhere else
  get x() { return fsBeside() ? W - 112 : W - 44; },
  get y() { return fsBeside() ? 122 : 44; },
  r: BTN_R,
  enabled: () => scene !== 'showcase' && scene !== 'figures',
  act: () => { toggleFullscreen(); sfx('menu'); },
};
const pauseButton = {
  get x() { return W - 48; }, y: 122, r: BTN_R,
  enabled: () => scene === 'play',
  act: () => { scene = 'pause'; pauseSel = 0; sfx('menu'); },
};
uiButtons.push(fsButton, pauseButton);
function drawRoundButton(b: { x: number; y: number; r: number }, icon: 'pause' | 'full'): void {
  ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(48,24,12,.72)'; ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff7e8'; ctx.strokeStyle = '#fff7e8'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  if (icon === 'pause') { rrect(b.x - 9, b.y - 10, 6, 20, 2, '#fff7e8'); rrect(b.x + 3, b.y - 10, 6, 20, 2, '#fff7e8'); return; }
  const k = 10, l = 6, inward = !!document.fullscreenElement; // corners out to enter, in to leave
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = b.x + sx * k, cy = b.y + sy * k, d = inward ? 1 : -1;
    ctx.beginPath(); ctx.moveTo(cx + sx * d * l, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * d * l); ctx.stroke();
  }
}
// ---- The studio audience (src/game/crowd.ts): it reacts to what happens in the arena --------
const crowd = makeCrowd();
/** The s a game's round lasts on the clock, or 0 for a game with no clock. */
function roundClock(m: Mode): number { return m === 'castelli' ? tune.castleTime : m === 'lucciole' ? tune.flyTime : m === 'miele' ? tune.honeyTime : 0; }
let heard = 0; // how many of sim's events the crowd has already reacted to
function crowdDo(r: Reaction): void { if (react(crowd, r, sim.state.t, tune.crowdGap)) { crowdSfx(r); cheer(r, sim.state.t); } }
const talk: Talk = { line: null, at: -1e9 }; // what the Gorgo is saying (src/game/commento.ts)
function gorgoSays(key: string, who: string): void {
  if (!mayTalk(talk, LINES[key].rank, sim.state.t)) return;
  talk.line = lineFor(key, who, talk.line?.text ?? '', n => Math.floor(Math.random() * n)); talk.at = sim.state.t;
  gorgoBlah(talk.line.text.length);
}
function listenCrowd(): void {
  if (heard > events.length) heard = 0; // the list was emptied
  let best: Reaction | null = null; // of several at once (a fall and the round won), the biggest
  let said: { key: string; who: string } | null = null;
  for (; heard < events.length; heard++) {
    const e = events[heard], r = reactionTo(e);
    if (r && (!best || RANK[r] > RANK[best])) best = r;
    const l = lineKey(e);
    if (l && (!said || LINES[l.key].rank > LINES[said.key].rank)) {
      said = { key: l.key, who: l.team ? TNAME[l.who] ?? '' : sim.state.players[l.who]?.name ?? '' };
    }
  }
  if (events.length > 500) { events.splice(0, events.length - 50); heard = events.length; } // never grows without end
  if (best) crowdDo(best);
  else if (tension(crowd, sim.state, roundClock(sim.state.mode), tune.crowdTension)) { crowdDo('tensione'); said ??= { key: 'tensione', who: '' }; }
  if (said) gorgoSays(said.key, said.who);
}
let pauseSel = 0;
const PAUSE_ITEMS = ['Riprendi', 'Torna al Lungomare', 'Esci al titolo'];
const pauseBox = (i: number): { x: number; y: number; w: number; h: number } => ({ x: W / 2 - 140, y: H / 2 + 10 + i * 68, w: 280, h: 56 });
// ---- The intro (src/intro.ts): opens every launch, "Salta" skips it; "Rivedi" in the options ----
const INTRO_KEY = 'squagliati.intro';
const intro = { t: 0, waiting: true, cue: 0, stop: (): void => {} };
function startIntro(): void {
  Object.assign(intro, { t: 0, cue: 0, waiting: true });
  scene = 'intro';
}
function endIntro(): void {
  intro.stop(); intro.stop = () => {};
  try { localStorage.setItem(INTRO_KEY, '1'); } catch { /* shown again next time */ }
  toTitle();
}
const skipBox = (): { x: number; y: number; w: number; h: number } => ({ x: W - 170, y: H - 58, w: 150, h: 46 });
function toTitle(): void { seats.fill(null); joinT = -1; sim.reset(); scene = 'title'; }

// ---- The Lungomare: cups won in each hut, kept in this browser; what was chosen; how to get there
const CUPS_KEY = 'squagliati.coppe'; // keeps the old name: players keep their cups
let cups: Record<string, number> = {};
try { cups = JSON.parse(localStorage.getItem(CUPS_KEY) || '{}') || {}; } catch { cups = {}; }
function addCup(id: string): void { cups[id] = (cups[id] ?? 0) + 1; try { localStorage.setItem(CUPS_KEY, JSON.stringify(cups)); } catch { /* not kept */ } }
/** The doors of the world being played. */
const doors = (): Door[] => DOORS_OF[sim.settings.world];
/** The worlds won (their Sfida won by a person): the next world opens, and the won world's
 *  inhabitants become playable everywhere. ?sblocca=1 opens everything, for trying it out. */
function wonWorlds(): WorldId[] {
  if (params.get('sblocca')) return ['isola', 'foresta'];
  const w: WorldId[] = [];
  if ((cups['sfida'] ?? 0) > 0) w.push('isola');
  if ((cups['sfida-foresta'] ?? 0) > 0) w.push('foresta');
  return w;
}
/** Whether a world can be entered: the Isola always, every other once the one before is won. */
function worldOpen(id: string): boolean { return id === 'isola' || (id === 'foresta' && wonWorlds().includes('isola')); }
/** The hut that started the match in play, so the cup goes to it. */
let playing: Door | null = null;
let hubT = -1, hubDoor = '', hubMsg = '', hubMsgT = 0, optFrom = 'title';
const humans = (): typeof sim.state.players => sim.state.players.filter(p => p.ctrl);
function enterHub(): void { sim.startHub(); hubT = -1; hubDoor = ''; scene = 'hub'; }
/** What a chosen hut does. The options and the boat leave everyone on the boardwalk again. */
function launch(d: Door): void {
  hubT = -1; hubDoor = '';
  if (d.kind === 'opzioni') { sim.leaveHuts(); optFrom = 'hub'; optSel = 0; scene = 'options'; sfx('menu'); return; }
  if (d.kind === 'barca') { // the boat to the Foresta, the bridge back to the Isola
    const to: WorldId = sim.settings.world === 'isola' ? 'foresta' : 'isola';
    if (!worldOpen(to)) { sim.leaveHuts(); hubMsg = 'Vinci la Sfida dell\'Isola per aprire la Foresta!'; hubMsgT = 3; sfx('menu'); return; }
    sim.settings.world = to; sim.pickBotChars(); enterHub(); sfx('join', 0); return;
  }
  playing = d; sim.settings.games = d.kind === 'sfida' ? 'alternati' : d.game!;
  sim.startMatch(); scene = 'play';
}

// ---- Scenes ----------------------------------------------------------------------------------
type Scene = { update(dt: number): void; draw(): void };
function poseLineup(xs: number[], t: number, phase: 'lineup' | 'studio' = 'lineup'): void {
  const st = sim.state;
  if (!st.players.length || st.players.length !== xs.length || st.phase !== phase || st.players.some((p, i) => p.char !== sim.chars[i])) {
    st.players = xs.map((x, i) => Object.assign(sim.makePlayer(i), { x, z: 1.2, fx: 0, fz: 1, hp: tune.hpPerScoop * 3, hpMax: tune.hpPerScoop * 3 }));
    st.phase = phase;
  }
  st.players.forEach((p, i) => { p.fx = Math.sin(Math.sin(t * 1.3 + i) * 0.5); p.fz = Math.cos(Math.sin(t * 1.3 + i) * 0.5); });
}
const SEAT_X = [-4.5, -1.5, 1.5, 4.5];

// ---- Character select: people pick, bots get one at random --------------------------------------
const ready = [false, false, false, false];
const selPadX = [0, 0];
const CARD = { w: 140, h: 104 };
function cardAt(i: number): { x: number; y: number; w: number; h: number } {
  const [sx, sy] = toScreen(SEAT_X[i], 0, 2.3);
  return { x: sx - CARD.w / 2, y: Math.min(sy + 4, H - 46 - CARD.h), w: CARD.w, h: CARD.h }; // always above the bottom strip
}
const readyBox = (i: number): { x: number; y: number; w: number; h: number } => { const c = cardAt(i); return { x: c.x + 14, y: c.y + 62, w: c.w - 28, h: 32 }; };
/** The world being pointed at on the studio's pedestals, and when a closed one was last tried. */
const world = { sel: 0, nope: -9 };
/** The worlds' snow globes, painted by Gemini (design/riferimento-palle.jpg, cut out by
 *  tools/pubblico-ritaglia.py): six 200 × 230 cells side by side, in the order of WORLDS. */
const globes = (() => { const i = new Image(); i.src = palleUrl; return i; })();
const GLOBE_CELL = { w: 200, h: 230, step: 204 };
/** A globe's place on screen, standing on its pedestal: (x, y) the middle of its glass, `r` the
 *  glass's radius, `w` and `h` the whole picture and `foot` where its base touches the pedestal. */
function globeAt(k: number): { x: number; y: number; r: number; w: number; h: number; foot: number } {
  const s = pixelScale(H), w = PEDESTALS_PX.w * 1.3 * s, h = w * GLOBE_CELL.h / GLOBE_CELL.w;
  const [x, foot] = pixelToScreen(PEDESTALS_PX.cols[k], PEDESTALS_PX.row + 6, W, H);
  return { x, y: foot - h * 0.6, r: w * 0.47, w, h, foot };
}
/** One world's snow globe on its pedestal. The one pointed at bobs and glows; a closed one is
 *  dimmed, with a little padlock. */
function drawGlobe(k: number, t: number, on: boolean): void {
  const wd = WORLDS[k], g = globeAt(k), bob = on ? -Math.abs(Math.sin(t * 4)) * g.h * 0.05 : 0;
  ctx.save();
  if (on) { ctx.shadowColor = '#fff3a0'; ctx.shadowBlur = g.r * 0.9; }
  if (!worldOpen(wd.id)) ctx.filter = 'brightness(0.68) saturate(0.6)';
  if (globes.complete && globes.naturalWidth) ctx.drawImage(globes, k * GLOBE_CELL.step, 0, GLOBE_CELL.w, GLOBE_CELL.h, g.x - g.w / 2, g.foot - g.h + bob, g.w, g.h);
  ctx.restore();
  if (!worldOpen(wd.id)) { // a little padlock on the glass
    const lx = g.x, ly = g.y + bob + g.r * 0.1, u = g.r * 0.22;
    ctx.lineWidth = u * 0.35; ctx.strokeStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(lx, ly - u * 0.4, u * 0.55, Math.PI, 0); ctx.stroke();
    rrect(lx - u * 0.85, ly - u * 0.4, u * 1.7, u * 1.3, u * 0.25, '#ffd23f', '#7a4a10');
  }
  text(wd.name, g.x, g.foot + g.h * 0.2, Math.max(13, Math.round(g.r * 0.3)), on ? '#ffd23f' : '#fff7e8', 'center', '#3a1d55');
}
function selectInput(i: number): { d: number; ok: boolean } {
  const c = seats[i];
  if (c === 'k0') return { d: (pressed('KeyD') ? 1 : 0) - (pressed('KeyA') ? 1 : 0), ok: pressed('Space') };
  if (c === 'k1') return { d: (pressed('ArrowRight') ? 1 : 0) - (pressed('ArrowLeft') ? 1 : 0), ok: pressed('Enter') || pressed('NumpadEnter') };
  if (c === 't') {
    if (!tap.on) return { d: 0, ok: false };
    if (inBox(readyBox(i))) return { d: 0, ok: true };
    const b = cardAt(i);
    return inBox({ ...b, h: 60 }) ? { d: tap.x < b.x + b.w / 2 ? -1 : 1, ok: false } : { d: 0, ok: false };
  }
  if (c === 'p0' || c === 'p1') {
    const k = +c[1], px = pads[k].x, sgn = px > 0.6 ? 1 : px < -0.6 ? -1 : 0;
    let d = 0; if (sgn !== selPadX[k]) { d = sgn; selPadX[k] = sgn; }
    return { d, ok: pads[k].aHit };
  }
  return { d: 0, ok: false };
}
const HINT: Record<string, string> = { k0: 'A e D', k1: 'frecce', t: 'tocca i lati', p0: 'levetta', p1: 'levetta' };
const scenes: Record<string, Scene> = {
  // a close look at the gelato as it melts (?scene=showcase): a check and a preview, never in play
  showcase: {
    update(dt) { sim.state.t += dt; },
    draw() {
      const st = sim.state, hps = tune.hpPerScoop;
      const cast = (params.get('cast') || '').split(',').filter(c => (CHARS as string[]).includes(c)) as typeof sim.chars;
      if (st.phase !== 'lineup') {
        closeCamera();
        if (cast.length === 4) cast.forEach((c, i) => { sim.chars[i] = c; }); else sim.chars.fill('gelato');
        st.players = [-2.55, -0.85, 0.85, 2.55].map((x, i) => Object.assign(sim.makePlayer(i), { x, z: 0, fx: 0, fz: 1, hpMax: hps * 3 }));
        st.phase = 'lineup';
        (cast.length === 4 ? [3, 3, 3, 3] : [3, 2, 1.45, 3]).forEach((h, i) => { st.players[i].hp = hps * h; });
      }
      const ps = st.players, t = st.t;
      ps.forEach((p, i) => { const a = Math.sin(t * 0.8 + i) * 0.5; p.fx = Math.sin(a); p.fz = Math.cos(a); });
      if (params.get('motion') === '1') { // 1.2 s each: run on the spot, stop, then (with ?acts=1) shove, stunned, carry, dig
        const seg = Math.floor(t / 1.2) % (params.get('acts') === '1' ? 6 : 2), run = seg === 0;
        const front = params.get('front') === '1';
        ps.forEach(p => {
          p.fx = front ? 0 : 1; p.fz = front ? 1 : 0; p.vz = 0; p.vx = run ? tune.moveSpeed : 0; // side on: the lean shows in profile
          p.dash = seg === 2 ? 0.1 : 0; p.stun = seg === 3 ? 0.2 : 0; p.carry = seg === 4 ? 1 : 0; p.dig = seg === 5 ? 0.2 : 0;
        });
      } else if (cast.length !== 4) { ps[3].vx = tune.moveSpeed; ps[3].vz = 0; } // the last one walks on the spot
      render3d(st); ctx.clearRect(0, 0, W, H);
      (cast.length === 4 ? ps.map(p => p.name) : ['Fresco', 'Al sole', 'Quasi sciolto', 'Cammina']).forEach((l, i) => {
        const [sx, sy] = toScreen(ps[i].x, 0, 0.55); text(l, sx, sy + 18, 22, '#fff7e8', 'center', 'rgba(40,20,10,.85)');
      });
    },
  },
  figures: {
    update(dt) { sim.state.t += dt; },
    draw() {
      const st = sim.state;
      if (!st.shades.length) {
        st.shades = [sim.newCloud(-2, -4.5), sim.newCloud(30, 30), sim.newUmbrella(6.2, -1.5, 9)];
        sim.updateShadeShapes();
      }
      poseLineup([-6, -3, 0, 3], st.t);
      st.players[1].hp = tune.hpPerScoop * 1.5; st.players[2].alive = true; st.players[3].hp = tune.hpPerScoop * 2.4;
      render3d(st); ctx.clearRect(0, 0, W, H);
      st.players.forEach(p => { const [sx, sy] = toScreen(p.x, 0, p.z + 0.9); text(p.name, sx, sy + 12, 18, '#fff', 'center', 'rgba(40,20,10,.85)'); });
      let [ux, uy] = toScreen(6.2, 0, -0.4); text('Ombrellone', ux, uy + 12, 18, '#fff', 'center', 'rgba(40,20,10,.85)');
      [ux, uy] = toScreen(-2, 0, -4.5); text('Ombra di nuvola', ux, uy, 18, '#fff', 'center', 'rgba(40,20,10,.85)');
    },
  },
  title: {
    update(dt) {
      sim.state.t += dt;
      const joinSeat = (i: number, c: Ctrl): void => { if (!seats.includes(c) && !seats[i]) { seats[i] = c; sfx('join', i); joinT = tune.joinCountdown; events.push({ type: 'join', seat: i }); } };
      if (KEYSETS[0].act.some(pressed)) joinSeat(0, 'k0');
      if (KEYSETS[1].act.some(pressed)) joinSeat(1, 'k1');
      if (pressed('KeyO') || inBox(optButton())) { scene = 'options'; optSel = 0; joinT = -1; seats.fill(null); sfx('menu'); return; }
      if (tap.on && touch.used) { const free = [0, 1, 2, 3].find(i => !seats[i]); if (free != null) joinSeat(free, 't'); }
      pads.forEach((pd, k) => { if (pd.aHit) { const free = [2, 3, 0, 1].find(i => !seats[i]); if (free != null) joinSeat(free, k ? 'p1' : 'p0'); } });
      if (joinT >= 0) { joinT -= dt; if (joinT < 0) { sim.pickBotChars(); ready.fill(false); scene = 'select'; } }
    },
    draw() {
      poseLineup(SEAT_X, sim.state.t, 'studio');
      render3d(sim.state); ctx.clearRect(0, 0, W, H);
      // the logo on the studio's sign, as big as fits its face
      { const [lx, ly] = pixelToScreen(SIGN_PX.col, SIGN_PX.row, W, H), room = SIGN_PX.w * pixelScale(H) * 0.92;
        ctx.font = `100px ${TITLE_FONT}`; const size = Math.min(72, Math.floor(100 * room / ctx.measureText(TITLE).width));
        text(TITLE, lx, ly + size * 0.06, size, '#e0507a', 'center', '#3a1d55'); }
      const ob = optButton();
      rrect(ob.x, ob.y, ob.w, ob.h, 12, 'rgba(48,24,12,.78)', '#ffd23f');
      text('Opzioni', ob.x + ob.w / 2, ob.y + ob.h / 2, 22, '#ffe9a8');
      text(summary(), ob.x + ob.w / 2, ob.y + ob.h + 20, 15, '#ffe9a8', 'center', 'rgba(40,15,50,.9)');
      [0, 1, 2, 3].forEach(i => {
        const [sx, sy] = toScreen(SEAT_X[i], 0, 2.3);
        const s = seats[i];
        const who = s ? (s === 't' ? `G${i + 1} · touch` : s[0] === 'k' ? `G${i + 1} · tastiera` : `G${i + 1} · gamepad`) : 'BOT';
        rrect(sx - 64, sy + 2, 128, 34, 10, s ? PCSS[i] : 'rgba(40,15,50,.75)', PCSS[i]);
        text(who, sx, sy + 19, 16, s ? '#2b1a12' : '#fff7e8');
      });
      // what to do, then the controls in one strip along the bottom, over the audience
      const msg = joinT >= 0 ? `Si parte tra ${Math.ceil(joinT)}… (altri possono ancora entrare)` : TOUCH ? 'Tocca lo schermo per entrare (telefono in orizzontale): i posti vuoti li prendono i bot' : 'Premi il tuo tasto di spinta per entrare: i posti vuoti li prendono i bot';
      text(msg, W / 2, H - 78, 22, '#ffe9a8', 'center', 'rgba(40,15,50,.9)');
      rrect(-10, H - 50, W + 20, 60, 0, 'rgba(30,10,40,.72)');
      text(TOUCH ? CONTROLS_TOUCH : CONTROLS_LINE, W / 2, H - 26, 15, '#fff7e8');
    },
  },
  intro: {
    update(dt) {
      const anyInput = hit.size > 0 || tap.on || pads.some(p => p.aHit);
      if (intro.waiting) { // sound needs a first touch or key: then the film starts
        if (!anyInput) return;
        startAudio(); intro.waiting = false; intro.stop = introMusic();
        return;
      }
      if (pressed('Escape') || pressed('Enter') || pressed('Space') || inBox(skipBox()) || pads.some(p => p.aHit)) { endIntro(); return; }
      intro.t += dt;
      while (intro.cue < CUES.length && CUES[intro.cue].at <= intro.t) introSfx(CUES[intro.cue++].name);
      if (intro.t >= INTRO_LENGTH) endIntro();
    },
    draw() {
      ctx.clearRect(0, 0, W, H);
      if (intro.waiting) {
        ctx.fillStyle = '#0d0516'; ctx.fillRect(0, 0, W, H);
        text('SQUAGLIATELA!', W / 2, H / 2 - 30, 72, '#e0507a', 'center', '#3a1d55');
        const a = 0.55 + 0.45 * Math.sin(sim.state.t * 4); sim.state.t += 1 / 60;
        ctx.globalAlpha = a; text(TOUCH ? 'Tocca per iniziare' : 'Premi un tasto per iniziare', W / 2, H / 2 + 50, 26, '#fff7e8'); ctx.globalAlpha = 1;
        return;
      }
      drawIntro(intro.t, W, H);
      const b = skipBox();
      rrect(b.x, b.y, b.w, b.h, 12, 'rgba(255,255,255,.12)', 'rgba(255,255,255,.35)');
      text('Salta', b.x + b.w / 2 - 10, b.y + b.h / 2, 20, '#fff7e8'); arrow2d(b.x + b.w - 30, b.y + b.h / 2, 1, 7, '#fff7e8');
    },
  },
  select: {
    update(dt) {
      sim.state.t += dt;
      if (pressed('Escape')) { seats.fill(null); joinT = -1; scene = 'title'; return; }
      for (let i = 0; i < 4; i++) {
        if (!seats[i]) continue;
        const { d, ok } = selectInput(i);
        if (d) { sim.chars[i] = cycle(CHARS, sim.chars[i], d); ready[i] = false; sim.pickBotChars(true); sfx('menu'); }
        else if (ok && !ready[i]) { ready[i] = true; sfx('join', i); }
      }
      if (seats.some(Boolean) && seats.every((s, i) => !s || ready[i])) { scene = 'mondi'; world.nope = -9; sfx('menu'); }
    },
    draw() {
      poseLineup(SEAT_X, sim.state.t, 'studio');
      render3d(sim.state); ctx.clearRect(0, 0, W, H);
      // the heading on the studio's sign, sized to its face
      { const [lx, ly] = pixelToScreen(SIGN_PX.col, SIGN_PX.row, W, H), room = SIGN_PX.w * pixelScale(H) * 0.9;
        ctx.font = `100px ${TITLE_FONT}`; const size = Math.min(48, Math.floor(100 * room / ctx.measureText('Scegli il personaggio').width));
        text('Scegli il personaggio', lx, ly - size * 0.35, size, '#e0507a', 'center', '#3a1d55');
        text('I bot ne prendono uno a caso', lx, ly + size * 0.75, Math.max(13, Math.round(size * 0.42)), '#6a3a7a'); }
      for (let i = 0; i < 4; i++) {
        const c = cardAt(i), s = seats[i], mid = c.x + c.w / 2;
        rrect(c.x, c.y, c.w, c.h, 12, 'rgba(48,24,12,.82)', PCSS[i]);
        text(sim.state.players[i]?.name ?? '', mid, c.y + 22, 20, '#fff7e8');
        if (!s) { text('BOT', mid, c.y + 52, 16, PCSS[i]); continue; }
        if (!ready[i]) { arrow2d(c.x + 14, c.y + 22, -1, 8, '#ffd23f'); arrow2d(c.x + c.w - 14, c.y + 22, 1, 8, '#ffd23f'); }
        text(`G${i + 1} · ${HINT[s]}`, mid, c.y + 46, 15, PCSS[i]);
        const rb = readyBox(i);
        rrect(rb.x, rb.y, rb.w, rb.h, 10, ready[i] ? PCSS[i] : 'rgba(255,255,255,.1)', PCSS[i]);
        text(ready[i] ? 'Pronto!' : 'Conferma', mid, rb.y + rb.h / 2, 16, ready[i] ? '#2b1a12' : '#fff7e8');
      }
      rrect(-10, H - 40, W + 20, 50, 0, 'rgba(30,10,40,.72)');
      text(TOUCH ? 'Tocca Conferma quando hai scelto' : 'Conferma con il tuo tasto di spinta · Esc per tornare indietro', W / 2, H - 20, 17, '#ffe9a8');
    },
  },
  // The worlds: a snow globe on each pedestal; pick where to play. Only the open ones lead on.
  mondi: {
    update(dt) {
      sim.state.t += dt;
      if (pressed('Escape')) { ready.fill(false); scene = 'select'; sfx('menu'); return; }
      let ok = false;
      for (let i = 0; i < 4; i++) {
        if (!seats[i] || seats[i] === 't') continue;
        const inp = selectInput(i);
        if (inp.d) { world.sel = stepWorld(world.sel, inp.d); sfx('menu'); }
        ok ||= inp.ok;
      }
      if (tap.on) { // a globe tapped: pick it and go
        const hit = WORLDS.findIndex((_, k) => { const g = globeAt(k); return Math.hypot(tap.x - g.x, tap.y - g.y) < g.r * 1.2; });
        if (hit >= 0) { world.sel = hit; ok = true; }
      }
      if (!ok) return;
      if (worldOpen(WORLDS[world.sel].id)) { sim.settings.world = WORLDS[world.sel].id as WorldId; sim.pickBotChars(); sfx('join', 0); enterHub(); }
      else { world.nope = sim.state.t; sfx('menu'); }
    },
    draw() {
      const t = sim.state.t;
      poseLineup(SEAT_X, t, 'studio');
      render3d(sim.state); ctx.clearRect(0, 0, W, H);
      const w = WORLDS[world.sel];
      { const [lx, ly] = pixelToScreen(SIGN_PX.col, SIGN_PX.row, W, H), room = SIGN_PX.w * pixelScale(H) * 0.9;
        ctx.font = `100px ${TITLE_FONT}`; const size = Math.min(48, Math.floor(100 * room / ctx.measureText('Scegli il mondo').width));
        text('Scegli il mondo', lx, ly - size * 0.35, size, '#e0507a', 'center', '#3a1d55');
        text(worldOpen(w.id) ? w.name : w.id === 'foresta' ? `${w.name} · vinci la Sfida dell'Isola` : `${w.name} · presto!`, lx, ly + size * 0.75, Math.max(14, Math.round(size * 0.5)), '#6a3a7a'); }
      WORLDS.forEach((wd, k) => drawGlobe(k, t, k === world.sel));
      if (t - world.nope < 1.2) { // a closed world: "Presto!" over its globe
        const g = globeAt(world.sel), a = Math.min(1, (1.2 - (t - world.nope)) * 3);
        ctx.save(); ctx.globalAlpha = a; text('Presto!', g.x, g.y - g.r * 1.5 - (t - world.nope) * 20, Math.round(g.r * 0.7), '#ffd23f', 'center', '#3a1d55'); ctx.restore();
      }
      rrect(-10, H - 40, W + 20, 50, 0, 'rgba(30,10,40,.72)');
      text(TOUCH ? 'Tocca una palla per entrare nel suo mondo' : 'Scegli con destra e sinistra · conferma con il tasto di spinta · Esc per tornare indietro', W / 2, H - 20, 17, '#ffe9a8');
    },
  },
  options: {
    update() {
      const back = (): void => { saveSettings(); sfx('menu'); scene = optFrom; optFrom = 'title'; };
      if (pressed('Escape') || pressed('KeyO')) { back(); return; }
      let dy = 0, dx = 0;
      if (pressed('KeyW') || pressed('ArrowUp')) dy = -1;
      if (pressed('KeyS') || pressed('ArrowDown')) dy = 1;
      if (pressed('KeyA') || pressed('ArrowLeft')) dx = -1;
      if (pressed('KeyD') || pressed('ArrowRight')) dx = 1;
      const pz = pads.reduce((a, p) => Math.abs(p.z) > Math.abs(a) ? p.z : a, 0), px = pads.reduce((a, p) => Math.abs(p.x) > Math.abs(a) ? p.x : a, 0);
      const pzs = pz > 0.6 ? 1 : pz < -0.6 ? -1 : 0, pxs = px > 0.6 ? 1 : px < -0.6 ? -1 : 0;
      if (pzs !== optPadY) { dy = dy || pzs; optPadY = pzs; }
      if (pxs !== optPadX) { dx = dx || pxs; optPadX = pxs; }
      const confirm = pressed('Enter') || pressed('Space') || pads.some(p => p.aHit);
      if (dy) { optSel = (optSel + dy + OPTION_ROWS.length + 1) % (OPTION_ROWS.length + 1); sfx('menu'); }
      if (optSel < OPTION_ROWS.length && (dx || confirm)) { OPTION_ROWS[optSel].change(dx || 1); sfx('menu'); }
      else if (optSel === OPTION_ROWS.length && confirm) { back(); return; }
      if (tap.on) { // a tap on a row's left half lowers it, on its right half raises it
        const x0 = optLeft();
        OPTION_ROWS.forEach((r, i) => {
          const y = OPT.top + i * OPT.rowH;
          if (tap.x >= x0 && tap.x <= x0 + OPT.w && tap.y >= y && tap.y < y + OPT.rowH - 8) { optSel = i; r.change(tap.x < x0 + OPT.w * 0.62 ? -1 : 1); sfx('menu'); }
        });
        const done = { x: W / 2 - 110, y: OPT.top + OPTION_ROWS.length * OPT.rowH + 20, w: 220, h: 56 };
        if (inBox(done)) back();
      }
    },
    draw() {
      if (optFrom === 'hub') scenes.hub.draw(); else scenes.title.draw();
      ctx.fillStyle = 'rgba(30,15,5,.6)'; ctx.fillRect(0, 0, W, H);
      const x0 = optLeft();
      rrect(x0 - 30, OPT.top - 110, OPT.w + 60, OPTION_ROWS.length * OPT.rowH + 230, 24, 'rgba(48,24,12,.95)', '#ffd23f');
      text('Opzioni', W / 2, OPT.top - 60, 40, '#ffd23f');
      OPTION_ROWS.forEach((r, i) => {
        const y = OPT.top + i * OPT.rowH, sel = i === optSel;
        rrect(x0, y, OPT.w, OPT.rowH - 8, 12, sel ? 'rgba(255,210,63,.22)' : 'rgba(255,255,255,.06)', sel ? '#ffd23f' : undefined);
        text(r.label, x0 + 24, y + (OPT.rowH - 8) / 2, 22, '#fff7e8', 'left');
        const cx = x0 + OPT.w * 0.62 + 110;
        arrow2d(x0 + OPT.w * 0.62 - 20, y + (OPT.rowH - 8) / 2, -1, 11, '#ffd23f');
        text(r.show(), cx, y + (OPT.rowH - 8) / 2, 22, '#ffe9a8');
        arrow2d(x0 + OPT.w - 24, y + (OPT.rowH - 8) / 2, 1, 11, '#ffd23f');
      });
      const dy = OPT.top + OPTION_ROWS.length * OPT.rowH + 20, sel = optSel === OPTION_ROWS.length;
      rrect(W / 2 - 110, dy, 220, 56, 14, sel ? '#ffd23f' : 'rgba(255,210,63,.25)', '#ffd23f');
      text('Fatto', W / 2, dy + 28, 26, sel ? '#2b1a12' : '#ffe9a8');
      text(TOUCH ? 'Tocca a sinistra o a destra di un valore per cambiarlo' : 'Su e giù per scegliere, sinistra e destra per cambiare, Esc per uscire', W / 2, dy + 86, 18, '#fff7e8');
    },
  },
  hub: {
    update(dt) {
      if (pressed('Escape')) { toTitle(); sfx('menu'); return; }
      sim.updateHub(dt);
      hubMsgT = Math.max(0, hubMsgT - dt);
      const hs = humans(), d = consensus(doors(), hs.map(p => p.inside));
      const out = hs.filter(p => !p.inside); // the camera follows whoever is still choosing
      hubFocus.x = (out.length ? out : hs).reduce((a, p) => a + p.x, 0) / Math.max(1, (out.length ? out : hs).length);
      if (!d) { hubT = -1; hubDoor = ''; }
      else if (d.id !== hubDoor) { hubDoor = d.id; hubT = tune.hubCountdown; }
      else if (hubT >= 0) {
        const before = Math.ceil(hubT); hubT -= dt;
        if (Math.ceil(hubT) < before && hubT > 0) sfx('tick');
        if (hubT <= 0) launch(d);
      }
    },
    draw() {
      const st = sim.state;
      render3d(st); ctx.clearRect(0, 0, W, H);
      const hs = humans(), inside = headcount(hs.map(p => p.inside));
      for (const d of doors()) {
        // (each hut's icon is painted on its plaque in the backdrop: the names show when someone comes near)
        // who is inside: their tags on the door; the cups won here under it
        const [dx, dy] = backdropToScreen(d.col, d.foot - 45);
        hs.filter(p => p.inside === d.id).forEach((p, i, a) => {
          const x = dx + (i - (a.length - 1) / 2) * 44;
          rrect(x - 20, dy - 14, 40, 28, 9, PCSS[p.i], '#3a1d08'); text(p.tag, x, dy, 15, '#2b1a12');
        });
        const n = inside.get(d.id) ?? 0, c = cups[d.id] ?? 0;
        const [fx2, fy] = backdropToScreen(d.col, d.foot + 4);
        if (n > 0 && hs.length > 1) text(`${n}/${hs.length} dentro`, fx2, fy - 12, 15, '#fff7e8', 'center', 'rgba(40,20,10,.85)');
        if (c > 0) { cup2d(fx2 - 10, fy + 8, 8); text(`${c}`, fx2 + 2, fy + 8, 15, '#ffd23f', 'left', 'rgba(40,20,10,.85)'); }
      }
      drawLabels();
      // a door someone stands at: its name big over the hut, and what one does there
      const near = new Set(hs.filter(p => !p.inside).map(p => doorAt(doors(), p.x)).filter((d): d is Door => !!d));
      for (const d of near) {
        const [sx, sy] = backdropToScreen(d.col, d.kind === 'sfida' ? 215 : d.kind === 'barca' ? 330 : 250);
        text(d.label.toUpperCase(), sx, sy, 38, d.color, 'center', '#3a1d08');
        text(d.blurb, sx, sy + 34, 20, '#fff7e8', 'center', 'rgba(40,20,10,.9)');
      }
      // a hint over whoever stands at a door
      for (const p of hs) {
        if (p.inside) continue;
        const d = doorAt(doors(), p.x);
        if (!d) continue;
        const [sx, sy] = toScreen(colToX(d.col), 0, p.z);
        text(TOUCH ? 'tocca per entrare' : `${p.ctrl === 'k1' ? 'Invio' : p.ctrl === 'k0' ? 'Spazio' : 'A'}: entra`, sx, sy + 22, 15, '#fff7e8', 'center', 'rgba(40,20,10,.85)');
      }
      for (const d of doors()) if (d.sign) { // blank painted signs (the Foresta's): a word on each
        const [px, py] = backdropToScreen(d.plaque[0], d.plaque[1]), room = d.sign.w * 0.82 * backdropScale();
        ctx.font = `100px ${TITLE_FONT}`; const size = Math.max(9, Math.min(26, Math.floor(100 * room / ctx.measureText(d.sign.text).width)));
        text(d.sign.text, px, py + size * 0.08, size, '#5a3412');
      }
      rrect(W / 2 - 280, 12, 560, 66, 18, 'rgba(48,24,12,.78)', '#ffd23f');
      text(sim.settings.world === 'foresta' ? 'Il Sentiero del bosco' : 'Il Lungomare', W / 2, 38, 34, '#ffd23f');
      text(hs.length > 1 ? `Entrate tutti nella stessa ${sim.settings.world === 'foresta' ? 'casetta' : 'cabina'} per scegliere il gioco` : `Entra in una ${sim.settings.world === 'foresta' ? 'casetta' : 'cabina'} per scegliere il gioco`, W / 2, 62, 17, '#fff7e8');
      const d = doors().find(q => q.id === hubDoor);
      if (d && hubT > 0) {
        const what = d.kind === 'sfida' ? `${d.label}: tutti e quattro i giochi` : d.kind === 'opzioni' ? 'Si aprono le opzioni' : d.kind === 'barca' ? (sim.settings.world === 'isola' ? 'Si sale in barca' : 'Si passa il ponte') : `Si gioca a ${d.label}`;
        bigMsg(`${Math.ceil(hubT)}`, d.color, what);
      }
      if (hubMsgT > 0) bigMsg(hubMsg, '#ffe9a8');
      drawTouch();
      text('Esc: torna al titolo', W - 20, H - 20, 16, '#fff7e8', 'right', 'rgba(40,20,10,.8)');
    },
  },
  play: {
    update(dt) {
      if (pressed('KeyP') || pressed('Escape')) { scene = 'pause'; return; }
      const end = sim.updateRound(dt); listenCrowd();
      if (end === 'match') { // a cup when a person wins; a Sfida won opens the next world and its people
        scene = 'results';
        if (playing && sim.state.players[sim.state.winner]?.ctrl) {
          const was = wonWorlds().length; addCup(playing.id); unlockCast(wonWorlds());
          if (wonWorlds().length > was) { hubMsg = playing.id === 'sfida' ? 'La Foresta è aperta! Prendi la barca.' : 'Gli abitanti della Foresta giocano ovunque!'; hubMsgT = 4; }
        }
      }
    },
    draw() {
      const st = sim.state;
      render3d(st); ctx.clearRect(0, 0, W, H);
      drawCastleLabels(); drawLabels(); drawHud(); drawGorgo(); drawTouch();
      if (scene === 'play') drawRoundButton(pauseButton, 'pause');
      if (st.phase === 'intro') {
        const sub = st.mode === 'onde' ? 'Basse: saltale · Alte: scansale dalla striscia blu · In aria premi di nuovo: schianto!'
          : st.mode === 'castelli' ? teamsLine()
          : st.mode === 'palloncino' ? 'Passalo con una spinta prima che scoppi'
          : `Round ${st.round}${st.round >= tune.lateSunRound ? ' · il sole picchia più forte' : st.round > 1 ? ' · ombre più piccole' : ''}`;
        bigMsg(st.msg, '#ffe9a8', sub);
        if (st.mode === 'castelli') text('Portate i secchielli al vostro castello · azione: spingi, lancia il secchiello, scava il loro', W / 2, H / 2 + 80, 20, '#ffe9a8', 'center', 'rgba(60,25,10,.85)');
      }
      else if (st.phase === 'win') {
        const w = st.players[st.winner];
        if (st.winners.length === 2) {
          const [a, b] = st.winners.map(i => st.players[i]), t = st.teams[a.i];
          bigMsg(`Vince la ${TNAME[t]}!`, TCSS[t], `${a.name} e ${b.name} · una stella a testa`);
        } else if (w) bigMsg(`${w.name} vince il round!`, PCSS[w.i], `${w.tag} · ${w.wins} su ${sim.settings.wins}`); else bigMsg('Tutti sciolti!', '#fff7e8');
      } else if (st.phase === 'board') drawBoard();
    },
  },
  pause: {
    update() {
      if (pressed('KeyP') || pressed('Escape')) { scene = 'play'; return; }
      const dy = (pressed('KeyS') || pressed('ArrowDown') ? 1 : 0) - (pressed('KeyW') || pressed('ArrowUp') ? 1 : 0);
      if (dy) { pauseSel = (pauseSel + dy + PAUSE_ITEMS.length) % PAUSE_ITEMS.length; sfx('menu'); }
      let pick = pressed('Space') || pressed('Enter') || pads.some(p => p.aHit) ? pauseSel : -1;
      PAUSE_ITEMS.forEach((_, i) => { if (inBox(pauseBox(i))) pick = i; });
      if (pick === 0) { scene = 'play'; sfx('menu'); } else if (pick === 1) { enterHub(); sfx('menu'); } else if (pick === 2) { toTitle(); sfx('menu'); }
    },
    draw() {
      scenes.play.draw(); ctx.fillStyle = 'rgba(30,15,5,.55)'; ctx.fillRect(0, 0, W, H);
      text('Pausa', W / 2, H / 2 - 50, 64, '#fff7e8', 'center', 'rgba(60,25,10,.85)');
      PAUSE_ITEMS.forEach((label, i) => {
        const b = pauseBox(i), sel = i === pauseSel;
        rrect(b.x, b.y, b.w, b.h, 14, sel ? '#ffd23f' : 'rgba(48,24,12,.85)', '#ffd23f');
        text(label, W / 2, b.y + b.h / 2, 24, sel ? '#2b1a12' : '#ffe9a8');
      });
    },
  },
  results: {
    update() {
      sim.state.t += 1 / 60;
      if (pressed('Enter') || pressed('Space') || tap.on) enterHub();
    },
    draw() {
      const st = sim.state;
      render3d(st); ctx.clearRect(0, 0, W, H); drawLabels();
      ctx.fillStyle = 'rgba(30,15,5,.35)'; ctx.fillRect(0, 0, W, H);
      const w = st.players[st.winner];
      text(st.gained, W / 2, H / 2 - 40, 52, w ? PCSS[w.i] : '#fff', 'center', 'rgba(60,25,10,.9)');
      text(`${st.round} round giocati · ${TOUCH ? 'tocca' : 'Invio o Spazio'} per tornare al Lungomare`, W / 2, H / 2 + 30, 24, '#fff7e8', 'center', 'rgba(60,25,10,.9)');
      drawGorgoTalk(talk, st.t, 14, 14, Math.min(150, H * 0.2)); // "campione della serata!"
    },
  },
};

/** Portrait phones get a nudge to turn: the beach and the HUD are made for a wide screen. */
function drawFrame(): void {
  scenes[scene].draw();
  if (fsButton.enabled()) drawRoundButton(fsButton, 'full'); // full screen, on every screen
  if (W < 760) {
    ctx.fillStyle = 'rgba(30,15,5,.72)'; ctx.fillRect(0, H / 2 - 70, W, 140);
    text('Gira il telefono', W / 2, H / 2 - 18, 40, '#ffe9a8');
    text('in orizzontale', W / 2, H / 2 + 26, 30, '#fff7e8');
  }
}

// ---- Loop --------------------------------------------------------------------------------------
function step(): void {
  pollPads();
  if (pressed('KeyM')) { setMuted(!muted); hit.delete('KeyM'); }
  scenes[scene].update(STEP);
  endStep();
}
let last = clock.now(), acc = 0;
function tick(): void {
  const now = clock.now();
  acc += Math.min(now - last, 0.25); last = now; // a stall never fast-forwards the game
  while (acc >= STEP) { step(); acc -= STEP; }
  drawFrame();
}
function frame(): void { tick(); requestAnimationFrame(frame); }
// A headless browser on a time budget runs timers but almost no animation frames.
function timer(): void { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }

install({
  get scene() { return scene; },
  get state() { return sim.state; },
  press(code) { hit.add(code); },
  hold(code, on) { if (on) down.add(code); else down.delete(code); },
  get events() { return events; },
  step(n = 1, draw = true) { for (let i = 0; i < n; i++) step(); if (draw) drawFrame(); },
});
addEventListener('pointerup', () => startAudio());

loadSettings(); setVolume(sim.settings.volume); unlockCast(wonWorlds());
void loadFonts().then(() => { if (scene) drawFrame(); });
const onResize = (): void => { fit(sizeRenderer); if (scene) drawFrame(); };
addEventListener('resize', onResize); onResize();
sim.reset(seedFrom(CONFIG.seed));
const asked = params.get('scene');
scene = asked && asked in scenes ? asked : !manual ? 'intro' : 'title'; // the intro opens every launch (Salta skips it); a check starts on the title
last = clock.now();
if (manual) drawFrame();
else { requestAnimationFrame(frame); setInterval(timer, 50); }
