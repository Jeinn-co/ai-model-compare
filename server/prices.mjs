// Standard API list prices per 1M tokens, read from each vendor's own pricing page (the
// Markdown copy each docs site serves). The price table, the AA cost axis and the release
// trends all read the result, public/data/prices.json, so there is one copy of every price.
// A model a vendor no longer prices is left out, and the price table drops it.
export const PRICE_PAGES = {
  claude: "https://platform.claude.com/docs/en/about-claude/pricing.md",
  codex: "https://developers.openai.com/api/docs/pricing.md",
  gemini: "https://aistudio.google.com/docs/pricing.md",
  grok: "https://docs.x.ai/developers/models.md",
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

// Google: one "## Gemini …" section per model; the paid-tier cell of the Standard table's
// "Input price", "Output price" and "Context caching price" rows (HTML table or legacy Markdoc).
const GEMINI_NON_TEXT = /-(?:live|translate|transcribe|tts|image|audio|embedding|robotics|decision|nano-banana)/i
const stripHtml = (text) => text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()

function geminiStandardRows(section) {
  const html = section.split(/\nStandard\s*\n/)[1]?.match(/<table[\s\S]*?<\/table>/)?.[0]
  if (html) {
    return [...html.matchAll(/<tr[\s\S]*?<\/tr>/g)].map((tr) =>
      [...tr[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((cell) => stripHtml(cell[1])))
  }
  const markdoc = section.split('{% tab title="Standard" %}')[1]?.split("{% /tab %}")[0]
  if (!markdoc) return []
  return markdoc.split(/\n\s*---\s*\n/).map((block) => {
    const row = []
    for (const line of block.split("\n").map((l) => l.trim()).filter(Boolean)) {
      if (line.startsWith("* ")) row.push(line.slice(2))
      else if (row.length && !line.startsWith("{%")) row[row.length - 1] += ` ${line}`
    }
    return row
  })
}

export function geminiPrices(markdown) {
  const prices = {}
  for (const section of markdown.split(/\n(?=## )/)) {
    const id = section.match(/^## Gemini[^\n]*(?:\{#|\{% id=")(gemini-[a-z0-9.-]+)(?:\}|" %\})/)?.[1]
    if (!id || GEMINI_NON_TEXT.test(id)) continue
    const rows = geminiStandardRows(section)
    if (!rows.length) continue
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

// xAI: "### Text API Pricing" table. Rows pair "< 200k" (base) and "≥ 200k" (longPrompt).
const grokName = (slug) => {
  const clean = slug.replace(/-0\d{3}(?=-|$)/, "")
  return clean.split("-").map((word, i) => (i === 0 ? "Grok" : word[0].toUpperCase() + word.slice(1))).join(" ")
    .replace(/^Grok (\d)/, "Grok $1")
}

export function grokPrices(markdown) {
  const start = markdown.indexOf("### Text API Pricing")
  if (start === -1) return {}
  const prices = {}
  for (const line of markdown.slice(start).split("\n").slice(1)) {
    if (line.startsWith("###")) break
    const row = cells(line)
    const match = row[0]?.match(/^(grok-[a-z0-9.-]+)\s*\((<|≥|>=)\s*(\d+)k\s+prompt tokens\)$/i)
    if (!match || row.length < 5) continue
    const [, slug, cmp, limitK] = match
    const model = grokName(slug)
    const input = dollars(row[2]), cachedInput = dollars(row[3]), output = dollars(row[4])
    if (input == null || output == null) continue
    if (cmp === "<") {
      prices[model] = { input, output, ...(cachedInput != null ? { cachedInput } : {}) }
    } else if (prices[model]) {
      prices[model].longPrompt = { over: Number(limitK) * 1000, input, output }
    }
  }
  return prices
}

async function page(url) {
  const response = await fetch(url, { headers: { "user-agent": "ai-model-compare-snapshot" } })
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
  return response.text()
}

// The price table lists every API-priced model from each vendor's pricing page. Every
// pricing page must parse to at least one model, or the check fails and previous prices stay.
export async function loadPrices() {
  const parse = { claude: claudePrices, codex: codexPrices, gemini: geminiPrices, grok: grokPrices }
  const models = {}
  for (const [vendor, url] of Object.entries(PRICE_PAGES)) {
    const found = parse[vendor](await page(url))
    if (!Object.keys(found).length) throw new Error(`${url}: no model prices found; the page layout may have changed`)
    models[vendor] = found
  }
  const current = Object.fromEntries(Object.entries(models).map(([vendor, found]) => [vendor, Object.keys(found)]))
  return { sources: { ...PRICE_PAGES }, current, models }
}
