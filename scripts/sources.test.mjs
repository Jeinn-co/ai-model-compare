import assert from "node:assert/strict"
import test from "node:test"
import { arenaRows } from "../server/arena.mjs"
import { rowsFromHtml, versionFromHtml } from "../server/tbench.mjs"

const entry = (label, effort, metrics, agent = "Claude Code") =>
  JSON.stringify({
    id: "7b805dbb-e77a-4d0a-892e-165f922f786c",
    leaderboard_id: "9f966760-00f1-424e-90f5-c964fb6f6091",
    rank: 1,
    metadata: { agent_display: { url: "https://x.test", label: agent }, model_display: { url: "https://x.test", label }, reasoning_effort: effort },
    metrics,
  })

test("Terminal-Bench rows are per task, keep the agent, and skip uncosted or unsupported entries", () => {
  const page = `"title":"Terminal-Bench 4.0" ${[
    entry("Opus 5.5", "max", { accuracy: 64.85, n_trials: 330, total_cost_usd: 4718.65, total_tokens: 8034082467, accuracy_ci95_half_width: 3.11 }),
    entry("Opus 5.5", "max", { accuracy: 60, n_trials: 330, total_cost_usd: 1 }),
    entry("Grok 4.7", "none", { accuracy: 35.76, n_trials: 330, total_cost_usd: 118.8 }),
    entry("Muse Spark 1.3", "xhigh", { accuracy: 14.55, n_trials: 330, total_cost_usd: 0 }, "Muse Code"),
    entry("Qwen4 Max", "max", { accuracy: 26.97, n_trials: 330, total_cost_usd: 4636.5 }),
    entry("Solar Mini 4.5", "max", { accuracy: 20.0, n_trials: 330, total_cost_usd: 100 }),
  ].join(",")}`
  // The page embeds the rows as escaped JSON, which page() unescapes before parsing.
  const rows = rowsFromHtml(page)
  assert.equal(versionFromHtml(page), "4.0")
  assert.deepEqual(rows.map((row) => row.label), ["Opus 5.5 Max", "Grok 4.7 None", "Qwen4 Max Max"])
  assert.equal(rows[0].cost.toFixed(2), "14.30")
  assert.equal(rows[0].agent, "Claude Code")
  assert.equal(rows[0].ci, 3.11)
  assert.equal(rows[1].effort, "None")
  assert.equal(rows[2].provider, "qwen")
  assert.deepEqual(rows.map((row) => row.rank), [1, 2, 3])
})

test("LMArena rows keep LMArena's name and rank and drop unsupported families", () => {
  const item = (model_name, rank) => ({ model_name, rank, rating: 1500, rating_lower: 1495, rating_upper: 1505, vote_count: 10, leaderboard_publish_date: "2026-10-22" })
  const rows = arenaRows("text", [item("Claude Opus 5.5 (High)", 2), item("Qwen4 Max", 15), item("Solar Mini 4.5", 22), item("Grok 4.20 (Reasoning, 0309)", 40)])
  assert.deepEqual(rows.map((row) => [row.name, row.provider, row.rank]), [["Opus 5.5 (High)", "claude", 2], ["Qwen4 Max", "qwen", 15], ["Grok 4.20 (Reasoning, 0309)", "grok", 40]])
})
