/** Renders the link preview image. Run with `npm run social-card` after editing social-card.html. */
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(new URL('./social-card.html', import.meta.url).href);
await page.evaluate(() => document.fonts.ready.then(() => undefined));
await page.screenshot({ path: fileURLToPath(new URL('../public/social-card.png', import.meta.url)) });
await browser.close();
