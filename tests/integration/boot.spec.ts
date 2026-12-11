// Playwright: the single-file build opened from disk, driven through the game-state hook
// (src/hook.ts). npm run smoke runs only the @boot test.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const config = JSON.parse(readFileSync('data/config.json', 'utf8'));
const build = (query: string): string => `${pathToFileURL(resolve('dist-single/index.html')).href}?${query}`;

async function open(page: Page, query: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(build(query));
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
  return errors;
}

test('boots to the title screen with no errors @boot', async ({ page }) => {
  const errors = await open(page, 'manual=1&render=cheap');
  expect(await page.evaluate(() => window.game!.scene)).toBe('title');
  const size = await page.locator('#game').boundingBox();
  expect(size && size.width > 0 && size.height > 0).toBe(true);
  expect(errors).toEqual([]);
});

type P = { x: number; z: number; hp: number; wins: number };
test('G1 joins, the match starts, G1 moves, and the same seed repeats it exactly', async ({ page }) => {
  async function run(): Promise<{ picking: string; worlds: string; closed: string; scene: string; moved: number; players: P[] }> { // seats, then the Lungomare, then a match
    await open(page, 'manual=1&render=cheap&seed=7');
    return page.evaluate(() => {
      const g = window.game!;
      const ps = (): P[] => (g.state as { players: P[] }).players;
      g.press('Space'); g.step(1, false); g.step(200, false); // join, then the countdown
      const picking = g.scene;
      g.press('Space'); g.step(1, false); // confirm the character: on to the worlds' globes
      const worlds = g.scene;
      g.press('KeyD'); g.step(1, false); g.press('Space'); g.step(1, false); // the Foresta is closed: still here
      const closed = g.scene;
      g.press('KeyA'); g.step(1, false); g.press('Space'); g.step(1, false); // the Isola: on to the Lungomare
      const st = g.state as { players: P[] }; const me = st.players[0] as P & { x: number; z: number };
      me.x = (372 - 1493 / 2) * 12 / 640; // in front of the Ombra contesa door (src/game/hub.ts)
      g.press('Space'); g.step(1, false); // in by the door
      g.step(Math.round((3 + 0.2) * 60), false); // its countdown
      g.step(100, false); // the round's intro
      const x0 = ps()[0].x;
      g.hold('KeyD', true); g.step(60, false); g.hold('KeyD', false);
      const moved = ps()[0].x - x0;
      g.step(600, false);
      return { picking, worlds, closed, scene: g.scene, moved, players: ps().map(p => ({ x: p.x, z: p.z, hp: p.hp, wins: p.wins })) };
    });
  }
  const first = await run();
  expect(first.picking).toBe('select');
  expect(first.worlds).toBe('mondi');
  expect(first.closed).toBe('mondi');
  expect(first.scene).toBe('play');
  expect(first.moved).toBeGreaterThan(config.moveSpeed.value * 0.5);
  expect(await run()).toEqual(first);
});

test('the options menu changes the rounds to win and keeps it after a reload', async ({ page }) => {
  await open(page, 'manual=1&render=cheap');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
  const r = await page.evaluate(() => {
    const g = window.game!;
    g.press('KeyO'); g.step(1);
    const opened = g.scene;
    g.press('ArrowRight'); g.step(1); // Round da vincere: 3 -> 4
    g.press('Escape'); g.step(1);
    return { opened, back: g.scene };
  });
  expect(r).toEqual({ opened: 'options', back: 'title' });
  await page.reload();
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
  expect(await page.evaluate(() => localStorage.getItem('squagliati.settings'))).toContain('"wins":4');
});

test('under the hosted page\'s strict security policy, the Hunyuan models (gelato, crocodile) and the fonts still load', async ({ page }) => {
  // The hosted page blocks fetch, data: URLs included: a model that is downloaded never shows.
  const { writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'">`;
  const file = resolve(tmpdir(), 'squagliati-csp.html');
  writeFileSync(file, readFileSync('dist-single/index.html', 'utf8').replace('<head>', '<head>' + csp));
  const errors: string[] = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${pathToFileURL(file).href}?manual=1&render=cheap&scene=showcase&cast=gelato,coccodrillo,gelato,coccodrillo`);
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
  await page.evaluate(() => window.game!.step(1));
  await page.waitForTimeout(2000);
  expect(errors.filter(e => !e.includes('GL Driver'))).toEqual([]);
  // the lettering too: both fonts come from bytes inside the game, never from a URL
  expect(await page.evaluate(() => document.fonts.check('20px Fredoka') && document.fonts.check('20px "Luckiest Guy"'))).toBe(true);
});

test('the intro waits for a key, plays to the end on its own, and can be skipped', async ({ page }) => {
  const errors = await open(page, 'manual=1&render=cheap&scene=intro');
  const r = await page.evaluate(() => {
    const g = window.game!;
    g.step(30); const waiting = g.scene;
    g.press('KeyA'); g.step(1);              // the first key starts the film
    g.step(60 * 36); const ended = g.scene;  // ~35 s later it hands over to the title
    return { waiting, ended };
  });
  expect(r).toEqual({ waiting: 'intro', ended: 'title' });
  await page.goto(build('manual=1&render=cheap&scene=intro'));
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
  expect(await page.evaluate(() => { const g = window.game!; g.press('KeyA'); g.step(1); g.step(120); g.press('Escape'); g.step(1); return g.scene; })).toBe('title');
  expect(errors).toEqual([]);
});
