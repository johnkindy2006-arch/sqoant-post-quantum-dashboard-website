import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route(/edgenet\.solana\.com|raw\.githubusercontent\.com|api\.stackup\.fun|glowpad\.app/, (r) => r.abort());
});
const sub = (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'On this page' });

test('the section menu jumps, follows the scroll and can be linked to', async ({ page }) => {
  await page.goto('/about');
  await sub(page).getByRole('link', { name: 'Schemes' }).click();
  await expect(page).toHaveURL(/\/about#schemes$/);
  await expect(page.locator('#schemes')).toBeInViewport();
  await expect(sub(page).getByRole('link', { name: 'Schemes' })).toHaveAttribute('aria-current', 'location');
  await page.waitForTimeout(900);
  // The heading clears the sticky bars.
  const top = await page.locator('#schemes').evaluate((e) => e.getBoundingClientRect().top);
  const bar = await sub(page).evaluate((e) => e.getBoundingClientRect().bottom);
  expect(top).toBeGreaterThanOrEqual(bar);
  expect(top).toBeLessThan(bar + 80);
  await page.mouse.wheel(0, -20000);
  await expect(sub(page).getByRole('link', { name: 'Basics' })).toHaveAttribute('aria-current', 'location');

  await page.goto('/activity#fit');
  await expect(page.locator('#fit')).toBeInViewport();
  await expect(sub(page).getByRole('link', { name: 'Will it fit?' })).toHaveAttribute('aria-current', 'location');
});

test('home links open the right sub-section of another page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Sign a message yourself/ }).click();
  await expect(page.locator('main.page:not(.page-copy) #try')).toBeInViewport();
  await page.getByRole('button', { name: 'Make keys and sign' }).click();
  await expect(page.getByText('Signature matches the message')).toHaveCount(2);
  await page.getByLabel('Message to sign').fill('Changed');
  await expect(page.getByText('Signature doesn’t match')).toHaveCount(2);
});

test('the block stream reads new blocks, pauses and resumes', async ({ page }) => {
  let tip = 1000;
  await page.route('https://edgenet.solana.com/**', async (r) => {
    const calls = r.request().postDataJSON() as { id: number; method: string; params: number[] }[];
    if (calls.some((c) => c.method === 'getBlocks')) tip += 10;
    await r.fulfill({
      json: calls.map(({ id, method, params }) => ({
        id,
        ...(method === 'getSlot' ? { result: tip }
          : method === 'getBlocks' && params.length === 1 ? { result: Array.from({ length: tip - params[0]! + 1 }, (_, i) => params[0]! + i) }
          : method === 'getBlock' ? { result: { transactions: [{ transaction: { signatures: ['1'.repeat(5099)] } }] } }
          : { error: { code: 1, message: 'not mocked' } }),
      })),
    });
  });
  await page.goto('/activity');
  const panel = page.locator('#blocks');
  await expect(panel.getByText('Live', { exact: true })).toBeVisible();
  const text = () => panel.locator('.stream-foot p').innerText();
  const first = await text();
  await expect.poll(text, { timeout: 8000 }).not.toBe(first);
  await panel.getByRole('button', { name: 'Pause' }).click();
  await expect(panel.getByText('Paused')).toBeVisible();
  await page.waitForTimeout(300);
  const held = await text();
  const spot = await panel.locator('.belt-track').evaluate((e) => getComputedStyle(e).transform);
  await page.waitForTimeout(5600);
  expect(await text()).toBe(held);
  expect(await panel.locator('.belt-track').evaluate((e) => getComputedStyle(e).transform)).toBe(spot);
  await panel.getByRole('button', { name: 'Resume' }).click();
  await expect.poll(text, { timeout: 8000 }).not.toBe(held);
});

test('the block stream says so when it cannot connect', async ({ page }) => {
  await page.goto('/activity');
  await expect(page.locator('#blocks').getByText('The source could not be reached.')).toBeVisible();
});

test('no section overflows on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ['/', '/activity', '/wallet', '/coins', '/token', '/about']) {
    await page.goto(path);
    if (path === '/about') await page.getByRole('button', { name: 'Make keys and sign' }).click();
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('a blocked script leaves a message, not a blank page', async ({ page }) => {
  await page.route(/\/assets\/.*\.js/, (r) => r.fulfill({ status: 403, body: '' }));
  await page.goto('/');
  await expect(page.locator('.boot')).toBeHidden();
  await expect(page.getByText('Sqoant is taking too long to load.')).toBeVisible({ timeout: 8000 });
  await expect(page.getByRole('link', { name: 'reload the page' })).toBeVisible();
});

test('live panels recover on their own after an outage', async ({ page }) => {
  // runFor() fires every animation frame it skips over, so leave the moving backdrop out of this one.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/');
  await expect(page.getByText('Live data is unavailable right now')).toHaveCount(2);
  await page.route('https://edgenet.solana.com/**', async (r) => {
    const calls = r.request().postDataJSON() as { id: number; method: string }[];
    const stats: Record<string, unknown> = { getGenesisHash: 'x', getVersion: { 'solana-core': '5.0.0' }, getSlot: 5, getTransactionCount: 42, getRecentPerformanceSamples: [], getEpochInfo: { absoluteSlot: 5, transactionCount: 42 } };
    await r.fulfill({ json: calls.map(({ id, method }) => ({ id, result: stats[method] })) });
  });
  await page.clock.runFor(16_000);
  await expect(page.getByText('Live', { exact: true }).first()).toBeVisible();
});

test('coin seals are checked in the browser, and a forged one is called out', async ({ page }) => {
  const real = JSON.parse(readFileSync('tests/fixtures/seals.json', 'utf8')) as Record<string, Record<string, string>>;
  await page.route('https://api.stackup.fun/**', (r) => r.fulfill({ json: r.request().url().includes('/receipt') ? real.stackupReceipt : [real.stackupCoin], headers: { 'access-control-allow-origin': '*' } }));
  const seal = { ...real.glowpadSeal, message: real.glowpadSeal!.message!.replace(/.$/, (c) => (c === '0' ? '1' : '0')) };
  await page.route('https://glowpad.app/**', (r) => r.fulfill({ json: r.request().url().includes('/quantum/') ? seal : [real.glowpadCoin], headers: { 'access-control-allow-origin': '*' } }));
  await page.goto('/coins');
  await expect(page.getByText('Seal checks out')).toHaveCount(1);
  await expect(page.getByText('Signature doesn’t match')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: '1 of 2 seals check out.' })).toBeVisible();
  await page.getByText('What was checked').first().click();
  await expect(page.getByText('Not checked').first()).toBeVisible();
  await page.getByLabel('Launchpad').selectOption('stackup');
  await expect(page.locator('.mint-card')).toHaveCount(1);
});

test('without WebGL a flat drawing takes the place of the glass', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type === 'webgl2' ? null : (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as never;
  });
  for (const path of ['/', '/activity', '/wallet', '/coins', '/token', '/about']) {
    await page.goto(path);
    await expect(page.locator('.scene-flat svg')).toBeVisible();
  }
});
