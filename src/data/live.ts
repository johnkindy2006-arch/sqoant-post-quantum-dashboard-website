import { fetchGlowpad, fetchStackUp } from '../lib/coins.ts';
import { createLive } from '../lib/live.ts';
import { createBlockReader } from '../lib/blocks.ts';
import { fetchOverview, fetchSchemeSample } from '../lib/edgenet.ts';
import { fetchProgramIdStatus } from '../lib/registry.ts';

export const overviewLive = createLive(() => fetchOverview(), 30_000);
export const sampleLive = createLive(() => fetchSchemeSample(), 600_000);
export const blocksLive = createLive(createBlockReader(), 5_000);
export const programIdLive = createLive(fetchProgramIdStatus, 600_000);
export const coinsLive = { stackup: createLive(fetchStackUp, 60_000), glowpad: createLive(fetchGlowpad, 60_000) };
