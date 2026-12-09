// Writes the chart data for the static site: public/data/<source>.json, one per source.
// The GitHub Pages workflow checks every source every 8 hours. Unchanged chart data
// leaves the published snapshot (including its update time) untouched. A failed source
// keeps its last valid snapshot; without one, the run fails. Claude and Codex rows are
// limited to the models each vendor currently lists; if that check fails, every source
// keeps its last snapshot. List prices (prices.json) are checked the same way. A source that
// cannot be refreshed keeps its data and is reported as stale, which fails the workflow run
// after it publishes.
import { appendFile, mkdir, readFile, realpath, writeFile } from "node:fs/promises"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { isDeepStrictEqual } from "node:util"
import { loadAa, loadAaCoding } from "../server/aa.mjs"
import { loadArena } from "../server/arena.mjs"
import { loadBench } from "../server/bench.mjs"
import { loadHarness } from "../server/harness.mjs"
import { keepOfficial, loadOfficial } from "../server/official.mjs"
import { loadPersonal } from "../server/personal.mjs"
import { loadPrices } from "../server/prices.mjs"
import { loadTbench } from "../server/tbench.mjs"
import { loadTimeline } from "../server/timeline.mjs"

const OUT = new URL("../public/data/", import.meta.url)
const SOURCES = { aa: loadAa, aacoding: loadAaCoding, cursorbench: loadBench, tbench: loadTbench, arena: loadArena, harness: loadHarness, timeline: loadTimeline }
// My usage and role choices come from Notion only when the workflow provides a token.
const PERSONAL = process.env.NOTION_TOKEN ? (previous) => loadPersonal(previous, process.env.NOTION_TOKEN) : null

async function readSnapshot(file) {
  try {
    const snapshot = JSON.parse(await readFile(file, "utf8"))
    return snapshot?.fetchedAt && snapshot.source && Array.isArray(snapshot.rows) && snapshot.rows.length
      ? snapshot : null
  } catch {
    return null
  }
}

// A newer fetch time alone does not change the chart. Object property order also
// does not matter, but every row value and the benchmark version do.
function chartData({ source, version = null, models = [], scoreSource = null, priceSource = null, rows }) {
  return { source, version, models, scoreSource, priceSource, rows }
}

export async function runSnapshot({ out = OUT, sources = SOURCES, official = loadOfficial, personal = PERSONAL, prices = loadPrices, dryRun = false } = {}) {
  await mkdir(out, { recursive: true })
  let failed = 0
  let changed = false
  // Any source that could not be refreshed this run; the workflow reports it after publishing.
  const stale = []
  const checkedAt = new Date().toISOString()
  const results = []
  console.log(`Checking sources at ${checkedAt}`)
  const current = await official().catch((error) => error)
  if (current instanceof Error) {
    console.warn(`official models: ${current.message}`)
    stale.push("official models")
  }
  if (prices) {
    // Before the chart sources: their Gemini costs use these list prices. The committed file
    // is the fallback; a failed check keeps it.
    const file = new URL("prices.json", out)
    try {
      if (current instanceof Error) throw new Error(`official model check failed (${current.message})`)
      const previous = JSON.parse(await readFile(file, "utf8"))
      const loaded = await prices(current)
      const { updatedAt, ...was } = previous
      if (isDeepStrictEqual(was, loaded)) {
        results.push({ id: "prices", status: "unchanged", updatedAt })
      } else {
        if (!dryRun) await writeFile(file, `${JSON.stringify({ updatedAt: checkedAt, ...loaded }, null, 2)}\n`)
        changed = true
        results.push({ id: "prices", status: "updated", updatedAt: checkedAt })
      }
      console.log(`prices: ${results.at(-1).status}`)
    } catch (error) {
      stale.push("prices")
      results.push({ id: "prices", status: "fetch failed; keeping previous data", updatedAt: null })
      console.warn(`prices: ${error.message}; keeping the previous prices`)
    }
  }
  for (const [id, load] of Object.entries(sources)) {
    const file = new URL(`${id}.json`, out)
    const previous = await readSnapshot(file)
    try {
      const modelFiltered = id !== "timeline" && id !== "harness"
      if (current instanceof Error && modelFiltered) throw new Error(`official model check failed (${current.message})`)
      const loaded = await load()
      const { fetchedAt, source, version, models, scoreSource, priceSource } = loaded
      const rows = Array.isArray(loaded.rows) && modelFiltered ? keepOfficial(loaded.rows, current) : loaded.rows
      if (!fetchedAt || !source || !Array.isArray(rows) || !rows.length) throw new Error("invalid or empty snapshot")
      const next = { fetchedAt, source, ...(version ? { version } : {}), ...(models ? { models } : {}),
        ...(scoreSource ? { scoreSource } : {}), ...(priceSource ? { priceSource } : {}), rows }
      if (previous && isDeepStrictEqual(chartData(previous), chartData(next))) {
        results.push({ id, status: "unchanged", updatedAt: previous.fetchedAt })
        console.log(`${id}: unchanged; last updated ${previous.fetchedAt}`)
        continue
      }
      if (!dryRun) await writeFile(file, JSON.stringify(next))
      changed = true
      results.push({ id, status: "updated", updatedAt: fetchedAt })
      console.log(`${id}: ${rows.length} rows, fetched ${fetchedAt}${version ? `, version ${version}` : ""}`)
    } catch (error) {
      stale.push(id)
      if (previous) {
        results.push({ id, status: "fetch failed; keeping previous data", updatedAt: previous.fetchedAt })
        console.warn(`${id}: ${error.message}; keeping the previous snapshot`)
      } else {
        results.push({ id, status: "fetch failed; no valid previous data", updatedAt: null })
        console.error(`${id}: ${error.message}; no previous snapshot to keep`)
        failed++
      }
    }
  }
  if (personal) {
    // The committed file is the fallback and supplies role names; a Notion failure keeps it.
    const file = new URL("personal-choices.json", out)
    try {
      const previous = JSON.parse(await readFile(file, "utf8"))
      const next = await personal(previous)
      if (isDeepStrictEqual(previous, next)) {
        results.push({ id: "personal", status: "unchanged", updatedAt: null })
      } else {
        if (!dryRun) await writeFile(file, `${JSON.stringify(next, null, 2)}\n`)
        changed = true
        results.push({ id: "personal", status: "updated", updatedAt: checkedAt })
      }
      console.log(`personal: ${results.at(-1).status}`)
    } catch (error) {
      stale.push("personal")
      results.push({ id: "personal", status: "fetch failed; keeping previous data", updatedAt: null })
      console.warn(`personal: ${error.message}; keeping the previous choices`)
    }
  }
  return { changed, failed, stale, checkedAt, results }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === await realpath(resolve(process.argv[1]))) {
  const dryRun = process.argv.includes("--dry-run")
  const { changed, failed, stale, checkedAt, results } = await runSnapshot({ dryRun })
  if (dryRun) console.log("Dry run: public snapshots were not written; loader caches may be refreshed.")
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `changed=${changed}\nstale=${stale.join(",")}\n`)
  if (process.env.GITHUB_STEP_SUMMARY) {
    const rows = results.map(({ id, status, updatedAt }) => `| ${id} | ${status} | ${updatedAt ?? "—"} |`).join("\n")
    await appendFile(process.env.GITHUB_STEP_SUMMARY,
      `## Source check\n\nChecked at ${checkedAt} (UTC).\n\n| Source | Result | Last data update (UTC) |\n| --- | --- | --- |\n${rows}\n\nChart data changed: **${changed}**.\n`)
  }
  process.exitCode = failed ? 1 : 0
}
