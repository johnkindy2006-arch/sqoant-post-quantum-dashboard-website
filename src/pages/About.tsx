import { Deck } from '../components/Deck.tsx';
import { FlipCard } from '../components/FlipCard.tsx';
import { SceneSpot } from '../components/Scene.tsx';
import { Panel } from '../components/Panel.tsx';
import { SignLab } from '../components/SignLab.tsx';
import { stateLabel } from '../components/Roadmap.tsx';
import { FACTS_CHECKED, milestones, schemes, sources } from '../data/facts.ts';
import { formatDay, formatNumber } from '../lib/format.ts';

const QUESTIONS = [
  ['What happens on 1 February 2027?', 'Possibly nothing. It is the first day of the target month, and no exact launch day has been announced. The countdown marks when the target month begins.'],
  ['Why does Sqoant say “not live” when some apps already use it?', 'Some apps check post-quantum signatures inside their own programs on mainnet, such as Squads’ multisig. Solana itself doesn’t accept them yet, so those transactions still carry an Ed25519 signature. That is the part due to change in February 2027.'],
  ['Where do the numbers come from?', 'Your browser reads Edgenet figures live from its public RPC. If that fails, most panels show a saved reading with its date. Dates and sizes come from the documents listed under Sources.'],
  ['Why does the ML-DSA-44 figure move around?', 'The cluster publishes no total for it. We sample about 160 transactions spread across the last 12 hours and check each signature, so the result is an estimate.'],
  ['Is Sqoant run by Solana?', 'No. It is an independent site, and Solana, the Solana Foundation and Anza have no part in it. It runs no program, holds no funds, and has no accounts.'],
] as const;

export function About() {
  return (
    <>
      <div className="intro has-spot">
        <SceneSpot path="/about" />
        <h1><span className="nowrap">Post-quantum</span> signatures, in plain words</h1>
        <p className="lead">A signature proves that you approved a transaction. Post-quantum signatures are a newer kind, built so that even a powerful quantum computer couldn’t fake one.</p>
      </div>

      <div className="prose" id="basics">
        <h2>The problem</h2>
        <p>Solana signs transactions with Ed25519. Its safety rests on a maths problem that ordinary computers can’t solve in any useful time. A large enough quantum computer could, and it could then work out a private key from a public address.</p>
        <p>No such machine exists today. The Solana Foundation says assets on Solana are safe against known attacks. The work is happening now because moving a whole network takes time.</p>
        <h2>The fix</h2>
        <p>Post-quantum schemes rest on different maths that quantum computers aren’t known to solve. Solana plans to start with ML-DSA-44, a scheme standardised by NIST in <a href={sources.fips204.url} target="_blank" rel="noreferrer">FIPS 204</a>. The cost is size: one signature is 2,420 bytes, against 64 today, so Solana is raising its transaction size limit too.</p>
        <h2>What you need to do</h2>
        <p>Nothing today. An existing address won’t become post-quantum by itself: once wallets support it, you’ll move funds to a new address. Your wallet should guide you. Be wary of anyone who says you must act now.</p>
      </div>

      <section className="section" id="try" aria-labelledby="try-title">
        <div className="section-head"><h2 id="try-title">Sign something yourself</h2><p>Sign one message twice: with the scheme Solana uses today, and with the one it plans to add.</p></div>
        <SignLab />
      </section>

      <section className="section" id="schemes" aria-labelledby="schemes-title">
        <div className="section-head"><h2 id="schemes-title">The four schemes to know</h2><p>Tap a card to see its role and its catch.</p></div>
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

      <Panel id="timeline" title="Solana’s timeline" source={sources.roadmap} freshness={{ kind: 'published', checked: FACTS_CHECKED }}>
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

      <section className="section" id="questions" aria-labelledby="questions-title">
        <h2 id="questions-title">Questions</h2>
        <div className="faq">
          {QUESTIONS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>

      <section className="section" id="sources" aria-labelledby="sources-title">
        <h2 id="sources-title">Sources</h2>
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
