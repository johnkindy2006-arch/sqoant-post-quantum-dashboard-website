/**
 * The few values an operator may need to change. All are public.
 * Env overrides are read at build time (see .env.example).
 */
const env: Record<string, string | undefined> = import.meta.env ?? {};
const read = (key: string): string | null => env[key]?.trim() || null;

export const config = {
  /** Official Sqoant mint. Stays null until the team provides one. Never guess it. */
  tokenMint: read('VITE_SQOANT_MINT'),
  /**
   * Program ID of Solana's post-quantum key registry. The official repository has
   * not published one, so wallet lookups are off until this is set.
   */
  registryProgramId: read('VITE_REGISTRY_PROGRAM_ID'),
  /** RPC used for registry lookups. Must accept browser requests. */
  registryRpcUrl: read('VITE_REGISTRY_RPC_URL'),
} as const;
