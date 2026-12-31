import { createLive } from '../lib/live.ts';
import { fetchOverview, fetchSchemeSample } from '../lib/edgenet.ts';
import { fetchProgramIdStatus } from '../lib/registry.ts';

export const overviewLive = createLive(() => fetchOverview(), 30_000);
export const sampleLive = createLive(() => fetchSchemeSample(), 180_000);
export const programIdLive = createLive(fetchProgramIdStatus, 600_000);
