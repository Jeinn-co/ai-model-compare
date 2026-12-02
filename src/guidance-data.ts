import { textPair } from "./language"
import type { ProviderId } from "./bench"
import catalog from "../public/data/gemini-models.json"
// Offline fallback only; SSOT is the Notion config page (4118e936085b810891bdc1a77dd59b63), synced on deploy.
import personal from "../public/data/personal-choices.json"
import { comparisonRetirement } from "./model-retirements"

// shortcut: typed in by hand from each vendor's own pages (no feed publishes these);
// Re-check affected records against SOURCES when a vendor changes its model guidance or prices.

export type Text = readonly [english: string, chinese: string]
// A guidance line; `strong` marks the model each vendor points to first.
export type Line = readonly [english: string, chinese: string, strong?: boolean]

const currentGeminiModels = catalog.models.filter(({ id }) => !comparisonRetirement(id))

// Whole-dollar prices drop the cents ($4), others keep two places ($1.50), like the Claude rows.
const usd = (amount: number) => `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`

// Promotional rates share the same catalog as regular API prices.
const promotion = (model: (typeof catalog.models)[number]): Text => {
  const price = model.introductoryPricePerMillionTokens
  if (!price) return ["", ""]
  const rates = `${usd(price.input)} / ${usd(price.outputIncludingThinking)}`
  const halfPrice = price.input === model.pricePerMillionTokens.input / 2
    && price.outputIncludingThinking === model.pricePerMillionTokens.outputIncludingThinking / 2
  return textPair(halfPrice ? "promotion_half" : "promotion_rates", { rates, date: price.through })
}

const antigravityNote = (model: (typeof catalog.models)[number]): Text => {
  const ag = model.antigravity
  if (!ag?.plans?.length) return ["", ""]
  const shortPlan = (plan: string) => plan.replace(/^Google AI /, "")
  const plans = ag.plans.map(shortPlan).join(" / ")
  return textPair("antigravity_plans", { plans })
}

const joinNotes = (...parts: Text[]): Text | undefined => {
  const en = parts.map((p) => p[0].trim()).filter(Boolean).join(" · ")
  const zh = parts.map((p) => p[1].trim()).filter(Boolean).join(" · ")
  return en || zh ? [en, zh] : undefined
}

// One line per model, so each reads on its own.
export const GUIDANCE: readonly { provider: keyof typeof CLI_TERMS; lines: readonly Line[] }[] = [
  {
    provider: "claude",
    lines: [
      textPair("guidance_start_most_coding_and_knowledge_work_on_opus_5_5"),
      textPair("guidance_fable_5_2_demanding_reasoning_and_long_horizon_agentic_work"),
      [...textPair("guidance_opus_5_5_strongest_daily_driver_for_long_running_agentic"), true],
      textPair("guidance_sonnet_5_5_best_combination_of_speed_and_intelligence_for"),
      textPair("guidance_haiku_5_5_high_volume_latency_sensitive_tasks_such_as"),
    ],
  },
  {
    provider: "codex",
    lines: [
      textPair("guidance_no_default_named_and_no_model_labelled_for_agentic_coding"),
      textPair("guidance_gpt_6_2_astra_most_capable_for_demanding_projects"),
      textPair("guidance_gpt_6_astra_reasoning_and_computer_use_for_complex_work"),
      [...textPair("guidance_gpt_6_2_sol_everyday_work_from_coding_to_agents"), true],
      textPair("guidance_gpt_6_1_sol_near_astra_at_a_lower_cost"),
      textPair("guidance_gpt_6_1_terra_fast_and_efficient_visual_reasoning_precise"),
      textPair("guidance_gpt_6_luna_lightweight_high_volume_narrowly_scoped_tasks_such"),
    ],
  },
  {
    provider: "gemini",
    lines: [
      textPair("guidance_antigravity_google_recommends_orchestrator_for_day_to_day_development_carbon"),
      ...currentGeminiModels.map((model): Line => {
        const description = textPair("gemini_description",
          { model: model.model, description: model.useCases[0] },
          { model: model.model, description: model.useCases[1] })
        // Highlight the model My usage names as the daily Gemini choice.
        return [...description, model.model === personal.daily.find((choice) => choice.provider === "gemini")?.model]
      }),
    ],
  },
]

// Each CLI's command, what its vendor calls the effort setting, and its no-prompt permission mode: the name the
// CLI shows (Claude Code mode, Codex preset, Antigravity preset) and the launch flag from its `--help`.
export const CLI_TERMS: Record<"claude" | "codex" | "gemini", { name: string; cli: string; effort: string; permission: string; bypass: string }> = {
  claude: { name: "Claude Code", cli: "claude", effort: "effort", permission: "Bypass permissions", bypass: "--dangerously-skip-permissions" },
  codex: { name: "Codex", cli: "codex", effort: "reasoning effort", permission: "Full Access", bypass: "--dangerously-bypass-approvals-and-sandbox" },
  gemini: { name: "Antigravity CLI", cli: "agy", effort: "effort", permission: "Turbo", bypass: "--dangerously-skip-permissions" },
}

// Each vendor's own wording for the two levels used day to day, one row per CLI and level.
export const EFFORT_LEVELS: readonly { provider: keyof typeof CLI_TERMS; effort: "medium" | "high"; text: Text }[] =
  (["claude", "codex", "gemini"] as const).flatMap((provider) =>
    (["high", "medium"] as const).map((effort) => ({ provider, effort, text: textPair(`effort_${provider}_${effort}`) })))

// shortcut: each vendor's always-on agent as its own site describes it, re-check when a vendor renames or widens one.
export const RESIDENT_AGENTS: readonly { provider: ProviderId; company?: string; brand: string; name: string; url: string; region: Text; status: Text }[] = [
  { provider: "claude", brand: "Claude", region: textPair("resident_region_claude"), name: "Claude Duet", url: "https://claude.com/resources/articles/claude-duet", status: textPair("resident_claude") },
  { provider: "codex", brand: "ChatGPT", region: textPair("resident_region_codex"), name: "dots", url: "https://chatgpt.com/features/dots", status: textPair("resident_codex") },
  { provider: "gemini", brand: "Gemini", region: textPair("resident_region_gemini"), name: "Gemini Spark", url: "https://blog.google/innovation-and-ai/products/gemini-app/next-evolution-gemini-app/", status: textPair("resident_gemini") },
  { provider: "grok", company: "SpaceXSI", brand: "Grok", region: textPair("resident_region_grok"), name: "Grok Bot", url: "https://x.ai/news/introducing-grok-bot", status: textPair("resident_grok") },
  { provider: "muse", brand: "Muse", region: textPair("resident_region_muse"), name: "Muse", url: "https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/", status: textPair("resident_muse") },
]

export const PROMOS: readonly Line[] = [
  textPair("promo_google_student"),
  textPair("promo_claude_black_friday"),
  textPair("promo_openai_black_friday"),
]

export const KEY_SHARE: readonly Line[] = [
  textPair("key_share_what"),
  textPair("key_share_why"),
  textPair("key_share_tip"),
]

const NOT_STATED: Text = textPair("guidance_not_stated")
// OpenAI gives no default for these; GPT-6.1 Sol, GPT-6 Sol and GPT-6 Luna default to medium.
export const ESTIMATED_MEDIUM: Text = textPair("guidance_not_given_estimated_medium")

// chartEffort: the effort the chart rings when the table shows text instead of an official default.
export type Price = { provider: ProviderId; model: string; input: string; output: string; effort: string | Text; chartEffort?: string; note?: Text }

export const PRICES: readonly Price[] = [
  { provider: "claude", model: "Claude Fable 5.2", input: "$8", output: "$40", effort: "high" },
  { provider: "claude", model: "Claude Opus 5.5", input: "$4", output: "$20", effort: "medium" },
  { provider: "claude", model: "Claude Sonnet 5.5", input: "$2", output: "$10", effort: "high" },
  {
    provider: "claude",
    model: "Claude Haiku 5.5",
    input: "$0.10",
    output: "$0.50",
    effort: "medium",
    note: textPair("guidance_prompts_up_to_100k_cost_0_50_cost_2_50"),
  },
  { provider: "codex", model: "GPT-6.2 Astra", input: "$8", output: "$40", effort: ESTIMATED_MEDIUM, chartEffort: "medium" },
  {
    provider: "codex", model: "GPT-6 Astra", input: "$10", output: "$50",
    effort: ESTIMATED_MEDIUM, chartEffort: "medium",
  },
  { provider: "codex", model: "GPT-6.2 Sol", input: "$2", output: "$10", effort: ESTIMATED_MEDIUM, chartEffort: "medium" },
  { provider: "codex", model: "GPT-6.1 Sol", input: "$2", output: "$10", effort: "medium" },
  { provider: "codex", model: "GPT-6.1 Terra", input: "$1", output: "$5", effort: "medium" },
  { provider: "codex", model: "GPT-6 Luna", input: "$0.10", output: "$0.50", effort: "medium" },
  ...currentGeminiModels.map((model): Price => {
    const price = model.pricePerMillionTokens
    const note = joinNotes(promotion(model), antigravityNote(model))
    return {
      provider: "gemini", model: model.model,
      input: price ? usd(price.input) : "—",
      output: price ? usd(price.outputIncludingThinking) : "—",
      effort: model.defaultEffort ?? NOT_STATED,
      note,
    }
  }),
]

// Confirmed My usage choices, independent of dispatch options and API defaults.
export const DAILY_CHOICES: readonly { provider: string; model: string; effort: string }[] =
  personal.daily.map(({ provider, model, effort }) => ({ provider, model, effort }))

const normalizeEffort = (effort: string | null) => effort?.toLowerCase().replace(/extra[ -]?high/, "xhigh")

export function isDailyChoice(model: string, effort: string | null): boolean {
  return DAILY_CHOICES.some((choice) => choice.model === model && normalizeEffort(choice.effort) === normalizeEffort(effort))
}

// The chart and the price table share these official API defaults.
export function isApiDefaultEffort(model: string, effort: string | null): boolean {
  const price = PRICES.find((row) => row.model.replace(/^Claude /, "") === model)
  const configured = price?.chartEffort ?? price?.effort
  return typeof configured === "string" && normalizeEffort(effort) === normalizeEffort(configured)
}

export const SOURCES: readonly { name: Text; url: string }[] = [
  { name: textPair("guidance_gemini_api_pricing"), url: "https://aistudio.google.com/docs/pricing" },
  { name: textPair("guidance_gemini_4_carbon"), url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-carbon/" },
  { name: textPair("guidance_gemini_4_hydrogen"), url: "https://aistudio.google.com/docs/whats-new-gemini-4-hydrogen" },
  { name: textPair("guidance_hydrogen_in_antigravity"), url: "https://antigravity.google/blog/gemini-4-hydrogen-in-google-antigravity/" },
  { name: textPair("guidance_anthropic_model_selection"), url: "https://www.anthropic.com/claude-fable-and-mythos-5-2" },
  { name: textPair("guidance_claude_pricing"), url: "https://platform.claude.com/docs/en/about-claude/pricing" },
  { name: textPair("guidance_claude_effort"), url: "https://platform.claude.com/docs/en/build-with-claude/effort" },
  { name: textPair("guidance_openai_reasoning_effort"), url: "https://developers.openai.com/api/docs/guides/reasoning" },
  { name: textPair("guidance_antigravity_effort"), url: "https://antigravity.google/docs/cli/commands/effort/" },
  { name: textPair("resident_source_claude"), url: "https://support.claude.com/en/articles/17631495-get-started-with-claude-duet" },
  { name: textPair("resident_source_codex"), url: "https://help.openai.com/en/articles/20001530" },
  { name: textPair("resident_source_gemini"), url: "https://support.google.com/gemini/answer/17171264" },
  { name: textPair("resident_source_grok"), url: "https://docs.grok.com/grok-bot/tag-on-x" },
  { name: textPair("guidance_openai_responses_api"), url: "https://developers.openai.com/api/reference/resources/responses/methods/create" },
  { name: textPair("guidance_codex_models"), url: "https://learn.chatgpt.com/docs/models" },
  { name: textPair("guidance_gpt_6_2_astra"), url: "https://developers.openai.com/api/docs/models/gpt-6.2-astra" },
  { name: textPair("guidance_gpt_6_astra"), url: "https://developers.openai.com/api/docs/models/gpt-6-astra" },
  { name: textPair("guidance_gpt_6_2_sol"), url: "https://developers.openai.com/api/docs/models/gpt-6.2-sol" },
  { name: textPair("guidance_gpt_6_1_sol"), url: "https://developers.openai.com/api/docs/models/gpt-6.1-sol" },
  { name: textPair("guidance_gpt_6_1_terra"), url: "https://developers.openai.com/api/docs/models/gpt-6.1-terra" },
  { name: textPair("guidance_gpt_6_luna"), url: "https://developers.openai.com/api/docs/models/gpt-6-luna" },
  { name: textPair("guidance_gemini_models"), url: "https://aistudio.google.com/docs/latest-model" },
  {
    name: textPair("guidance_gemini_4_carbon_available"),
    url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-carbon-now-available/",
  },
  { name: textPair("guidance_antigravity_settings"), url: "https://antigravity.google/docs/settings/" },
  { name: textPair("guidance_carbon_access_in_antigravity"), url: "https://antigravity.google/blog/gemini-4-carbon-in-google-antigravity/" },
  { name: textPair("guidance_antigravity_model_availability"), url: "https://antigravity.google/docs/models" },
  { name: textPair("guidance_antigravity_plans"), url: "https://antigravity.google/docs/plans" },
  { name: textPair("key_share_source_reset"), url: "https://x.com/_mohansolo/status/2127648858826223888" },
  { name: textPair("key_share_source_neon"), url: "https://x.com/_mohansolo/status/2125641696377712968" },
  { name: textPair("key_share_source_cache_report"), url: "https://github.com/google-antigravity/antigravity-cli/issues/1665" },
  { name: textPair("key_share_source_context"), url: "https://antigravity.google/docs/learn/context-and-tokens" },
]
