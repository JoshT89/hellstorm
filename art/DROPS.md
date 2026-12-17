# Frontier supply drops

The built-in image generation tool created three transparent PNGs. The game uses six smaller WebP sprites with alpha preserved. All six export at quality 92.

| Source | In-game sprite | Size |
| --- | --- | --- |
| [Tech sheet](drop-tech.png), top left | [Spike mine](../public/d0.webp) | 400 × 400 |
| [Tech sheet](drop-tech.png), top right | [Armour-piercing ammunition](../public/d1.webp) | 400 × 400 |
| [Tech sheet](drop-tech.png), bottom left | [Power core](../public/d2.webp) | 400 × 400 |
| [Tech sheet](drop-tech.png), bottom right | [Bunker repair kit](../public/d3.webp) | 400 × 400 |
| [Dropship](dropship.png) | [Dropship](../public/dropship.webp) | 768 × 512 |
| [Supply crate](dropbox.png) | [Supply crate](../public/dropbox.webp) | 400 × 400 |

The ship faces right. Its four exhaust ports lie at 7.9% of the width from the left, at heights of 13.5%, 23%, 76.8% and 86.5% from the top. The game adds exhaust in motion.

## Generation prompts

### Technology atlas

```text
Use case: stylized-concept. Asset: square 1:1 game sprite atlas with a genuine transparent background. A clean exact grid, TWO equal columns by TWO equal rows, FOUR separate technology loot item illustrations, each perfectly centred horizontally and vertically within its own invisible quadrant. Generous 10% clear margin around each sprite. All four sprites are complete with no cropping, no overlapping, same visual size. No background rectangle or card, no grid lines, no text, no lettering, no labels or logos, no pedestals, no ground, no exterior shadows, no glow outside the objects.
Art direction: premium hand-inked comic-book sci-fi tower defence game on Mars, 2089. A polished matched quartet of four original full-colour cartoon item icons, seen from three quarter front angle slightly from above, exaggerated chunky compact silhouettes with very high readability at small size. Thick crisp near-black ink outlines, graphic angular cel shading with powerful shadows, juicy bright saturated painted armour, white rim highlights, slightly chipped metal, tiny scratch details. Each item has a strongly distinct dominant colour. No UI.
UPPER LEFT: orange deployable road mine trap. An oversized silver steel spike in the middle surrounded by six short, silver, wicked conical steel spikes erupting upwards from a low flat dark octagonal landmine with separated chunky bright orange steel armour panels, yellow-black danger stripes and a single red glowing slit.
UPPER RIGHT: TWO enormous gold brass sci-fi armour-piercing ammunition cartridges side by side in a black steel belt clip, tilted to upper right. Shiny oversized metallic red pointed tips and brilliant golden gleaming brass shell casings with copper highlights.
LOWER LEFT: electric blue overdrive power core. A short chunky exposed cylindrical cyan glass battery reactor vertical with a huge white glowing lightning bolt inside it, thick dark steel segmented caps at top and bottom, bright blue enamel, radiant cyan internal lights and crackling energy inside.
LOWER RIGHT: vivid green bunker repair kit suitcase. Chunky battered lime green field tool case with a thick carry handle on top, steel clamps, rugged dark steel detailing, large bright white diagonal spanner symbol boldly painted across its front and glowing green indicator lights.
```

### Dropship

```text
Use case: stylized-concept. Asset: single wide 3:2 landscape transparent game sprite. One original airborne human military cargo dropship flying exactly to the RIGHT. True transparent background. Full-body isolated spacecraft viewed orthographically from directly overhead, top down view looking straight down at the roof of the ship. The entire ship is mirror symmetrical above and below its horizontal long axis. Zero perspective, no bank, no tilt. The blunt angular nose with vivid cyan blue canopy windshield points horizontally RIGHT at three o'clock. TWO big thick cylindrical jet engines are mounted on short stubby wings, with twin exhaust nozzles on the far LEFT edge facing left, one on either side of the fuselage. Engines have a tiny glowing blue inner lip, with NO external flames, no contrails, rocket fire or smoke. Short rugged central fuselage, reinforced industrial freight bay, strong boxy silhouette. Big chunky, scuffed bright safety orange painted armour panels, graphite steel mechanical parts, white racing stripes and a few black and yellow warning stripes. 
Style: gorgeous premium hand-inked comic sci-fi tower defence game sprite for a Mars colony in the year 2089, exaggerated proportions and crisp bold near-black outlines, rich graphic angular cel shading, juicy saturated colours, powerful shadows, bright edge highlights, little flecks of distressed paint. Strong clear readability when small. Original industrial cartoon illustration. Whole spacecraft centred with a clear margin on all sides, no parts clipped, fills the frame as much as possible. NO text or numbers, no UI, no logo, no background, no ground, no cast shadow, no extra ships or objects.
```

### Supply crate

```text
Use case: stylized-concept. Asset: square 1:1 transparent game sprite for an original comic-book sci-fi tower defence videogame set on a Mars colony in the year 2089. One single closed chunky, cube-shaped futuristic military supply drop crate. Viewed 3/4 from slightly above showing the top and front and a little right side. Heavy golden yellow steel armour plates, dark charcoal graphite metal reinforced corner bumpers, enormous latches, a bold pair of bright illuminated tangerine-orange downward-pointing chevrons on a near-black centre panel on the front. Tiny black and amber diagonal caution stripes. Warm light glows from within the seams. Silhouette almost square with legible emblem on the front. Thick crisp near-black cartoon ink outlines, polished graphic angular cel shading, juicy saturated colours, powerful shadows, bright rim highlights, a little chipped paint. Premium professional game illustration, extremely clear at small size, chunky and very tactile. Full body item centred and completely in frame with 8 percent margin on all sides. Genuine transparent background. No letters, no text, no logos, no labels, no UI, no ground, no shadow outside object, no exterior glow, no parachute or other objects.
```
