// Reclaimable Martian landmarks shrouded under the Frontier fog of war.
// Extending the road rolls back the fog and brings these sites into your network.

export type LandmarkKind = 'fissure' | 'salvage' | 'wreck' | 'conduit';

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
  ],
  // Mission 3 — Olympus Sanctum (starts at 6,7,8,9; blocked 13,24,36,42)
  [
    { cell: 12, kind: 'salvage', name: 'Solar relay', rewardText: '+80 credits', credits: 80 },
    { cell: 33, kind: 'wreck', name: 'Seraph wreck', rewardText: '+70 credits · Recharges powers', credits: 70 },
    { cell: 21, kind: 'fissure', name: 'Sun-glass fissure', rewardText: 'Scorches passing demons', credits: 0 },
    { cell: 45, kind: 'salvage', name: 'Relic vault', rewardText: '+100 credits', credits: 100 }
  ]
];

const purgeLayouts: readonly Spec[][] = [
  // Mission 0 — Redfall Purge (14x8; light at 43)
  [
    { cell: 49, kind: 'conduit', name: 'Solar conduit', rewardText: '+2 road tiles · +60 credits', credits: 60 },
    { cell: 20, kind: 'salvage', name: 'Drill depot', rewardText: '+85 credits', credits: 85 },
    { cell: 88, kind: 'wreck', name: 'Valkyrie pod', rewardText: '+75 credits · Powers ready', credits: 75 },
    { cell: 74, kind: 'fissure', name: 'Caldera vent', rewardText: 'Scorches passing demons', credits: 0 },
    { cell: 16, kind: 'conduit', name: 'Sanctum relay', rewardText: '+2 road tiles · +60 credits', credits: 60 }
  ],
  // Mission 1 — Zero Station Purge (14x8; light at 15)
  [
    { cell: 63, kind: 'conduit', name: 'Cryo conduit', rewardText: '+2 road tiles · +60 credits', credits: 60 },
    { cell: 33, kind: 'wreck', name: 'Polar craft', rewardText: '+75 credits · Powers ready', credits: 75 },
    { cell: 72, kind: 'salvage', name: 'Ice vault', rewardText: '+85 credits', credits: 85 },
    { cell: 58, kind: 'fissure', name: 'Steam rift', rewardText: 'Scorches passing demons', credits: 0 },
    { cell: 29, kind: 'conduit', name: 'Beacon node', rewardText: '+2 road tiles · +60 credits', credits: 60 }
  ],
  // Mission 2 — The Maw Purge (14x8; light at 85)
  [
    { cell: 65, kind: 'conduit', name: 'Bone conduit', rewardText: '+2 road tiles · +60 credits', credits: 60 },
    { cell: 92, kind: 'salvage', name: 'Ash cache', rewardText: '+90 credits', credits: 90 },
    { cell: 19, kind: 'wreck', name: 'Drop cruiser', rewardText: '+80 credits · Powers ready', credits: 80 },
    { cell: 44, kind: 'fissure', name: 'Hellfire scar', rewardText: 'Scorches passing demons', credits: 0 },
    { cell: 71, kind: 'conduit', name: 'Aegis relay', rewardText: '+2 road tiles · +60 credits', credits: 60 }
  ],
  // Mission 3 — Olympus Sanctum Purge (14x8; light at 29)
  [
    { cell: 48, kind: 'conduit', name: 'Sun conduit', rewardText: '+2 road tiles · +60 credits', credits: 60 },
    { cell: 34, kind: 'salvage', name: 'Gold reliquary', rewardText: '+95 credits', credits: 95 },
    { cell: 90, kind: 'wreck', name: 'Seraph hulk', rewardText: '+80 credits · Powers ready', credits: 80 },
    { cell: 78, kind: 'fissure', name: 'Solar fault', rewardText: 'Scorches passing demons', credits: 0 },
    { cell: 18, kind: 'conduit', name: 'Helios pylon', rewardText: '+2 road tiles · +60 credits', credits: 60 }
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

export function purgeLandmarks(mission: number): Landmark[] {
  const list = purgeLayouts[mission] ?? purgeLayouts[0];
  return list.map(spec => ({
    ...spec,
    reclaimed: false,
    reclaimedAt: -10
  }));
}
