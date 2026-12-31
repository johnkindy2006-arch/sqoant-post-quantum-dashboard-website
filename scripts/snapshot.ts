/** Saves the current Edgenet reading as the dated fallback shown when live data is unavailable. */
import { writeFile } from 'node:fs/promises';
import { fetchOverview, fetchSchemeSample } from '../src/lib/edgenet.ts';

const [overview, sample] = [await fetchOverview(), await fetchSchemeSample(1000, 60)];
const file = new URL('../src/data/snapshot.json', import.meta.url);
await writeFile(file, `${JSON.stringify({ takenAt: Date.now(), overview, sample }, null, 2)}\n`);
console.log(`Saved ${overview.stats.totalTransactions} total and ${sample.withMlDsa}/${sample.transactions} ML-DSA-44 in the sample.`);
