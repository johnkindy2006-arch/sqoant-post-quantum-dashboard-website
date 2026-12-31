export interface RpcRequest {
  method: string;
  params?: unknown[];
}
interface RpcReply {
  id: number;
  result?: unknown;
  error?: { code: number; message: string };
}

const TIMEOUT_MS = 20_000;

/** Sends one JSON-RPC batch and returns results in request order. Errors are returned per item. */
export async function rpcBatch(url: string, requests: RpcRequest[], signal?: AbortSignal): Promise<(unknown | Error)[]> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(requests.map((r, id) => ({ jsonrpc: '2.0', id, method: r.method, params: r.params ?? [] }))),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!res.ok) throw new Error(`The RPC answered with HTTP ${res.status}`);
  const body: unknown = await res.json();
  if (!Array.isArray(body)) throw new Error('The RPC did not answer the batch');
  const byId = new Map((body as RpcReply[]).map((r) => [r.id, r]));
  return requests.map((_, id) => {
    const reply = byId.get(id);
    if (!reply) return new Error('The RPC skipped a request');
    return reply.error ? new Error(reply.error.message) : reply.result;
  });
}

export async function rpc<T>(url: string, method: string, params: unknown[] = []): Promise<T> {
  const [result] = await rpcBatch(url, [{ method, params }]);
  if (result instanceof Error) throw result;
  return result as T;
}
