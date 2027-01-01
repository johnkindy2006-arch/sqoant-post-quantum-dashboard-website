import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route(/edgenet\.solana\.com|raw\.githubusercontent\.com/, (r) => r.abort());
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
  for (const path of ['/', '/activity', '/wallet', '/token', '/about']) {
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
