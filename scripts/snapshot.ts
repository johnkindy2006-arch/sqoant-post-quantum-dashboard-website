/** Saves the current Edgenet reading as the dated fallback shown when live data is unavailable. */
import { writeFile } from 'node:fs/promises';
import { fetchGlowpad, fetchStackUp } from '../src/lib/coins.ts';
import { fetchOverview, fetchSchemeSample } from '../src/lib/edgenet.ts';
import { fetchSeal } from '../src/lib/seals.ts';

const only = process.argv[2];
if (only !== 'coins') {
  const [overview, sample] = [await fetchOverview(), await fetchSchemeSample(100, 10)];
  const file = new URL('../src/data/snapshot.json', import.meta.url);
  await writeFile(file, `${JSON.stringify({ takenAt: Date.now(), overview, sample }, null, 2)}\n`);
  console.log(`Saved ${overview.stats.totalTransactions} total and ${sample.withMlDsa}/${sample.transactions} ML-DSA-44 in the sample.`);
}
if (only !== 'edgenet') {
  const coins = (await Promise.all([fetchStackUp(), fetchGlowpad()])).flat();
  const seals = Object.fromEntries(await Promise.all(coins.map(async (c) => [c.mint, await fetchSeal(c)] as const)));
  await writeFile(new URL('../src/data/coins.json', import.meta.url), `${JSON.stringify({ takenAt: Date.now(), coins, seals }, null, 1)}\n`);
  console.log(`Saved ${coins.length} coins.`);
}
