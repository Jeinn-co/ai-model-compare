import { readFileSync } from "node:fs"

// Facts supplied and checked on 2026-11-13; benchmark figures come only from loaders.
export const GEMINI_MODELS = JSON.parse(readFileSync(new URL("../public/data/gemini-models.json", import.meta.url), "utf8")).models

// List prices come from prices.json, which the snapshot refreshes before the loaders run, so it
// is read on each call. "Gemini 4 Hydrogen" -> gemini-4-hydrogen.
const PRICES = new URL("../public/data/prices.json", import.meta.url)
export const geminiId = (name) => {
  const lower = name.toLowerCase()
  const hit = GEMINI_MODELS.find((m) => m.model.toLowerCase() === lower || m.id === lower)
  return hit ? hit.id : lower.replace(/\s+/g, "-")
}
export function geminiListPrice(id) {
  const price = JSON.parse(readFileSync(PRICES, "utf8")).models.gemini[id]
  return price ? { input: price.input, cachedInput: price.cachedInput ?? price.input, outputIncludingThinking: price.output } : null
}

// Match display names and API IDs, including source-specific punctuation/build suffixes.
// Google dropped the generation number ("4") from element-named Gemini models.
const GEMINI_ELEMENTS = ["Carbon", "Argon", "Neon", "Helium", "Hydrogen"]
export function modelName(name) {
  let out = name
  for (const el of GEMINI_ELEMENTS) {
    const re = new RegExp(`^(?:google[ /-]+)?gemini[ ._-]*(?:4[ ._-]*)?${el}(?:[ ._-](?:preview|\\d{4}(?:[ ._-]\\d{2}){0,2}))?(?=$|[ (]|-(?:minimal|low|medium|high|xhigh)$)`, "i")
    out = out.replace(re, `Gemini ${el}`)
  }
  return out.replace(new RegExp(`^(Gemini (?:${GEMINI_ELEMENTS.join("|")}))-(minimal|low|medium|high|xhigh)$`, "i"),
    (_, model, effort) => `${model} ${effort.toLowerCase() === "xhigh" ? "Extra High" : effort[0].toUpperCase() + effort.slice(1).toLowerCase()}`)
}

export function hydrogenCostPerTask({ input, cachedInput = 0, output, tasks = 1 }) {
  // Output includes thinking. Total tokens alone cannot identify the input/output split.
  if (![input, cachedInput, output].every((n) => Number.isFinite(n) && n >= 0)
      || cachedInput > input || !Number.isFinite(tasks) || tasks <= 0) return null
  const price = geminiListPrice("gemini-4-hydrogen")
  return ((input - cachedInput) * price.input + cachedInput * price.cachedInput
    + output * price.outputIncludingThinking) / 1e6 / tasks
}

// AA prices each task at the tariff it lists, which may be introductory. Charts use list
// prices, so each billed part is rescaled to the list rate; promotions stay in the notes.
export function listPriceAaCost(variant, modelName) {
  const cost = variant.intelligenceIndexCostPerTask?.cost
  const list = geminiListPrice(geminiId(modelName))
  if (!list) return cost?.total ?? null
  if (!cost) return null
  const ratio = (part, listed, rate) => (part > 0 ? (listed > 0 ? part * rate / listed : NaN) : 0)
  // Cache writes are billed at the input rate.
  const total = ratio(cost.nonCacheInput, variant.price1mInputTokens, list.input)
    + ratio(cost.cacheWrite, variant.price1mInputTokens, list.input)
    + ratio(cost.cacheRead, variant.cacheHitPrice, list.cachedInput)
    + ratio(cost.output, variant.price1mOutputTokens, list.outputIncludingThinking)
  return Number.isFinite(total) ? total : null
}
