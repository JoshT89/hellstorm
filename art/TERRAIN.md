# Terrain for player-built roads

The built-in image generation tool created these three backgrounds at the battlefield's native resolution of 1672 × 941 pixels. Each image keeps the ground clear so the game can draw roads, turrets and landmarks at runtime.

| Mission | Original PNG | WebP used in play |
| --- | --- | --- |
| Redfall Pass | [canyon-open.png](canyon-open.png) | [canyon-open.webp](../public/canyon-open.webp) |
| Zero Station | [relay-open.png](relay-open.png) | [relay-open.webp](../public/relay-open.webp) |
| The Maw | [rift-open.png](rift-open.png) | [rift-open.webp](../public/rift-open.webp) |

## Prompts

Each request combined the common text with one mission description on the next line.

### Common text

```text
Use case: stylized-concept. A full bleed 16:9 widescreen, top-down hand-illustrated videogame background. This is the EMPTY ground layer of a premium sci-fi tower defense game. Zero game objects yet. Bird's eye orthographic view looking straight down, no sky, no horizon, no perspective. Crisp bold ink contours with thick-to-thin variation, brilliant gouache color blocking, angular shadows, sharp graphic comic-book cel shading, AAA commercial quality. 
The most important compositional rule: leave the middle 90% of the frame a broad, continuous and almost empty rectangular terrain plane, uniform across the whole width and height. Beautiful ground with subtle widely scattered fine detail and gentle painted tonal variations. A few small marks for scale. No significant landmarks or clutter in this vast negative space. All the detail hugs the extreme edges in narrow strips. Confine any dramatic silhouettes and objects strictly to the top 10 percent and bottom 10 percent of the image, as if they are cropped by frame. They must be small scale and mostly cut off by the top and bottom of the canvas. Clear on left and right edges so units can enter and exit. No frame or vignetting.
Replace nothing on the surface with game elements: NO ROADS, paths, trails, tracks, stairs, pads, gates, bunkers, towers, buildings, emblems, circles, arena markings, arrows, grids, lines across the field, interface, text, symbols, characters, players, creatures, numbers, logos or watermark.
```

### Redfall Pass

Redfall Pass on Mars, year 2089. The field is matte burnt sienna and muted deep red Martian regolith in amber sunlight, rich midtones. Fine dry hairline cracks, a scattering of tiny chips of rock casting crisp minute shadows, delicate grit, faint dusty apricot brushstrokes. Hot graphic highlights against deep plum-black shadows. JUST along the very top and bottom edges, a few tightly cropped details: layers of jagged chunky rust-red canyon cliff edges, a broken titanium pipe, a sliver of crashed spaceship engine, a coil of power cable, a pair of tiny industrial supply crates, with a tiny glimpse of bright lava shining in a crevice in a corner. Beautiful punchy industrial and geological storytelling at the edges, with almost the whole picture devoted to calm, level, open Mars desert.

### Zero Station

Zero Station at the Martian polar cap, year 2089. The field is one broad empty expanse of matte dark slate blue titanium plating, nuanced steel textures at a very fine scale. Faint scratches, tiny recessed bolts, just a few very thin and low-contrast irregular staggered seams between large brushed gunmetal plates, frost flecks, fine dusting of ice. Medium-dark bluish ground. JUST along the very top and bottom edges, a few tightly cropped details: angular glacial turquoise ice cliffs and snowdrifts, broken metal pipes, one tiny orange container, coils of cable, chunky futuristic industrial machinery with bright cyan cooling tubes and small illuminated red hazard lights, indigo shadow. Beautiful punchy industrial and glacial storytelling at the edges, with almost the whole picture devoted to calm, level, open steel ground.

### The Maw

The Maw, an infernal volcanic plateau beneath a dark red sun. The field is continuous medium dark smoky burgundy and rich muted plum-purple basalt ground, low contrast. Tiny scattered rocky flecks, a few thin delicate angular cracks, subtly mottled volcanic dust, subdued reflected amber light. JUST along the very top and bottom edges, a few tightly cropped details: chipped black obsidian cliff edges underlit with fiery orange, blazing lava shining through the jagged rocky crevices, the partly buried fossil ribs of an ancient beast, a cropped bleached horned skull and a loop of heavy iron chain. Deep purple-black shadows and crisp tangerine flickers. Beautiful punchy infernal storytelling at the edges, with almost the whole picture devoted to the calm, level, open basalt ground.

## WebP export

Run this JavaScript with Node from the project root to regenerate all three WebP files from the original PNGs.

```js
const sharp = require("sharp");
(async () => {
  for (const arena of ["canyon", "relay", "rift"]) {
    const src = "art/" + arena + "-open.png";
    const out = "public/" + arena + "-open.webp";
    await sharp(src).webp({quality:92}).toFile(out);
    const {width,height} = await sharp(out).metadata();
    console.log(out,width,height);
  }
})();
```

## Bunker and terrain obstacles

The built-in image generation tool created the [transparent source sheet](scenery.png). The [packed sheet](../public/scenery.webp) has four 384 × 384 cells. The first row holds the bunker and Redfall Pass boulders. The second row holds the Zero Station ice and The Maw obsidian.

### Scenery prompt

```text
Use case: stylized-concept. Asset type: original top-down sci-fi tower defense videogame sprite sheet, SQUARE, real TRANSPARENT PNG. A precisely aligned TWO BY TWO grid of FOUR separate complete objects, each one centered in its own square quadrant with ~10 percent transparent padding on all four sides. No visible grid or borders, no overlap, no background. Each is its own cutout with a complete silhouette. All four objects viewed from the same elevated 3/4 camera angle mostly from above in orthographic projection, hand-illustrated premium comic-book videogame art with thick ink-black outer contours, fine internal black ink linework, rich three-step cel shading, vivid color contrast and sharp angular specular highlights. Powerful, chunky, carefully designed shapes readable at small sizes. Hard light from upper left.
TOP LEFT: one compact armored sci-fi human bunker with a bold near-square octagonal footprint, layered off-white metal roof plates with gunmetal grey armored trim, heavy dark armored corner buttresses, bright icy CYAN strips of power lighting and exactly one conspicuous rectangular reinforced entrance shutter on the LEFT-facing side. The shutter faces left towards the left edge of the canvas. A small yellow-black hazard striped threshold. Show entire building, left-side door and top roof. No plinth, no road, no guns. 
TOP RIGHT: one dramatic compact pile of chunky irregular rugged dark red-orange Martian canyon boulders. Three large blocky stones of mixed heights clustered together with a few small pieces of reddish rubble at their base, deep burgundy shadows and hard orange highlights.
BOTTOM LEFT: one compact outcropping of jagged glacier-blue ice. Large clustered angular faceted blue ice crystals rising from a few chunks of dark blue ice at the base. Sapphire blue shadows, electric cyan and sharp white highlights.
BOTTOM RIGHT: one chunky formation of jagged midnight purple-black volcanic obsidian rock with blazing fiery orange and yellow lava fissures and two sharp curved dark horns of rock protruding upwards. This is an inanimate rock outcrop with no face.
Everything floats in empty transparent space. No floors, no external glow, no cast shadows outside each object's base, NO labels, text, numbers, letters, branding, graphics, UI, icons, arrows, logos or watermarks, black backgrounds, checkerboard patterns, white outlines, no cropped parts.
```

### Packing the four sprites

Run this JavaScript with Node from the project root.

```js
const sharp = require('sharp');
(async () => {
  const crops = [[54,41,528,519], [633,45,568,526], [41,629,545,588], [641,626,567,589]];
  const layers = [];
  for (const [i, [left,top,width,height]] of crops.entries()) {
    const input = await sharp('art/scenery.png')
      .extract({left,top,width,height})
      .resize(380,380,{fit:'contain',background:'#0000'}).png().toBuffer();
    layers.push({input,left:i%2*384+2,top:Math.floor(i/2)*384+2});
  }
  await sharp({create:{width:768,height:768,channels:4,background:'#0000'}})
    .composite(layers).webp({quality:94}).toFile('public/scenery.webp');
})();
```
