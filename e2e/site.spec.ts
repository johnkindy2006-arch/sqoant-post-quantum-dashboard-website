import { expect, test, type Page } from '@playwright/test';

const PAGES = [
  ['/', 'Solana’s post-quantum countdown.'],
  ['/activity', 'Test-cluster activity'],
  ['/wallet', 'Has this wallet recorded a backup key?'],
  ['/coins', 'Coins with a post-quantum seal'],
  ['/token', 'The Sqoant token is not live yet.'],
  ['/about', 'Post-quantum signatures, in plain words'],
] as const;
const NAMES = ['Home', 'Activity', 'Wallet', 'Coins', 'Token', 'About'];
const h1 = (page: Page) => page.locator('main.page:not(.page-copy) h1');

// Every test runs offline against the saved snapshot, so results do not depend on the cluster.
test.beforeEach(async ({ page }) => {
  await page.route(/edgenet\.solana\.com|raw\.githubusercontent\.com|api\.stackup\.fun|glowpad\.app/, (r) => r.abort());
});

/** A real touch gesture through the browser's input pipeline. */
async function swipe(page: Page, from: [number, number], to: [number, number], { hold = false, steps = 8 } = {}) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: [number, number]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  await send('touchStart', from);
  for (let i = 1; i <= steps; i++) {
    await send('touchMove', [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]);
    await page.waitForTimeout(16);
  }
  const release = async () => {
    await send('touchEnd');
    await cdp.detach();
  };
  if (!hold) await release();
  return release;
}
const shift = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);

for (const [path, title] of PAGES) {
  test(`${path} renders with no errors, overflow or layout shift`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (/Content Security Policy/.test(m.text())) errors.push(m.text()); });
    await page.addInitScript(() => {
      (window as any).cls = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e: any) => { if (!e.hadRecentInput) (window as any).cls += e.value; }))
        .observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(path);
    await expect(h1(page)).toHaveText(title);
    await expect(page.getByText('Post-quantum signatures are not live on Solana mainnet yet.')).toBeVisible();
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => (window as any).cls)).toBeLessThan(0.05);
    expect(errors).toEqual([]);
  });
}

test('navigation is instant and later clicks are never blocked', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  for (const i of [1, 2, 3, 4, 0, 4]) {
    await nav.getByRole('link', { name: NAMES[i]! }).click();
    // No waiting for the animation: the heading is there straight away.
    await expect(h1(page)).toHaveText(PAGES[i]![1], { timeout: 250 });
  }
  await page.waitForTimeout(500);
  await expect(page.locator('.leaving')).toHaveCount(0);
  await page.goBack();
  await expect(h1(page)).toHaveText(PAGES[0][1]);
});

test('the wallet check works while the page is still sliding in', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Wallet' }).click();
  await page.getByLabel('Public Solana address').fill('nope!');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toContainText('not a Solana address');
  await page.getByLabel('Public Solana address').fill('vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg');
  await page.getByRole('button', { name: 'Check address' }).click();
  await expect(page.getByText('Valid address. Backup key: can’t be checked yet.')).toBeVisible();
});

test('cards flip by pointer and keyboard', async ({ page }) => {
  await page.goto('/token');
  const card = page.getByRole('button', { name: /Sqoant token/ });
  await card.click();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await card.press('Enter');
  await expect(card).toHaveAttribute('aria-pressed', 'false');
});

test('signature tabs and the deck answer to the keyboard', async ({ page }) => {
  await page.goto('/activity');
  await page.getByRole('tab', { name: 'ML-DSA-44' }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: 'Ed25519' })).toBeFocused();
  await expect(page.getByRole('tab', { name: 'Ed25519' })).toHaveAttribute('aria-selected', 'true');
  await page.goto('/about');
  const before = await shift(page, '.deck-track');
  const next = page.getByRole('button', { name: 'Next card' });
  if (await next.count()) {
    await next.press('Enter');
    await expect.poll(() => shift(page, '.deck-track')).toBeLessThan(before - 20);
  }
});

test('reduced motion turns animation off and keeps everything visible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect(await page.locator('.share .num [aria-hidden]').first().textContent()).toBe(await page.locator('.share .num .sr-only').first().textContent());
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Activity' }).click();
  await expect(page.locator('.leaving')).toHaveCount(0);
  // The spinner-free page has no running animation at all.
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  // The backdrop is one still picture. Compare the glass object, away from the ticking countdown.
  await page.goto('/');
  await page.waitForTimeout(400);
  const clip = (await page.locator('[data-scene]').boundingBox())!;
  const a = await page.screenshot({ clip });
  await page.waitForTimeout(400);
  expect((await page.screenshot({ clip })).equals(a)).toBe(true);
});

test.describe('touch', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'touch only'));

  test('the page follows the finger, then settles back or moves on', async ({ page }) => {
    await page.goto('/activity');
    const release = await swipe(page, [300, 260], [230, 262], { hold: true });
    expect(await shift(page, 'main.page')).toBeCloseTo(-70, -1);
    await expect(page.locator('.peek')).toHaveText('Wallet');
    await page.waitForTimeout(150); // a pause, so this is a drag and not a flick
    await release();
    await expect.poll(() => shift(page, 'main.page')).toBe(0);
    await expect(h1(page)).toHaveText(PAGES[1][1]);

    await swipe(page, [340, 260], [90, 262]);
    await expect(h1(page)).toHaveText(PAGES[2][1]);
    await swipe(page, [60, 260], [330, 262]);
    await expect(h1(page)).toHaveText(PAGES[1][1]);
  });

  test('quick swipes in a row each turn a page, with no waiting between them', async ({ page }) => {
    await page.goto('/');
    for (const [, title] of PAGES.slice(1, 4)) {
      await swipe(page, [330, 420], [210, 421], { steps: 4 });
      await expect(h1(page)).toHaveText(title, { timeout: 400 });
    }
    await page.waitForTimeout(400);
    await expect(page.locator('.leaving')).toHaveCount(0);
    expect(await shift(page, 'main.page')).toBe(0);
  });

  test('swiping past the first page goes nowhere', async ({ page }) => {
    await page.goto('/');
    await swipe(page, [60, 200], [360, 202]);
    await expect(h1(page)).toHaveText(PAGES[0][1]);
    await expect.poll(() => shift(page, 'main.page')).toBe(0);
  });

  test('swiping cards moves the cards, not the page', async ({ page }) => {
    await page.goto('/');
    const deck = page.locator('.deck-view');
    await deck.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const box = (await deck.boundingBox())!;
    const y = box.y + box.height / 2;
    const before = await shift(page, '.deck-track');
    const release = await swipe(page, [330, y], [200, y], { hold: true });
    expect(await shift(page, '.deck-track')).toBeCloseTo(before - 130, -1);
    await release();
    const step = await page.evaluate(() => {
      const [a, b] = document.querySelectorAll<HTMLElement>('.deck-card');
      return b!.offsetLeft - a!.offsetLeft;
    });
    await expect.poll(() => shift(page, '.deck-track')).toBeCloseTo(before - step, 0);
    await expect(h1(page)).toHaveText(PAGES[0][1]);
  });

  test('a swipe on a flip card does not flip it, a tap does', async ({ page }) => {
    await page.goto('/about');
    const card = page.getByRole('button', { name: /^Ed25519/ });
    await card.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const box = (await card.boundingBox())!;
    await swipe(page, [box.x + 200, box.y + 100], [box.x + 40, box.y + 100]);
    await expect(card).toHaveAttribute('aria-pressed', 'false');
    const second = page.getByRole('button', { name: /^ML-DSA-44/ });
    // Chromium itself drops a tap within about 200 ms of any flick. At 250 ms the deck is still gliding.
    await page.waitForTimeout(250);
    await second.tap();
    await expect(second).toHaveAttribute('aria-pressed', 'true');
  });

  test('vertical swipes still scroll', async ({ page }) => {
    await page.goto('/about');
    await swipe(page, [200, 600], [205, 200]);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(150);
    expect(await shift(page, 'main.page')).toBe(0);
  });
});
