import type { Milestone, MilestoneState } from '../data/facts.ts';

export const stateLabel: Record<MilestoneState, string> = { done: 'Done', partial: 'Not usable yet', planned: 'Planned' };

export function MilestoneCard({ milestone: m }: { milestone: Milestone }) {
  return (
    <article className={`milestone glow is-${m.state}`}>
      <p className="milestone-top"><time>{m.when}</time><span className={`state state-${m.state}`}>{stateLabel[m.state]}</span></p>
      <h3>{m.title}</h3>
      <p>{m.body}</p>
      <a href={m.source.url} target="_blank" rel="noreferrer">{m.source.label}</a>
    </article>
  );
}
