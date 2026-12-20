import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"
import { buildPersonal, displayModel, loadPersonal } from "../server/personal.mjs"

const previous = JSON.parse(await readFile(new URL("../public/data/personal-choices.json", import.meta.url), "utf8"))
const pick = (model, effort = "high") => ({ model, effort })
const agent = { schema_version: 1, roles: Object.fromEntries(Object.keys(previous.roles).map((id) => [id, {
  codex: pick("gpt-6.2-sol"), claude: pick("claude-opus-5-5"), gemini: pick(id === "security" ? "gemini-4-carbon" : "gemini-4-argon"),
}])) }
const usage = {
  schema_version: 1,
  daily: [{ provider: "codex", model: "GPT-6.2 Sol", label: "GPT-6.2-Sol", effort: "high" },
    { provider: "gemini", model: "Gemini Hydrogen", effort: "high" }],
  excludedGeminiPicks: ["gemini-4-argon"],
}

test("Notion model IDs become the names the report and page already use", () => {
  assert.equal(displayModel("claude-opus-5-5"), "Opus 5.5")
  assert.equal(displayModel("claude-sonnet-5-5"), "Sonnet 5.5")
  assert.equal(displayModel("gpt-6.2-sol"), "GPT-6.2-Sol")
  assert.equal(displayModel("gpt-6-astra"), "GPT-6-Astra")
  assert.equal(displayModel("gemini-4-argon"), "Gemini Argon")
  assert.equal(displayModel("gemini-helium"), "Gemini Helium")
  assert.equal(displayModel("gemini-3.8-flash"), "Gemini 3.8 Flash")
  assert.equal(displayModel("something-new"), "something-new")
})

test("roles come only from the s-agent block and keep their names", () => {
  const withLegacy = structuredClone(agent)
  withLegacy.roles.planner = { codex: pick("gpt-6.2-sol"), claude: pick("claude-opus-5-5"), gemini: pick("gemini-4-neon") }
  const next = buildPersonal([withLegacy, usage], previous)
  assert.deepEqual(next.roles.reviewer, { ...previous.roles.reviewer,
    models: { anth: ["Opus 5.5", "high"], oai: ["GPT-6.2-Sol", "high"], gemini: ["Gemini Argon", "high"] } })
  assert.deepEqual(next.roles.security.models.gemini, ["Gemini Carbon", "high"])
  assert.deepEqual(Object.keys(next.roles), ["reviewer", "security"])
  assert.deepEqual(next.daily, usage.daily)
  assert.deepEqual(Object.keys(next), ["daily", "roles", "excludedGeminiPicks", "keyShare"])
  assert.deepEqual(next.keyShare, previous.keyShare)
})

test("keyShare block replaces the previous Important Note and rejects malformed entries", () => {
  const share = {
    schema_version: 1,
    keyShare: {
      tag: { en: "2026-12-08 · Update", zh: "2026-12-08 · 更新" },
      items: [{ lead: { en: "CLI", zh: "CLI" }, body: { en: "Use `/compact`.", zh: "用 `/compact`。" } }],
      sources: [{ label: { en: "Docs", zh: "文件" }, url: "https://example.com/docs" }],
    },
  }
  const next = buildPersonal([agent, usage, share], previous)
  assert.deepEqual(next.keyShare, share.keyShare)
  assert.throws(() => buildPersonal([agent, usage, { keyShare: { ...share.keyShare, sources: [{ label: { en: "Bad", zh: "壞" }, url: "javascript:alert(1)" }] } }], previous), /https/)
  assert.throws(() => buildPersonal([agent, usage, { keyShare: { ...share.keyShare, items: [] } }], previous), /items/)
})

test("a Gemini role shows its configured effort with no optional range", () => {
  const hydrogen = structuredClone(agent)
  hydrogen.roles.reviewer.gemini = pick("gemini-4-hydrogen", "medium")
  const next = buildPersonal([hydrogen, usage], previous)
  assert.deepEqual(next.roles.reviewer.models.gemini, ["Gemini Hydrogen", "medium"])
  assert.deepEqual(next.roles.security.models.gemini, ["Gemini Carbon", "high"])
  assert.deepEqual(next.roles.reviewer.models.oai, ["GPT-6.2-Sol", "high"])
})

test("a half-edited page is rejected as a whole", () => {
  assert.throws(() => buildPersonal([agent], previous), /both/)
  assert.throws(() => buildPersonal([agent, { ...usage, daily: [usage.daily[0]] }], previous), /gemini/)
  const missing = structuredClone(agent)
  delete missing.roles.reviewer.claude
  assert.throws(() => buildPersonal([missing, usage], previous), /reviewer lacks claude/)
})

test("code blocks are read across pages and non-JSON blocks are skipped", async () => {
  const code = (value) => ({ type: "code", code: { rich_text: [{ plain_text: value }] } })
  const pages = [
    { results: [{ type: "paragraph" }, code(JSON.stringify(agent)), code("npx skills add x")], has_more: true, next_cursor: "c2" },
    { results: [code(JSON.stringify(usage))], has_more: false },
  ]
  const urls = []
  const fetchImpl = async (url, { headers }) => {
    urls.push(url)
    assert.equal(headers.authorization, "Bearer secret")
    return { ok: true, json: async () => pages.shift() }
  }
  const next = await loadPersonal(previous, "secret", fetchImpl)
  assert.equal(next.daily[0].model, "GPT-6.2 Sol")
  assert.match(urls[1], /start_cursor=c2/)
  await assert.rejects(loadPersonal(previous, "bad", async () => ({ ok: false, status: 401 })), /HTTP 401/)
})
