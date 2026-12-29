<img src="logo.gif" alt="Creppers" width="560">

# Branding

The icon, logo, banner, diagrams, section headers and badges for Creppers. They are all drawn in code, from the HTML
pages in [`src/`](src), and rendered to GIF and PNG with Chromium, so they stay crisp and can be re-rendered when
something changes.

## Assets

| File | Size | Used for |
| --- | --- | --- |
| [`icon.gif`](icon.gif) | 512 × 512 | Project avatar on CurseForge |
| [`logo.gif`](logo.gif) | 990 × 300 | Icon and wordmark, transparent background |
| [`banner.gif`](banner.gif) | 1600 × 512 | Hero banner at the top of the README and the CurseForge page |
| [`smile.gif`](smile.gif) | 1600 × 416 | Before and after |
| [`names.gif`](names.gif) | 1600 × 400 | Everything that gets a new name |
| [`footer.gif`](footer.gif) | 1600 × 208 | Closing banner |
| [`headers/`](headers) | 1600 × 160 | Section headers |
| [`badges/`](badges) | 80 px high | Download, version, requirement and license badges. Show them at `height="40"` |
| [`../pack/pack.png`](../pack/pack.png) | 256 × 256 | The icon in Minecraft's list of resource packs |

The full-width images share the same width, so they line up when shown at 100%. The badges are rendered at twice their
display size so they stay sharp on high-density screens.

Every GIF has a PNG of the same name next to it: its first frame, for places that don't show GIFs.

## Where they're used

- [`README.md`](../README.md) uses relative paths.
- [`curseforge.html`](../curseforge.html) (pasted into CurseForge's description editor in source mode) loads the images
  from `https://raw.githubusercontent.com/ISenseHostility/creppers/HEAD/branding/…` (`HEAD` is the repository's default
  branch), so they only show up once this folder is on the default branch of a public repository.

## Rendering

```bash
cd branding
npm install
npx playwright install chromium
npm run render              # everything
npm run render -- headers/  # only outputs whose path contains "headers/"
npm run render -- .gif      # only what moves
npm run render -- sprites   # a preview sheet of every sprite, in build/
```

[`render.js`](render.js) lists every output: to add a section header, add a line to its `headers` list and run the
render again. Every Crepper is drawn from the pack's own texture in `pack/`, folded into the shape of Minecraft's
creeper model, and so is the spawn egg, so they all follow along when a texture changes.

| Source | What it draws |
| --- | --- |
| [`src/lib/pixel.js`](src/lib/pixel.js) | Palette, the Crepper, sprites, and helpers for scenery and movement. The 32 × 32 icon is `PX.icon()` |
| [`src/lib/base.css`](src/lib/base.css) | Fonts, the wordmark styles and chips |
| [`src/icon.html`](src/icon.html) | The icon, `?scale=` sets the size |
| [`src/logo.html`](src/logo.html) | Icon and wordmark |
| [`src/banner.html`](src/banner.html) | The hero banner (a 200 × 64 pixel scene at 8×) |
| [`src/smile.html`](src/smile.html) | Before and after |
| [`src/names.html`](src/names.html) | The new names |
| [`src/header.html`](src/header.html) | Section headers |
| [`src/badge.html`](src/badge.html) | Badges |
| [`src/footer.html`](src/footer.html) | The closing banner |
| [`src/sprites.html`](src/sprites.html) | The sprite preview sheet |

## Movement

A page that moves hands its drawing to `show` in [`pixel.js`](src/lib/pixel.js), which draws one frame at a time.
`clock` holds the current frame, and everything that moves reads it, mostly through `sway`, `loop` and `during`. A frame
takes 80 ms.

- The first frame has to be the picture at rest, because it's also the PNG.
- Use a multiple of 24 frames, so that everything is back in its place at the end of the loop.
- To add movement to a page, list it with `moving` in [`render.js`](render.js).
- When something flashes, keep it small and slower than three times a second.

## Fonts

The fonts in [`src/fonts/`](src/fonts) are licensed under the [SIL Open Font License](src/fonts/OFL.txt).
