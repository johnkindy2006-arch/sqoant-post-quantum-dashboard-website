import { CoinList } from '../components/CoinList.tsx';
import { SceneSpot } from '../components/Scene.tsx';
import { sources } from '../data/facts.ts';

const link = (s: { url: string; label: string }) => <a href={s.url} target="_blank" rel="noreferrer">{s.label}</a>;

const pads = [
  { name: 'StackUp', state: 'Checked here', text: 'StackUp signs a receipt for each launch with its own ML-DSA-44 key. Some receipts were signed days after the launch, and the card says so.', source: sources.stackup },
  { name: 'Glowpad', state: 'Checked here', text: 'Glowpad signs each launch with its own Falcon-512 key. It publishes that key only through its own site, so you rely on Glowpad for whose key it is.', source: sources.glowpad },
  { name: 'Pokos Labs', state: 'Not listed', text: 'Pokos publishes a proof that the launcher knew the secret behind the coin’s address. That isn’t a signature, and other sites can’t read its list from a browser.', source: sources.pokos },
  { name: 'Oathpad', state: 'Not listed', text: 'Creators sign with ML-DSA-44 in their own browser. Its docs describe no public way for another site to read the records.', source: sources.oathpad },
  { name: 'FalconPad', state: 'Not listed', text: 'Oathpad describes it as signing with Falcon-512 and ML-DSA-44. We couldn’t reach its site to confirm that.', source: sources.oathpad },
  { name: 'Hewn', state: 'No seal', text: 'Oathpad reports that Hewn publishes no post-quantum record for its coins.', source: sources.oathpad },
];

export function Coins() {
  return (
    <>
      <div className="intro has-spot">
        <SceneSpot path="/coins" />
        <h1>Coins with a <span className="nowrap">post-quantum</span> seal</h1>
        <p className="lead">Some Solana launchpads sign a record of every launch with a post-quantum key. This page fetches those records and checks the signatures in your browser.</p>
      </div>

      <CoinList />

      <section className="section" id="means" aria-labelledby="means-title">
        <div className="section-head"><h2 id="means-title">What a seal proves</h2><p>Less than the word suggests. It is about the launch record, not the coin.</p></div>
        <ul className="steps is-plain">
          <li><h3>It proves who signed</h3><p>The launchpad’s key signed this mint address and creator, and nobody has changed the record since.</p></li>
          <li><h3>It doesn’t make a coin safe</h3><p>It says nothing about the team, the price, or whether you can sell. Anyone can launch a coin and get a seal.</p></li>
          <li><h3>It isn’t quantum protection</h3><p>These coins still move on Solana mainnet with Ed25519 signatures, like every other token today.</p></li>
        </ul>
        <p className="hint">Sqoant has no link to these coins or launchpads, and nobody pays to appear. The Sqoant token isn’t live, so it isn’t here.</p>
      </section>

      <section className="section" id="pads" aria-labelledby="pads-title">
        <div className="section-head"><h2 id="pads-title">Who signs what</h2><p>Launchpads that mention post-quantum signatures, and what we could check. Read 1 Jan 2027.</p></div>
        <ul className="pads">
          {pads.map((p) => (
            <li key={p.name} className={p.state === 'Checked here' ? 'is-on' : ''}>
              <p className="pad-state">{p.state}</p>
              <h3>{p.name}</h3>
              <p>{p.text}</p>
              <p className="pad-source">Source: {link(p.source)}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
