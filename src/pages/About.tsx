import { Deck } from '../components/Deck.tsx';
import { FlipCard } from '../components/FlipCard.tsx';
import { Panel } from '../components/Panel.tsx';
import { stateLabel } from '../components/Roadmap.tsx';
import { FACTS_CHECKED, milestones, schemes, sources } from '../data/facts.ts';
import { formatDay, formatNumber } from '../lib/format.ts';

export function About() {
  return (
    <>
      <div className="intro">
        <h1><span className="nowrap">Post-quantum</span> signatures, in plain words</h1>
        <p className="lead">A signature proves that you approved a transaction. Post-quantum signatures are a newer kind, built so that even a powerful quantum computer couldn’t fake one.</p>
      </div>

      <div className="prose">
        <h2>The problem</h2>
        <p>Solana signs transactions with Ed25519. Its safety rests on a maths problem that ordinary computers can’t solve in any useful time. A large enough quantum computer could, and it could then work out a private key from a public address.</p>
        <p>No such machine exists today. The Solana Foundation says assets on Solana are safe against known attacks. The work is happening now because moving a whole network takes time.</p>
        <h2>The fix</h2>
        <p>Post-quantum schemes rest on different maths that quantum computers aren’t known to solve. Solana plans to start with ML-DSA-44, a scheme standardised by NIST in <a href={sources.fips204.url} target="_blank" rel="noreferrer">FIPS 204</a>. The cost is size: one signature is 2,420 bytes, against 64 today, so Solana is raising its transaction size limit too.</p>
        <h2>What you need to do</h2>
        <p>Nothing today. An existing address won’t become post-quantum by itself: once wallets support it, you’ll move funds to a new address. Your wallet should guide you. Be wary of anyone who says you must act now.</p>
      </div>

      <section className="section" aria-labelledby="schemes">
        <div className="section-head"><h2 id="schemes">The four schemes to know</h2><p>Tap a card to see its role and its catch.</p></div>
        <Deck label="Signature schemes">
          {schemes.map((s) => (
            <FlipCard
              key={s.id}
              name={s.name}
              front={<><p className="face-sub">{s.family}</p><h3>{s.name}</h3><p>{s.aka}</p><p className="face-size">{formatNumber(s.signature)} <small>byte signature</small></p></>}
              back={<><h3>{s.role}</h3><p>{s.tradeoff}</p></>}
            />
          ))}
        </Deck>
        <p className="hint">Sources: <a href={sources.plan.url} target="_blank" rel="noreferrer">{sources.plan.label}</a> and <a href={sources.simd759.url} target="_blank" rel="noreferrer">SIMD-0759</a>, checked {formatDay(FACTS_CHECKED)}.</p>
      </section>

      <Panel title="Solana’s timeline" source={sources.roadmap} freshness={{ kind: 'published', checked: FACTS_CHECKED }}>
        <p>These are targets set by core developers, and they have already moved once. On 3 December 2026 the goal was 31 March 2027. Two weeks later it became February 2027.</p>
        <ol className="timeline">
          {milestones.map((m) => (
            <li key={m.title} className={`is-${m.state}`}>
              <time>{m.when}</time>
              <div><h3>{m.title} <span className={`state state-${m.state}`}>{stateLabel[m.state]}</span></h3><p>{m.body} <a href={m.source.url} target="_blank" rel="noreferrer">{m.source.label}</a></p></div>
            </li>
          ))}
        </ol>
      </Panel>

      <div className="grid-2 prose-pair">
        <section>
          <h2>“Not live on mainnet” has one footnote</h2>
          <p>Some apps already check post-quantum signatures inside their own programs on mainnet, such as Squads’ multisig. Solana itself doesn’t accept them yet, so those transactions still carry an Ed25519 signature. That is the part due to change in February 2027.</p>
        </section>
        <section>
          <h2>Where the numbers come from</h2>
          <p>Edgenet figures are read live from its public RPC by your browser. If that fails, you see a saved reading with its date. Dates and sizes come from the documents below. Sqoant runs no program, holds no funds, and has no account system.</p>
        </section>
      </div>

      <section className="section" aria-labelledby="sources">
        <h2 id="sources">Sources</h2>
        <ul className="sources">
          {([
            ['Post-quantum moved up to February 2027', sources.roadmap],
            ['Weekly progress update', sources.update],
            ['The original March 2027 plan, with scheme sizes', sources.plan],
            ['Anza’s post-quantum path', sources.anza],
            ['How post-quantum signing works', sources.signing],
            ['Typed transaction signers', sources.simd759],
            ['8 KB transactions', sources.simd742],
            ['Post-quantum consensus safety', sources.simd772],
            ['Backup-key registry code', sources.registry],
            ['Edgenet status page', sources.edgenet],
            ['The ML-DSA standard', sources.fips204],
          ] as const).map(([what, s]) => (
            <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{what}</a><span>{s.label}</span></li>
          ))}
        </ul>
        <p className="hint">All read on {formatDay(FACTS_CHECKED)}, except FIPS 204, which we cite through SIMD-0759.</p>
      </section>
    </>
  );
}
