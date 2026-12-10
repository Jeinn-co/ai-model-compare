import { textPair } from "./language"
import type { ProviderId } from "./bench"
import catalog from "../public/data/gemini-models.json"
// List prices and the current model lists, refreshed by the snapshot every 8 hours.
import prices from "../public/data/prices.json"
// Offline fallback only; SSOT is the Notion config page (4118e936085b810891bdc1a77dd59b63), synced on deploy.
import personal from "../public/data/personal-choices.json"
import { comparisonRetirement } from "./model-retirements"

// shortcut: typed in by hand from each vendor's own pages (no feed publishes these);
// re-check affected records against SOURCES when a vendor changes its model guidance.
// Prices are not typed in: they come from prices.json.

export type Text = readonly [english: string, chinese: string]
// A guidance line; `strong` marks the model each vendor points to first.
export type Line = readonly [english: string, chinese: string, strong?: boolean]

const currentGeminiModels = catalog.models.filter(({ id }) => !comparisonRetirement(id))

// Whole-dollar prices drop the cents ($4), others keep two places ($1.50), like the Claude rows.
const usd = (amount: number) => `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`
// gemini-4-neon -> "Gemini 4 Neon", for a new model the catalog does not describe yet.
const geminiName = (id: string) => id.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ")

type ListPrice = {
  input: number; output: number
  longPrompt?: { over: number; input: number; output: number }
  introductory?: { input: number; output: number; through: string }
}
const listPrice = (vendor: "claude" | "codex" | "gemini", key: string): ListPrice | undefined =>
  (prices.models[vendor] as Record<string, ListPrice | undefined>)[key]

// An introductory rate Google's pricing page lists next to the list price.
const promotion = (list: ListPrice): Text => {
  const offer = list.introductory
  if (!offer) return ["", ""]
  const rates = `${usd(offer.input)} / ${usd(offer.output)}`
  const halfPrice = offer.input === list.input / 2 && offer.output === list.output / 2
  return textPair(halfPrice ? "promotion_half" : "promotion_rates", { rates, date: offer.through })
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

// Reference models are tied to the cited guidance, independently of personal settings.
export const EFFORT_GUIDANCE = ([
  ["claude", "Claude Opus 5.5"],
  ["codex", "GPT-6.2 Sol"],
  ["gemini", "Gemini 4 Neon"],
] as const).map(([provider, model]) => ({
  provider,
  model,
  levels: (["high", "medium"] as const).map((effort) => ({
    effort,
    text: textPair(`effort_${provider}_${effort}`),
  })),
}))

// cloud is the provider's own cloud brand (Google Cloud, Microsoft Azure, Oracle Cloud Infrastructure), used for the LLM table's hosting tags.
// Generative LLM families each cloud platform's own catalog lists (read 2026-12-08; CoreWeave, Anthropic, OpenAI read 2026-12-10); media models such as Wan are out of scope. major marks the five families this site compares.
// Rows follow the Synergy Research Q3 2026 cloud market-share order: AWS 26%, Microsoft 19%, Google 16% from Synergy's own release; Alibaba and Oracle (about 4% each)
// and CoreWeave and Anthropic (about 2% each) from secondary reports of Synergy's chart; SpaceX/SI and OpenAI are named by Synergy without a share.
// The first CLOUD_TOP rows show by default; firstParty platforms serve only their owner's own family, so the LLM table's hosting column skips them.
export const CLOUD_TOP = 5
export const CLOUD_PLATFORMS: readonly { owner: string; cloud: string; color: string; platform: string; url: string; firstParty?: true; note?: Text; models: readonly { name: string; major?: true; preview?: true }[] }[] = [
  { owner: "AWS", cloud: "AWS", color: "#FF9900", platform: "Amazon Bedrock", url: "https://docs.aws.amazon.com/bedrock/latest/userguide/model-cards.html",
    note: ["Titan now offers embedding models only, so it is left out", "Titan 現僅剩 embedding 模型，未列入"], models: [
    { name: "Claude", major: true }, { name: "GPT", major: true }, { name: "Grok", major: true },
    { name: "gpt-oss" }, { name: "Gemma" }, { name: "Llama" }, { name: "Mistral" }, { name: "DeepSeek" }, { name: "Qwen" },
    { name: "Command" }, { name: "Kimi" }, { name: "GLM" }, { name: "MiniMax" }, { name: "Nova" }, { name: "Nemotron" }, { name: "Palmyra" },
  ] },
  { owner: "Microsoft", cloud: "Azure", color: "#0078D4", platform: "Microsoft Foundry", url: "https://learn.microsoft.com/en-us/azure/ai-foundry/foundry-models/concepts/models-from-partners",
    note: ["Formerly Azure AI Foundry", "原 Azure AI Foundry"], models: [
    { name: "GPT", major: true }, { name: "Claude", major: true }, { name: "Grok", major: true },
    { name: "gpt-oss" }, { name: "Llama" }, { name: "Mistral" }, { name: "DeepSeek" }, { name: "Command" }, { name: "Kimi" },
    { name: "MAI" }, { name: "Phi" },
  ] },
  { owner: "Google", cloud: "Google Cloud", color: "#4285F4", platform: "Vertex AI", url: "https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/use-partner-models",
    note: ["Official docs now call it the Gemini platform", "官方文件現稱 Gemini platform"], models: [
    { name: "Gemini", major: true }, { name: "Claude", major: true }, { name: "GPT", major: true, preview: true },
    { name: "Grok", major: true }, { name: "Muse", major: true, preview: true },
    { name: "Mistral" }, { name: "Jamba", preview: true },
  ] },
  { owner: "Alibaba", cloud: "Alibaba Cloud", color: "#FF6A00", platform: "Model Studio", url: "https://www.alibabacloud.com/help/en/model-studio/models", models: [
    { name: "Qwen" }, { name: "DeepSeek" }, { name: "Kimi" }, { name: "GLM" }, { name: "MiniMax" },
  ] },
  { owner: "Oracle", cloud: "OCI", color: "#C74634", platform: "OCI Generative AI", url: "https://docs.oracle.com/en-us/iaas/Content/generative-ai/pretrained-models.htm", models: [
    { name: "Gemini", major: true }, { name: "Grok", major: true },
    { name: "gpt-oss" }, { name: "Llama" }, { name: "Command" },
  ] },
  { owner: "CoreWeave", cloud: "CoreWeave", color: "#64748b", platform: "Serverless Inference", url: "https://docs.coreweave.com/guides/inference/models/",
    note: ["Mainly a GPU cloud; Serverless Inference serves open-weight models only", "以 GPU 雲為主；Serverless Inference 只提供開放權重模型"], models: [
    { name: "gpt-oss" }, { name: "Gemma" }, { name: "Llama" }, { name: "DeepSeek" }, { name: "Qwen" }, { name: "Kimi" },
    { name: "GLM" }, { name: "MiniMax" }, { name: "Nemotron" }, { name: "Granite" },
  ] },
  { owner: "Anthropic", cloud: "Anthropic", color: "#d97757", platform: "Claude API", url: "https://platform.claude.com/docs/en/about-claude/models/overview", firstParty: true,
    note: ["First-party platform: Claude only", "自家平台，只提供 Claude"], models: [
    { name: "Claude", major: true },
  ] },
  { owner: "SpaceX", cloud: "SpaceX", color: "var(--brand-grok)", platform: "xAI API", url: "https://docs.x.ai/docs/models", firstParty: true,
    note: ["Its cloud revenue is mainly Colossus compute rental; the model API serves Grok only", "雲端營收主要是 Colossus 算力出租；模型 API 只提供自家 Grok"], models: [
    { name: "Grok", major: true },
  ] },
  { owner: "OpenAI", cloud: "OpenAI", color: "#10a37f", platform: "OpenAI API", url: "https://developers.openai.com/api/docs/models", firstParty: true,
    note: ["First-party platform: GPT only; gpt-oss is listed as downloadable open weights", "自家平台，只提供 GPT；gpt-oss 列為可下載的開放權重"], models: [
    { name: "GPT", major: true },
  ] },
]

// Well-known AI gateways and model routers (checked 2026-12-09).
// Criterion: major hosted/cloud AI gateway, or open-source repo with 10k+ GitHub stars, not archived, and updated within 90 days.
export const AI_GATEWAY_GROUPS: readonly { id: "hosted" | "selfhosted" | "localproxy"; color: string; gateways: readonly { name: string; maker: string; url: string; basis: Text; note: Text }[] }[] = [
  { id: "hosted", color: "#3186ff", gateways: [
    { name: "OpenRouter", maker: "OpenRouter", url: "https://openrouter.ai", basis: ["Hosted router (~5.5% fee)", "託管路由（約 5.5% 手續費）"], note: ["600+ models, unified billing & automatic failover", "模型最全（600+）、單一帳單與自動備援"] },
    { name: "Vercel AI Gateway", maker: "Vercel", url: "https://vercel.com/ai-gateway", basis: ["Hosted (0% markup)", "託管路由（零加價）"], note: ["Native Next.js / Vercel AI SDK integration", "與 Next.js／Vercel AI SDK 原生整合"] },
    { name: "Cloudflare AI Gateway", maker: "Cloudflare", url: "https://developers.cloudflare.com/ai-gateway", basis: ["Cloud edge (BYOK free tier)", "雲端邊緣（BYOK 基本免費）"], note: ["Edge caching, rate limiting & analytics", "邊緣低延遲快取、限流與用量監控"] },
    { name: "Portkey", maker: "Portkey", url: "https://github.com/Portkey-AI/gateway", basis: ["13.5k stars; BYOK platform", "1.35 萬星；BYOK 治理平台"], note: ["Enterprise guardrails, semantic cache & audit logs", "企業治理、guardrails、語意快取與稽核"] },
    { name: "HF Inference Providers", maker: "Hugging Face", url: "https://huggingface.co/docs/inference-providers", basis: ["Hosted open-weight router", "開源模型託管路由"], note: ["Backs Hugging Face Harness Leaderboard", "HF Harness Leaderboard 底層路由"] },
  ] },
  { id: "selfhosted", color: "#16a34a", gateways: [
    { name: "LiteLLM", maker: "BerriAI", url: "https://github.com/BerriAI/litellm", basis: ["64.8k stars (MIT)", "6.48 萬星（MIT）"], note: ["Python proxy for 100+ providers, virtual keys & budgets", "生態最廣（Python），接 100+ 供應商、虛擬 Key 與預算控管"] },
    { name: "New API", maker: "QuantumNous", url: "https://github.com/QuantumNous/new-api", basis: ["53.2k stars", "5.32 萬星"], note: ["Active successor to One API (37.5k, stale); multi-channel UI", "承接已停更的 One API；後台直覺、多渠道與額度分發"] },
    { name: "Kong AI Gateway", maker: "Kong", url: "https://github.com/Kong/kong", basis: ["44.5k stars (Apache 2.0)", "4.45 萬星（Apache 2.0）"], note: ["Extends Kong API Gateway with LLM plugins & policies", "既有 Kong API Gateway 延伸，適合企業既有架構"] },
    { name: "Bifrost", maker: "Maxim AI", url: "https://github.com/maximhq/bifrost", basis: ["10.3k stars (Apache 2.0)", "1.03 萬星（Apache 2.0）"], note: ["Low-latency Go binary with routing, budgets & MCP", "Go 單一二進位檔、極低延遲，整合路由與 MCP"] },
  ] },
  { id: "localproxy", color: "#d97757", gateways: [
    // CC Switch added 2026-12-10: a desktop config manager rather than a proxy, the same local layer between coding agents and providers.
    { name: "CC Switch", maker: "farion1231", url: "https://github.com/farion1231/cc-switch", basis: ["160.2k stars (MIT)", "16.02 萬星（MIT）"], note: ["Desktop app managing providers, MCP servers and skills for Claude Code, Codex, OpenCode and more", "桌面 App，集中管理 Claude Code、Codex、OpenCode 等的供應商、MCP 與 skills"] },
    { name: "CLIProxyAPI", maker: "router-for-me", url: "https://github.com/router-for-me/CLIProxyAPI", basis: ["60.3k stars", "6.03 萬星"], note: ["Local proxy turning CLI subscriptions into OpenAI/Claude APIs (ToS gray area)", "把 CLI 訂閱轉成本機 API（屬部分廠商 ToS 灰區）"] },
    { name: "Magpie", maker: "yetone", url: "https://github.com/yetone/magpie", basis: ["46.9k stars", "4.69 萬星"], note: ["Pools Claude/Codex/Copilot/Gemini subscriptions with quota-aware failover (ToS gray area)", "集中管理多家訂閱額度並自動切換（屬部分廠商 ToS 灰區）"] },
    { name: "Claude Code Router (ccr)", maker: "musistudio", url: "https://github.com/musistudio/claude-code-router", basis: ["38.5k stars (MIT)", "3.85 萬星（MIT）"], note: ["Routes Claude Code requests to third-party or local models", "把 Claude Code 請求路由到第三方或地端模型"] },
  ] },
]

// Model families with a model scoring 25 or more on the Artificial Analysis Intelligence Index v5 (read 2026-12-08), grouped by country and by whether weights are downloadable.
// aa is the family's best score; names match the CLOUD_PLATFORMS tags so the hosting column is derived. note flags partial openness; chips are what each owner says or is reported to use.
// SpaceX owns Grok since it merged with xAI in February 2026; Z.ai is Zhipu AI's name since 2025; InclusionAI is Ant Group's model lab.
export const LLM_GROUPS: readonly { id: string; flag?: "us" | "cn" | "fr"; country: Text; open: boolean; label?: Text; rows: readonly { owner: string; color: string; model?: string; aa?: number; major?: true; harness?: { name: string; url: string }; note?: Text; chips?: Text }[] }[] = [
  { id: "us-closed", flag: "us", country: ["United States", "美國"], open: false, rows: [
    { owner: "Anthropic", color: "#d97757", model: "Claude", aa: 65, major: true, harness: { name: "Claude Code", url: "https://code.claude.com/docs" }, chips: ["Google TPU, AWS Trainium, NVIDIA GPU", "Google TPU、AWS Trainium、NVIDIA GPU"] },
    { owner: "OpenAI", color: "#10a37f", model: "GPT", aa: 62, major: true, harness: { name: "Codex", url: "https://openai.com/codex" }, chips: ["NVIDIA, AMD; own chip with Broadcom from 2H 2026", "NVIDIA、AMD；與 Broadcom 合作的自研晶片 2026 下半年起部署"] },
    { owner: "Google", color: "#3186ff", model: "Gemini", aa: 62, major: true, harness: { name: "Antigravity", url: "https://antigravity.google" }, chips: ["Own TPU", "自家 TPU"] },
    { owner: "Meta", color: "#9553ff", model: "Muse", aa: 50, major: true, harness: { name: "Muse Code", url: "https://dev.meta.ai/products/muse-code/" }, note: ["Muse Spark Open has open weights under the Muse Model License", "另有開放權重的 Muse Spark Open（Muse Model License）"], chips: ["NVIDIA; own MTIA mainly for inference", "NVIDIA；自研 MTIA 主要用於推論"] },
    { owner: "SpaceX", color: "var(--brand-grok)", model: "Grok", aa: 35, major: true, harness: { name: "Grok Build", url: "https://cursor.com" }, note: ["Older Grok-1 and Grok-2 have open weights", "舊版 Grok-1、Grok-2 有開放權重"], chips: ["NVIDIA (Colossus)", "NVIDIA（Colossus）"] },
  ] },
  { id: "us-open", flag: "us", country: ["United States", "美國"], open: true, rows: [
    { owner: "Amazon", color: "#FF9900", model: "Ergo", aa: 38, harness: { name: "Kiro", url: "https://kiro.dev" }, note: ["Partly open: custom license", "部分開源：採自訂授權"], chips: ["Not disclosed", "未公開"] },
    { owner: "Thinking Machines", color: "#64748b", model: "Inkling", aa: 31, note: ["Apache 2.0", "Apache 2.0"], chips: ["Not disclosed", "未公開"] },
  ] },
  { id: "cn-open", flag: "cn", country: ["China", "中國"], open: true, rows: [
    { owner: "Moonshot AI", color: "#64748b", model: "Kimi", aa: 47, harness: { name: "Kimi Code", url: "https://github.com/MoonshotAI/kimi-code" }, note: ["Partly open: custom Kimi K3 License", "部分開源：Kimi K3 採自訂授權"], chips: ["Not disclosed", "未公開"] },
    { owner: "MiniMax", color: "#64748b", model: "MiniMax", aa: 47, note: ["Partly open: custom community license", "部分開源：採自訂社群授權"], chips: ["Not disclosed", "未公開"] },
    { owner: "Alibaba", color: "#FF6A00", model: "Qwen", aa: 43, harness: { name: "Qwen Code", url: "https://github.com/QwenLM/qwen-code" }, note: ["Partly open: open models are Apache 2.0; flagship Max has no open weights", "部分開源：開放型號為 Apache 2.0，旗艦 Max 未開放權重"], chips: ["Not disclosed", "未公開"] },
    { owner: "Z.ai", color: "#64748b", model: "GLM", aa: 42, harness: { name: "ZCode", url: "https://github.com/zai-org/ZCode" }, note: ["Partly open: GLM-5.3 moved to a custom license; 5.2 and earlier are MIT", "部分開源：GLM-5.3 改採自訂授權，5.2 以前為 MIT"], chips: ["Huawei Ascend", "華為昇騰"] },
    { owner: "StepFun", color: "#64748b", model: "Step", aa: 40, note: ["Partly open: custom license", "部分開源：採自訂授權"], chips: ["Not disclosed", "未公開"] },
    { owner: "Tencent", color: "#64748b", model: "Hunyuan", aa: 35, note: ["Partly open: Hy4 uses the custom Tencent Hy License", "部分開源：Hy4 採自訂 Tencent Hy License"], chips: ["Not disclosed", "未公開"] },
    { owner: "Ant Group", color: "#64748b", model: "Ling", aa: 33, note: ["MIT (by InclusionAI)", "MIT（InclusionAI 發布）"], chips: ["Not disclosed", "未公開"] },
    { owner: "DeepSeek", color: "#4d6bfe", model: "DeepSeek", aa: 32, harness: { name: "DeepSeek Harness (dsh)", url: "https://github.com/deepseek-ai/deepseek-harness" }, note: ["MIT", "MIT"], chips: ["NVIDIA, Huawei Ascend (part of V4 training)", "NVIDIA、華為昇騰（V4 部分訓練）"] },
    { owner: "Baidu", color: "#64748b", model: "ERNIE", aa: 31, note: ["Partly open: ERNIE 5.5 Flash Preview is Apache 2.0, its Base model has a custom license; ERNIE 5.0 openness unconfirmed", "部分開源：ERNIE 5.5 Flash Preview 為 Apache 2.0，Base 版採自訂授權；ERNIE 5.0 是否開放未確認"], chips: ["Not disclosed", "未公開"] },
    { owner: "Xiaomi", color: "#64748b", model: "MiMo", aa: 30, note: ["MIT", "MIT"], chips: ["Not disclosed", "未公開"] },
  ] },
  { id: "fr-open", flag: "fr", country: ["France", "法國"], open: true, rows: [
    { owner: "Mistral AI", color: "#fa520f", model: "Mistral", aa: 26, harness: { name: "Mistral Vibe", url: "https://github.com/mistralai/mistral-vibe" }, note: ["Partly open: Small 4 is Apache 2.0; Large 4 uses Mistral's own license, which needs a separate one for model-as-a-service", "部分開源：Small 4 為 Apache 2.0；Large 4 採 Mistral 自訂授權，經營 MaaS 需另購授權"], chips: ["NVIDIA", "NVIDIA"] },
  ] },
  { id: "no-llm", country: ["No own LLM", "無自有 LLM"], open: true, label: ["Independent harnesses", "獨立 Harness（自帶模型 / BYOK）"], rows: [
    { owner: "GitHub", color: "#64748b", harness: { name: "GitHub Copilot", url: "https://github.com/features/copilot" }, note: ["CLI / IDE / Desktop / Cloud; HF #1 resolve rate (53.2%)", "CLI／IDE／桌面／雲端；HF 榜解題率並列 #1（53.2%）"] },
    { owner: "Anomaly", color: "#16a34a", harness: { name: "OpenCode", url: "https://opencode.ai" }, note: ["Open source (232k stars); HF #1 resolve rate & CP", "開源（23.2 萬星）；HF 榜解題率與 CP 雙前段"] },
    { owner: "Cline", color: "#16a34a", harness: { name: "Cline", url: "https://cline.bot" }, note: ["Open source (72k stars); CLI / IDE / Desktop", "開源（7.2 萬星）；CLI／IDE／桌面"] },
    { owner: "OpenHands", color: "#16a34a", harness: { name: "OpenHands", url: "https://openhands.dev" }, note: ["Open source (95k stars); HF #1 CP index", "開源（9.5 萬星）；HF 榜 CP 值 #1"] },
    { owner: "Earendil", color: "#16a34a", harness: { name: "Pi", url: "https://pi.dev" }, note: ["Open source (126k stars); minimal CLI", "開源（12.6 萬星）；極簡 CLI"] },
    { owner: "OpenClaw", color: "#16a34a", harness: { name: "OpenClaw", url: "https://harness-hub-harness-leaderboard.hf.space" }, note: ["Open source; HF #1 CP index ($0.26/trial)", "開源；HF 榜 CP 值並列 #1（單次 $0.26）"] },
    { owner: "Agentic AI Foundation", color: "#16a34a", harness: { name: "Goose", url: "https://github.com/aaif-goose/goose" }, note: ["Open source (57k stars); Linux Foundation", "開源（5.7 萬星）；Linux Foundation"] },
    { owner: "Cognition", color: "#64748b", harness: { name: "Devin", url: "https://devin.ai" }, note: ["CLI / Desktop (formerly Windsurf) / Cloud", "CLI／桌面（原 Windsurf）／雲端"] },
    { owner: "JetBrains", color: "#64748b", harness: { name: "Junie (Air)", url: "https://junie.jetbrains.com" }, note: ["Moved into JetBrains Air after 2026-12-03", "2026-12-03 後移入 JetBrains Air"] },
    { owner: "Warp", color: "#64748b", harness: { name: "Warp", url: "https://www.warp.dev" }, note: ["AI terminal; CLI / Desktop / Cloud", "AI 終端機；CLI／桌面／雲端"] },
    { owner: "Kilo", color: "#16a34a", harness: { name: "Kilo Code", url: "https://kilo.ai" }, note: ["Open source; CLI / IDE / Desktop", "開源；CLI／IDE／桌面"] },
    { owner: "Zoo Code", color: "#16a34a", harness: { name: "Zoo Code", url: "https://github.com/Zoo-Code-Org/Zoo-Code" }, note: ["Open source; community fork after Roo Code archived (May 2026)", "開源；Roo Code 2026-05 封存後的社群接續版"] },
  ] },
]

// color tints the owner cell: the site's own agent colors for model vendors, AWS orange as in CLOUD_PLATFORMS, else the group color.
// Agent harnesses that pass the criterion: Stack Overflow Developer Survey 2026 coding-agent usage of 2% or more, 50k+ GitHub stars for open source, or a model vendor's own tool (checked 2026-12-08).
// Surfaces follow each official page; basis shows the figure each row qualifies on; author is the repo's lead person where one leads it.
export type HarnessSurface = "cli" | "ide" | "desktop" | "cloud"
export const HARNESS_GROUPS: readonly { id: "vendor" | "open" | "platform"; color: string; harnesses: readonly { name: string; maker: string; author?: string; color?: string; url: string; surfaces: readonly HarnessSurface[]; multiModel?: true; basis: Text; note?: Text }[] }[] = [
  { id: "vendor", color: "#64748b", harnesses: [
    { name: "Claude Code", color: "#d97757", maker: "Anthropic", url: "https://code.claude.com/docs", surfaces: ["cli", "ide", "desktop", "cloud"], basis: ["SO 2026: 65.5%", "SO 2026：65.5%"] },
    { name: "Codex", color: "#10a37f", maker: "OpenAI", url: "https://openai.com/codex", surfaces: ["cli", "ide", "desktop", "cloud"], basis: ["SO 2026: 29.5%", "SO 2026：29.5%"] },
    { name: "Grok Build", color: "var(--brand-grok)", maker: "SpaceX", url: "https://cursor.com", surfaces: ["cli", "desktop", "cloud"], multiModel: true, basis: ["SO 2026: 25.5% (as Cursor)", "SO 2026：25.5%（Cursor 名義）"], note: ["Formerly Cursor", "原 Cursor"] },
    { name: "Antigravity", color: "#3186ff", maker: "Google", url: "https://antigravity.google", surfaces: ["cli", "ide", "desktop"], multiModel: true, basis: ["SO 2026: 16.0%", "SO 2026：16.0%"], note: ["CLI took over from Gemini CLI for individual users on 2026-06-18", "CLI 於 2026-06-18 起接替個人用戶的 Gemini CLI"] },
    { name: "Muse Code", color: "#9553ff", maker: "Meta", url: "https://dev.meta.ai/products/muse-code/", surfaces: ["cli"], basis: ["Model vendor's own tool", "模型廠商自家工具"] },
  ] },
  { id: "open", color: "#16a34a", harnesses: [
    { name: "OpenCode", maker: "Anomaly", url: "https://opencode.ai", surfaces: ["cli", "ide", "desktop"], multiModel: true, basis: ["SO 2026: 13.6%; 232k stars", "SO 2026：13.6%；23.2 萬星"] },
    { name: "Pi", maker: "Earendil", author: "Mario Zechner", url: "https://pi.dev", surfaces: ["cli"], multiModel: true, basis: ["126k stars", "12.6 萬星"] },
    { name: "OpenHands", maker: "OpenHands", url: "https://openhands.dev", surfaces: ["cli", "cloud"], multiModel: true, basis: ["95k stars", "9.5 萬星"] },
    { name: "Cline", maker: "Cline", url: "https://cline.bot", surfaces: ["cli", "ide", "desktop"], multiModel: true, basis: ["SO 2026: 4.5%; 72k stars", "SO 2026：4.5%；7.2 萬星"] },
    { name: "Goose", maker: "Agentic AI Foundation", author: "Linux Foundation", url: "https://github.com/aaif-goose/goose", surfaces: ["cli", "desktop"], multiModel: true, basis: ["57k stars", "5.7 萬星"] },
  ] },
  { id: "platform", color: "#64748b", harnesses: [
    { name: "GitHub Copilot", maker: "GitHub", url: "https://github.com/features/copilot", surfaces: ["cli", "ide", "desktop", "cloud"], multiModel: true, basis: ["SO 2026: 58.7%", "SO 2026：58.7%"], note: ["Includes Copilot Fusion auto multi-model router (TB 4.1 #1)", "內含 Copilot Fusion 多模型動態路由（TB 4.1 #1）"] },
    { name: "Junie", maker: "JetBrains", url: "https://junie.jetbrains.com", surfaces: ["cli", "ide"], multiModel: true, basis: ["SO 2026: 12.8% (JetBrains AI)", "SO 2026：12.8%（JetBrains AI）"], note: ["The IDE plugin retired on 2026-12-03; Junie now runs inside Air", "IDE 外掛已於 2026-12-03 退場，改在 Air 內提供"] },
    { name: "Devin", maker: "Cognition", url: "https://devin.ai", surfaces: ["cli", "desktop", "cloud"], multiModel: true, basis: ["SO 2026: 6.5% (as Windsurf)", "SO 2026：6.5%（Windsurf 名義）"], note: ["Devin Desktop is the former Windsurf", "Devin Desktop 即原 Windsurf"] },
    { name: "Warp", maker: "Warp", url: "https://www.warp.dev", surfaces: ["cli", "desktop", "cloud"], multiModel: true, basis: ["SO 2026: 5.2%", "SO 2026：5.2%"] },
    { name: "Kiro", color: "#FF9900", maker: "AWS", url: "https://kiro.dev", surfaces: ["cli", "desktop", "cloud"], multiModel: true, basis: ["SO 2026: 3.9% (as Amazon Q Developer)", "SO 2026：3.9%（Amazon Q Developer 名義）"] },
  ] },
]

// shortcut: each vendor's always-on agent as its own site describes it, re-check when a vendor renames or widens one.
export const RESIDENT_AGENTS: readonly { provider: ProviderId; company?: string; brand: string; name: string; url: string; taiwan: boolean; region: Text; status: Text }[] = [
  { provider: "claude", brand: "Claude", taiwan: false, region: textPair("resident_region_claude"), name: "Claude Duet", url: "https://claude.com/resources/articles/claude-duet", status: textPair("resident_claude") },
  { provider: "codex", brand: "ChatGPT", taiwan: true, region: textPair("resident_region_codex"), name: "dots", url: "https://chatgpt.com/features/dots", status: textPair("resident_codex") },
  { provider: "gemini", company: "Google", brand: "Gemini", taiwan: true, region: textPair("resident_region_gemini"), name: "Gemini Spark", url: "https://blog.google/innovation-and-ai/products/gemini-app/next-evolution-gemini-app/", status: textPair("resident_gemini") },
  { provider: "grok", company: "SpaceX", brand: "Grok", taiwan: true, region: textPair("resident_region_grok"), name: "Grok Bot", url: "https://x.ai/news/introducing-grok-bot", status: textPair("resident_grok") },
  { provider: "muse", brand: "Muse", taiwan: false, region: textPair("resident_region_muse"), name: "Muse", url: "https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/", status: textPair("resident_muse") },
]

export const PLAN_LINKS: readonly { name: string; url: string }[] = [
  { name: "Claude", url: "https://claude.com/pricing" },
  { name: "ChatGPT", url: "https://chatgpt.com/pricing" },
  { name: "Google AI", url: "https://one.google.com/about/google-ai-plans/" },
]

export type KeyShare = {
  readonly tag: { readonly en: string; readonly zh: string }
  readonly items: readonly {
    readonly lead: { readonly en: string; readonly zh: string }
    readonly body: { readonly en: string; readonly zh: string }
  }[]
  readonly sources: readonly {
    readonly label: { readonly en: string; readonly zh: string }
    readonly url: string
  }[]
}

export const KEY_SHARE: KeyShare = personal.keyShare

const NOT_STATED: Text = textPair("guidance_not_stated")
// OpenAI gives no default for these; GPT-6.1 Sol, GPT-6 Sol and GPT-6 Luna default to medium.
export const ESTIMATED_MEDIUM: Text = textPair("guidance_not_given_estimated_medium")

// chartEffort: the effort the chart rings when the table shows text instead of an official default.
export type Price = { provider: ProviderId; model: string; input: string; output: string; effort: string | Text; chartEffort?: string; note?: Text }

// API default effort per model, typed in from each vendor's docs, in the price table's row order; a model missing here (a new
// release) shows "not stated" until it is added. Gemini's comes from its catalog entry.
const DEFAULT_EFFORT: Partial<Record<string, Pick<Price, "effort" | "chartEffort">>> = {
  "Claude Fable 5.2": { effort: "high" },
  "Claude Opus 5.5": { effort: "medium" },
  "Claude Sonnet 5.5": { effort: "high" },
  "Claude Haiku 5.5": { effort: "medium" },
  "GPT-6.2 Astra": { effort: ESTIMATED_MEDIUM, chartEffort: "medium" },
  "GPT-6 Astra": { effort: ESTIMATED_MEDIUM, chartEffort: "medium" },
  "GPT-6.2 Sol": { effort: ESTIMATED_MEDIUM, chartEffort: "medium" },
  "GPT-6.1 Sol": { effort: "medium" },
  "GPT-6.1 Terra": { effort: "medium" },
  "GPT-6 Luna": { effort: "medium" },
}

const longPromptNote = (price: ListPrice): Text | undefined => price.longPrompt
  ? textPair("guidance_long_prompt_price", {
      limit: `${price.longPrompt.over / 1000}K`, rates: `${usd(price.longPrompt.input)} / ${usd(price.longPrompt.output)}`,
    })
  : undefined

// Known models keep the table's chosen order (DEFAULT_EFFORT for Claude and Codex, the catalog
// for Gemini); a new one follows its vendor's known models, in the vendor's own order.
const inOrder = (names: readonly string[], order: readonly string[]) => {
  const rank = (name: string) => (order.indexOf(name) + 1 || order.length + 1)
  return [...names].sort((a, b) => rank(a) - rank(b))
}

// Each vendor's current models that its pricing page prices; prices.json is refreshed with the
// other snapshots, so new models appear and retired ones go.
export const PRICES: readonly Price[] = [
  ...(["claude", "codex"] as const).flatMap((provider) => inOrder(prices.current[provider], Object.keys(DEFAULT_EFFORT)).flatMap((model): Price[] => {
    const price = listPrice(provider, model)
    if (!price) return []
    return [{
      provider, model, input: usd(price.input), output: usd(price.output),
      ...(DEFAULT_EFFORT[model] ?? { effort: NOT_STATED }),
      note: longPromptNote(price),
    }]
  })),
  ...inOrder(prices.current.gemini, catalog.models.map(({ id }) => id)).flatMap((id): Price[] => {
    const price = listPrice("gemini", id)
    if (!price) return []
    const model = catalog.models.find((entry) => entry.id === id)
    return [{
      provider: "gemini", model: model?.model ?? geminiName(id),
      input: usd(price.input), output: usd(price.output),
      effort: model?.defaultEffort ?? NOT_STATED,
      note: joinNotes(promotion(price), model ? antigravityNote(model) : ["", ""]),
    }]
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
  { name: textPair("guidance_claude_pricing"), url: "https://platform.claude.com/docs/en/about-claude/pricing" },
  { name: textPair("guidance_claude_effort"), url: "https://platform.claude.com/docs/en/build-with-claude/effort" },
  { name: textPair("guidance_openai_model_selection"), url: "https://developers.openai.com/api/docs/guides/model-selection#how-to-think-about-models-and-reasoning-effort" },
  { name: textPair("guidance_openai_reasoning_effort"), url: "https://developers.openai.com/api/docs/guides/reasoning" },
  { name: textPair("guidance_gemini_api_pricing"), url: "https://aistudio.google.com/docs/pricing" },
  { name: textPair("guidance_antigravity_effort"), url: "https://antigravity.google/docs/cli/commands/effort/" },
  { name: textPair("guidance_antigravity_model_availability"), url: "https://antigravity.google/docs/models" },
  { name: textPair("guidance_antigravity_plans"), url: "https://antigravity.google/docs/plans" },
]
