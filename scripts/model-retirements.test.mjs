import assert from "node:assert/strict"
import test from "node:test"
import { retirements } from "./model-retirements-fixture.mjs"

const { comparisonRetirement, modelRetirement } = retirements
const on = "2026-11-17"

test("confirmed API retirements include their effective date and official notice", () => {
  for (const row of [
    { provider: "Anthropic", id: "claude opus 4" },
    { provider: "OpenAI", id: "o1" },
    { provider: "Google DeepMind", id: "gemini 3 pro" },
    { provider: "xAI", id: "grok 4" },
  ]) {
    const retirement = modelRetirement(row, on)
    assert.ok(retirement.retiredAt <= on)
    assert.match(retirement.source, /^https:\/\/(platform\.claude\.com|developers\.openai\.com|aistudio\.google\.com|docs\.x\.ai)\//)
  }
})

test("an announced future shutdown is not already retired", () => {
  const row = { provider: "Anthropic", id: "claude sonnet 4.5" }
  assert.equal(modelRetirement(row, on), null)
  assert.equal(modelRetirement(row, "2026-11-30").retiredAt, "2026-11-30")
  assert.equal(modelRetirement({ provider: "OpenAI", id: "gpt-5" }, on), null)
})

test("Antigravity UI menu removals do not mark API-callable models as retired", () => {
  const removedOn = "2026-11-30"
  for (const model of [
    "Gemini 4 Argon", "Gemini 3.8 Flash (High)", "Opus 4.6", "claude-sonnet-4-6", "GPT-OSS 120B",
  ]) {
    assert.equal(comparisonRetirement(model, on), null)
    assert.equal(comparisonRetirement(model, removedOn), null)
  }
  for (const [provider, id] of [
    ["Google DeepMind", "gemini 4 argon"], ["Google DeepMind", "gemini 3.8 flash"],
    ["Anthropic", "claude opus 4.6"], ["Anthropic", "claude sonnet 4.6"], ["OpenAI", "gpt-oss-120b"],
  ]) {
    assert.equal(modelRetirement({ provider, id }, removedOn), null)
  }
  for (const model of ["Gemini 4 Hydrogen", "Gemini 3.6 Flash", "Opus 4.5", "gpt-oss-20b", "Grok 4.6"]) {
    assert.equal(comparisonRetirement(model, removedOn), null)
  }
  assert.equal(comparisonRetirement("Sonnet 4.5", "2026-11-30").kind, "api")
  assert.equal(comparisonRetirement("GPT-5", "2026-12-11").kind, "api")
})

test("Gemini API redirects mark only the affected model releases from the announced date", () => {
  for (const model of ["Gemini 3.5 Flash (High)", "Gemini 3.7 Flash"]) {
    assert.equal(comparisonRetirement(model, "2026-10-07"), null)
    assert.equal(comparisonRetirement(model, "2026-10-08").kind, "apiRedirect")
  }
  const stableFlash = { provider: "Google DeepMind", id: "gemini 2.5 flash (jun 2025)" }
  for (const model of ["gemini-4-argon", "Gemini 4 Argon (High)", "Gemini Argon"]) {
    assert.equal(comparisonRetirement(model, "2026-12-14"), null)
    assert.equal(comparisonRetirement(model, "2026-12-15").kind, "apiRedirect")
  }
  assert.equal(modelRetirement(stableFlash, "2026-11-30"), null)
  assert.equal(modelRetirement(stableFlash, "2026-12-01").kind, "apiRedirect")
  for (const model of ["Gemini 3 Flash", "Gemini 3.6 Flash", "Gemini 3.5 Flash-Lite"]) {
    assert.equal(comparisonRetirement(model, "2026-12-01"), null)
  }
})

test("release dates, routing changes, missing ECI, and missing listings do not imply retirement", () => {
  for (const row of [
    { provider: "Anthropic", id: "claude opus 4.5" },
    { provider: "Google DeepMind", id: "gemini 3 flash" },
    { provider: "Google DeepMind", id: "gemini 3.6 flash" },
    { provider: "Google DeepMind", id: "gemini 4 hydrogen" },
    { provider: "Google DeepMind", id: "gemini 2.5 flash (jun 2025)" },
    { provider: "Meta", id: "llama 4 scout" },
    { provider: "Meta", id: "muse spark" },
    { provider: "Unknown", id: "grok 4" },
  ]) assert.equal(modelRetirement(row, on), null)
})
