# AI Model Compare

A small chart of **score vs. cost per task** for coding AI models, from the [Artificial Analysis](https://artificialanalysis.ai/models/releases) Intelligence Index (the default), AA Coding (Engineering Index, Terminal-Bench 4.1, FrontierCode 2.0), the [Terminal-Bench](https://www.tbench.ai/leaderboard) leaderboard or the [CursorBench](https://cursor.com/cursorbench) leaderboard, so you can see at a glance which model and effort level gives the most score per dollar. Cost is per task at API prices, not a subscription. Under the chart, a ranked list shows human preference from [LMArena](https://lmarena.ai/leaderboard) (formerly Chatbot Arena).

**Live:** https://jeinn-co.github.io/ai-model-compare/ (every source checked every 8 hours; data published only when it changes)

The top navigation starts with **Performance & cost** (the existing charts), **Release trends** (`?view=timeline`) and **AI Agents** (`?view=agents`), followed by **Knowledge in the AI era** (`?view=essentials`), **DevOps/SRE** (`?view=devops`), **Security** (`?view=security`), **System architecture** (`?view=architecture`), **Software engineering** (`?view=engineering`), **Project management** (`?view=management`) and **More concepts** (`?view=more`), described under [Reference pages](#reference-pages). Release trends fixes the X axis to each model's release date. Its Y axis switches between General ECI scores and standard API prices in USD per million tokens (`?view=timeline&metric=cost`). Each price line connects Input and Output; the marked middle point is their arithmetic mean, `(Input + Output) / 2`, using a linear axis. This is an equal-token price comparison, separate from the per-task costs in the existing view.

**Release-trend interaction:** hover anywhere along a model's price line to reveal all three horizontal dashed guides. The nearest Input, Mean or Output tick and its guide/value are black; the other two are grey. Prices appear outside the Y axis and the full release date appears below the X axis. A shaded region runs from the Y axis to the model's line, fading downward from 0.1 opacity at the highest price to 0 at the lowest. ECI mode shows a single score point and its axis guides. Clicking a model pins its details; keyboard focus also exposes its values.

Creator chips and the chart key follow the same order as the first view: Anthropic, OpenAI, Google DeepMind, xAI, Meta. The ▾ menus group models by series, run series from strongest to weakest (the shared series tier order, even before a new model has an ECI score) and list models within each series from newest release to oldest. Unscored models stay selectable and are marked explicitly. Drag either end of the release-period slider to resize the window, or drag its filled middle (or the chart) to move the whole window within the last 26 weeks. Every move is a whole week, ending on today's date.

**Price example:** [GPT-5.4 Pro](https://developers.openai.com/api/docs/models/gpt-5.4-pro) has standard API rates of $30 input and $180 output per million tokens. The chart's $105 middle marker is the calculated `(30 + 180) / 2`, not a separately billed rate. Actual charges use the input and output token counts separately. Its March 5, 2026 release is recorded in [OpenAI's launch announcement](https://openai.com/index/introducing-gpt-5-4/).

Release trends joins Epoch AI's published ECI CSV with exact model-release prices from Artificial Analysis. The chart, creator dropdowns and counts share the selected release period, which defaults to the latest nine weeks (about two months). Ticked models in that period are at full opacity and unticked ones at 30%. Saved model selections apply when their releases come into view. Selected models without ECI or complete prices appear in the missing-data list. Prices reflect the saved snapshot, not historical launch-day prices. Each view keeps its own filters when switching, and the view and metric can be shared by URL. Locally, `/api/timeline` uses a six-hour cache and the saved `public/data/timeline.json` as a fallback.

In Release trends, confirmed vendor API retirements and Gemini API redirects appear at 30% opacity in the plot and model menu, even when ticked. They remain selectable. `src/model-retirements.ts` records the dates and official sources. The main comparison, human-preference ranking and guidance omit only the Gemini API redirects.

Use the globe button to switch between English and Traditional Chinese. The page
starts with your browser language and remembers your choice.

| Provider    | Lines in the ▾ menu (every listed version of each)        |
| ----------- | --------------------------------------------------------- |
| Claude Code | Fable, Opus, Sonnet, Haiku (current models only)          |
| Codex       | GPT Astra, Sol, Terra, Luna (current models only)         |
| Grok        | Grok, Grok Build                                          |
| Muse        | Muse Spark, Muse Glimmer                                  |
| Gemini      | Gemini Carbon, Neon, Helium, Hydrogen, Flash, Flash-Lite, Pro              |
| Cursor      | Composer                                                 |

Every effort level the source lists (None → Max) appears as its own point, and each model's points are connected into one line.

**All API-callable models in Performance & cost:** every model from the five tracked providers passes through to the snapshot. Only models with a confirmed vendor API retirement or API redirect in `src/model-retirements.ts` are omitted from the main comparison, human-preference ranking and guidance; Release trends keeps them with retirement markers.

A provider appears only on a source that has scored, costed rows for it.

Cursor's Composer models have their own chip on CursorBench, with the newest listed version checked by default.

**Selection policy:** Only recognizable model families that developers are actively discussing are included. A benchmark listing alone is not a reason to add a family: review each new family before adding it, rather than taking every model a source lists. Scores and costs compare the selected models, not their popularity.

The page opens on Artificial Analysis with one model checked per provider: the newest listed version of Opus, GPT Sol, Grok, Muse Spark, Gemini Helium (Hydrogen or Flash when Helium has no row) and Composer. When a newer version of a line appears, it is checked in place of the old one with no code change. A provider with none of these lines on a source gets the first model of its menu instead. Every other supported model the source lists, in every version, is in the ▾ menu to tick. On Artificial Analysis and AA Coding only releases from about the last eight months are drawn, and a model AA scored without a cost per task (for example Opus 4.7 or Grok 4.20) cannot be placed on the cost axis, so it is left out.

![Demo: score vs. cost per task for five coding CLIs](docs/demo.png)

Hovering a point spotlights that model: the other lines fade, a crosshair marks its score and cost on the axes, the model name and effort appear beside the point, and a readout under the chart lists every figure the source has for it: on AA the five model-page figures (Intelligence, Cost, Speed, Verbosity, Latency), on AA Coding Engineering Index, Terminal-Bench 4.1, FrontierCode 2.0, Cost, Speed, Verbosity and Latency, on CursorBench Score, Cost, Tokens and Steps per task, and on Terminal-Bench Score, Cost, Tokens, the 95% margin and the agent. The Y-axis buttons plot any of them against cost.

![Demo: hover spotlights one model and dims the rest](docs/demo-hover.png)

Each legend chip also has a ▾ menu to tick that CLI's models one by one, grouped by line with the newest version first; a line's title ticks the whole line. Here Codex shows its default, GPT-6.1 Sol: 5 of its 22 points. All screenshots on this page show the defaults.

![Demo: the model menu under a legend chip](docs/demo-menu.png)

Clicking a legend chip shows or hides that CLI. Here only Codex is visible.

![Demo: legend chips filter the chart to one CLI](docs/demo-filter.png)

**Version rule:** every version the source lists for a line is in the ▾ menu, so on Artificial Analysis GPT-6.1 Sol and GPT-6 Sol are both there, as are Opus 5.5 and Opus 5; only ticked ones are drawn. A new version joins the menu as soon as the source lists it, with no code change, and starts unticked. Versions compare as decimals, so Grok 4.20 counts as older than Grok 4.7.

**Colours:** each CLI has one colour family, taken from an official colour that does not clash with the others: Claude Code terracotta `#D97757`, Codex OpenAI green `#10A37F`, Grok xAI black, Muse Meta AI violet `#9553FF` and Gemini blue `#3186FF`. Within a family the flagship line is darker and the small line lighter. The newest version of a line keeps the full colour; older versions fade toward white the older they are, so a faded line still reads as its CLI.

As of 2026-10-23 CursorBench lists no GPT-6 models, so it shows only GPT-5.6. GPT-6 has no Terra line.

**Data source switch:** the toggle above the legend swaps the [Artificial Analysis](https://artificialanalysis.ai/models/releases) Intelligence Index (the default) for AA Coding, Terminal-Bench or CursorBench, using the same lines and the same version rule. The toggle orders the sources from the most to the least independent: CursorBench is run by Cursor, whose own Composer is on it. Each source scores a different test set, so read each on its own and do not compare scores across them:

| Source | What it measures | Points per model (2026-10-29) |
| --- | --- | --- |
| Artificial Analysis | A general intelligence index over many evaluations | About 3 on average; nearly half have one |
| AA Coding | AA Engineering Index, Terminal-Bench 4.1, and FrontierCode 2.0 across effort levels | Most have 3–6 |
| Terminal-Bench | About 66 terminal tasks, each CLI in its own harness where it has one | Most have one (Max) |
| CursorBench | Agents on ambiguous, multi-file tasks from real Cursor sessions | About 4 on average |

**No Codex on CursorBench:** CursorBench has only scored GPT-5.6 Sol, Terra and Luna, and the Codex models page no longer lists GPT-5.6, so every Codex row is dropped. The note under the chart says so while it lasts; Codex comes back on its own once CursorBench scores a current GPT model.

AA lists GPT-6.1 Sol, GPT-6 Sol, GPT-6 Astra and GPT-6 Luna, which CursorBench does not yet. AA scores fewer efforts for some models: Muse Spark 1.3 has two points on AA against six on CursorBench. Each view other than AA is kept in the URL: `?source=aacoding`, `?source=tbench` or `?source=cursorbench`.

![Demo: the same chart on CursorBench](docs/demo-cursorbench.png)

## Reference pages

The reference pages are curated, bilingual references. Each one opens with a short introduction. Core concepts follow, then tools grouped by the stage or topic they serve. Each page keeps to the classics, the must-knows and the frontier that has already arrived, including AI.

AI Agents is the main reference page. It covers cross-model SDKs, orchestration patterns, protocols (MCP, A2A, AG-UI), durable execution, sandboxes, memory, agent identity and observability. Its tool groups distinguish JavaScript/TypeScript and Python model SDKs, agent frameworks, visual builders, durable runtimes and managed agent platforms, sandboxes, memory layers, identity and observability. The AI tools by task table groups development environments, agents and companion tools by purpose. Dedicated tables cover gateways and always-on assistants. The architecture comparisons cover orchestrator–workers vs handoffs and container vs microVM sandboxes. Related tools may also appear in other reference pages where they serve a broader engineering purpose.

Knowledge in the AI era groups topics by whether it is still worth keeping in your head when AI writes much of the code, and covers AI and careers. Groups marked "More to come" are still being filled in.

DevOps/SRE, Security, System architecture, Software engineering and Project management are the background. System architecture covers decisions that span systems and are costly to change, including distributed system patterns, data architecture, cloud service models and networking. Software engineering covers the front end in the most depth. Project management covers delivery methods, team practices and planning tools. More concepts holds knowledge used by several pages or without a page of its own: LLM applications, IoT, design, mobile and desktop, classic books and cross-domain tools.

The detailed SDK, agent framework, visual builder and observability tables show each tool's owner, openness and a short explanation. Compact tool lists show explanations on hover. Gateway rows use hosting-group colours. Agent tools follow the same trend colours, symbols and filters as the other reference tools. Reference tool colours mark where a tool is heading:

| Colour | Meaning |
| --- | --- |
| Light red | Set to take off, with strong momentum, AI-related or not |
| Blue | AI-native; works especially well with AI |
| Black | Steady |
| Light yellow | Unrelated to AI and on the way down. In AI tools by task, the note identifies a specific use that is declining or being replaced. |
| Grey | Definitely past its peak |

A tool gets one colour only: red wins over blue and grey wins over yellow. Each group lists red first, then blue, black, yellow and grey.

**Inclusion rules:**

- Niche tools are left out, and so are popular tools that are a poor choice.
- An open-source tool needs a repository that is not archived and has commits in the last 90 days. A famous tool that has been archived or abandoned may stay, shown grey, with its successor named.
- Tools in a terms-of-service grey area that can get accounts banned, such as subscription-to-API proxies or free-quota pooling, are not listed.
- A tool's country of origin or source of capital does not count against it.
- Owners are the GitHub profile or organization behind an open-source repo, and the company for a closed product. Acquisitions go in the note.

The reference pages use [src/reference-data.ts](src/reference-data.ts) for bilingual terms and tool groups and render through [src/Reference.tsx](src/Reference.tsx). The Agents page also renders the gateway, agent tool and resident-assistant tables from [src/guidance-data.ts](src/guidance-data.ts) through [src/Guidance.tsx](src/Guidance.tsx).

Additional standalone comparison notes:

- [docs/supabase-vs-neon.md](docs/supabase-vs-neon.md) — Supabase vs Neon as full Postgres backends: services, branching, realtime, functions, regions and a selection guide (checked 2026-12-22).

## Quick start

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open the URL Vite prints (default http://localhost:5173). The dev server fetches every source live. LMArena downloads its official published files on the first load and caches them for six hours.

## Using the chart

- **Source toggle:** Artificial Analysis (default), AA Coding (`?source=aacoding`), Terminal-Bench (`?source=tbench`) or CursorBench (`?source=cursorbench`).
- **Y axis:** always vs. cost. On AA: Intelligence (default), Speed, Verbosity or Latency. On AA Coding: Engineering (default), TB 4.1, FrontierCode, Speed, Verbosity or Latency. On CursorBench: Score (default), Tokens per task or Steps per task. `?y=speed`, `?source=cursorbench&y=steps` and so on. On Terminal-Bench: Score (default) or Tokens per task. AA's Verbosity counts output tokens over the whole index and the other sources' Tokens are per task, so they are separate buttons.
- **Legend chips:** each shows the CLI's product mark and is an on/off switch for the whole CLI. Turning it off and on again keeps the models you ticked in its menu. The number is how many points it has, or shown/total when some models are unticked.
- **▾ next to a chip:** tick or untick that CLI's models one by one, or all at once. Models are grouped by line (see the table at the top), newest version first, under a title per line; ticking a title ticks or unticks the whole line. Esc or a click anywhere outside the open chip, including another chip, closes the menu.
- **Remembered:** chip switches and menu ticks are saved in this browser (localStorage), so a reload or the next visit keeps them. One set of ticks is shared by every source, so switching source keeps the same models checked (a model a source does not list is simply not drawn there). Release trends keeps its own creator and model selection. A model no source has shown before starts unchecked, unless it is the new default of its line; then the older versions of that line are unchecked.
- **Hover** a point to highlight its label, score and cost. The readout under the chart also lists Speed, Verbosity and Latency on AA, Tokens and Steps on CursorBench, and Tokens, the 95% margin and the agent that ran it on Terminal-Bench.
- **Official guidance** (under the chart) covers model selection, thinking levels and standard API prices in English and Chinese. Hydrogen defaults to high and supports xhigh. Carbon defaults to medium and supports up to high. The table includes Antigravity plan eligibility and links to vendor docs. The chart chips leave this table and the human-preference ranking independent.
- **AI tools by task** (on the AI Agents tab) groups tools by the work they do. Editors and IDEs, agentic development environments (ADEs), coding agents, editor assistants, cloud agents, self-hostable personal agents, team workspaces, development workflows, agent memory and code indexing, and local provider switchers each have their own section. OpenSpec, Superpowers and OmO cover requirements, implementation steps and roles. Claude-Mem retrieves earlier decisions, while CodeGraph traces dependencies in the current code. Separate clients appear in different groups when they do different jobs. The guide uses one ticket to explain IDE, ADE and agent harness responsibilities. Each tool has a bilingual scenario and a reason to use it. Search indexes the scenarios and the expanded terms as well as product names. The navigation, search results and table share the labels in `AGENT_TOOL_GROUPS`. A harness is listed when it reaches 2% usage in the Stack Overflow Developer Survey 2026, has 50k+ GitHub stars as open source, or is a model vendor's own tool, and it must have shipped a release in the last 90 days. Oh My Pi is the one exception, listed as the leading Pi fork. The table names each maker (the company or organization) first and, where one person leads the project, its author.
- **Official built-in subagent dispatch** appears below the CLI guidance table. It lists Claude Code `Agent`, Codex `spawn_agent`, and Antigravity `invoke_subagent`, with links to their official docs.
- **Human preference** (under the chart): LMArena's WebDev arena (default, the closest to coding) or Text arena (the original Chatbot Arena), top 20 with a button to show all. Rank is LMArena's own among every model it rates, so gaps mean a model outside the supported families sits there. It is a ranking of its own: the chips above do not filter it.
- **Click** a point to pin it. Click it again, click empty space in the chart, or press Esc to unpin.

## How the data works

CursorBench has no public API or data file, so the dev server scrapes the leaderboard page itself.

1. The browser calls `/api/bench`, served by a Vite plugin in [server/bench.mjs](server/bench.mjs).
2. The plugin fetches https://cursor.com/cursorbench (English page) and parses the leaderboard table.
3. It hashes the table text and compares it to `data/bench-cache.json`.
   - **Same hash:** the cached rows are returned as-is, with no re-parsing.
   - **Different hash:** rows are re-parsed, filtered to the models above, and the cache is rewritten.
4. If cursor.com is unreachable, the last cached rows are served.

The Artificial Analysis source (`/api/bench?source=aa`, in [server/aa.mjs](server/aa.mjs)) works differently:

1. It fetches the AA "All releases" page and picks every scored release of the supported providers from the last 240 days. A release is found from its release entry or from its variants, since some releases (such as GPT-5.6 Sol) only appear through their variants.
2. It fetches each picked release page (four at a time) and reads that release's own per-effort entries. An effort without an index score or a cost per task is left out; a reasoning variant with no effort level becomes one point without an effort; non-reasoning variants are left out.
3. Results are cached in `data/aa-cache.json` for 6 hours. If a release page fails, its last cached rows are kept.

The Terminal-Bench source (`/api/bench?source=tbench`, in [server/tbench.mjs](server/tbench.mjs)) reads the official leaderboard at tbench.ai, which embeds every entry in the page:

1. Each entry gives a resolution rate, the number of trials (every task, five times each), and the whole run's cost and tokens. Cost and tokens per task are those totals divided by the trial count.
2. Entries are run by the Terminal-Bench maintainers, each CLI in its own harness (Claude Code, Codex, Grok Build, Muse Code). Gemini runs in mini-SWE-agent, so the readout names the agent. An entry with no cost (Muse Spark 1.3 lists $0) is left out, since it cannot be placed on the cost axis.
3. With only about 66 tasks, the 95% margin is about ±3 points: gaps smaller than about 6 points do not tell two models apart.
4. The last good rows are kept in `data/tbench-cache.json` and served if tbench.ai is unreachable.

The AA Coding source (`/api/bench?source=aacoding`, in [server/aa.mjs](server/aa.mjs)) reuses the same AA release cache (`data/aa-cache.json`) with no extra network requests, plotting AA Engineering Index by default alongside Terminal-Bench 4.1 (`tbench41`) and FrontierCode 2.0 (`frontierCode`) across effort levels.

The LMArena list (`/api/bench?source=arena`, in [server/arena.mjs](server/arena.mjs)) is not a chart source, since LMArena has no cost:

1. lmarena.ai sits behind a Cloudflare challenge, so the rows come from the leaderboard dataset LMArena publishes on Hugging Face ([lmarena-ai/leaderboard-dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset)), read directly from its published Parquet files using `hyparquet`, without depending on the datasets query API.
2. Only the `overall` category of the Text and WebDev arenas is read, then filtered to the supported families. The model name is LMArena's own (minus "Claude "), since its brackets mix efforts and build dates.
3. Each source-file download has a 40-second timeout. Results are cached in `data/arena-cache.json` for 6 hours; an arena that fails keeps its last cached rows, or, with no cache (as on CI), its rows from the live `arena.json` the workflow downloads first. A full fallback does not rewrite the cache or advance its data timestamp; partial recovery retains the prior timestamp until both arenas refresh.

`data/` is git-ignored, so the cache is created on your first run.

## Scripts

| Command            | What it does                                              |
| ------------------ | --------------------------------------------------------- |
| `npm run dev`      | Start the dev server with live data                       |
| `npm run snapshot` | Fetch every source into `public/data/<source>.json`       |
| `npm run build`    | Type-check and build to `dist/`, including `public/data/` |
| `npm run preview`  | Serve the build, reading the snapshot like the live site  |
| `npm run lint`     | Run ESLint                                                |
| `npm test`         | Check snapshot change detection, fallback and the source parsers |

## Publishing

The site is static and runs on GitHub Pages. React runs in the visitor's browser, so Pages only serves files; the one part that needs a server, fetching the sources, happens ahead of time in GitHub Actions.

[.github/workflows/pages.yml](.github/workflows/pages.yml) runs on every push to `main`, every 8 hours, and on demand:

1. Downloads the live `data/*.json` for comparison and as a fallback. Downloads replace files only after success, preserving the tracked initial `timeline.json` when its live copy is unavailable.
2. Installs production dependencies with `npm ci --omit=dev --ignore-scripts`, then runs `npm run snapshot`. It first checks **list prices** (`public/data/prices.json`, see below), then **Artificial Analysis, AA Coding, CursorBench, Terminal-Bench, LMArena and Release trends**. It compares each source's rows, source URLs and benchmark version, ignoring `fetchedAt`. An unchanged source keeps its exact published JSON and update time. A source that cannot be fetched keeps its last valid snapshot; with no valid fallback, the run fails. Release trends joins Epoch's ECI scores with AA release prices and can update independently of the current-model check for the existing charts.
3. On a scheduled or manual run where no source changed, skips build dependencies, build, artifact upload and deployment. A change in any source publishes. A push to `main` always publishes, so code and version changes reach the live site. If any source could not be refreshed, the site still publishes with that source's last data, and a final `stale` job fails the run so GitHub reports it.
4. Restores the website build cached for this exact commit, personal choices and list prices, and reuses its HTML/CSS/JS without installing build dependencies or rebuilding React. On a new commit, new prices or a cache miss, runs `npm ci`, builds with `BASE_PATH=/ai-model-compare/` and caches `dist/`.
5. Copies the current snapshots into `dist/data/` and deploys the whole site to Pages. New data is published as new JSON, usually without rebuilding the frontend; a browser reload then reads the updated files.

**List prices** are never typed in. `server/prices.mjs` reads the Markdown copy of each vendor's pricing page ([Anthropic](https://platform.claude.com/docs/en/about-claude/pricing), [OpenAI](https://developers.openai.com/api/docs/pricing), [Google](https://aistudio.google.com/docs/pricing)). The price table under the chart shows every API-callable model that its vendor's pricing page prices: a new model appears on the next check and a retired model drops out. Rows are ordered by vendor, then strongest model line first, then newest version, using the same `compareModels` order as the chart menus. Only the API default effort and notes are typed in per model; a new model's default effort stays blank until added. Introductory Gemini rates come from the same page. The AA cost axis and Release trends use these Gemini list prices too. The file is bundled into the page, so a price change triggers a rebuild.

The published page reads `data/<source>.json`, including `data/timeline.json` for Release trends. Its footer's **Updated** time belongs to the selected source and records the fetch that last changed its published data; it does not advance just because a check ran or the browser reloaded. Each run's UTC check time and each source's result are recorded in the Actions log and job summary, without modifying an unchanged site's files. The dev server answers `/api/bench` and `/api/timeline` with their local cache behavior.

The snapshot scripts use Node.js and `hyparquet` to read LMArena’s official published files directly; they do not depend on the dataset query API. Actions installs production dependencies before checking sources and only installs React/Vite build dependencies when a build is needed. Failed arena fetches retain their prior data timestamp. GitHub Pages serves static files only; there is no application server to restart. React loads the snapshots with `useEffect` and `fetch`.

### Published data used by ai-usage

The [ai-usage](https://github.com/Jeinn-co/agent-skills/tree/main/skills/ai-usage) skill reads `data/cursorbench.json` and `data/aa.json` from the live site for its benchmark table, instead of scraping CursorBench and Artificial Analysis itself. It relies on the file names and on each row's `label`, `model`, `effort`, `score` and `cost` (plus `tokens` and `steps` on CursorBench, `speed`, `verbosity` and `latency` on AA). **Before renaming these files or fields, update ai-usage first.** The site also publishes `data/aacoding.json`, `data/tbench.json`, `data/arena.json` and `data/timeline.json`; ai-usage does not read them.

## Project layout

```
server/bench.mjs      CursorBench scraper, model filter, cache, and the /api/bench Vite plugin
server/aa.mjs         Artificial Analysis source (release pages, per-effort rows, cache)
server/tbench.mjs     Terminal-Bench source (embedded leaderboard rows, per-task cost, cache)
server/arena.mjs      LMArena human-preference list (Hugging Face dataset, cache)
server/timeline.mjs   Release-date data join (Epoch ECI, AA token prices, cache and snapshot fallback)
scripts/snapshot.mjs  Writes public/data/<source>.json for the static site
src/App.tsx           View navigation, page layout, source toggle, data loading, visibility state
src/Timeline.tsx      Release trends controls, model selection, date range and missing-data list
src/TimelineChart.tsx Release-date SVG chart, price ranges, proximity guides and gradient
src/timeline-data.ts  Timeline row types and the five default model selections
src/model-retirements.ts Exact API retirement dates, official sources and last manual check
src/Legend.tsx        Legend chips and the per-CLI model menu, grouped by line
src/Guidance.tsx      Official guidance, API prices, model ecosystem and agent detail tables
src/guidance-data.ts  Guidance tables: cloud platforms, local tools, AI gateways, agent tools and resident assistants
src/Reference.tsx     AI Agents, Knowledge in the AI era, DevOps, Security, System architecture, Software engineering, Project management and More concepts reference pages and their colour key
src/reference-data.ts Reference page content: terms and tools, each as an English and Chinese pair
src/reference.css     Reference page layout and the tool colours
src/Arena.tsx         LMArena human-preference table under the chart
src/Chart.tsx         SVG scatter/line chart (Y vs. cost; some sources can switch Y)
src/bench.ts          Shared types, sources, colours, model lines, menu order, default ticks, formatting
src/logos.ts          Product marks for the chips (LobeHub Icons, MIT)
docs/supabase-vs-neon.md  Supabase vs Neon architecture and selection comparison
```

## Changing which models are shown

The supported providers are set by `providerOf` in [server/bench.mjs](server/bench.mjs), and the AA date window by `RECENT_DAYS` in [server/aa.mjs](server/aa.mjs). Edit them, then delete the `data/*-cache.json` files so the next load rebuilds every cache.

## License

[MIT](LICENSE)

## Credits

Product marks on the legend chips come from [LobeHub Icons](https://github.com/lobehub/lobe-icons) (MIT): `claudecode`, `codex`, `grok`, `metaai` (Muse has no mark of its own), `gemini` and `cursor`. They are trademarks of their owners and are used only to tell the providers apart.


## Gemini model catalog

Known model IDs, supported efforts, defaults, pricing and access qualifications are
published in `public/data/gemini-models.json`; AA snapshots also carry its `models`
array so consumers can distinguish an unscored model from an unknown model.
Helium is the recommended everyday Gemini model (succeeding Hydrogen). Its four Antigravity levels are low,
medium, high (default) and xhigh. API and Antigravity access are distinct; the
catalog records the current official model eligibility table rechecked on 2026-11-13, not verified account access. Hydrogen is now listed for Free, Plus, Pro, Ultra and Enterprise. The launch article describes the earlier paid Pro/Ultra rollout; the current model table takes precedence for access.

Every benchmark score still comes from that source's existing loader. Aliases such
as `gemini-4-hydrogen` and `Google Gemini 4 Hydrogen` normalize to `Gemini 4 Hydrogen`.
AA's per-task cost is accepted only when its input/output/cache-hit rates match
$1.50/$7.50/$0.075 per million tokens. Output includes thinking. The shared token
cost helper uses those rates; total tokens alone cannot establish a per-task cost.
Other benchmark costs remain source-reported; missing score or cost stays absent.

Run `npm run snapshot -- --dry-run` to check all five sources without writing
public snapshots. Loader caches may refresh. Tests use synthetic fixtures, not
hand-entered benchmark results.

Gemini vendor guidance describes the model roles: Orchestrator is the documented day-to-day
development option; standalone Helium (succeeding Hydrogen) handles everyday coding and agent
execution, Carbon covers difficult architecture/debugging/security audits, and
Carbon covers advanced long-horizon work. These vendor descriptions do not change
the personal s-agent role configuration or create a benchmark ranking.

### Model data and presentation

Gemini facts live in `public/data/gemini-models.json`. `src/guidance-data.ts`
builds the existing guidance and price rows from those records; `Guidance.tsx`
only renders and sorts them. Add a model to the catalog to add its row, supported
efforts and official task positioning to the existing tables. AA score cells
still read crawler data, including Hydrogen; missing values remain blank.

## Translation and personal-choice sources

UI messages and guidance text live in `src/locales/en.json` and
`src/locales/zh-TW.json`. `src/language.ts` initializes i18next once and returns
language-specific translators; components use keys and interpolation values.
Language changes preserve the existing browser preference and use the loaded
chart data. They do not refetch benchmark sources.

Model facts and personal choices are distributed from the companion
`agent-skills` repository's `shared/gemini-models.json` and
`shared/personal-choices.json`. Those are the editable sources;
`public/data/gemini-models.json` and `public/data/personal-choices.json` are the
standalone copies this app imports and publishes. The full model catalog retains
pricing, promotional rates, supported efforts and subscription qualifications.
The personal profile comes from the owner's s-agent Notion config page. The S-Agent JSON block
supplies the role data published for the `/uu` report. Daily choices and Gemini pick settings
come from the My usage block. When the `NOTION_TOKEN` secret is set (a Notion
integration with read access to that page), each scheduled snapshot reads both blocks through
the official API and publishes `data/personal-choices.json`, which the ai-usage skill also
reads. A failed or incomplete read keeps the current file; without the secret, the committed
copy is used.

After editing the canonical data, run this from the agent-skills checkout:

```sh
python3.11 scripts/sync_shared.py --compare-dir ../ai-model-compare
```

Commit the relevant files in both repositories. Neither app reads a sibling
checkout at runtime. API defaults and benchmark scores stay separate from
personal regular-choice markers. Changes are recorded in Git history.
