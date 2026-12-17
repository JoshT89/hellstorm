import {Cpu,Flame,Hammer,RotateCcw,Shield,Sparkles,Zap} from 'lucide-react';
import {
  nextCost,
  rankOf,
  researchNodes,
  spentIntel,
  type ResearchBranch,
  type ResearchId,
  type ResearchLevels
} from '../game/research';
import {Back} from './common';

type Props = {
  intel: number;
  research: ResearchLevels;
  totalKills: number;
  buy: (id: ResearchId) => void;
  reset: () => void;
  back: () => void;
};

const branches: {id: ResearchBranch; label: string; sub: string; color: string; Icon: typeof Flame}[] = [
  {id: 'ordnance', label: 'Ordnance', sub: 'Lethality & heavy explosives', color: '#ff5c2b', Icon: Flame},
  {id: 'engineering', label: 'Engineering', sub: 'Road network & salvage tech', color: '#ffca44', Icon: Hammer},
  {id: 'command', label: 'Command', sub: 'Bunker armour & dropship drops', color: '#4eeeff', Icon: Shield}
];

export function ResearchLab({intel, research, totalKills, buy, reset, back}: Props) {
  const invested = spentIntel(research);
  return (
    <section className="inner research-lab">
      <div className="row">
        <Back go={back} />
        <label><Sparkles />Zero monetization · Earned in battle</label>
      </div>
      <div className="row heading">
        <div>
          <h1>Mars Command R&amp;D</h1>
          <p className="research-sub">
            Permanent field upgrades funded purely by combat Intel. Reset and reallocate freely anytime.
          </p>
        </div>
        <div className="intel-bank">
          <div className="intel-pill">
            <Cpu />
            <div>
              <small>Available Intel</small>
              <strong>{intel}</strong>
            </div>
          </div>
          {invested > 0 && (
            <button className="ghost-action reset-rd" onClick={reset} title="Refund all invested Intel">
              <RotateCcw />Respec ({invested})
            </button>
          )}
        </div>
      </div>

      <div className="research-grid">
        {branches.map(({id, label, sub, color, Icon}) => (
          <div className="research-col slab" key={id} style={{'--branch': color} as React.CSSProperties}>
            <div className="branch-head">
              <span className="branch-icon"><Icon /></span>
              <div>
                <h3>{label}</h3>
                <small>{sub}</small>
              </div>
            </div>
            <div className="node-list">
              {researchNodes.filter(n => n.branch === id).map(node => {
                const rank = rankOf(research, node.id);
                const cost = nextCost(research, node.id);
                const maxed = cost === null;
                const afford = cost !== null && intel >= cost;
                return (
                  <article className={'rd-node' + (rank > 0 ? ' active' : '') + (maxed ? ' maxed' : '')} key={node.id}>
                    <div className="row">
                      <b>{node.name}</b>
                      <span className="pips" aria-label={`Rank ${rank} of ${node.maxRank}`}>
                        {Array.from({length: node.maxRank}, (_, i) => (
                          <i key={i} className={i < rank ? 'on' : ''} />
                        ))}
                      </span>
                    </div>
                    <p>{node.effect}</p>
                    <div className="row node-foot">
                      <span className="rd-stat">
                        <Zap size={13} />
                        {rank > 0 ? node.summary(rank) : 'Not unlocked'}
                      </span>
                      {maxed ? (
                        <span className="rd-max">MAXED</span>
                      ) : (
                        <button
                          className={'rd-buy' + (afford ? ' ready' : '')}
                          disabled={!afford}
                          onClick={() => buy(node.id)}
                        >
                          <Cpu size={14} />{cost}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="rd-footer">
        <small>Career demons slain: {totalKills.toLocaleString()} · Earn Intel from every wave, boss, star &amp; reclaimed Martian landmark.</small>
      </div>
    </section>
  );
}
