// Reclaimable Martian landmarks shrouded under the Frontier fog of war.
// Extending the road rolls back the fog and brings these sites into your network.

export type LandmarkKind = 'fissure' | 'salvage' | 'wreck';

export type Landmark = {
  cell: number;
  kind: LandmarkKind;
  name: string;
  rewardText: string;
  credits: number;
  reclaimed: boolean;
  reclaimedAt: number;
};

type Spec = { cell: number; kind: LandmarkKind; name: string; rewardText: string; credits: number };

const layouts: readonly Spec[][] = [
  // Mission 0 — Redfall Pass (starts at 26,27,28,29; blocked 14,37)
  [
    { cell: 11, kind: 'salvage', name: 'Drill rig #4', rewardText: '+75 credits', credits: 75 },
    { cell: 31, kind: 'wreck', name: 'Downed valkyrie', rewardText: '+60 credits · Recharges powers', credits: 60 },
    { cell: 4, kind: 'fissure', name: 'Magma fissure', rewardText: 'Scorches passing demons', credits: 0 },
    { cell: 42, kind: 'salvage', name: 'Ore refinery', rewardText: '+95 credits', credits: 95 }
  ],
  // Mission 1 — Zero Station (starts at 28,38,48,49; blocked 16,24,37)
  [
    { cell: 13, kind: 'salvage', name: 'Cryo relay', rewardText: '+75 credits', credits: 75 },
    { cell: 31, kind: 'wreck', name: 'Polar shuttle', rewardText: '+60 credits · Recharges powers', credits: 60 },
    { cell: 22, kind: 'fissure', name: 'Thermal vent', rewardText: 'Scorches passing demons', credits: 0 },
    { cell: 2, kind: 'salvage', name: 'Comms array', rewardText: '+95 credits', credits: 95 }
  ],
  // Mission 2 — The Maw (starts at 27,28,29,19; blocked 14,18,26,33)
  [
    { cell: 35, kind: 'wreck', name: 'Breach lander', rewardText: '+65 credits · Recharges powers', credits: 65 },
    { cell: 12, kind: 'salvage', name: 'Obsidian forge', rewardText: '+85 credits', credits: 85 },
    { cell: 23, kind: 'fissure', name: 'Hellfire rift', rewardText: 'Scorches passing demons', credits: 0 },
    { cell: 41, kind: 'wreck', name: 'Command wreck', rewardText: '+80 credits · Recharges powers', credits: 80 }
  ]
];

export function missionLandmarks(mission: number): Landmark[] {
  const list = layouts[mission] ?? layouts[0];
  return list.map(spec => ({
    ...spec,
    reclaimed: false,
    reclaimedAt: -10
  }));
}
