import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import test from "node:test"
import { runInNewContext } from "node:vm"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import ts from "typescript"
import { languageScope } from "./language-fixture.mjs"
import { retirements } from "./model-retirements-fixture.mjs"

const require = createRequire(import.meta.url)
const source = await readFile(new URL("../src/Guidance.tsx", import.meta.url), "utf8")
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
})

const dataSource = await readFile(new URL("../src/guidance-data.ts", import.meta.url), "utf8")
const catalog = JSON.parse(await readFile(new URL("../public/data/gemini-models.json", import.meta.url), "utf8"))
const personal = JSON.parse(await readFile(new URL("../public/data/personal-choices.json", import.meta.url), "utf8"))
const priceFile = JSON.parse(await readFile(new URL("../public/data/prices.json", import.meta.url), "utf8"))
const dataCode = ts.transpileModule(dataSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
const benchSource = await readFile(new URL("../src/bench.ts", import.meta.url), "utf8")
const bench = { exports: {} }
runInNewContext(ts.transpileModule(benchSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, { exports: bench.exports, require: (id) => id.endsWith("gemini-models.json") ? catalog : { version: "0" } })
const logoSource = await readFile(new URL("../src/logos.ts", import.meta.url), "utf8")
const logos = { exports: {} }
runInNewContext(ts.transpileModule(logoSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports: logos.exports, require: (id) => ({ default: id }) })

function renderGuidance({ sort = null, models = catalog, choices = personal, prices = priceFile, aaRows = [], language = "en" } = {}) {
  const translations = languageScope().exports
  const data = { exports: {} }
  runInNewContext(dataCode, { exports: data.exports, require: (id) => {
    if (id === "./bench") return bench.exports
    if (id === "./language") return translations
    if (id === "./model-retirements") return retirements
    if (id.endsWith("gemini-models.json")) return { default: models }
    if (id.endsWith("personal-choices.json")) return { default: choices }
    if (id.endsWith("prices.json")) return { default: prices }
    return require(id)
  } })
  const module = { exports: {} }
  runInNewContext(outputText, { module, exports: module.exports, require: (id) => {
    if (id === "react") return { useState: () => [sort, () => {}] }
    if (id === "./bench") return { providerById: () => ({ color: "#3186ff" }) }
    if (id === "./guidance-data") return data.exports
    if (id === "./logos") return logos.exports
    if (id.endsWith(".svg")) return { default: id }
    return require(id)
  } })
  return renderToStaticMarkup(React.createElement(module.exports.default, {
    t: translations.createTranslator(language), aaRows,
  }))
}

// The model-choice table has one <tbody> per CLI in GUIDANCE order (claude, codex, gemini).
function guidanceBodies(markup) {
  const table = markup.match(/<table class="guidance-table"[^>]*>([\s\S]*?)<\/table>/)[1]
  return [...table.matchAll(/<tbody[^>]*>([\s\S]*?)<\/tbody>/g)].map((m) => m[1])
}

function geminiGuidance(markup) {
  return guidanceBodies(markup).at(-1)
}

function priceRows(markup) {
  const body = [...markup.matchAll(/<tbody>([\s\S]*?)<\/tbody>/g)].at(-1)[1]
  return [...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1])
}

test("the price table lists current models that have a list price, new ones included", () => {
  // Synthetic prices: Carbon loses its price, and a new current Gemini model gets one.
  const prices = structuredClone(priceFile)
  delete prices.models.gemini["gemini-4-carbon"]
  prices.current.gemini.push("gemini-fixture")
  prices.models.gemini["gemini-fixture"] = { input: 2, output: 9 }
  const rows = priceRows(renderGuidance({ prices }))
  assert.ok(!rows.some((row) => row.includes("Gemini Carbon")))
  const fixture = rows.find((row) => row.includes("Gemini Fixture"))
  assert.ok(fixture && fixture.includes(">$2<") && fixture.includes(">$9<") && fixture.includes("<td></td>"))
  const hydrogen = rows.find((row) => row.includes("Gemini Hydrogen"))
  assert.ok(hydrogen.includes(">$1.50<") && hydrogen.includes(">$7.50<"))
})

test("price rows run by vendor, then strongest line, then newest version, whatever the file order", () => {
  const prices = structuredClone(priceFile)
  prices.current.claude.reverse()
  prices.current.codex.reverse()
  const rows = priceRows(renderGuidance({ prices }))
  const positions = ["Claude Fable 5.2", "Claude Fable 5.1", "Claude Opus 5.6", "Claude Opus 5.5", "Claude Sonnet 5.6",
    "Claude Haiku 5.5", "GPT-6.3 Astra", "GPT-6.2 Astra", "GPT-6.2 Sol", "GPT-6.1 Terra", "GPT-6 Luna", "Grok 4.7", "Grok 4.6",
    "Gemini Carbon", "Gemini Neon"].map((model) => rows.findIndex((row) => row.includes(model)))
  assert.ok(positions.every((position) => position >= 0))
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b))
})

test("a catalog model addition reaches both existing tables and uses source scores", () => {
  // Synthetic data proves that adding a model needs no presentation change.
  const models = structuredClone(catalog)
  models.models.push({ id: "gemini-fixture", model: "Gemini Fixture", efforts: ["high"],
    defaultEffort: "high", useCases: ["Fixture task", "測試任務"] })
  const prices = structuredClone(priceFile)
  prices.current.gemini.push("gemini-fixture")
  prices.models.gemini["gemini-fixture"] = { input: 2, output: 9 }
  const aaRows = [{ model: "Gemini Fixture", effort: "High", score: 42, cost: 1, provider: "gemini" }]
  const markup = renderGuidance({ models, prices, aaRows })
  const fixtureRow = priceRows(markup).find((row) => row.includes("Gemini Fixture"))
  assert.ok(fixtureRow && fixtureRow.includes("42.0"))
  const fixtureGuidance = [...geminiGuidance(markup).matchAll(/<li([^>]*)>([\s\S]*?)<\/li>/g)]
    .find((match) => match[2].includes("Gemini Fixture"))
  assert.ok(fixtureGuidance && !fixtureGuidance[1].includes("guidance-pick"))
})

test("Gemini guidance shows current rates and keeps API-callable models", () => {
  for (const language of ["en", "zh"]) {
    const promotionLabel = language === "zh" ? "5 折" : "50% off"
    const markup = renderGuidance({ language })
    assert.doesNotMatch(geminiGuidance(markup), /Gemini Argon/)
    assert.match(markup, /Gemini 3\.8 Flash/)
    const rows = [...geminiGuidance(markup).matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map(match => match[1])
    for (const [model, input, output] of [
      ["Gemini Hydrogen", "$1.50", "$7.50"],
      ["Gemini Carbon", "$4", "$20"],
      ["Gemini Neon", "$3", "$15"],
    ]) {
      const row = rows.find(row => row.includes(model + (language === "zh" ? "：" : ":")))
      // Prices live only in the price table below, not in the guidance description.
      assert.ok(row && !row.includes("guidance-money") && !row.includes("$"), model)
      assert.ok(!row.includes("introductory") && !row.includes("推廣期"))
      const priceRow = priceRows(markup).find(row => row.includes(model))
      for (const value of [input, output]) assert.ok(priceRow.includes(`>${value}<`))
      assert.ok(!priceRow.includes(promotionLabel))
    }
  }
})

test("CLI model and effort highlights map dynamically from personal-choices.json", () => {
  const pickedTexts = (body) =>
    [...body.matchAll(/<li class="guidance-pick">([\s\S]*?)<\/li>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""))

  const [claudeBody, codexBody, geminiBody] = guidanceBodies(renderGuidance())
  assert.match(claudeBody, /Claude Opus 5\.6 · effort/)
  assert.match(codexBody, /GPT-6\.3 Astra · reasoning effort/)
  assert.match(geminiBody, /Gemini Neon · effort/)
  assert.ok(pickedTexts(claudeBody).some((t) => t.startsWith("Opus 5.6:")))
  assert.ok(pickedTexts(claudeBody).some((t) => t.startsWith("high ·")))
  assert.ok(pickedTexts(codexBody).some((t) => t.startsWith("GPT-6.3 Astra:")))
  assert.ok(!pickedTexts(codexBody).some((t) => t.startsWith("GPT-6.2 Sol:")))
  assert.ok(pickedTexts(codexBody).some((t) => t.startsWith("high ·")))
  assert.ok(pickedTexts(geminiBody).some((t) => t.startsWith("Gemini Neon:")))
  assert.ok(pickedTexts(geminiBody).some((t) => t.startsWith("high ·")))

  const customChoices = structuredClone(personal)
  customChoices.daily = [
    { provider: "claude", model: "claude-sonnet-5-6", effort: "medium" },
    { provider: "codex", model: "GPT-6.2-Sol", effort: "medium" },
    { provider: "gemini", model: "gemini-helium", effort: "medium" },
  ]
  const [c2, o2, g2] = guidanceBodies(renderGuidance({ choices: customChoices }))
  assert.match(c2, /Claude Sonnet 5\.6 · effort/)
  assert.match(o2, /GPT-6\.2 Sol · reasoning effort/)
  assert.match(g2, /Gemini Helium · effort/)
  assert.ok(pickedTexts(c2).some((t) => t.startsWith("Sonnet 5.6:")))
  assert.ok(pickedTexts(c2).some((t) => t.startsWith("medium ·")))
  assert.ok(pickedTexts(o2).some((t) => t.startsWith("GPT-6.2 Sol:")))
  assert.ok(pickedTexts(o2).some((t) => t.startsWith("medium ·")))
  assert.ok(pickedTexts(g2).some((t) => t.startsWith("Gemini Helium:")))
  assert.ok(pickedTexts(g2).some((t) => t.startsWith("medium ·")))
})
