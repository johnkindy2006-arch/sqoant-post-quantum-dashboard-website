import { Countdown } from '../components/Countdown.tsx';
import { Deck } from '../components/Deck.tsx';
import { Lattice } from '../components/Lattice.tsx';
import { AnimatedNumber } from '../components/Number.tsx';
import { Panel, withFallback } from '../components/Panel.tsx';
import { MilestoneCard } from '../components/Roadmap.tsx';
import { SchemeShare } from '../components/SchemeShare.tsx';
import { TransitionLink } from '../components/TransitionLink.tsx';
import { FACTS_CHECKED, KNOWN_GENESIS, milestones, snapshot, sources } from '../data/facts.ts';
import { overviewLive, sampleLive } from '../data/live.ts';
import { formatDay, formatNumber } from '../lib/format.ts';
import { useLive } from '../lib/live.ts';

export function Home() {
  const overview = withFallback(useLive(overviewLive), { data: snapshot.overview, at: snapshot.takenAt });
  const sample = withFallback(useLive(sampleLive), { data: snapshot.sample, at: snapshot.takenAt });
  const { stats } = overview.data;
  const known = stats.genesisHash === KNOWN_GENESIS.hash;

  return (
    <>
      <section className="hero">
        <Lattice />
        <div className="hero-copy">
          <h1>Solana’s <span className="nowrap">post-quantum</span> countdown.</h1>
          <p className="lead">
            Solana’s core developers want transactions on mainnet signed with keys a quantum computer can’t forge, starting in February 2027. Sqoant tracks how close they are.
          </p>
        </div>
        <Countdown />
        <p className="hero-note">
          Counting to 1 February 2027, 00:00 UTC, the start of the target month. No exact day has been announced.{' '}
          <a href={sources.roadmap.url} target="_blank" rel="noreferrer">{sources.roadmap.label}</a>, checked {formatDay(FACTS_CHECKED)}.
        </p>
      </section>

      <div className="grid-2">
        <Panel title="Latest ML-DSA-44 use on the test cluster" source={sources.edgenet} freshness={sample.freshness} onRetry={() => void sampleLive.refresh()}>
          <SchemeShare sample={sample.data} />
        </Panel>
        <Panel title="Edgenet, the public test cluster" source={sources.edgenet} freshness={overview.freshness} onRetry={() => void overviewLive.refresh()}>
          <p className="big"><AnimatedNumber value={stats.totalTransactions} /> <small>test transactions of every type{known ? `, since the ${formatDay(KNOWN_GENESIS.started)} restart` : ' since its last reset'}</small></p>
          <dl className="facts">
            <div><dt>Current slot</dt><dd>{formatNumber(stats.slot)}</dd></div>
            <div><dt>Software</dt><dd>Agave {stats.version}</dd></div>
            <div><dt>SOL on Edgenet</dt><dd>Test only, no value</dd></div>
          </dl>
          <TransitionLink className="button" to="/activity">See all activity</TransitionLink>
        </Panel>
      </div>

      <section className="section" aria-labelledby="road">
        <div className="section-head">
          <h2 id="road">The road to mainnet</h2>
          <p>What has shipped, what is planned, and what isn’t usable yet. Checked {formatDay(FACTS_CHECKED)}.</p>
        </div>
        <Deck label="Roadmap milestones" start={3}>
          {milestones.map((m) => <MilestoneCard key={m.title} milestone={m} />)}
        </Deck>
      </section>
    </>
  );
}
