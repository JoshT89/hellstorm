import {isAir} from './data';
import type {Sound, Unit} from './sim';

export type ReactionVfx = 'thermal' | 'shield' | 'cauterize' | 'purify' | 'aegis' | 'shatter';
export type Reaction = {
  mult: number;
  heal?: number;
  callout?: { text: string; color: string; stroke: string };
  apply?: (e: Unit) => void;
  shatterAegis?: boolean;
  vfx?: ReactionVfx;
  sfx?: Sound;
};

const FIRE = new Set([2, 4, 16]);       // Hellfire, Scorcher, Magma Vat
const SOLAR = 14;                        // Sunlance
const ICE = new Set([1, 17]);            // Frostbite, Prism Disc
const ENERGY = new Set([3, 7, 11, 14]);  // Arc coil, Redline, Gemini, Sunlance
const KINETIC = new Set([0, 5, 10, 13, 15]); // Shredder, Longshot, Ripper, Breach Hammer, Harpoon
const KNOCKBACK = new Set([9, 15]);      // Rift well, Harpoon

export function evaluateReaction(e: Unit, towerKind: number): Reaction {
  const k = e.kind;

  // 12 — Broodmother: fire & solar cauterize her egg sacs, preventing Mawling bursts on death.
  if (k === 12) {
    if (FIRE.has(towerKind) || towerKind === SOLAR) {
      return {
        mult: 1.6,
        vfx: 'cauterize',
        sfx: 'sear',
        callout: { text: 'CAUTERIZE!', color: '#ffae42', stroke: '#3a0e04' }
      };
    }
    return { mult: 1 };
  }

  // 13 — Dread Shrieker: airborne horror vulnerable to arcs, hunter drones & shattered ice.
  if (k === 13) {
    if (towerKind === 3 || towerKind === 19) {
      return {
        mult: 1.5,
        callout: { text: towerKind === 3 ? 'ZAPPED!' : 'INTERCEPT!', color: '#e6b8ff', stroke: '#1d0a34' }
      };
    }
    if (towerKind === 17 && e.slow > 0) {
      return {
        mult: 1.4,
        vfx: 'shatter',
        sfx: 'shatter',
        callout: { text: 'SHATTER!', color: '#9ef6ff', stroke: '#0b243c' }
      };
    }
    return { mult: 1 };
  }

  // 14 — Brimstone Hulk: absorbs fire/lava, shatters violently from Thermal Shock (Ice/Cryo).
  if (k === 14) {
    if (FIRE.has(towerKind)) {
      return {
        mult: 0.35,
        apply: u => { u.surge = 1.2; },
        callout: { text: 'FIRE RESIST!', color: '#ff8a48', stroke: '#320b04' }
      };
    }
    if (ICE.has(towerKind)) {
      return {
        mult: 2.2,
        vfx: 'thermal',
        sfx: 'shatter',
        apply: u => {
          u.acid = Math.max(u.acid, 4);
          u.brittle = Math.max(u.brittle ?? 0, 3);
        },
        callout: { text: 'THERMAL SHOCK!', color: '#8ef8ff', stroke: '#062642' }
      };
    }
    if (towerKind === 5 || towerKind === 15) {
      return { mult: 1.35 };
    }
    return { mult: 1 };
  }

  // 15 — Void Leech: Null Shield siphons beams/arcs; kinetic rounds & acid shatter it.
  if (k === 15 && (e.shield ?? 0) > 0) {
    if (ENERGY.has(towerKind)) {
      return {
        mult: 0.45,
        heal: 18,
        callout: { text: 'NULL SHIELD!', color: '#e59eff', stroke: '#220836' }
      };
    }
    if (KINETIC.has(towerKind)) {
      return {
        mult: 1.65,
        vfx: 'shield',
        sfx: 'shatter',
        apply: u => {
          u.shield = 0;
          u.shieldDown = 3.5;
        },
        callout: { text: 'SHIELD BROKEN!', color: '#ffd86b', stroke: '#2f1404' }
      };
    }
    if (towerKind === 6) {
      return {
        mult: 1.25,
        vfx: 'shield',
        sfx: 'shatter',
        apply: u => {
          u.shield = 0;
          u.shieldDown = 4;
        },
        callout: { text: 'CORRODED!', color: '#cbff4a', stroke: '#1d2d04' }
      };
    }
    return { mult: 1 };
  }

  // 16 — Plague Butcher: regenerates unless purified by Acid/Solar; staggered by knockback.
  if (k === 16) {
    if (towerKind === 6 || towerKind === SOLAR) {
      return {
        mult: 1.55,
        vfx: 'purify',
        sfx: 'sear',
        apply: u => { u.antiHeal = Math.max(u.antiHeal ?? 0, 4); },
        callout: { text: 'PURIFIED!', color: '#d8ff66', stroke: '#1e2c04' }
      };
    }
    if (KNOCKBACK.has(towerKind)) {
      return {
        mult: 1.1,
        apply: u => { u.stagger = Math.max(u.stagger ?? 0, 1.2); },
        callout: { text: 'STAGGER!', color: '#ffca78', stroke: '#341604' }
      };
    }
    if (towerKind === 0 && e.acid <= 0) {
      return { mult: 0.65 };
    }
    return { mult: 1 };
  }

  // 17 — Goremaw the Flayer (BOSS): Fire/Acid/Solar sear the maw to block devour healing.
  if (k === 17) {
    if (towerKind === 4 || towerKind === 6 || towerKind === SOLAR) {
      return {
        mult: 1.45,
        vfx: 'purify',
        sfx: 'sear',
        apply: u => { u.antiHeal = Math.max(u.antiHeal ?? 0, 4); },
        callout: { text: 'MAW SEARED!', color: '#ffaa44', stroke: '#3c070a' }
      };
    }
    if (towerKind === 10 || towerKind === 15) {
      return { mult: 1.35 };
    }
    return { mult: 1 };
  }

  // 18 — Vexis the Fleshweaver (BOSS): adaptive carapace flips weaknesses when molting at 50% HP.
  if (k === 18) {
    if (!e.molted) {
      if (towerKind === 4 || towerKind === 6 || towerKind === SOLAR || towerKind === 16) {
        return {
          mult: 1.5,
          callout: { text: 'SHELL MELT!', color: '#caff48', stroke: '#1c2b04' }
        };
      }
      if (towerKind === 0 || towerKind === 2 || towerKind === 8) {
        return { mult: 0.65 };
      }
    } else {
      if (ICE.has(towerKind) || towerKind === 3 || towerKind === 5 || towerKind === 11) {
        return {
          mult: 1.55,
          callout: { text: 'RAW FLESH!', color: '#8ef6ff', stroke: '#0c2440' }
        };
      }
      if (towerKind === 4 || towerKind === 6 || towerKind === 16) {
        return { mult: 0.65 };
      }
    }
    return { mult: 1 };
  }

  // 19 — Azrael the Sun-Eater (BOSS): Dark Solar Aegis blocks heavy shells until shattered by beams/arcs/Sunlance.
  if (k === 19 && (e.aegis ?? 0) > 0) {
    if (towerKind === 2 || towerKind === 5 || towerKind === 8) {
      return {
        mult: 0.4,
        callout: { text: 'AEGIS BLOCK!', color: '#ffd866', stroke: '#2a1204' }
      };
    }
    if (ENERGY.has(towerKind)) {
      return {
        mult: 1.25,
        vfx: 'aegis',
        sfx: 'shatter',
        shatterAegis: true,
        apply: u => {
          u.aegis = 0;
          u.stagger = Math.max(u.stagger ?? 0, 1.5);
          u.brittle = Math.max(u.brittle ?? 0, 4);
        },
        callout: { text: 'AEGIS SHATTER!', color: '#fff28a', stroke: '#3c0810' }
      };
    }
    return { mult: 1 };
  }

  // Subtle bonus callout when anti-air hits existing Nightwings.
  if (isAir(k) && towerKind === 12) {
    return { mult: 1 };
  }

  return { mult: 1 };
}
