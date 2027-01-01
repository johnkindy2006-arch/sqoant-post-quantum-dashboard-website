import { ActivityChart } from '../components/ActivityChart.tsx';
import { BlockStream } from '../components/BlockStream.tsx';
import { ByteField } from '../components/ByteField.tsx';
import { FitCheck } from '../components/FitCheck.tsx';
import { SceneSpot } from '../components/Scene.tsx';
import { Panel, withFallback } from '../components/Panel.tsx';
import { SchemeShare } from '../components/SchemeShare.tsx';
import { FACTS_CHECKED, schemes, snapshot, sources } from '../data/facts.ts';
import { overviewLive, sampleLive } from '../data/live.ts';
import { formatNumber, formatStamp } from '../lib/format.ts';
import { useLive } from '../lib/live.ts';

export function Activity() {
  const overview = withFallback(useLive(overviewLive), { data: snapshot.overview, at: snapshot.takenAt });
  const sample = withFallback(useLive(sampleLive), { data: snapshot.sample, at: snapshot.takenAt });
  const { buckets, minutes } = overview.data;

  return (
    <>
      <div className="intro has-spot">
        <SceneSpot path="/activity" />
        <h1>Test-cluster activity</h1>
        <p className="lead">These transactions happen on Edgenet, a public Solana cluster for trying post-quantum signatures. None of them are on mainnet, and none move real money.</p>
      </div>

      <BlockStream />

      <Panel id="history" title={`Transactions, last ${minutes >= 120 ? `${Math.round(minutes / 60)} hours` : `${minutes} minutes`}`} source={sources.edgenet} freshness={overview.freshness} onRetry={() => void overviewLive.retry()}>
        <ActivityChart buckets={buckets} />
      </Panel>

      <div className="grid-2" id="use">
        <Panel title="How many used ML-DSA-44" source={sources.edgenet} freshness={sample.freshness} onRetry={() => void sampleLive.retry()}>
          <SchemeShare sample={sample.data} />
          <p className="hint">The cluster publishes no all-time ML-DSA-44 total. We sample transactions evenly from the last 12 hours and check each signature, so this is an estimate and shifts a little between readings.</p>
        </Panel>
        <Panel title="Newest transactions" source={sources.edgenet} freshness={sample.freshness} onRetry={() => void sampleLive.retry()}>
          {sample.data.recent.length === 0 ? (
            <p className="empty">Nothing recent to list. New transactions will appear here.</p>
          ) : (
            <ul className="tx-list">
              {sample.data.recent.map((t, i) => (
                <li key={`${t.slot}-${i}`}>
                  <span>{t.schemes.map((s) => (s === 'ml-dsa-44' ? 'ML-DSA-44' : s === 'ed25519' ? 'Ed25519' : 'Other')).join(' + ')}</span>
                  <a href={`https://explorer.solana.com/block/${t.slot}?cluster=edgenet`} target="_blank" rel="noreferrer">Block {formatNumber(t.slot)}</a>
                  <time dateTime={new Date(t.time).toISOString()}>{formatStamp(t.time)}</time>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel id="sizes" title="How big is a post-quantum signature?" source={sources.plan} freshness={{ kind: 'published', checked: FACTS_CHECKED }}>
        <ByteField />
        <div className="scroll-x" data-no-swipe tabIndex={0} role="region" aria-label="Signature sizes">
          <table>
            <thead><tr><th scope="col">Scheme</th><th scope="col" className="r">Signature</th><th scope="col" className="r">Public key</th><th scope="col">Type</th><th scope="col">Quantum safe</th></tr></thead>
            <tbody>
              {schemes.map((s) => (
                <tr key={s.id}><th scope="row">{s.name}</th><td className="r">{formatNumber(s.signature)} B</td><td className="r">{formatNumber(s.publicKey)} B</td><td>{s.family}</td><td>{s.quantumSafe ? 'Yes' : 'No'}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint">
          On the wire, each ML-DSA-44 signer adds 3,734 bytes, because its public key travels with the signature. An Ed25519 signer adds 65 in the same format (<a href={sources.simd759.url} target="_blank" rel="noreferrer">SIMD-0759</a>).
        </p>
      </Panel>

      <FitCheck />
    </>
  );
}
