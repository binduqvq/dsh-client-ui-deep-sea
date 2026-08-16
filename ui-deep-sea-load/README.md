# @deepseek-ai/dsh-client-ui-deep-sea

English | [中文](README.zh.md)

An interactive deep-sea theme plugin for DeepSeek Harness: it registers the `deep-sea` appearance option, paints the whole app in deep gray-black sea colors with a blue-tinted gray palette, and runs a live WebGL2 ink-wash water surface behind the conversation while the theme is active. Pointer trails, clicks and scroll wakes stir the water, a wind radar can drive wave fronts, and a 2:08 ocean loop plays from inside the bundle. One compact configuration block below the Appearance row exposes every control.

## Screenshots

![Main interface with the Deepsea theme active](docs/screenshots/main-interface-en.png)

![Deepsea theme configuration in the settings panel](docs/screenshots/settings-panel-en.png)

![Feature overview](docs/screenshots/overview-en.png)

The first image is a fresh harness session with no history, captured by the bundled `scripts/capture-screenshots.mjs` (the script boots a disposable `DSH_HOME`, activates the theme through the real Appearance row, and drives the browser with Playwright). `docs/mockups/overview.html` renders the overview card, and both locale variants of every screenshot are kept in `docs/screenshots/`.

## Features

- Interactive ink-wash water: pointer trails, clicks and conversation-scroll wakes animate a WebGL2 wave-equation heightfield, with a mirrored veil over the composer seat.
- Wind radar: a direction dial plus wind speed drive up to 12 simultaneous wave fronts when the calm time is set to Never.
- Calm-time and brightness controls: a 10-100 s stall slider with a Never detent, hero/active brightness, and ocean ambience volume.
- Embedded ocean ambience: the 2:08 loop ships as a base64 data URI, so there is no runtime asset and no network fetch.
- Self-contained runtime: shaders, the injected stylesheet, both locale dictionaries and the MP3 all live inside `lib/client.js`.
- Engineered for smoothness: fixed 1/60 s physics, 30 Hz wind, a fractional frame scheduler averaging ~90 fps, `R16F` simulation fields and scissored splat draws.

## Installation

The package keeps the prebuilt `lib/` in the repository, so no build step is required to install it. Prerequisites: a DeepSeek Harness install at `%LOCALAPPDATA%\harness` (the default portable layout).

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install-to-harness.ps1
```

The script syncs `lib/` to `$DSH_HOME\profiles\node_modules\@deepseek-ai\dsh-client-ui-deep-sea` and to `%LOCALAPPDATA%\harness\app\node_modules\@deepseek-ai\dsh-client-ui-deep-sea`, keeping a `lib.bak-yyyyMMdd-HHmmss` backup of each existing `lib/`. Fully quit the harness from the tray, start it again, and press Ctrl+Shift+R if a stale bundle is cached. To enable the theme, open Settings -> Appearance and pick the Deepsea cube; the configuration block appears directly below the row.

## Building from source

This package is a standalone mirror of `packages/client/ui-deep-sea` in the `deepseek-ai/deepseek-harness` monorepo. Building from source requires that checkout:

```sh
git clone https://github.com/deepseek-ai/deepseek-harness.git
# copy this repository's src/ over packages/client/ui-deep-sea/src
pnpm install
pnpm --filter @deepseek-ai/dsh-client-ui-deep-sea bundle
```

Then run `scripts/install-to-harness.ps1` again.

## Configuration

Durable settings persist in the Host user-settings document under the `ui-deep-sea` namespace:

| Field | Meaning | Range | Default |
|---|---|---|---|
| `stall` | Seconds of stillness before the surface calms, or `never` | 10-100, `never` | `never` |
| `heroBrightness` | Blank-session average brightness | 5-25 | 10 |
| `activeBrightness` | Text-bearing session average brightness | 5-25 | 8 |
| `windEnabled` | Whether the wind radar drives wave generation at `stall: never` | boolean | `false` |
| `windDirection` | Wind direction, 0 = north clockwise | 0-360 | 45 |
| `windSpeed` | Wind speed | 0-12 m/s | 3 |
| `windMaxFronts` | Maximum simultaneous wind fronts | 2-12 | 8 |
| `soundVolume` | Ocean ambience volume | 0-100 | 40 |

The configuration block is one undivided area: the top half splits into two columns with the hero brightness, active brightness and ocean ambience sliders on the left and the wind radar on the right, while the calm-time and wind-front rows span the full width below with the name left and the live value box right. Every value box is an editable input: Enter or blur commits, invalid text reverts, and values clamp to the row bounds on blur (stall text clamps to 10-100 seconds; typing the Never label reverts). Wind controls stay locked while `stall` is a seconds value, and the engine applies the persisted `windEnabled` only at the `never` detent.

## Runtime behavior

While the settings dialog is mounted the engine suspends simulation and rendering entirely and ignores all pointer and wheel disturbances, even outside the panel; the composer card and menu/listbox surfaces never stir the water either. Wheel scrolling over non-water UI temporarily yields to the idle render rate for 180 ms, so native scroll stays smooth. Full-rate repaints follow the calm flag plus pointer recency; the idle surface drops to the calm rate. Resize re-seeds two gentle pulses, the composer caret is pure white with one extra pixel of shared line-height, and the selected sidebar item breathes a deep blue derived from the current brightness. The sidebar hover preview cards (workspace path/created time and session description/status) share the same blue-gray palette. The engine needs `EXT_color_buffer_float`; without WebGL2 or under `prefers-reduced-motion` the injected CSS fallback gradient remains.

## Model Experience

None, as the plugin renders a browser theme and settings UI; nothing here reaches a model request.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

- **The engine anchors to app DOM structure** — it locates `[data-conversation-scroll]`, `[data-composer-card]`, `[data-composer-seat]`, the `data-phase` root, and the main frame by scanning grid divs; app layout changes can disable the water layer while the CSS fallback still shows.
- **The calm repaint rate is ~15 fps** — the slow ink-diffusion animation can look choppy beside the ~60 fps interactive rate.
- **Audio starts after a user gesture when the browser blocks autoplay** — the engine installs one-time pointer/key resume listeners.
- **Wind forcing is unavailable at seconds calm times by design** — the radar description swaps to a lock hint and the controls refuse input.
- **Browser-grade coverage** — the WebGL2 engine, DOM-scoped apply world, audio, locales, and injected stylesheet are excluded from the monorepo per-file coverage gate until the browser test lane can drive them.

## License

MIT. The bundled ocean loop is under the Pixabay Content License; see `src/client/OCEAN_AUDIO_LICENSE.txt`.
