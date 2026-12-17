// Permanent Mars Command R&D progression earned purely through gameplay.
// Zero microtransactions, zero ads — unlock and respec freely at any time.

export type ResearchId =
  | 'ordnance_dmg'
  | 'ordnance_blast'
  | 'ordnance_ap'
  | 'eng_road'
  | 'eng_link'
  | 'eng_salvage'
  | 'cmd_bunker'
  | 'cmd_uplink'
  | 'cmd_logistics';

export type ResearchBranch = 'ordnance' | 'engineering' | 'command';

export type ResearchNode = {
  id: ResearchId;
  branch: ResearchBranch;
  name: string;
  tag: string;
  maxRank: number;
  costs: readonly number[];
  summary: (rank: number) => string;
  effect: string;
};

export type ResearchLevels = Partial<Record<ResearchId, number>>;

export const researchNodes: readonly ResearchNode[] = [
  // Ordnance branch
  {
    id: 'ordnance_dmg',
    branch: 'ordnance',
    name: 'Tungsten shells',
    tag: 'Ordnance',
    maxRank: 3,
    costs: [40, 85, 145],
    summary: r => `+${r * 6}% all weapon damage`,
    effect: '+6% damage per rank across every turret.'
  },
  {
    id: 'ordnance_blast',
    branch: 'ordnance',
    name: 'Thermobaric charge',
    tag: 'Ordnance',
    maxRank: 3,
    costs: [45, 95, 160],
    summary: r => `+${r * 18}% mine & orbital blast`,
    effect: '+18% Spike Mine & Orbital Strike damage per rank.'
  },
  {
    id: 'ordnance_ap',
    branch: 'ordnance',
    name: 'Breach warheads',
    tag: 'Ordnance',
    maxRank: 3,
    costs: [55, 110, 180],
    summary: r => `+${r * 8}% vs armour & bosses`,
    effect: '+8% bonus damage against armoured demons and bosses per rank.'
  },
  // Engineering branch
  {
    id: 'eng_road',
    branch: 'engineering',
    name: 'Forward survey',
    tag: 'Engineering',
    maxRank: 3,
    costs: [45, 90, 155],
    summary: r => `+${r} max road tiles`,
    effect: 'Raises Frontier road cap (+1 per rank, up to 27) and adds +1 starting banked tile.'
  },
  {
    id: 'eng_link',
    branch: 'engineering',
    name: 'Fire-control grid',
    tag: 'Engineering',
    maxRank: 3,
    costs: [50, 100, 165],
    summary: r => `+${r * 7}% linked fire rate`,
    effect: 'Frontline anchors linked to rear artillery boost both towers’ fire rate (+7% per rank).'
  },
  {
    id: 'eng_salvage',
    branch: 'engineering',
    name: 'Reclamation crews',
    tag: 'Engineering',
    maxRank: 3,
    costs: [40, 80, 135],
    summary: r => `+${r * 40} salvage credits`,
    effect: 'Reclaiming Frontier landmarks awards +40 extra credits per rank.'
  },
  // Command branch
  {
    id: 'cmd_bunker',
    branch: 'command',
    name: 'Reinforced bulkheads',
    tag: 'Command',
    maxRank: 3,
    costs: [45, 90, 150],
    summary: r => `+${r * 2} bunker integrity`,
    effect: 'Starts every battle with +2 extra bunker hull integrity per rank.'
  },
  {
    id: 'cmd_uplink',
    branch: 'command',
    name: 'Tactical uplink',
    tag: 'Command',
    maxRank: 3,
    costs: [50, 105, 170],
    summary: r => `-${r * 10}% ability cooldowns`,
    effect: 'Orbital Strike and Overdrive recharge 10% faster per rank.'
  },
  {
    id: 'cmd_logistics',
    branch: 'command',
    name: 'Dropship logistics',
    tag: 'Command',
    maxRank: 3,
    costs: [45, 95, 160],
    summary: r => `+${r * 35} start credits`,
    effect: 'Deploy with +35 bonus credits per rank and +1 extra free reroll at rank 2+.'
  }
] as const;

export const emptyResearch: ResearchLevels = {};

export function rankOf(levels: ResearchLevels | undefined, id: ResearchId): number {
  const node = researchNodes.find(n => n.id === id);
  if (!node || !levels) return 0;
  return Math.max(0, Math.min(node.maxRank, Math.floor(levels[id] ?? 0)));
}

export function nextCost(levels: ResearchLevels | undefined, id: ResearchId): number | null {
  const node = researchNodes.find(n => n.id === id);
  if (!node) return null;
  const r = rankOf(levels, id);
  return r >= node.maxRank ? null : node.costs[r];
}

export function spentIntel(levels: ResearchLevels | undefined): number {
  if (!levels) return 0;
  let total = 0;
  for (const node of researchNodes) {
    const r = rankOf(levels, node.id);
    for (let i = 0; i < r; i++) total += node.costs[i];
  }
  return total;
}

export type ResearchBonuses = {
  damageMult: number;
  blastMult: number;
  armourBonus: number;
  roadCapBonus: number;
  startingRoadBonus: number;
  linkHasteBonus: number;
  salvageBonus: number;
  bunkerBonus: number;
  cooldownMult: number;
  startCredits: number;
  extraRerolls: number;
};

export function computeResearch(levels?: ResearchLevels): ResearchBonuses {
  const r = (id: ResearchId) => rankOf(levels, id);
  const roadRank = r('eng_road');
  const logRank = r('cmd_logistics');
  return {
    damageMult: 1 + r('ordnance_dmg') * 0.06,
    blastMult: 1 + r('ordnance_blast') * 0.18,
    armourBonus: r('ordnance_ap') * 0.08,
    roadCapBonus: roadRank,
    startingRoadBonus: roadRank > 0 ? 1 : 0,
    linkHasteBonus: r('eng_link') * 0.07,
    salvageBonus: r('eng_salvage') * 40,
    bunkerBonus: r('cmd_bunker') * 2,
    cooldownMult: 1 - r('cmd_uplink') * 0.1,
    startCredits: logRank * 35,
    extraRerolls: logRank >= 2 ? 1 : 0
  };
}

export function awardIntel(params: {
  cleared: number;
  kills: number;
  won: boolean;
  stars: number;
  difficulty: number;
  endless: boolean;
  reclaimed: number;
}): number {
  const diffMult = [0.85, 1, 1.3][params.difficulty] ?? 1;
  const base =
    params.cleared * 8 +
    Math.floor(params.kills / 12) * 2 +
    params.reclaimed * 6 +
    (params.won ? 28 + params.stars * 12 : 0) +
    (params.endless ? Math.floor(params.cleared / 5) * 15 : 0);
  return Math.max(0, Math.round(base * diffMult));
}
