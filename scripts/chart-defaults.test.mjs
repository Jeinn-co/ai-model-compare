import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { runInNewContext } from "node:vm"
import test from "node:test"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import ts from "typescript"
import { languageScope } from "./language-fixture.mjs"
import { retirements } from "./model-retirements-fixture.mjs"

const require = createRequire(import.meta.url)
const sources = Object.fromEntries(await Promise.all(["bench.ts", "guidance-data.ts", "Chart.tsx"].map(async (name) => {
  const source = await readFile(new URL(`../src/${name}`, import.meta.url), "utf8")
  return [name, ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020,
  } }).outputText]
})))
const catalog = JSON.parse(await readFile(new URL("../public/data/gemini-models.json", import.meta.url), "utf8"))
const personal = JSON.parse(await readFile(new URL("../public/data/personal-choices.json", import.meta.url), "utf8"))
const prices = JSON.parse(await readFile(new URL("../public/data/prices.json", import.meta.url), "utf8"))
const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"))

function harness() {
  const translations = languageScope().exports
  const bench = { exports: {} }, data = { exports: {} }, chart = { exports: {} }
  runInNewContext(sources["bench.ts"], { exports: bench.exports, require: (id) => id.endsWith("gemini-models.json") ? catalog : pkg })
  runInNewContext(sources["guidance-data.ts"], { exports: data.exports, require: (id) => {
    if (id === "./bench") return bench.exports
    if (id === "./language") return translations
    if (id === "./model-retirements") return retirements
    if (id.endsWith("gemini-models.json")) return { default: catalog }
    if (id.endsWith("personal-choices.json")) return { default: personal }
    if (id.endsWith("prices.json")) return { default: prices }
    return require(id)
  } })
  runInNewContext(sources["Chart.tsx"], { module: chart, exports: chart.exports, require: (id) => {
    if (id === "./bench") return bench.exports
    if (id === "./guidance-data") return data.exports
    if (id === "react") return { useEffect: () => {}, useRef: (current) => ({ current }), useState: (initial) => [typeof initial === "function" ? initial() : initial, () => {}] }
    return require(id)
  } })
  return { data: data.exports, render(rows, axis, active = null, language = "en") {
    return renderToStaticMarkup(React.createElement(chart.exports.default, {
      t: translations.createTranslator(language), rows, previous: new Map(), unit: "",
      scoreName: "AA", scoreLabel: "Score", yAxis: axis, active, onHover: () => {}, onPick: () => {},
    }))
  } }
}

// Synthetic measurements exercise rendering; these are not published benchmark scores.
const row = (model, effort, provider) => ({ model, effort, provider, label: `${model} ${effort ?? ""}`,
  rank: 1, score: 50, cost: 2, speed: 60, verbosity: 1000, latency: 10, tokens: 100, steps: 5 })

test("API defaults use the table's model/effort records, not personal picks or guesses", () => {
  const { data } = harness()
  assert.equal(data.isApiDefaultEffort("Opus 5.5", "Medium"), true)
  assert.equal(data.isApiDefaultEffort("Opus 5.5", "High"), false)
  assert.equal(data.isApiDefaultEffort("Opus 5.6", "Medium"), true)
  assert.equal(data.isApiDefaultEffort("Opus 5.6", "High"), false)
  assert.equal(data.isApiDefaultEffort("Sonnet 5.6", "Medium"), true)
  assert.equal(data.isApiDefaultEffort("Sonnet 5.6", "High"), false)
  assert.equal(data.isApiDefaultEffort("Sonnet 5.5", "High"), true)
  assert.equal(data.isApiDefaultEffort("Gemini Hydrogen", "High"), true)
  assert.equal(data.isApiDefaultEffort("Gemini Carbon", "Medium"), true)
  assert.equal(data.isApiDefaultEffort("Gemini 3.8 Flash", "Medium"), true)
  assert.equal(data.isApiDefaultEffort("GPT-6 Astra", "High"), false)
  assert.equal(data.isApiDefaultEffort("GPT-6 Astra", "Medium"), true)
  assert.equal(data.isApiDefaultEffort("Unknown model", "Medium"), false)
  assert.equal(data.isApiDefaultEffort("GPT-6.1 Sol", null), false)
  data.PRICES.find(row => row.model === "GPT-6.1 Sol").effort = "high"
  assert.equal(data.isApiDefaultEffort("GPT-6.1 Sol", "High"), true)
  assert.equal(data.isApiDefaultEffort("GPT-6.1 Sol", "Medium"), false)
})

test("regular choices remain limited to the confirmed My usage entries", () => {
  const { data } = harness()
  for (const [model, effort] of [["Opus 5.6", "High"], ["GPT-6.3 Astra", "High"], ["Gemini Neon", "High"]]) {
    assert.equal(data.isDailyChoice(model, effort), true)
    assert.equal(data.isDailyChoice(model, "Extra High"), false)
  }
})

test("personal effort identifiers match the benchmark's Extra High label", () => {
  const { data } = harness()
  data.DAILY_CHOICES.find(choice => choice.model === "Gemini Neon").effort = "xhigh"
  assert.equal(data.isDailyChoice("Gemini Neon", "Extra High"), true)
  assert.equal(data.isDailyChoice("Gemini Neon", "Medium"), false)
})

test("regular, default and combined markers have distinct shapes on every axis in both languages", () => {
  const { data, render } = harness()
  data.DAILY_CHOICES.find(choice => choice.model === "Opus 5.6").effort = "high"
  // GPT-6.1 Sol has a listed API default effort (medium), so it can be both markers at once.
  Object.assign(data.DAILY_CHOICES.find(choice => choice.model === "GPT-6.3 Astra"), { model: "GPT-6.1 Sol", effort: "medium" })
  const rows = [row("Opus 5.6", "High", "claude"), row("Opus 5.6", "Medium", "claude"),
    row("GPT-6.1 Sol", "Medium", "codex"), row("GPT-6 Astra", "High", "codex")]
  for (const axis of ["score", "speed", "verbosity", "latency", "tokens", "steps"]) {
    for (const language of ["en", "zh"]) {
      const html = render(rows, axis, null, language)
      const points = [...html.matchAll(/<g([^>]*class="point-hit"[^>]*)>([\s\S]*?)<\/g>/g)]
      const point = label => points.find(p => p[1].includes(label + ":"))
      const regular = point("Opus 5.6 High"), defaults = point("Opus 5.6 Medium")
      const both = point("GPT-6.1 Sol Medium"), ordinary = point("GPT-6 Astra High")
      assert.match(regular[2], /class="point" r="7" fill="(?!var\(--surface\))/)
      assert.ok(!regular[2].includes("point-default"))
      assert.match(defaults[2], /class="point" r="5.5" fill="var\(--surface\)"/)
      assert.ok(defaults[2].includes('stroke-width="2.5"'))
      assert.ok(!defaults[2].includes("point-default"))
      assert.match(both[2], /class="point-default" r="6.5" fill="none"/)
      assert.match(both[2], /class="point" r="3.5" fill="(?!var\(--surface\))/)
      assert.ok(both[1].includes(language === "zh" ? "API 預設 effort" : "API default effort"))
      assert.ok(both[1].includes(language === "zh" ? "我的固定常用" : "My regular choice"))
      assert.match(ordinary[2], /class="point" r="5.5" fill="(?!var\(--surface\))/)
    }
  }
})

test("hovering preserves hollow and combined shapes with only modest enlargement", () => {
  const { data, render } = harness()
  const defaults = row("Opus 5.6", "Medium", "claude")
  const daily = data.DAILY_CHOICES.find(choice => choice.model === "Opus 5.6")
  daily.effort = "high"
  let html = render([defaults], "score", defaults.label)
  assert.match(html, /class="point" r="6.5" fill="var\(--surface\)"/)
  daily.effort = "medium"
  html = render([defaults], "score", defaults.label)
  assert.match(html, /class="point-default" r="7.5"/)
  assert.match(html, /class="point" r="4.5" fill="(?!var\(--surface\))/)
})
