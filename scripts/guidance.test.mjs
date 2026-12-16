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
const logoSource = await readFile(new URL("../src/logos.ts", import.meta.url), "utf8")
const logos = { exports: {} }
runInNewContext(ts.transpileModule(logoSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports: logos.exports })

function renderGuidance({ sort = null, models = catalog, prices = priceFile, aaRows = [], language = "en" } = {}) {
  const translations = languageScope().exports
  const data = { exports: {} }
  runInNewContext(dataCode, { exports: data.exports, require: (id) => {
    if (id === "./language") return translations
    if (id === "./model-retirements") return retirements
    if (id.endsWith("gemini-models.json")) return { default: models }
    if (id.endsWith("personal-choices.json")) return { default: personal }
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

function guidanceBody(markup) {
  return markup.match(/<table class="guidance-table">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/)[1]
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
  assert.ok(!rows.some((row) => row.includes("Gemini 4 Carbon")))
  const fixture = rows.find((row) => row.includes("Gemini Fixture"))
  assert.ok(fixture && fixture.includes(">$2<") && fixture.includes(">$9<") && fixture.includes("Not stated"))
  const hydrogen = rows.find((row) => row.includes("Gemini 4 Hydrogen"))
  assert.ok(hydrogen.includes(">$1.50<") && hydrogen.includes(">$7.50<"))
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
  assert.ok(guidanceBody(markup).includes("Gemini Fixture"))
  const fixtureRow = priceRows(markup).find((row) => row.includes("Gemini Fixture"))
  assert.ok(fixtureRow && fixtureRow.includes("42.0"))
  const gemini = [...guidanceBody(markup).matchAll(/<tr>([\s\S]*?)<\/tr>/g)].at(-1)[1]
  const fixtureGuidance = [...gemini.matchAll(/<li([^>]*)>([\s\S]*?)<\/li>/g)]
    .find((match) => match[2].includes("Gemini Fixture"))
  assert.ok(fixtureGuidance && !fixtureGuidance[1].includes("guidance-pick"))
})

test("Gemini guidance shows current rates and keeps API-callable models", () => {
  for (const language of ["en", "zh"]) {
    const promotionLabel = language === "zh" ? "5 折" : "50% off"
    const markup = renderGuidance({ language })
    assert.match(markup, /Gemini 4 Argon/)
    assert.match(markup, /Gemini 3\.8 Flash/)
    const bodies = [...markup.matchAll(/<tbody>([\s\S]*?)<\/tbody>/g)]
    const body = guidanceBody(markup)
    const priceTable = bodies.at(-1)[1]
    const gemini = [...body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].at(-1)[1]
    const rows = [...gemini.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map(match => match[1])
    for (const [model, input, output] of [
      ["Gemini 4 Hydrogen", "$1.50", "$7.50"],
      ["Gemini 4 Carbon", "$4", "$20"],
      ["Gemini 4 Neon", "$3", "$15"],
    ]) {
      const row = rows.find(row => row.includes(model + (language === "zh" ? "：" : ":")))
      // Prices live only in the price table below, not in the guidance description.
      assert.ok(row && !row.includes("guidance-money") && !row.includes("$"), model)
      assert.ok(!row.includes("introductory") && !row.includes("推廣期"))
      const priceRow = [...priceTable.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(match => match[1]).find(row => row.includes(model))
      for (const value of [input, output]) assert.ok(priceRow.includes(`>${value}<`))
      assert.ok(!priceRow.includes(promotionLabel))
    }
  }
})
