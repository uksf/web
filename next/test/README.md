# Render setup

Install with `bun install` and `bunx playwright install chromium`. Run `bun run build` and `bun run test`. See [Board server](#board-server) for the server that the tests use. Playwright is pinned to 1.58.2, which pins its bundled Chromium revision. Tests use at most two workers. Chromium launches with `--disable-gpu --disable-threaded-scrolling --disable-partial-raster --num-raster-threads=1 --disable-lcd-text`. With the default raster setup, a 1px border that ends at a half pixel on the viewport edge (Home-6, Home-13) anti-aliased differently in about one run in three, including on the immutable originals. With these flags, the full Home gates passed three runs in a row. Chromium chooses LCD sub-pixel or greyscale text antialiasing per compositing layer, and real inputs change the layers, so Mobile-117 differed from its original by 1,036 pixels of coloured text fringe; `--disable-lcd-text` makes both sides use greyscale text.

Each board is rendered in two fresh contexts at its declared preview dimensions. The context uses device scale 1, locale en-GB, timezone Europe/London, a fixed 2026-11-04 clock, and reduced motion. An initialisation script seeds `Math.random`. CSS animations and transitions are disabled and scrollbars are hidden. Google Fonts stylesheet requests are fulfilled with `public/fonts/fonts.css` pointing at the committed local font files, and requests to fonts.gstatic.com are blocked. Loaded font faces are checked before capture. Home's sand script draws the provided particle positions once in reduced-motion mode and does not start its animation loop; its noise is a static SVG filter. No masks or pixel tolerances are used.

The independently runnable generator fidelity gate compares live pages with regenerated boards using complete element correspondence, computed styles and pixels. The design fidelity gate separately compares regenerated boards with immutable originals corrected in memory for their named picks, checking element correspondence, computed styles, geometry and pixels. Three explicit original-to-live tag correspondences preserve the two notification links and applicant profile link; all other tag differences fail. Failures and screenshots are written to `design/reports/<section>.html`; Home-1920 has no approved original and needs owner review. Custom properties and pseudo-element styles are not compared. The test does not check accessibility, interaction, or widths outside the boards.

## Board server

`bunx playwright test` finds its own server. You do not need to assign ports, stop other servers, pass `--bypass-lock`, or write a scratch config.

- By default, Playwright starts a server on the first free port from 4319 and stops it after the run. Runs in one checkout or in several checkouts can overlap. Overlapping runs in one checkout share two folders. In `design/reports`, each report comes whole from the run that finished it last. Each run empties `test-results` when it starts, so give a run its own folder with `--output=<folder>` when you need its failure files. `BOARD_PORT=<port>` changes the first port to try. Ports that browsers prohibit, such as 6000, are never tried. When 100 ports are taken or none are left up to 65535, the server takes a free port that the system chooses.
- To keep one server for many runs, start it with `bun run board` (`--port <port>` or `BOARD_PORT` sets the first port to try). It prints `Board server: <url>` when it can serve the app. Playwright reuses it when it is on the target port or on an occupied port directly above it. A second `bun run board` prints the same URL and exits. Neither finds a server on a port that the system chose, so name that one with `BOARD_URL`.
- To run against one named server, set `BOARD_URL=<url>` to an `http` URL on `127.0.0.1` or `localhost`. The browser always uses `127.0.0.1`, because the passkey tests need that host. Playwright then starts no server, and it stops with the reason when that server cannot run the suite.

Playwright uses a server only when `scripts/board-server.mjs` started it, it serves this checkout, it uses the API address that the tests mock, it runs in development mode, and it answers `/src/main.tsx` itself, without a redirect, with a complete JavaScript module. The API address is `boardApiUrl` in `scripts/board.mjs`. The launcher always sets it, so a `VITE_API_URL` in a `.env` file or in the environment does not change the board server. It also sets `NODE_ENV=development`, because the board routes exist only in development. To run the app against another API, use `bun run dev`. The launcher reports its values at `/__board-server`. An ordinary Vite server, such as `bun run dev`, has no such address, so Playwright skips it and `BOARD_URL` refuses it. Playwright never picks up another run's server by itself, because that server stops with its own run. `BOARD_URL` can still name one.

A server that Playwright started stops when Playwright dies, even after SIGKILL. A hung server or another program on the port does not block a start, because another free port is used.

`vite.config.ts` gives each port its own Vite cache, `node_modules/.vite/port-<port>`. Vite keeps its command lock there, so the lock covers one port of one checkout. Vite deletes the lock of a dead process at the next start on that port. A test that needs a path inside the cache takes it from `cacheDirFor(port)` in `scripts/board.mjs`.

The board server ignores changes to `design/**/*.html`, because its Vite would answer one by reloading every open page. The fidelity test writes such files during a run. Reload a board by hand after you edit it, or use `bun run dev`. The dependency scan skips `design/reports`, whose generated pages can exceed 1 GB.

Test the server code with `node --test scripts/board.test.mjs scripts/board-api.test.mjs` from `next/`. Both need loopback access. The second one skips one test when port 5500 is taken. It needs Chromium and copies the checkout, with `node_modules`, to the system's temporary folder.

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
