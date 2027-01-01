import { Countdown } from '../components/Countdown.tsx';
import { Deck } from '../components/Deck.tsx';
import { HeroActions } from '../components/HeroActions.tsx';
import { Arrow, tileIcons } from '../components/icons.tsx';
import { AnimatedNumber } from '../components/Number.tsx';
import { Panel, withFallback } from '../components/Panel.tsx';
import { MilestoneCard } from '../components/Roadmap.tsx';
import { SceneSpot } from '../components/Scene.tsx';
import { SchemeShare } from '../components/SchemeShare.tsx';
import { SizeGap } from '../components/SizeGap.tsx';
import { TransitionLink } from '../components/TransitionLink.tsx';
import { FACTS_CHECKED, KNOWN_GENESIS, milestones, snapshot, sources } from '../data/facts.ts';
import { overviewLive, sampleLive } from '../data/live.ts';
import { formatDay, formatNumber } from '../lib/format.ts';
import { useLive } from '../lib/live.ts';

const EXPLORE = [
  ['/about#try', 'Sign a message yourself', 'Make a real post-quantum signature in your browser, then try to break it.', 'sign'],
  ['/activity#blocks', 'Watch blocks arrive', 'See test-cluster blocks as they land, and which ones use ML-DSA-44.', 'blocks'],
  ['/activity#fit', 'See what fits', 'Add signers and find out how much room a transaction has left.', 'fit'],
  ['/wallet#safety', 'Spot an upgrade scam', 'What to ignore while post-quantum signing isn’t live.', 'scam'],
] as const;

export function Home() {
  const overview = withFallback(useLive(overviewLive), { data: snapshot.overview, at: snapshot.takenAt });
  const sample = withFallback(useLive(sampleLive), { data: snapshot.sample, at: snapshot.takenAt });
  const { stats } = overview.data;
  const known = stats.genesisHash === KNOWN_GENESIS.hash;

  return (
    <>
      <section className="hero" id="countdown" aria-label="Countdown">
        <SceneSpot />
        <div className="hero-copy">
          <h1>Solana’s <span className="nowrap">post-quantum</span> countdown.</h1>
          <p className="lead">
            Solana’s core developers want transactions on mainnet signed with keys a quantum computer can’t forge, starting in February 2027. Sqoant tracks how close they are.
          </p>
        </div>
        <Countdown />
        <div className="hero-end">
        <p className="hero-note">
          Counting to 1 February 2027, 00:00 UTC, the start of the target month. No exact day has been announced.{' '}
          <a href={sources.roadmap.url} target="_blank" rel="noreferrer">{sources.roadmap.label}</a>, checked {formatDay(FACTS_CHECKED)}.
        </p>
        <HeroActions />
        </div>
      </section>

      <section className="section" id="now" aria-labelledby="now-title">
        <div className="section-head">
          <h2 id="now-title">Right now</h2>
          <p>Live readings from Edgenet, the public test cluster where post-quantum signing already works.</p>
        </div>
        <div className="grid-2">
        <Panel title="ML-DSA-44 use on the test cluster" source={sources.edgenet} freshness={sample.freshness} onRetry={() => void sampleLive.retry()}>
          <SchemeShare sample={sample.data} />
        </Panel>
        <Panel title="Edgenet, the public test cluster" source={sources.edgenet} freshness={overview.freshness} onRetry={() => void overviewLive.retry()}>
          <p className="big"><AnimatedNumber value={stats.totalTransactions} /> <small>test transactions of every type{known ? `, since the ${formatDay(KNOWN_GENESIS.started)} restart` : ' since its last reset'}</small></p>
          <dl className="facts">
            <div><dt>Current slot</dt><dd>{formatNumber(stats.slot)}</dd></div>
            <div><dt>Software</dt><dd>Agave {stats.version}</dd></div>
            <div><dt>SOL on Edgenet</dt><dd>Test only, no value</dd></div>
          </dl>
          <TransitionLink className="button" to="/activity">See all activity</TransitionLink>
        </Panel>
        </div>
      </section>

      <SizeGap />

      <section className="section" id="road" aria-labelledby="road-title">
        <div className="section-head">
          <h2 id="road-title">The road to mainnet</h2>
          <p>What has shipped, what is planned, and what isn’t usable yet. Checked {formatDay(FACTS_CHECKED)}.</p>
        </div>
        <Deck label="Roadmap milestones" start={3}>
          {milestones.map((m) => <MilestoneCard key={m.title} milestone={m} />)}
        </Deck>
      </section>

      <section className="section" id="explore" aria-labelledby="explore-title">
        <h2 id="explore-title">Look closer</h2>
        <ul className="explore">
          {EXPLORE.map(([to, title, body, icon]) => (
            <li key={to}><TransitionLink to={to} className="glow"><span><strong>{title}</strong>{body}</span><Arrow /><i className="tile-icon">{tileIcons[icon]}</i></TransitionLink></li>
          ))}
        </ul>
      </section>
    </>
  );
}
