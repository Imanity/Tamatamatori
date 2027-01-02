# Tamatamatori

**English** | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

A web app for planning photographs. Pick a spot on the map, set the lens, direction and time, and preview how mountains, buildings and sky fit together. Or start from the picture you want and search for the places and times that give it.

**[Open the app](https://imanity.github.io/Tamatamatori/)** · [How to use it](#how-to-use-it) · [Run it locally](#run-it-locally) · [Current status](#current-status) · [Licence](#licence)

The online version needs no account. The preview is a simulation drawn from geographic and astronomical data, meant for judging composition.

The interface is available in **English, 简体中文 and 日本語**, switched in the header. It follows the browser language at first and remembers your choice in that browser. Switching keeps your shooting plan, saved names and search results.

Apart from this page, the documentation is in Chinese.

![The desktop workspace: camera position and direction on the map, a preview of mountains and water, lens settings and the timeline](docs/images/workspace.jpg)

## Features

| Feature | What it does |
| --- | --- |
| Map and camera | Search for a place, enter coordinates, use your location or place the camera by hand. Set heading, tilt, height above ground, focal length, sensor and orientation; the map shows the horizontal field of view and bearing lines. |
| Ground composition | Preview mountains from real elevation data, water, estimated snow cover, nearby buildings (surveyed models in some Japanese cities), indicative forests and 65 detailed landmark models, and see what terrain, loaded buildings and trees block. |
| Time, Sun and Moon | Drag the timeline through day, twilight and moonlight. See positions, angular sizes, Moon phase, paths, golden and blue hour, and solar and lunar eclipses. |
| Eye and camera | Switch the preview between what the eye sees and what a camera records, with automatic exposure plus compensation, or manual shutter, aperture, ISO and white balance. |
| Night sky | Bright stars, Venus and Jupiter, 88 constellations, the Milky Way and its arch, and 15 deep-sky objects. Search for a target, aim at it in one click, and compare stock, modified and narrowband cameras. |
| Conditions and events | Weather forecast (or set by hand) with thunderstorm warnings, seas of cloud, rain and snow, wet ground and fresh snow, where rainbows and halos appear, local light pollution, meteor shower radiants and nightly estimates, comets and their tails, ISS and Tiangong passes, aurora and tides. |
| Composition search | Place up to 4 ground or sky targets in the frame and search by location, date, Moon phase, sky condition and darkness. Trees, water and buildings are checked afterwards, and results with no obstruction found come first. Preview, save or export results to a calendar. |
| Saved shots | Save and switch shooting plans, see them on the map, share them as links or codes, import and export the library, and pick up where you left off after a reload. |
| AI and tools | The local version lets you plan by chatting with Codex or Claude Code. A command line and an MCP server use the same solver as the web page. |

## How to use it

### 1. Choose a spot and compose

1. Open the [online version](https://imanity.github.io/Tamatamatori/) and browse the map. Search for a place and click "Use this location", or click "Place camera" and pick a point. You can also type coordinates below the map.
2. Click "Set direction" and pick a target on the map, drag the direction handle, or drag the preview itself to change heading and tilt. Panning, zooming and rotating the map only changes how you browse it.
3. Set the focal length, sensor, aspect ratio and orientation. Focal length ranges from **8 to 1000 mm** and height above ground from **0.1 to 200 m**. Scrolling or pinching the preview also zooms.
4. Set the date, time and time zone, and drag the timeline to watch the light change. Click a mark to jump to sunrise, sunset, moonrise, moonset, nightfall, dawn, eclipses, the galactic centre or high and low tide, or step through them with the previous and next event buttons. The timeline shows the whole day by default; "Night" runs from noon to noon.
5. The preview starts with the picture only. The label button at its top right shows every label, and each group in the right column has its own "Labels" and "Show" switches. You can also search for an object, constellation or landmark and click "Aim". "Details" shows exact values, and About explains the models, data sources and licences.
6. Switch between "Eye" and "Camera" at the top left of the preview. With "Camera", exposure, white balance and camera type are set below it.

On a desktop, drag the divider between the map and the preview to resize them, or swap the two. On a phone held upright, use the "Preview / Map / Camera / Layers" tabs at the bottom; the preview and timeline are shown first.

To walk around looking for an angle, put the pointer over the preview and press W, A, S and D (hold Shift to go faster). On a touch screen, drag the round button at the lower left of the preview: the further you drag, the faster you move, and you stop when you let go. A second finger can turn the view at the same time.

### 2. Search from the picture you want

Click "Plan" in the header. To begin, try the "Diamond Fuji", "Moon on a tower tip" or "Deep-sky object above a summit" template and then change its conditions:

1. **Set targets.** Add ground points or sky objects and drag their markers in the preview to set position and tolerance. Pick ground points on the map or from the landmark list, with height given above ground or above sea level. For a summit you can aim at the top that is actually visible.
2. **Set the range.** The location can be fixed, near the current one, or anywhere around the ground target up to 100 km away. The time can be fixed or a range of dates. With a fixed location you can also fix the direction.
3. **Add filters and search.** Choose sky condition, Moon illumination, Moon below the horizon or dark-sky quality as needed, then click "Search".
4. **Compare and preview.** Results are grouped by date or night, with alignment lines on the map and a terrain profile. Click "Try" on one, and slide along the line to adjust time and place. "Back to my plan" restores what trying it changed.
5. **Save and export.** Use "Save as shot", export an `.ics` calendar, or copy the results or a link to the search. After each search, every location is checked for standing in water or inside a building and for nearby trees or buildings in the way. Tree positions and heights are estimates, so these are marked "Possibly behind trees".

One ground point and one sky object usually give a line of locations that moves with time, or shooting times if the location is fixed. Two sky objects give their relative composition, and two ground points give locations that do not depend on time. The panel tells you whether a combination can be solved, and you need to search again after changing a condition. The search supports the Sun, the Moon, the galactic centre, and the named bright stars and deep-sky objects in the app.

![A Diamond Fuji search: alignment lines on the map, a telephoto preview of the Sun on the summit, the result list and the terrain profile](docs/images/composition-search.jpg)

The search itself uses ephemerides and terrain, not weather. The water and building check is a separate step and only looks at the first 2 km of the line of sight. You still need to consider roads, opening hours and conditions on site. The full rules are in [Composition search](docs/plan/composition-search.md).

### 3. Save, share and move

The shot menu in the header saves, duplicates, switches, renames, shares and imports shots. A shot holds the position, direction, lens, time, time zone, layers and environment settings. Outside data such as weather and orbits may change as it is updated.

- **Share a shot**: copy a `#shot=` link or a `tmt1:` code. The recipient sees a preview first, and it is applied only when they confirm.
- **Share a search**: copy a `#solve=` link. The recipient confirms the conditions and runs the search in their own browser.
- **Back up and move**: use "Export shot library" and "Import shot library". Importing shows a preview and merges, keeping existing shots with the same id. The online version stores shots in the current browser, so export a backup before changing browsers or clearing site data.

## Online and local versions

| | Online (GitHub Pages) | Local |
| --- | --- | --- |
| Start | Open the page | `npm run local` |
| Preview and composition search | Yes, computed in the browser | Yes, computed in the browser; tools called by the AI run on the local backend |
| Saved shots | localStorage of the browser | Files on your computer |
| AI chat in the page | No | Uses the Codex or Claude Code you installed and signed in to |
| Service | Static front end, no backend | A Node server listening on `127.0.0.1` only |

Both versions need the internet for maps, elevation and, when used, weather and other data: running locally does not mean offline. The unsaved working state and interface preferences stay in the browser. Move shots between the two libraries by exporting and importing.

## Run it locally

You need **Node.js 22.18.0 or later** and npm. To install and start:

```sh
git clone https://github.com/Imanity/Tamatamatori.git
cd Tamatamatori
npm ci
npm run local
```

Open [http://127.0.0.1:8787/](http://127.0.0.1:8787/) and keep the terminal running; press Ctrl+C to stop. `npm run local` first builds the local version into `dist-local/`, then starts the server. You can set the port and data directory:

```sh
npm run local -- --port 8788 --data-dir "D:/Tamatamatori-data"
```

The default data directory is `%LOCALAPPDATA%/Tamatamatori/` on Windows, and `$XDG_DATA_HOME/tamatamatori/` elsewhere, or `~/.local/share/tamatamatori/` if that is not set. `shots.json` holds the shots, `shots.json.bak` the last valid write, and `chats/` the conversations. The data lives outside the repository. If the backend fails, the page reports an error and does not silently switch to the library in the browser.

### AI chat in the local version

First install and sign in to the official program you want: `codex login` for Codex, `claude auth login` for Claude Code. Start the local version, click "Chat" in the header, choose a provider, and describe your subject, date, place and lens. Everything else works without AI.

The assistant uses photography tools to read the current plan, propose shots or run the same numerical solver. You can apply or save a single shot, select and save several at once, or pick a point within a range and load it into the map and timeline. Nothing is applied or saved until you do it. Replies are streamed, and conversations can be stopped and resumed.

![The photography assistant in the local version: Codex returns ranges of locations that line the Moon up with Tokyo Skytree, where a point can be chosen, applied or saved](docs/plan/chat-results-evidence/codex-intervals.jpg)

This picture is from an acceptance run with the real Codex on 2026-11-18.

- **Compatibility**: Codex must support `app-server` and named permission profiles; the version tested is `0.169.0-alpha.11.1`. Claude Code must support `--restricted` (2.1.248+); that path has not been tested with the real program.
- **Program paths**: set `TMT_CODEX_PATH` or `TMT_CLAUDE_PATH` to an absolute path. On Windows use a native `.exe`; `.cmd` wrappers are not run through a shell.
- **Sign-in and usage**: the page never asks for passwords or API keys. The official programs use their own sign-in and billing. A ChatGPT sign-in uses your Codex plan, and an inherited API configuration may be billed as API usage. Conversations and the shots they use are sent to the model service you choose.

Deployment, tool permissions and what was tested are described in [Local deployment](docs/plan/local-deployment.md).

## Command line and MCP

For scripts and AI assistants. Both use the same solver as the web page and run inside a repository with its dependencies installed.

Copy a JSON example from the [search request format](public/solve-format.md) and save it as `request.json`:

```sh
npm run solve -- request.json
npm run solve -- request.json --format markdown
```

It also accepts a `#solve=` link, or `-` for standard input. The JSON output holds the request, the defaults used, the results and their counts, and each result has a `#shot=` link to preview it. `--shot` supplies the current plan and `--site` sets the site used in links. Without a plan, the defaults are 24 mm, full frame, 3:2 landscape, 1.6 m above ground, standard refraction and today. The time zone comes from the request, or UTC if none is given.

The MCP server uses stdio and offers three tools:

| Tool | Purpose |
| --- | --- |
| `describe_format` | Read the description and JSON Schema of shots or search requests. |
| `validate_request` | Check a request and whether it can be searched, without the network. |
| `solve` | Run the search. Returns the first 20 results and the total by default; change this with `maxResults`. |

[`.mcp.json`](.mcp.json) in the root registers the server for this repository. Other clients that support stdio MCP can use the following, with the absolute path of your repository:

```json
{
  "mcpServers": {
    "tamatamatori": {
      "command": "node",
      "args": [
        "--experimental-strip-types",
        "--disable-warning=ExperimentalWarning",
        "D:/Projects/Tamatamatori/scripts/mcp.mjs"
      ]
    }
  }
}
```

Clients should call `node` directly. `npm run mcp` is only for trying it by hand, since npm's extra output breaks the protocol. The command line and MCP read terrain from the internet; they do not read weather or run the water and building check. See [Solver tool](docs/plan/solver-tool.md).

Public formats: [shot format](public/shot-format.md) · [shot schema](public/shot.schema.json) · [search request format](public/solve-format.md) · [search request schema](public/solve.schema.json) · [llms.txt](public/llms.txt). Search requests are at v2 and v1 links still work; shots are at v1.

## Current status

As of 2026-12-24 the core planning workflow is complete and GitHub Pages is live. The local shot library, the chat in the page and the command line and MCP solver are in place. The preview is now drawn by the rendering library [KeshikiEngine](https://github.com/Imanity/KeshikiEngine), shared with [HoshizoraMieru](https://github.com/Imanity/HoshizoraMieru); see the [record](docs/plan/keshiki-engine.md). The app version is `0.1.0`.

- **Verified**: terrain, camera, Sun, Moon and stars have automated numerical checks and some checks in Chrome on a real GPU. The composition search was compared with real Diamond Fuji photographs and published times, with a median difference of about 1.1 minutes. See the [comparison](docs/plan/alignment-validation.md) for where this applies.
- **AI**: Codex (ChatGPT sign-in) was accepted on 2026-11-18 for single shots, several independent shots, ranges and resuming a conversation. Claude has only been checked against a protocol stand-in, not with a real sign-in and model. See [Local deployment](docs/plan/local-deployment.md#10-三类聊天结果与-codex-真实验收2026-11-18).
- **Automated checks**: in the last recorded acceptance, 471 of 472 checks passed and 1 was skipped. CI runs the tests, the Pages subpath build and the local build on Node.js 22.18.0 and 24. These do not replace looking at the picture in a real browser.
- **Not covered**: physical phones, Firefox and Safari have not been tested systematically. The phone layout was checked in narrow browser windows.

Limits to keep in mind:

- **Picture**: sky and ground are computed in physical brightness and exposed automatically. Cloud shapes, raindrops and snowflakes, waves, meteors and window lights are indicative. No specific camera's exposure or final image is simulated.
- **Terrain and obstruction**: the vertical datum has not been verified everywhere, and detail in the foreground and at long focal lengths is limited by the source data. Water level is approximated from terrain and does not show the real level; tides are a separate reading. Buildings load within a limited range, and heights are estimated from the footprint where unknown. Forests are planted from 2021 satellite data: each tree's position is indicative and heights are off by about 6 m. Single street trees, missing buildings and whether a road is accessible are not considered. Landmark models have no textures, some are coloured by part, and their night lighting is indicative. Integrated graphics may struggle with buildings in large cities; turn buildings off if so.
- **Coverage and freshness**: maps and terrain reach about 85.05° north and south. Light pollution comes from a historical atlas. Weather is limited to the forecast period, and space stations and comets depend on published snapshots, which CI checks every 3 hours. If the network fails, valid data stays in use and the page says when it is outdated or paused.

## Development and deployment

Built with **React + TypeScript + Vite + Astronomy Engine**. The map uses MapLibre GL JS, the preview uses [KeshikiEngine](https://github.com/Imanity/KeshikiEngine), and satellite orbits use satellite.js. The local backend runs on Node.js.

```sh
npm run dev          # static front end, http://127.0.0.1:5173/ by default
npm test             # automated checks
npm run build        # check types, dictionaries and public formats, then build the front end into dist/
npm run preview      # preview the static build
npm run build:local  # build the local front end into dist-local/
```

Once built, the local version can be started directly with `node --experimental-strip-types server/local.mjs`. `npm run dev` is for the static front end; use `npm run local` for the file library and chat.

The source is layered: `src/domain/` holds the numerical and domain models, `src/io/` reads data, `src/render/` passes the plan to the rendering library, and `src/ui/` is the React interface. `server/` is the local service, `scripts/` holds data and tool scripts, and `tests/` the automated checks. See the [structure notes](docs/plan/code-structure.md).

The dictionaries are in `src/data/locales/`. New text needs entries with matching placeholders in Chinese, English and Japanese. After changing catalogue names, run `npm run locales` to update the search aliases; `npm run locales:verify` checks both during the build. User names, chat text, JSON fields and original copyright text stay as written. See [Three languages](docs/plan/i18n.md).

[`.env.example`](.env.example) shows how to replace the map, elevation and water sources with compatible ones. Elevation and water only affect the search there; the preview's data is read by the rendering library. `VITE_` settings are exposed to the browser and must not hold secrets.

GitHub Pages publishes `dist/` only, without the backend, chat or file library. This repository deploys on a push to `main` once CI passes and the repository variable `PAGES_ENABLED` is `true`. To deploy your own copy under a subpath:

```sh
npm run build -- --base /Tamatamatori/
```

See the [GitHub Actions workflow](.github/workflows/ci.yml) for the full process.

## Licence

The source is public, but **commercial use is not permitted**. The code is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE), with the attribution terms in [NOTICE](NOTICE):

- **Noncommercial use only.** You may use, modify and redistribute it for noncommercial purposes, such as personal projects, study and research, and in charities, schools and public institutions. Selling it, building it into a paid product or service, or any other commercial use is not allowed.
- **Give credit.** Pass on `LICENSE` and `NOTICE` with every copy, keep the copyright notices, and show this in your app, for example on its About page:

  > Based on [Tamatamatori](https://github.com/Imanity/Tamatamatori), Copyright (C) 2026 Imanity, PolyForm Noncommercial 1.0.0

- **Mark your changes.** A modified version must say that it differs from the original.

This is a summary; the licence text is what counts.

### Data sources

**The code licence does not cover the data, and some data and free services are for non-commercial use only.** These include the light pollution atlas, the comet data derived from COBS, the DSS sky images and ground imagery used by the preview, and the free Open-Meteo service. If you redistribute the app or replace a source, follow the licence, attribution and service terms that apply.

The base map and buildings come from OpenFreeMap and OpenStreetMap, elevation from Mapterhorn, weather and tides from Open-Meteo, and light pollution from World Atlas 2015. Star catalogues, landmark models and other astronomical data have their own sources and licences. The ground imagery, sky images and city models read by the preview are registered by the rendering library and listed under "Preview picture" in About.

The 65 landmarks were made in Blender, 22 for Tamatamatori and 43 in the rendering library, and are released with it under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Senganmon, Ushitsukiiwa, Tsumekizaki Lighthouse and all the landmarks in New Zealand also contain data from VIRTUAL SHIZUOKA (Shizuoka Prefecture) and LINZ (New Zealand), and the position of both ends of Tokyo Gate Bridge comes from the point cloud of the Tokyo Metropolitan Government, all under CC BY 4.0. The position of Yasaka Pagoda comes from PLATEAU (MLIT), that of the Harunire elm from OpenStreetMap. The other Japanese landmarks made in the library refer to aerial photographs, maps and elevation of the Geospatial Information Authority of Japan. The four bronzes on Nusamai Bridge reproduce works still under copyright, which this licence does not cover. About links to the record of each model. Material colours, night lighting and the dates when the leaves of the individually modelled trees open, turn and fall are indicative.

Full authors, licences, modifications and downloads of derived data are in the app's About and in the [third-party notices](THIRD_PARTY_NOTICES.md).

## Project documents

These are in Chinese.

| Document | Content |
| --- | --- |
| [Plan](docs/plan/overview.md) · [Design](docs/design/overview.md) · [Architecture](docs/architecture/overview.md) | Goals, interaction and technical conventions. |
| [Composition search](docs/plan/composition-search.md) · [Solver tool](docs/plan/solver-tool.md) | Search rules, implementation, command line and MCP. |
| [Local deployment](docs/plan/local-deployment.md) · [Saving and sharing shots](docs/plan/shot-presets.md) | The two versions, the AI path, storage and migration. |
| [Preview](docs/architecture/preview.md) · [Changing the rendering library](docs/plan/keshiki-engine.md) · [Comparison with real photographs](docs/plan/alignment-validation.md) | How the preview is divided up, how it was replaced, numerical checks and accuracy. |
| [Landmark models](docs/architecture/landmark-pipeline.md) · [Landmark acceptance](docs/plan/landmark-batch.md) | Where the models live in the library, comparison with photographs, and past checks. |
| [Review and next steps](docs/plan/review.md) · [Working rules](AGENTS.md) | Recorded improvements and project conventions. |

## Support

If Tamatamatori helps you, you can [sponsor it on GitHub](https://github.com/sponsors/Imanity). Sponsorship is voluntary: it brings no perks or paid features, and it does not change the licence, so commercial use is still not allowed.
