# Hellfront — Mars 2089

A single-player tower defence game made with Next.js, TypeScript, Canvas 2D and Web Audio. The campaign spans Redfall Pass, Zero Station and The Maw. Endless mode lets you try any of the three arenas immediately.

## Play locally

Use Node.js 22 and npm. For a fresh checkout run `npm ci`. Run `npm run dev -- --hostname localhost --port 3089` in this folder and open [the game](http://localhost:3089). For a production build use `npm run build` followed by `npm start -- --hostname localhost --port 3089`.

There are no payments, accounts, adverts, remote game services or purchasable upgrades. All art and fonts load locally. Stars, difficulty, settings and best endless waves are saved in this browser for this address. Active battles are held in memory and end when you leave or refresh.

## Field guide

- Open the Codex to watch all 12 weapons fire and see each demon in motion. Select Replay to hear the sound again. The previews follow the sound and gore settings.
- Select Campaign, choose your difficulty, then Deploy. The next mission opens when the bunker survives the last wave.
- **Build your route** starts with two road tiles. Tap waypoints or drag to draw a lane, then tap the blue bunker ring. Gold pairs add optional bends. Tap an earlier road tile to trim the path, or use Undo. Confirm the route to start building.
- Build a front tower beside the road. Hellfire, Longshot and Barrage belong on the gold mounts behind a front tower. These links run up, down, left or right. Green shows which stretches of road a tower can target. Hellfire cannot target inside its red ring. Try Frostbite at the inside of a bend with a mortar one tile behind.
- Each wave adds two road tiles until you reach 24. Edit route between waves to spend them. Editing pauses automatic waves. Keep existing guns connected or cancel to return to the last valid layout. To move a formation, sell its rear weapons first. Before wave one custom mode refunds the entire cost. Later sales return 80%.
- **Classic** retains the original roads, tower pads and weapon ranges. Both modes count towards the same campaign unlocks. Endless mode keeps a separate best wave for each ruleset.
- Pick a + pad and a defence in either order. Credits come from kills and clearing waves.
- Select an installed tower to see its range, change its target priority, sell for 80% or specialise it. Heavy increases damage. Rapid improves fire rate and reach. Both paths can then overclock.
- Open the wave preview for a list of incoming demons and counterplay. Activate Orbital Strike, then choose a location. Overdrive affects the whole map. Abilities recharge during combat.
- After wave three, take a free field upgrade for the rest of the run. Auto waves wait for this choice. A boss crossing the gate ends the run immediately.
- Finish with all 20 bunker points for three stars, 12 or more for two, or at least one for one. Endless mode tracks fully cleared waves.
- Switch off cartoon gore, screen shake, effects or music individually in Settings. Pause also contains How to play.

| Key | Action |
| --- | --- |
| Space | Start wave or pause combat |
| Esc | Cancel, pause or return |
| F | Cycle 1×, 2× and 3× |
| Z or Backspace | Undo the latest road edit |
| Q | Target Orbital Strike |
| E | Overdrive |
| 1–9 | Select one of the first nine defences |

## Design research

English-language Steam review snapshots checked before development on 16 December 2026. Ratings change over time. These titles informed the mechanics. All characters, maps, story and assets are original to this project.

| Reference | Positive | Ideas adapted |
| --- | --- | --- |
| [Bloons TD 6](https://store.steampowered.com/app/960090/Bloons_TD_6/) | 97% | Branching upgrades and timed abilities |
| [Kingdom Rush](https://store.steampowered.com/app/246420/Kingdom_Rush___Tower_Defense/) | 96% | Distinct enemy traits, illustrated field guide and emergency powers |
| [Thronefall](https://store.steampowered.com/app/2239150/Thronefall/) | 95% | Unhurried planning between short periods of combat |

## Development

- `game/data.ts` contains tower stats, the bestiary, hand-traced map paths, build positions and wave compositions.
- `game/planning.ts`, `game/route.ts` and `game/supply.ts` handle custom routes and tower connections. `game/field.ts` draws roads, placement guides and coverage over the [open terrain](art/TERRAIN.md).
- `game/sim.ts` runs combat in fixed 1/60 second ticks. `game/paint.ts` draws the world. `game/audio.ts` synthesises effects and mixes the two synchronised layers of *Pit Signal*, an original instrumental drum and bass score at 180 BPM. The finished MP3s are in `public/`. To render them again, run `python tools/score.py` with NumPy, SciPy and SoundFile installed.
- `app/` contains the menu, Codex, game interface and responsive layouts. `game/stage.ts` connects combat to the projectile renderer, demon animations, gore and positional audio. `node tools/sfx.mjs` rebuilds the combat sounds and cue sheet. The [effects art](art/EFFECTS.md) includes the source sheets and packing instructions.
- [Art prompts and asset pipeline](art/PROMPTS.md) cover the original illustrations and game-ready files. Local fonts come from Fontsource. Interface icons come from Lucide.
- `npm test` checks campaign clears, the roster, purchases, abilities, defeat and endless generation. It also renders real combat frames with a development-only canvas renderer to check projectiles, turret visibility and gore. `npm run check` checks types. Run `npx tsx tools/balance.ts` for sample build orders with each wave summarised as bunker points / installed towers / remaining credits.
