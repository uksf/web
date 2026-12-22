# Render setup

Install with `bun install` and `bunx playwright install chromium`. Run `bun run build` and `bun run test`. The test runner starts and stops its own Vite server on 127.0.0.1:4319; it refuses to reuse an existing server. To run two checkouts at once, give each its own port with `BOARD_PORT=<port>`. Playwright is pinned to 1.58.2, which pins its bundled Chromium revision. Tests use at most two workers. Chromium launches with `--disable-gpu --disable-threaded-scrolling --disable-partial-raster --num-raster-threads=1 --disable-lcd-text`. With the default raster setup, a 1px border that ends at a half pixel on the viewport edge (Home-6, Home-13) anti-aliased differently in about one run in three, including on the immutable originals. With these flags, the full Home gates passed three runs in a row. Chromium chooses LCD sub-pixel or greyscale text antialiasing per compositing layer, and real inputs change the layers, so Mobile-117 differed from its original by 1,036 pixels of coloured text fringe; `--disable-lcd-text` makes both sides use greyscale text.

Each board is rendered in two fresh contexts at its declared preview dimensions. The context uses device scale 1, locale en-GB, timezone Europe/London, a fixed 2026-11-04 clock, and reduced motion. An initialisation script seeds `Math.random`. CSS animations and transitions are disabled and scrollbars are hidden. Google Fonts stylesheet requests are fulfilled with `public/fonts/fonts.css` pointing at the committed local font files, and requests to fonts.gstatic.com are blocked. Loaded font faces are checked before capture. Home's sand script draws the provided particle positions once in reduced-motion mode and does not start its animation loop; its noise is a static SVG filter. No masks or pixel tolerances are used.

The independently runnable generator fidelity gate compares live pages with regenerated boards using complete element correspondence, computed styles and pixels. The design fidelity gate separately compares regenerated boards with immutable originals corrected in memory for their named picks, checking element correspondence, computed styles, geometry and pixels. Three explicit original-to-live tag correspondences preserve the two notification links and applicant profile link; all other tag differences fail. Failures and screenshots are written to `design/reports/<section>.html`; Home-1920 has no approved original and needs owner review. Custom properties and pseudo-element styles are not compared. The test does not check accessibility, interaction, or widths outside the boards.

## Adding a section

Add a section to `test/manifest.ts` with each board's id, original filename, regenerated filename, live route, preview dimensions, role, fixture identifier, root selector, explicit tag correspondences and named pick IDs. Set `original` to null only for a new board awaiting owner review; it still runs the generator gate. Declare only the root classes that are intentionally different between the original and generated wrapper. Add each approved pick's in-memory correction to `test/picks.ts`; unregistered IDs fail. Do not edit originals.

Implement a section generator in `tools/boards/` that renders the fixture and writes its board, then register it in `tools/boards/generate.ts`. Run `bun tools/boards/generate.ts <section>` from `next/`. Add fixtures to the live route and generator so both use the same declared fixture. Run `bunx playwright test test/fidelity.spec.ts test/raster.spec.ts --workers=1` twice. The gates iterate every registered section and write one report per section; the raster test repeats every approved original before and after its picks.

## Route sweep

`test/app/sweep.spec.ts` opens every registered route and redirect at 1440x900, 1366x768 and 375x812. On each it checks that the page's own text is shown outside the navigation (a user can scroll to it and nothing clips or covers it), that the address is right, that text controls and rows are at least 24px high, that buttons and inputs do not clip their text or icons, that every request succeeds and every image, stylesheet, font and script gets its own content, and that the console has no errors. Pass a failure that a page is meant to cause to `watchPage` in `test/app/sweep-watch.ts` as its URL and reason. `scroll.spec.ts` checks that content can be scrolled into view and `controls.spec.ts` checks horizontal overflow, so the sweep does neither.

A new route needs a marker in `test/app/sweep-routes.ts`: text from the route's fixture data that appears in the page body at all three sizes. A heading that stays when the data fails to load is not a marker; use fixed text only for a page that loads no data. Without one the sweep fails and names the route.

`test/app/sweep-known.json` lists the findings that exist today. The sweep fails on a new finding, a changed one, and one that is gone. After a deliberate change, record the list again from `next/`. A recording run checks nothing, so it reports each route as skipped:

```
SWEEP_RECORD=<empty folder> bunx playwright test test/app/sweep.spec.ts --workers=2
bun test/app/sweep-record.ts <folder> test/app/sweep-known.json
```
