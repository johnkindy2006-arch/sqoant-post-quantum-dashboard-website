import { EDGENET_RPC, schemeOf } from './edgenet.ts';
import { rpc, rpcBatch } from './rpc.ts';

export interface BlockTile {
  slot: number;
  transactions: number;
  withMlDsa: number;
}
interface Block {
  transactions: { transaction: { signatures: string[] } }[];
}

export const KEEP = 40;

/** Returns a reader that fetches only the blocks produced since its last call. Oldest first. */
export function createBlockReader() {
  let tiles: BlockTile[] = [];
  let readAt = 0;
  return async (): Promise<BlockTile[]> => {
    // After a long pause, start again from the newest blocks. That also recovers from a cluster reset.
    if (Date.now() - readAt > 15_000) tiles = [];
    const last = tiles.at(-1)?.slot;
    const from = last === undefined ? (await rpc<number>(EDGENET_RPC, 'getSlot')) - KEEP + 1 : last + 1;
    const slots = (await rpc<number[]>(EDGENET_RPC, 'getBlocks', [Math.max(0, from)])).slice(-KEEP);
    const options = { encoding: 'json', transactionDetails: 'full', maxSupportedTransactionVersion: 2, rewards: false };
    const blocks = slots.length ? await rpcBatch(EDGENET_RPC, slots.map((slot) => ({ method: 'getBlock', params: [slot, options] }))) : [];
    const fresh = blocks.map((b, i): BlockTile => {
      if (b instanceof Error) throw b;
      const txs = (b as Block | null)?.transactions ?? [];
      return {
        slot: slots[i]!,
        transactions: txs.length,
        withMlDsa: txs.filter((t) => t.transaction.signatures.some((s) => schemeOf(s) === 'ml-dsa-44')).length,
      };
    });
    readAt = Date.now();
    tiles = [...tiles, ...fresh].slice(-KEEP);
    return tiles;
  };
}
