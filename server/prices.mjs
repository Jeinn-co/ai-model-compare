import { GEMINI_MODELS } from "./gemini.mjs"

// Standard API list prices per 1M tokens, read from each vendor's own pricing page (the
// Markdown copy each docs site serves). The price table, the AA cost axis and the release
// trends all read the result, public/data/prices.json, so there is one copy of every price.
// A model a vendor no longer prices is left out, and the price table drops it.
export const PRICE_PAGES = {
  claude: "https://platform.claude.com/docs/en/about-claude/pricing.md",
  codex: "https://developers.openai.com/api/docs/pricing.md",
  gemini: "https://aistudio.google.com/docs/pricing.md",
}

const dollars = (cell) => {
  const match = cell?.match(/\$\s*([\d,]+(?:\.\d+)?)/)
  return match ? Number(match[1].replace(/,/g, "")) : null
}

const cells = (line) => line.split("|").slice(1, -1).map((cell) => cell.trim())

// Claude: the model pricing table. Columns: model, base input, cache writes (2), cache hits, output.
// Haiku 5.5 has a row up to 100,000 prompt tokens and one above; the first is its list price.
export function claudePrices(markdown) {
  const prices = {}
  for (const line of markdown.split("\n")) {
    if (!line.startsWith("| Claude ")) continue
    const row = cells(line)
    const name = row[0].match(/^(Claude [A-Z][a-z]+ \d+(?:\.\d+)?)(?: \(for prompts (up to|over) ([\d,]+) tokens\))?$/)
    if (!name || row.length < 6) continue
    const [, model, tier, limit] = name
    const input = dollars(row[1]), output = dollars(row.at(-1)), cachedInput = dollars(row[4])
    if (input == null || output == null) continue
    if (tier === "over") {
      if (prices[model]) prices[model].longPrompt = { over: Number(limit.replace(/,/g, "")), input, output }
    } else if (!prices[model]) {
      prices[model] = { input, output, ...(cachedInput != null ? { cachedInput } : {}) }
    }
  }
  return prices
}

// OpenAI: the first table under "Standard pricing data"; short-context input and output.
export function codexPrices(markdown) {
  const start = markdown.indexOf("### Standard pricing data")
  if (start === -1) return {}
  const prices = {}
  for (const line of markdown.slice(start).split("\n").slice(1)) {
    if (line.startsWith("###")) break
    const row = cells(line)
    const slug = row[0]?.match(/^gpt-(\d+(?:\.\d+)?)-([a-z]+)$/)
    if (!slug) continue
    const input = dollars(row[1]), output = dollars(row[2]), cachedInput = dollars(row[3])
    if (input == null || output == null) continue
    prices[`GPT-${slug[1]} ${slug[2][0].toUpperCase()}${slug[2].slice(1)}`] = { input, output, ...(cachedInput != null ? { cachedInput } : {}) }
  }
  return prices
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const isoDate = (text) => {
  const [, month, day, year] = text.match(/([A-Z][a-z]+) (\d{1,2}), (\d{4})/) ?? []
  const index = MONTHS.indexOf(month)
  return index === -1 ? null : `${year}-${String(index + 1).padStart(2, "0")}-${day.padStart(2, "0")}`
}

// A paid-tier cell is either one price or an introductory one with its end date
// ("$0.75 through December 31, 2026. $1.50 starting January 1, 2027."): the list price is
// the one that stays.
function paidCell(cell) {
  const offer = cell?.match(/\$\s*([\d,.]+) through ([A-Z][a-z]+ \d{1,2}, \d{4})/)
  const later = cell?.match(/\$\s*([\d,.]+) starting/)
  if (offer && later) return { list: Number(later[1].replace(/,/g, "")), offer: Number(offer[1].replace(/,/g, "")), through: isoDate(offer[2]) }
  const list = dollars(cell)
  return list == null ? null : { list }
}

// Google: one "## Gemini …" section per model; the paid-tier cell of the Standard tab's
// "Input price", "Output price" and "Context caching price" rows (Markdoc table: a row per
// "---" block, a cell per "* " line, continued by the lines under it).
export function geminiPrices(markdown) {
  const prices = {}
  for (const section of markdown.split(/\n(?=## )/)) {
    const id = section.match(/^## Gemini[^\n]*\{% id="(gemini-[a-z0-9.-]+)" %\}/)?.[1]
    if (!id) continue
    const standard = section.split('{% tab title="Standard" %}')[1]?.split("{% /tab %}")[0]
    if (!standard) continue
    const rows = standard.split(/\n\s*---\s*\n/).map((block) => {
      const row = []
      for (const line of block.split("\n").map((l) => l.trim()).filter(Boolean)) {
        if (line.startsWith("* ")) row.push(line.slice(2))
        else if (row.length && !line.startsWith("{%")) row[row.length - 1] += ` ${line}`
      }
      return row
    })
    const paid = (label) => paidCell(rows.find((row) => row[0]?.startsWith(label))?.at(-1))
    const input = paid("Input price"), output = paid("Output price"), cached = paid("Context caching price")
    if (!input || !output) continue
    prices[id] = {
      input: input.list, output: output.list,
      ...(cached ? { cachedInput: cached.list } : {}),
      ...(input.offer != null && output.offer != null
        ? { introductory: { input: input.offer, output: output.offer, ...(cached?.offer != null ? { cachedInput: cached.offer } : {}), through: input.through } }
        : {}),
    }
  }
  return prices
}

// Gemini models Antigravity offers on a consumer plan (Free & Plus, Pro or Ultra), in its
// reasoning-model table; Enterprise-only rows are older models kept for business accounts.
export const ANTIGRAVITY_MODELS = "https://antigravity.google/docs/models.md"
export function geminiCurrent(markdown) {
  const ids = []
  for (const line of markdown.split("\n")) {
    const row = cells(line)
    // Rows may start with a provider icon: ![](/assets/.../gemini.png)[Gemini 4 Neon](...)
    const name = row[0]?.replace(/^!\[[^\]]*\]\([^)]*\)/, "").match(/^\[(Gemini [^\]]+)\]/)?.[1]
    if (!name || !row.slice(1, 4).some((cell) => cell.includes("✅"))) continue
    ids.push(name.toLowerCase().replace(/\s+/g, "-"))
  }
  return ids
}

async function page(url) {
  const response = await fetch(url, { headers: { "user-agent": "ai-model-compare-snapshot" } })
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
  return response.text()
}

// The price table lists each vendor's current models (Claude and Codex from loadOfficial,
// Gemini from Antigravity) that its pricing page prices. Every list must parse to at least
// one model, or the whole check fails and the previous prices stay.
export async function loadPrices(official) {
  const parse = { claude: claudePrices, codex: codexPrices, gemini: geminiPrices }
  const models = {}
  for (const [vendor, url] of Object.entries(PRICE_PAGES)) {
    const found = parse[vendor](await page(url))
    if (!Object.keys(found).length) throw new Error(`${url}: no model prices found; the page layout may have changed`)
    models[vendor] = found
  }
  const gemini = geminiCurrent(await page(ANTIGRAVITY_MODELS))
  if (!gemini.length) throw new Error(`${ANTIGRAVITY_MODELS}: no current Gemini models found`)
  const current = {
    claude: [...official.claude].map((name) => `Claude ${name}`),
    codex: [...official.codex],
    gemini,
  }
  // Keep only prices something reads: current models, plus Gemini catalog models the charts cost.
  const keep = { ...current, gemini: [...new Set([...gemini, ...GEMINI_MODELS.map(({ id }) => id)])] }
  const kept = Object.fromEntries(Object.entries(models).map(([vendor, found]) =>
    [vendor, Object.fromEntries(keep[vendor].filter((name) => found[name]).map((name) => [name, found[name]]))]))
  return { sources: { ...PRICE_PAGES, geminiModels: ANTIGRAVITY_MODELS }, current, models: kept }
}
