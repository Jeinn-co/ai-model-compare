import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { isDeepStrictEqual } from "node:util"

export const SOURCE = "https://huggingface.co/spaces/harness-hub/harness-leaderboard"
const API = "https://harness-hub-harness-leaderboard.hf.space/api/index"
const CACHE = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "harness-cache.json")

const round = (value, digits = 2) => (Number.isFinite(value) ? Number(value.toFixed(digits)) : null)

export function rowsFromIndex(payload) {
  const harnesses = payload?.leaderboard?._all?.stages?.full?.efforts?._all?.harnesses
  if (!harnesses || typeof harnesses !== "object") return []
  const meta = payload?.config?.harnesses ?? {}
  const rows = []
  for (const [id, entry] of Object.entries(harnesses)) {
    const overall = entry?.overall
    const macro = entry?.macro
    if (!Number.isFinite(overall) || !Number.isFinite(macro)) continue
    const info = meta[id] ?? {}
    const tb = entry.benchmarks?.["terminal-bench-2.1"]?.rate
    const ds = entry.benchmarks?.["deep-swe"]?.rate
    rows.push({
      id,
      rank: Number.isFinite(entry.rank) ? entry.rank : 0,
      overallRank: Number.isFinite(entry.overall_rank) ? entry.overall_rank : 0,
      name: info.display ?? id,
      vendor: info.vendor ?? "",
      color: info.color ?? "#64748b",
      overall: round(overall, 2),
      macro: round(macro * 100, 1),
      tb21: Number.isFinite(tb) ? round(tb * 100, 1) : null,
      deepswe: Number.isFinite(ds) ? round(ds * 100, 1) : null,
      cost: round(entry.cost_per_trial, 2),
      trials: Number.isFinite(entry.n_trials) ? entry.n_trials : 0,
      version: Array.isArray(entry.versions) && entry.versions.length ? entry.versions[0] : (info.version ?? null),
      ...(info.lens ? { lens: info.lens } : {}),
    })
  }
  rows.sort((a, b) => b.macro - a.macro || (a.rank || 999) - (b.rank || 999) || a.name.localeCompare(b.name))
  return rows
}

export function modelsFromIndex(payload) {
  const models = payload?.leaderboard
  if (!models || typeof models !== "object") return []
  const meta = payload?.config?.models ?? {}
  return Object.keys(models)
    .filter((id) => id !== "_all")
    .map((id) => meta[id]?.display ?? id)
}

async function readCache() {
  try {
    const data = JSON.parse(await readFile(CACHE, "utf8"))
    return data?.fetchedAt && Array.isArray(data.rows) ? data : null
  } catch {
    return null
  }
}

export async function loadHarness() {
  const cached = await readCache()
  try {
    const response = await fetch(API, { headers: { "user-agent": "ai-model-compare" } })
    if (!response.ok) throw new Error(String(response.status))
    const payload = await response.json()
    const rows = rowsFromIndex(payload)
    if (rows.length === 0) throw new Error("empty")
    const version = typeof payload?.generated_at === "string" ? payload.generated_at.slice(0, 10) : null
    const models = modelsFromIndex(payload)
    if (cached && isDeepStrictEqual(cached.rows, rows) && cached.version === version && isDeepStrictEqual(cached.models ?? [], models)) {
      return { changed: false, fetchedAt: cached.fetchedAt, source: SOURCE, version, models, rows }
    }
    const data = { fetchedAt: new Date().toISOString(), version, models, rows }
    await mkdir(dirname(CACHE), { recursive: true })
    await writeFile(CACHE, JSON.stringify(data))
    return { changed: true, fetchedAt: data.fetchedAt, source: SOURCE, version, models, rows }
  } catch (error) {
    if (cached) return { changed: false, fetchedAt: cached.fetchedAt, source: SOURCE, version: cached.version ?? null, models: cached.models ?? [], rows: cached.rows }
    throw error
  }
}
