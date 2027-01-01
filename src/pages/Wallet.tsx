import { useEffect, useRef, useState, type FormEvent } from 'react';
import { SceneSpot } from '../components/Scene.tsx';
import { Panel, type Freshness } from '../components/Panel.tsx';
import { config } from '../config.ts';
import { sources } from '../data/facts.ts';
import { programIdLive } from '../data/live.ts';
import { checkAddress, shorten } from '../lib/address.ts';
import { formatNumber, formatStamp } from '../lib/format.ts';
import { useLive } from '../lib/live.ts';
import { lookupBackupKey, registryEnabled, type RegistryEntry } from '../lib/registry.ts';

type Result =
  | { kind: 'idle' }
  | { kind: 'invalid'; message: string }
  | { kind: 'unavailable'; address: string; onCurve: boolean }
  | { kind: 'loading'; address: string }
  | { kind: 'failed'; address: string }
  | { kind: 'done'; address: string; entry: RegistryEntry | null; at: number };

interface WalletProps {
  programId?: string | null;
  rpcUrl?: string | null;
}

export function Wallet({ programId = config.registryProgramId, rpcUrl = config.registryRpcUrl }: WalletProps) {
  const [value, setValue] = useState('');
  const [result, setResult] = useState<Result>({ kind: 'idle' });
  const field = useRef<HTMLInputElement>(null);
  const run = useRef(0);
  const status = useLive(programIdLive);
  const enabled = registryEnabled(programId, rpcUrl);

  useEffect(() => () => void run.current++, []);

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    const check = checkAddress(value);
    const id = ++run.current;
    if (!check.ok) {
      if (check.reason === 'secret') setValue('');
      setResult({ kind: 'invalid', message: check.message });
      field.current?.focus();
      return;
    }
    const { address } = check;
    if (!enabled) return setResult({ kind: 'unavailable', address, onCurve: check.onCurve });
    setResult({ kind: 'loading', address });
    try {
      const entry = await lookupBackupKey(check.bytes, programId!, rpcUrl!);
      if (id === run.current) setResult({ kind: 'done', address, entry, at: Date.now() });
    } catch {
      if (id === run.current) setResult({ kind: 'failed', address });
    }
  }

  const registryFreshness: Freshness = status.updatedAt
    ? { kind: 'live', at: status.updatedAt, stale: status.failed }
    : { kind: 'none', loading: status.loading && !status.failed };
  const invalid = result.kind === 'invalid';

  return (
    <>
      <div className="intro has-spot">
        <SceneSpot path="/wallet" />
        <h1>Has this wallet recorded a backup key?</h1>
        <p className="lead">Solana is building a registry where holders record post-quantum backup keys. {enabled ? 'Paste a public address to look it up.' : 'It isn’t open yet, so no wallet has an official record. You can still check that an address is valid.'}</p>
      </div>

      <section className="panel glow check" id="check" aria-label="Wallet check">
        <form onSubmit={submit} noValidate>
          <label htmlFor="address">Public Solana address</label>
          <div className="check-row">
            <input
              id="address" ref={field} value={value} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false}
              placeholder="Paste an address" aria-invalid={invalid} aria-describedby={invalid ? 'address-error address-help' : 'address-help'}
              onChange={(e) => {
                setValue(e.target.value);
                run.current++;
                if (result.kind !== 'idle') setResult({ kind: 'idle' });
              }}
            />
            <button type="submit" className="button primary">Check address</button>
          </div>
          <p id="address-help" className="hint">
            {enabled ? 'The address is sent to a Solana RPC to read the registry.' : 'The address stays in your browser.'} Never paste a seed phrase or private key here or anywhere else.
          </p>
        </form>
        {invalid && <p id="address-error" role="alert" className="error" key={result.message}>{result.message}</p>}
        <div aria-live="polite">
          {result.kind === 'loading' && <p className="result"><span className="spinner" aria-hidden="true" /> Reading the registry for {shorten(result.address)}</p>}
          {result.kind === 'failed' && (
            <p className="result">The registry could not be read for {shorten(result.address)}. This says nothing about whether a key is recorded. <button type="button" className="link" onClick={() => void submit()}>Try again</button></p>
          )}
          {result.kind === 'unavailable' && (
            <div className="result">
              <h2>Valid address. Backup key: can’t be checked yet.</h2>
              <p className="mono">{result.address}</p>
              <p>The registry has no official program on any Solana network, so there is nothing to look up. This is not a problem with your wallet, and there is nothing you need to do.</p>
              <p>{result.onCurve
                ? 'This address can belong to an ordinary wallet, the kind that signs with Ed25519 today.'
                : 'No Ed25519 key can sign for this address. It belongs to a program or, on Edgenet, possibly to a post-quantum key.'}</p>
            </div>
          )}
          {result.kind === 'done' && (
            <div className="result">
              <h2>{result.entry ? 'This wallet has recorded a backup key.' : 'No backup key recorded for this wallet.'}</h2>
              <p className="mono">{result.address}</p>
              {result.entry
                ? <dl className="facts"><div><dt>Commitment</dt><dd className="mono">{result.entry.root}</dd></div><div><dt>Last changed in slot</dt><dd>{formatNumber(Number(result.entry.updatedSlot))}</dd></div></dl>
                : <p>The registry holds no entry for this address.</p>}
              <p className="hint">Source: <a href={sources.registry.url} target="_blank" rel="noreferrer">{sources.registry.label}</a>, program {shorten(programId!)}. Read {formatStamp(result.at)}.</p>
            </div>
          )}
        </div>
      </section>

      <section className="section" id="how" aria-labelledby="how-title">
        <div className="section-head"><h2 id="how-title">How recording a key is meant to work</h2></div>
        <ol className="steps">
          <li><h3>Your wallet makes the keys</h3><p>It creates post-quantum backup keys, usually from the recovery phrase you already have.</p></li>
          <li><h3>It records a fingerprint</h3><p>A 32-byte commitment to those keys goes on-chain, signed with your current key. The keys themselves stay private.</p></li>
          <li><h3>The network has a fallback</h3><p>If Ed25519 is ever broken, validators could be updated to accept your backup key, at the same address.</p></li>
        </ol>
        <p className="hint">Based on the <a href={sources.registry.url} target="_blank" rel="noreferrer">registry’s documentation</a>, read 31 Dec 2026. The design can still change.</p>
      </section>

      <Panel id="registry" title="Is the registry open?" source={sources.registry} freshness={registryFreshness} onRetry={() => void programIdLive.retry()}>
        {status.data === 'changed' ? (
          <p>The registry’s source code has changed and may now name an official program. Sqoant hasn’t verified it yet, so lookups {enabled ? 'use the program set by the site operator' : 'stay off for now'}.</p>
        ) : (
          <p><strong>Not yet.</strong> {status.data === 'placeholder' ? 'The official code still has a blank program ID, which means it has no official deployment.' : 'When last checked on 31 Dec 2026, the official code had a blank program ID, which means no official deployment.'} Its authors mark it as an unaudited demo. The Solana Foundation’s roadmap had planned it for December 2026.</p>
        )}
      </Panel>

      <section className="section" id="safety" aria-labelledby="safety-title">
        <div className="section-head"><h2 id="safety-title">Stay safe while you wait</h2><p>New technology attracts scams. Three rules cover most of them.</p></div>
        <ul className="steps is-plain">
          <li><h3>There is nothing to upgrade today</h3><p>Post-quantum signing isn’t live on mainnet. Treat any site that offers to “quantum-proof” your wallet now as a scam.</p></li>
          <li><h3>Your recovery phrase stays with you</h3><p>Looking something up only ever needs a public address. Nobody checking a wallet needs your phrase or private key.</p></li>
          <li><h3>Take your time</h3><p>Pressure is the warning sign. When signing does go live, start from your own wallet app, not from a link someone sent you.</p></li>
        </ul>
      </section>
    </>
  );
}
