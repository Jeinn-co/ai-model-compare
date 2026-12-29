import { textPair } from "./language"
import { compareModels, type ProviderId } from "./bench"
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
export type CliProvider = keyof typeof CLI_TERMS
export type GuidanceModel = {
  readonly id: string
  readonly name: string
  readonly fullName: string
  readonly desc: Text
  readonly aliases?: readonly string[]
}
export type GuidanceGroup = {
  readonly provider: CliProvider
  readonly intro?: Text
  readonly models: readonly GuidanceModel[]
}

const currentGeminiModels = catalog.models.filter(({ id }) => !comparisonRetirement(id))

// Whole-dollar prices drop the cents ($4), others keep two places ($1.50), like the Claude rows.
const usd = (amount: number) => `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`
// gemini-4-neon -> "Gemini 4 Neon", fallback for a new model the catalog does not describe yet.
const geminiName = (id: string) => id.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ")

type ListPrice = {
  input: number; output: number
  longPrompt?: { over: number; input: number; output: number }
  introductory?: { input: number; output: number; through: string }
}
const listPrice = (vendor: "claude" | "codex" | "gemini" | "grok", key: string): ListPrice | undefined =>
  (prices.models[vendor] as Record<string, ListPrice | undefined>)?.[key]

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

const claudeGuidanceModel = (id: string, name: string, key: Parameters<typeof textPair>[0]): GuidanceModel => ({
  id,
  name,
  fullName: `Claude ${name}`,
  desc: textPair(key),
})

const codexGuidanceModel = (id: string, name: string, key: Parameters<typeof textPair>[0]): GuidanceModel => ({
  id,
  name,
  fullName: name,
  desc: textPair(key),
  aliases: [name.replace(/\s+/g, "-")],
})

// One structured model list per CLI; daily model pick and effort label are mapped from personal.daily.
export const GUIDANCE: readonly GuidanceGroup[] = [
  {
    provider: "claude",
    models: [
      claudeGuidanceModel("claude-fable-5-2", "Fable 5.2", "guidance_fable_5_2_demanding_reasoning_and_long_horizon_agentic_work"),
      claudeGuidanceModel("claude-opus-5-6", "Opus 5.6", "guidance_opus_5_6_long_running_agentic_coding_and_knowledge_work"),
      claudeGuidanceModel("claude-sonnet-5-6", "Sonnet 5.6", "guidance_sonnet_5_6_best_combination_of_speed_and_intelligence"),
      claudeGuidanceModel("claude-haiku-5-5", "Haiku 5.5", "guidance_haiku_5_5_high_volume_latency_sensitive_tasks_such_as"),
    ],
  },
  {
    provider: "codex",
    intro: textPair("guidance_no_default_named_and_no_model_labelled_for_agentic_coding"),
    models: [
      codexGuidanceModel("gpt-6.3-astra", "GPT-6.3 Astra", "guidance_gpt_6_3_astra_most_capable_for_demanding_projects"),
      codexGuidanceModel("gpt-6.2-astra", "GPT-6.2 Astra", "guidance_gpt_6_2_astra_earlier_astra_for_coding_and_research"),
      codexGuidanceModel("gpt-6-astra", "GPT-6 Astra", "guidance_gpt_6_astra_reasoning_and_computer_use_for_complex_work"),
      codexGuidanceModel("gpt-6.2-sol", "GPT-6.2 Sol", "guidance_gpt_6_2_sol_everyday_work_from_coding_to_agents"),
      codexGuidanceModel("gpt-6.1-sol", "GPT-6.1 Sol", "guidance_gpt_6_1_sol_near_astra_at_a_lower_cost"),
      codexGuidanceModel("gpt-6.1-terra", "GPT-6.1 Terra", "guidance_gpt_6_1_terra_fast_and_efficient_visual_reasoning_precise"),
      codexGuidanceModel("gpt-6-luna", "GPT-6 Luna", "guidance_gpt_6_luna_lightweight_high_volume_narrowly_scoped_tasks_such"),
    ],
  },
  {
    provider: "gemini",
    intro: textPair("guidance_antigravity_google_recommends_orchestrator_for_day_to_day_development_carbon"),
    models: currentGeminiModels.map((model): GuidanceModel => ({
      id: model.id,
      name: model.model,
      fullName: model.model,
      desc: [model.useCases[0], model.useCases[1]],
      aliases: [geminiName(model.id)],
    })),
  },
]

// Each CLI's command, what its vendor calls the effort setting, and its no-prompt permission mode: the name the
// CLI shows (Claude Code mode, Codex preset, Antigravity preset) and the launch flag from its `--help`.
export const CLI_TERMS: Record<"claude" | "codex" | "gemini", { name: string; cli: string; effort: string; permission: string; bypass: string }> = {
  claude: { name: "Claude Code", cli: "claude", effort: "effort", permission: "Bypass permissions", bypass: "--dangerously-skip-permissions" },
  codex: { name: "Codex", cli: "codex", effort: "reasoning effort", permission: "Full Access", bypass: "--dangerously-bypass-approvals-and-sandbox" },
  gemini: { name: "Antigravity CLI", cli: "agy", effort: "effort", permission: "Turbo", bypass: "--dangerously-skip-permissions" },
}

export const EFFORT_LEVELS = ["high", "medium"] as const

// cloud is the provider's own cloud brand (Google Cloud, Microsoft Azure, Oracle Cloud Infrastructure), used for the LLM table's hosting tags.
// Generative LLM families each cloud platform's own catalog lists (read 2026-12-08, CoreWeave 2026-12-10; Bedrock, Foundry and Vertex re-read 2026-12-18); media models such as Wan are out of scope. major marks the five families this site compares.
// Rows follow the Synergy Research Q3 2026 cloud market-share order: AWS 26%, Microsoft 19%, Google 16% from Synergy's own release; Alibaba and Oracle (about 4% each)
// and CoreWeave (about 2%) from secondary reports of Synergy's chart. Platforms that serve only their owner's own models (Anthropic, SpaceX, OpenAI) are left out.
export const CLOUD_PLATFORMS: readonly { owner: string; cloud: string; color: string; platform: string; url: string; note?: Text; models: readonly { name: string; major?: true; preview?: true }[] }[] = [
  { owner: "AWS", cloud: "AWS", color: "#FF9900", platform: "Amazon Bedrock", url: "https://docs.aws.amazon.com/bedrock/latest/userguide/model-cards.html",
    note: ["Titan now offers embedding models only, so it is left out", "Titan 現僅剩 embedding 模型，未列入"], models: [
    { name: "Claude", major: true }, { name: "GPT", major: true }, { name: "Grok", major: true },
    { name: "gpt-oss" }, { name: "Gemma" }, { name: "Llama" }, { name: "Mistral" }, { name: "DeepSeek" }, { name: "Qwen" },
    { name: "Command" }, { name: "Kimi" }, { name: "GLM" }, { name: "MiniMax" }, { name: "Nova" }, { name: "Ergo" }, { name: "Nemotron" }, { name: "Palmyra" }, { name: "Jamba" },
  ] },
  { owner: "Microsoft", cloud: "Azure", color: "#0078D4", platform: "Microsoft Foundry", url: "https://learn.microsoft.com/en-us/azure/ai-foundry/foundry-models/concepts/models-from-partners",
    note: ["Formerly Azure AI Foundry", "原 Azure AI Foundry"], models: [
    { name: "GPT", major: true }, { name: "Claude", major: true }, { name: "Grok", major: true },
    { name: "gpt-oss" }, { name: "Gemma" }, { name: "Llama" }, { name: "Mistral" }, { name: "DeepSeek" }, { name: "Qwen" }, { name: "Command" }, { name: "Kimi" },
    { name: "GLM" }, { name: "MiniMax" }, { name: "Nemotron" }, { name: "MAI" }, { name: "Phi" },
  ] },
  { owner: "Google", cloud: "Google Cloud", color: "#4285F4", platform: "Vertex AI", url: "https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/use-partner-models",
    note: ["Official docs now call it the Gemini platform", "官方文件現稱 Gemini platform"], models: [
    { name: "Gemini", major: true }, { name: "Claude", major: true }, { name: "GPT", major: true, preview: true },
    { name: "Grok", major: true }, { name: "Muse", major: true, preview: true },
    { name: "gpt-oss" }, { name: "Gemma" }, { name: "Llama" }, { name: "Mistral" }, { name: "DeepSeek" }, { name: "GLM" },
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
]

// Well-known AI gateways and model routers (checked 2026-12-09).
// Criterion: major hosted/cloud AI gateway, active open-source repo with 10k+ GitHub stars, or the AAIF agentgateway project.
export const AI_GATEWAY_GROUPS: readonly { id: "hosted" | "selfhosted"; color: string; gateways: readonly { name: string; maker: string; url: string; basis: Text; note: Text }[] }[] = [
  { id: "hosted", color: "#3186ff", gateways: [
    { name: "OpenRouter", maker: "OpenRouter", url: "https://openrouter.ai", basis: ["Hosted router (~5.5% fee on credit purchases)", "託管路由（購買額度約 5.5% 手續費）"], note: ["600+ models, unified billing, automatic failover and per-model pricing; Stripe agreed to acquire it in August 2026", "600+ 模型、單一帳單、自動備援與依模型計價；2026 年 8 月 Stripe 宣布收購"] },
    { name: "Vercel AI Gateway", maker: "Vercel", url: "https://vercel.com/ai-gateway", basis: ["Hosted (0% token markup; $5 monthly free credit for eligible models)", "託管路由（Token 零加價；符合資格模型每月 5 美元免費額度）"], note: ["Native Next.js and Vercel AI SDK integration with provider failover, ordered model fallbacks, budgets and usage observability; BYOK requires the paid tier", "與 Next.js 和 Vercel AI SDK 原生整合，支援供應商自動切換、依序模型備援、預算與用量觀測；BYOK 需付費層"] },
    { name: "Cloudflare AI Gateway", maker: "Cloudflare", url: "https://developers.cloudflare.com/ai-gateway", basis: ["Cloud edge (BYOK free tier)", "雲端邊緣（BYOK 基本免費）"], note: ["Edge caching, rate limiting, retries and analytics", "邊緣低延遲快取、限流、重試與用量監控"] },
    { name: "HF Inference Providers", maker: "Hugging Face", url: "https://huggingface.co/docs/inference-providers/index", basis: ["Hosted routing (monthly credits and pay-as-you-go billing)", "託管路由（每月額度與按量計費）"], note: ["OpenRouter-powered routing with automatic failover if a provider is down or rate limited", "由 OpenRouter 路由，供應商停機或限流時自動切換"] },
  ] },
  { id: "selfhosted", color: "#16a34a", gateways: [
    { name: "LiteLLM Gateway", maker: "BerriAI", url: "https://github.com/BerriAI/litellm", basis: ["64.8k stars (MIT core)", "6.48 萬星（核心 MIT）"], note: ["OpenAI-style proxy for 100+ providers with virtual keys and budgets; routing runs on a Rust core since v1.110. PyPI releases 1.82.7 and 1.82.8 were backdoored in March 2026. Pin verified versions, check provenance and rotate credentials on affected hosts.", "以 OpenAI 格式接 100+ 供應商、虛擬 Key 與預算控管；v1.110 起路由改由 Rust 核心執行。2026 年 3 月 PyPI 上的 1.82.7、1.82.8 曾遭植入後門，應鎖定已驗證版本、確認來源，受影響主機須輪替憑證。"] },
    { name: "New API", maker: "QuantumNous", url: "https://github.com/QuantumNous/new-api", basis: ["53.2k stars", "5.32 萬星"], note: ["Active successor to One API (37.5k, stale); multi-channel UI", "承接已停更的 One API；後台直覺、多渠道與額度分發"] },
    { name: "Kong AI Gateway", maker: "Kong", url: "https://github.com/Kong/kong", basis: ["44.5k stars (Apache 2.0)", "4.45 萬星（Apache 2.0）"], note: ["Extends Kong API Gateway with LLM plugins & policies", "既有 Kong API Gateway 延伸，適合企業既有架構"] },
    { name: "Portkey AI Gateway", maker: "Palo Alto Networks", url: "https://github.com/Portkey-AI/gateway", basis: ["13.5k stars (MIT)", "1.35 萬星（MIT）"], note: ["Lightweight gateway with routing, fallbacks, retries, caching and guardrails; Palo Alto Networks acquired it in May 2026", "輕量閘道，整合路由、備援、重試、快取與防護；2026 年 5 月由 Palo Alto Networks 收購"] },
    { name: "Bifrost", maker: "Maxim AI", url: "https://github.com/maximhq/bifrost", basis: ["10.3k stars (Apache 2.0)", "1.03 萬星（Apache 2.0）"], note: ["Low-latency Go binary with routing, budgets & MCP", "Go 單一二進位檔、極低延遲，整合路由與 MCP"] },
    { name: "agentgateway", maker: "agentgateway", url: "https://github.com/agentgateway/agentgateway", basis: ["Emerging AAIF agent protocol project", "新興 AAIF 代理協定專案"], note: ["Rust proxy for MCP, A2A and LLM traffic with per-tool authorization; started at Solo.io and an AAIF project since June 2026", "以 Rust 撰寫的 MCP、A2A 與 LLM 流量代理，可逐一工具授權；源自 Solo.io，2026 年 6 月起為 AAIF 專案"] },
  ] },
]

// Well-known LLMs by country (checked 2026-12-12). cloud: families people use through an API or app; local: open-weight models an ordinary computer can run, picked by Hugging Face 30-day downloads.
// top = the vendor's flagship; latest = the family's newest released LLM (checked 2026-12-16, cloud rows only; Claude re-checked 2026-12-22).
// openness: open = every listed model open-weight under MIT or Apache 2.0; partial = some closed models or a custom license; closed = no open weights.
export type Openness = "open" | "partial" | "closed"
export const LLM_GROUPS: readonly { id: string; flag: "us" | "cn"; kind: "cloud" | "local"; rows: readonly { model: string; owner: string; color: string; openness: Openness; top?: string; latest?: string; note?: Text }[] }[] = [
  { id: "us-cloud", flag: "us", kind: "cloud", rows: [
    { model: "Claude", owner: "Anthropic", color: "#d97757", openness: "closed", top: "Fable 5.2", latest: "Opus 5.6", note: ["Powers Claude Code", "Claude Code 使用"] },
    { model: "GPT", owner: "OpenAI", color: "#10a37f", openness: "partial", top: "GPT-6.3 Astra", latest: "GPT-6.3 Astra", note: ["Flagship is closed and rolling out to ChatGPT, Codex and the API. GPT-2 has open weights.", "旗艦閉源，正陸續在 ChatGPT、Codex 和 API 推出。GPT-2 已開放權重。"] },
    { model: "Gemini", owner: "Google", color: "#3186ff", openness: "closed", top: "Gemini Carbon", latest: "Gemini Helium" },
    { model: "Muse", owner: "Meta", color: "#9553ff", openness: "partial", top: "Muse Wonder Full", latest: "Muse Ember 1.1", note: ["Muse Wonder and Wonder Full are closed; Full is exclusive to Muse Code subscribers. Muse Spark Open has open weights.", "Muse Wonder 與 Wonder Full 閉源，Full 限 Muse Code 訂閱用戶。Muse Spark Open 開放權重。"] },
    { model: "Grok", owner: "SpaceX (xAI)", color: "var(--brand-grok)", openness: "partial", top: "Grok 4.7", latest: "Grok 4.7", note: ["Flagship is closed; Grok-1 and 2 are open", "旗艦閉源；Grok-1、2 開放權重"] },
    { model: "Ergo", owner: "Amazon", color: "#FF9900", openness: "partial", top: "Ergo 1.0", latest: "Ergo 1.0", note: ["Open weights under a custom license", "開放權重，採自訂授權"] },
    { model: "Inkling", owner: "Thinking Machines", color: "#64748b", openness: "open", top: "Inkling 2 Small", latest: "Inkling 2 Mini", note: ["Apache 2.0", "Apache 2.0"] },
  ] },
  { id: "us-local", flag: "us", kind: "local", rows: [
    { model: "Gemma 4", owner: "Google", color: "#3186ff", openness: "open", note: ["E2B to 31B: 2.9–17.5 GB to load the Q4_0 model, plus inference overhead", "E2B～31B：載入 Q4_0 模型約需 2.9～17.5 GB，推論另需記憶體"] },
    { model: "gpt-oss", owner: "OpenAI", color: "#10a37f", openness: "open", note: ["20B in about 16 GB; 120B in about 80 GB", "20B 約 16 GB；120B 約 80 GB"] },
    { model: "Nemotron", owner: "NVIDIA", color: "#76b900", openness: "partial", note: ["Nano and 30B A3B; custom NVIDIA license", "Nano、30B A3B；NVIDIA 自訂授權"] },
    { model: "Llama", owner: "Meta", color: "#9553ff", openness: "partial", note: ["The older 3.1 8B is still widely used. Its Ollama Q4_K_M file is about 5 GB.", "較舊的 3.1 8B 仍常用，Ollama Q4_K_M 模型檔約 5 GB。"] },
  ] },
  { id: "cn-cloud", flag: "cn", kind: "cloud", rows: [
    { model: "Qwen", owner: "Alibaba", color: "#FF6A00", openness: "partial", top: "Qwen4 Max", latest: "Qwen4-35B-A3B", note: ["Flagship is closed; smaller models are open", "旗艦閉源；小型號開放權重"] },
    { model: "DeepSeek", owner: "DeepSeek", color: "#4d6bfe", openness: "partial", top: "V4 Pro", latest: "V4.1 Flash-1214", note: ["The image-capable deepseek-flash also serves the old Vision Exp alias; its weights are MIT. DeepSeek-V2 uses a custom license.", "支援圖片的 deepseek-flash 也接手舊 Vision Exp API 名稱，權重採 MIT。DeepSeek-V2 採自訂授權。"] },
    { model: "Kimi", owner: "Moonshot AI", color: "#64748b", openness: "partial", top: "K3.1 Pro", latest: "K3.1 Pro", note: ["Open weights under a custom license", "開放權重但採自訂授權"] },
    { model: "GLM", owner: "Z.ai", color: "#64748b", openness: "partial", top: "GLM-5.4", latest: "GLM-5.4", note: ["Flagship is closed; 5.3 and earlier are open", "旗艦閉源；5.3 以前開放權重"] },
    { model: "MiniMax", owner: "MiniMax", color: "#64748b", openness: "partial", top: "M4", latest: "M4", note: ["Flagship is closed; M3.1 Flash is open", "旗艦閉源；M3.1 Flash 開放權重"] },
    { model: "Doubao", owner: "ByteDance", color: "#64748b", openness: "partial", top: "Doubao-Seed-2.1-Pro", latest: "Seed 2.2 Preview", note: ["Flagship is closed. Seed-OSS 36B Instruct has Apache 2.0 weights.", "旗艦閉源。Seed-OSS 36B Instruct 權重採 Apache 2.0。"] },
    { model: "ERNIE", owner: "Baidu", color: "#64748b", openness: "partial", top: "ERNIE 5.1", latest: "ERNIE 5.5 Flash Preview", note: ["Latest model is Apache 2.0", "最新型號採 Apache 2.0"] },
    { model: "Hunyuan", owner: "Tencent", color: "#64748b", openness: "partial", top: "Hy4", latest: "Hy4", note: ["Custom Tencent license", "騰訊自訂授權"] },
  ] },
  { id: "cn-local", flag: "cn", kind: "local", rows: [
    { model: "Qwen3.5-9B", owner: "Alibaba", color: "#FF6A00", openness: "open", note: ["Apache 2.0. Ollama Q4_K_M: about 6.6 GB on disk.", "Apache 2.0。Ollama Q4_K_M 模型檔約 6.6 GB。"] },
    { model: "Qwen3.6-35B-A3B", owner: "Alibaba", color: "#FF6A00", openness: "open", note: ["Apache 2.0. Ollama Q4_K_M: about 24 GB on disk.", "Apache 2.0。Ollama Q4_K_M 模型檔約 24 GB。"] },
    { model: "Qwen3.8-27B", owner: "Alibaba", color: "#FF6A00", openness: "open", note: ["Apache 2.0. Ollama Q4_K_M: about 18 GB on disk.", "Apache 2.0。Ollama Q4_K_M 模型檔約 18 GB。"] },
    { model: "GLM-4.7-Flash", owner: "Z.ai", color: "#64748b", openness: "open", note: ["30B-A3B. Ollama Q4_K_M: about 19 GB on disk, with additional memory needed at runtime.", "30B-A3B。Ollama Q4_K_M 模型檔約 19 GB，執行時另需記憶體。"] },
  ] },
]

// lowUse: definitely past its peak; reference pages show it in gray.
// aiReplaceable: unrelated to AI and on the way down; reference pages show it in light yellow.
// aiNative: AI-native, works very well with AI; reference pages show it in blue.
// rising: set to take off, with strong momentum, AI or not; reference pages show it in light red.
export type ToolRow = { name: string; owner: string; url: string; openness: Openness; note: Text; lowUse?: true; aiReplaceable?: true; aiNative?: true; rising?: true }

// owner = the GitHub account that holds the repo (its profile name), or the organization behind it when the account has no name.
// Tools for running local models, training them, watching them and the common extras (checked 2026-12-12, train group 2026-12-16: active on GitHub within 90 days).
export const LOCAL_TOOL_GROUPS: readonly { id: "run" | "train" | "monitor" | "common"; tools: readonly ToolRow[] }[] = [
  { id: "run", tools: [
    { name: "Ollama", owner: "Ollama", url: "https://ollama.com", openness: "open", note: ["One command to download and run a model", "一行指令下載並執行模型"] },
    { name: "LM Studio", owner: "Element Labs", url: "https://lmstudio.ai", openness: "closed", note: ["Free GUI to download and chat with models", "免費圖形介面，下載模型直接對話"] },
    { name: "llama.cpp", owner: "ggml", url: "https://github.com/ggml-org/llama.cpp", openness: "open", note: ["Engine behind GGUF; runs on CPU, Mac and GPU. The ggml team joined Hugging Face in February 2026.", "GGUF 核心引擎；CPU、Mac、GPU 都能跑。ggml 團隊 2026 年 2 月加入 Hugging Face。"] },
    { name: "vLLM", owner: "vLLM", url: "https://github.com/vllm-project/vllm", openness: "open", note: ["GPU server for many users; hosted by the PyTorch Foundation since May 2025", "GPU 推論伺服器，適合多人使用；2025 年 5 月起由 PyTorch Foundation 託管"] },
    { name: "SGLang", owner: "SGLang", url: "https://github.com/sgl-project/sglang", openness: "open", note: ["High-throughput GPU server like vLLM; v1.0 shipped in December 2026", "與 vLLM 同級的高吞吐 GPU 推論伺服器；2026 年 12 月發布 v1.0"] },
    { name: "MLX LM", owner: "Apple", url: "https://github.com/ml-explore/mlx-lm", openness: "open", note: ["Apple's runtime for Apple Silicon Macs", "Apple 官方，Apple Silicon Mac 專用"] },
  ] },
  { id: "train", tools: [
    { name: "PyTorch", owner: "PyTorch Foundation", url: "https://github.com/pytorch/pytorch", openness: "open", note: ["The default deep learning framework for research and most open models", "研究與多數開放模型的主流深度學習框架"] },
    { name: "TensorFlow", owner: "Google", url: "https://github.com/tensorflow/tensorflow", openness: "open", note: ["Google's deep learning framework, common in production and mobile", "Google 的深度學習框架，常見於正式環境與行動裝置"] },
    { name: "JAX", owner: "Google", url: "https://github.com/jax-ml/jax", openness: "open", note: ["NumPy-style arrays with autodiff, compiled for GPU and TPU", "NumPy 風格陣列加自動微分，編譯到 GPU、TPU"] },
    { name: "Keras", owner: "Keras", url: "https://github.com/keras-team/keras", openness: "open", note: ["High-level API that runs on PyTorch, TensorFlow or JAX", "高階 API，可跑在 PyTorch、TensorFlow 或 JAX 上"] },
    { name: "Transformers", owner: "Hugging Face", url: "https://github.com/huggingface/transformers", openness: "open", note: ["Load, run and train open models from Hugging Face", "載入、執行與訓練 Hugging Face 上的開放模型"] },
    { name: "PEFT", owner: "Hugging Face", url: "https://github.com/huggingface/peft", openness: "open", note: ["LoRA and other methods that tune a small part of a model", "LoRA 等只調整模型一小部分的微調方法"] },
    { name: "TRL", owner: "Hugging Face", url: "https://github.com/huggingface/trl", openness: "open", note: ["Post-training with SFT, DPO and GRPO", "以 SFT、DPO、GRPO 做後訓練"] },
    { name: "Unsloth", owner: "Unsloth AI", url: "https://github.com/unslothai/unsloth", openness: "open", note: ["Fine-tune models locally with less memory", "地端微調模型，省記憶體"] },
  ] },
  { id: "monitor", tools: [
    { name: "nvtop", owner: "Maxime Schmitt", url: "https://github.com/Syllo/nvtop", openness: "open", note: ["GPU usage for NVIDIA, AMD and Intel", "NVIDIA／AMD／Intel GPU 用量"] },
    { name: "macmon", owner: "vladkens", url: "https://github.com/vladkens/macmon", openness: "open", note: ["Apple Silicon GPU, memory and power, no sudo", "Apple Silicon 的 GPU、記憶體、功耗，免 sudo"] },
    { name: "btop", owner: "Jakob P. Liljenberg", url: "https://github.com/aristocratos/btop", openness: "open", note: ["CPU, memory and processes", "CPU、記憶體、程序"] },
  ] },
  { id: "common", tools: [
    { name: "Open WebUI", owner: "Open WebUI", url: "https://github.com/open-webui/open-webui", openness: "partial", note: ["Self-hosted ChatGPT-style web UI for Ollama", "自架 ChatGPT 式網頁介面，接 Ollama"] },
    { name: "AnythingLLM", owner: "Mintplex Labs", url: "https://github.com/Mintplex-Labs/anything-llm", openness: "open", note: ["Desktop app to chat with your documents", "桌面 App，丟文件就能問"] },
  ] },
]

// color tints the owner cell: the site's own agent colors for model vendors, AWS orange as in CLOUD_PLATFORMS, else the group color.
// Agent harnesses that pass the criterion: Stack Overflow Developer Survey 2026 coding-agent usage of 2% or more, 50k+ GitHub stars for open source, or a model vendor's own tool, plus Oh My Pi as the leading Pi fork; tools without a release in the last 90 days are dropped (checked 2026-12-10).
// Surfaces follow each official page; author is the repo's lead person where one leads it; multiModel marks own-LLM tools that also run other vendors' models (the no-own-LLM groups are multi-model by definition).
export type HarnessSurface = "cli" | "ide" | "desktop" | "cloud"
export const HARNESS_GROUPS: readonly { id: "own-llm" | "byok-open" | "byok-platform" | "localproxy"; color: string; harnesses: readonly { name: string; maker: string; author?: string; color?: string; url: string; surfaces: readonly HarnessSurface[]; multiModel?: true; note?: Text }[] }[] = [
  { id: "own-llm", color: "#64748b", harnesses: [
    { name: "Claude Code", color: "#d97757", maker: "Anthropic", url: "https://code.claude.com/docs", surfaces: ["cli", "ide", "desktop", "cloud"] },
    { name: "Codex", color: "#10a37f", maker: "OpenAI", url: "https://openai.com/codex", surfaces: ["cli", "ide", "desktop", "cloud"], multiModel: true },
    { name: "Grok Build", color: "var(--brand-grok)", maker: "SpaceX", url: "https://grok.com/product/build", surfaces: ["cli", "desktop", "cloud"], multiModel: true, note: ["Cursor was renamed Grok Build on 2026-11-30", "Cursor 於 2026-11-30 更名為 Grok Build"] },
    { name: "Antigravity", color: "#3186ff", maker: "Google", url: "https://antigravity.google", surfaces: ["cli", "ide", "desktop", "cloud"], multiModel: true, note: ["CLI took over from Gemini CLI for individual users on 2026-06-18", "CLI 於 2026-06-18 起接替個人用戶的 Gemini CLI"] },
    { name: "Gemini CLI", color: "#3186ff", maker: "Google", url: "https://github.com/google-gemini/gemini-cli", surfaces: ["cli"], note: ["Still released for Gemini Code Assist and API-key users; individual users moved to the Antigravity CLI", "仍為 Gemini Code Assist 與 API 金鑰用戶持續發版；個人用戶已轉到 Antigravity CLI"] },
    { name: "Qwen Code", color: "#FF6A00", maker: "Alibaba", url: "https://github.com/QwenLM/qwen-code", surfaces: ["cli"] },
    { name: "Muse Code", color: "#9553ff", maker: "Meta", url: "https://dev.meta.ai/products/muse-code/", surfaces: ["cli"] },
    { name: "Kiro", color: "#FF9900", maker: "AWS", url: "https://kiro.dev", surfaces: ["cli", "ide", "desktop", "cloud"], multiModel: true },
    { name: "Devin", maker: "Cognition", url: "https://devin.ai", color: "#64748b", surfaces: ["cli", "desktop", "cloud"], multiModel: true, note: ["Devin Desktop is the former Windsurf", "Devin Desktop 即原 Windsurf"] },
    { name: "Hermes Agent", maker: "Nous Research", url: "https://hermesagent.com", surfaces: ["cli", "desktop"], multiModel: true, note: ["Nous Research's open agent, 274k GitHub stars; runs any provider's models", "Nous Research 的開源 agent，GitHub 27.4 萬星；可接各家模型"] },
    { name: "Kimi Code", maker: "Moonshot AI", url: "https://www.kimi.com/code/docs/", surfaces: ["cli", "ide", "desktop"] },
    { name: "MiniMax Code", maker: "MiniMax", url: "https://code.minimax.io", surfaces: ["cli", "desktop", "cloud"] },
    { name: "ZCode", maker: "Z.ai", url: "https://zcode.z.ai/en", surfaces: ["desktop"], note: ["Z.ai's official agent harness for GLM", "Z.ai 官方的 GLM agent harness"] },
    { name: "Mistral Vibe", color: "#fa520f", maker: "Mistral AI", url: "https://mistral.ai/products/vibe", surfaces: ["cli", "ide", "desktop", "cloud"], multiModel: true, note: ["Formerly Le Chat; the CLI is open source (Apache 2.0)", "原 Le Chat；CLI 開源（Apache 2.0）"] },
  ] },
  { id: "byok-open", color: "#16a34a", harnesses: [
    { name: "OpenClaw", maker: "OpenClaw Foundation", url: "https://openclaw.ai", surfaces: ["cli", "desktop"] },
    { name: "OpenCode", maker: "Anomaly", url: "https://opencode.ai", surfaces: ["cli", "ide", "desktop"] },
    { name: "OmO (Oh My OpenAgent)", maker: "YeonGyu-Kim", url: "https://omo.dev", surfaces: ["cli"], note: ["Formerly Oh My OpenCode; multi-model harness that now also runs on Pi, 71.6k GitHub stars. Source-available under SUL-1.0.", "原 Oh My OpenCode；多模型 harness，現在也能跑在 Pi 上，GitHub 7.16 萬星。採 SUL-1.0 原始碼可見授權。"] },
    { name: "Pi", maker: "Earendil", author: "Mario Zechner", url: "https://pi.dev", surfaces: ["cli"] },
    { name: "Oh My Pi", maker: "Stencil Labs", author: "Can Bölük", url: "https://omp.sh", surfaces: ["cli"], note: ["The leading Pi fork (41k GitHub stars), with LSP, debugger and other IDE tooling wired into the agent; listed as Pi's fork, below the 50k-star bar", "Pi 最熱門的分支（GitHub 41k stars），把 LSP、除錯器等 IDE 能力接進代理；以 Pi 分支身分收錄，未達 50k stars 門檻"] },
    { name: "OpenHands", maker: "OpenHands", url: "https://openhands.dev", surfaces: ["cli", "cloud"] },
    { name: "Cline", maker: "Replit", url: "https://cline.bot", surfaces: ["cli", "ide", "desktop"], note: ["Acquired by Replit on 2026-12-16; the core stays Apache 2.0", "2026-12-16 被 Replit 收購；核心仍採 Apache 2.0"] },
    { name: "Goose", maker: "Agentic AI Foundation", url: "https://github.com/aaif-goose/goose", surfaces: ["cli", "desktop"] },
    { name: "Kilo Code", maker: "Anaconda", url: "https://kilo.ai", surfaces: ["cli", "ide", "desktop", "cloud"], note: ["Acquired by Anaconda in July 2026", "2026 年 7 月被 Anaconda 收購"] },
  ] },
  { id: "byok-platform", color: "#64748b", harnesses: [
    { name: "GitHub Copilot", maker: "GitHub", url: "https://github.com/features/copilot", surfaces: ["cli", "ide", "desktop", "cloud"], note: ["Includes Copilot Fusion auto multi-model router (TB 4.1 #1)", "內含 Copilot Fusion 多模型動態路由（TB 4.1 #1）"] },
    { name: "Junie", maker: "JetBrains", url: "https://junie.jetbrains.com", surfaces: ["cli", "ide"], note: ["The IDE plugin retired on 2026-12-03; Junie now runs inside Air", "IDE 外掛已於 2026-12-03 退場，改在 Air 內提供"] },
    { name: "Warp", maker: "Warp", url: "https://www.warp.dev", surfaces: ["cli", "desktop", "cloud"] },
    { name: "Replit Agent", maker: "Replit", url: "https://replit.com/products/agent", surfaces: ["cloud"] },
    { name: "Tabnine", maker: "Tricentis", url: "https://docs.tabnine.com", surfaces: ["cli", "ide"], note: ["Acquired by Tricentis on 2026-07-30 and still shipping; the CLI is built on OpenCode", "2026-07-30 被 Tricentis 收購，仍持續發版；CLI 以 OpenCode 為基礎"] },
  ] },
  { id: "localproxy", color: "#d97757", harnesses: [
    // Moved from AI_GATEWAY_GROUPS on 2026-12-12: local layers that switch a coding agent's provider or account; they keep the gateway criterion (10k+ stars).
    { name: "CC Switch", surfaces: ["desktop"], maker: "farion1231", url: "https://github.com/farion1231/cc-switch", note: ["Desktop app managing providers, MCP servers and skills for Claude Code, Codex, OpenCode and more", "桌面 App，集中管理 Claude Code、Codex、OpenCode 等的供應商、MCP 與 skills"] },
    { name: "Claude Code Router (ccr)", surfaces: ["cli", "desktop"], maker: "musistudio", url: "https://github.com/musistudio/claude-code-router#quick-start", note: ["Routes Claude Code, Codex and OpenCode to third-party or local models. The project recommends its desktop app.", "把 Claude Code、Codex、OpenCode 請求路由到第三方或地端模型。官方推薦使用桌面版。"] },
  ] },
]

// shortcut: each vendor's always-on agent as its own site describes it, re-check when a vendor renames or widens one.
export const RESIDENT_AGENTS: readonly { provider: ProviderId; company?: string; name: string; url: string; features: Text; items?: readonly Text[] }[] = [
  { provider: "claude", name: "Claude Duet", url: "https://support.claude.com/en/articles/17631495-get-started-with-claude-duet", features: textPair("resident_claude") },
  { provider: "codex", name: "ChatGPT · dots", url: "https://help.openai.com/en/articles/20001530-getting-started-with-your-dot", features: textPair("resident_codex") },
  { provider: "gemini", company: "Google", name: "Tasks in Gemini", url: "https://support.google.com/gemini/answer/17094507?hl=en", features: textPair("resident_gemini") },
  {
    provider: "gemini", company: "Google", name: "Gemini Agent · Minis",
    url: "https://workspace.google.com/blog/product-announcements/introducing-the-gemini-agent-and-minis-in-google-workspace",
    features: textPair("resident_gemini_workspace"),
    items: [
      textPair("resident_gemini_workspace_agent"),
      textPair("resident_gemini_workspace_personal"),
      textPair("resident_gemini_workspace_team"),
    ],
  },
  { provider: "grok", company: "SpaceX", name: "Grok Bot", url: "https://x.ai/news/introducing-grok-bot", features: textPair("resident_grok") },
  { provider: "muse", name: "Muse", url: "https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/", features: textPair("resident_muse") },
]

export const PLAN_LINKS: readonly { name: string; url: string }[] = [
  { name: "Claude", url: "https://claude.com/pricing" },
  { name: "ChatGPT", url: "https://chatgpt.com/pricing" },
  { name: "Google AI", url: "https://one.google.com/about/google-ai-plans/" },
]

export type ShareNotes = {
  readonly items: readonly {
    readonly lead: { readonly en: string; readonly zh: string }
    readonly body: { readonly en: string; readonly zh: string }
  }[]
  readonly sources: readonly {
    readonly label: { readonly en: string; readonly zh: string }
    readonly url: string
  }[]
}

export type KeyShare = ShareNotes & {
  readonly tag: { readonly en: string; readonly zh: string }
  readonly signals?: ShareNotes
}

export const KEY_SHARE: KeyShare = personal.keyShare

// chartEffort keeps the existing chart marker for models without a model-specific API default.
export type Price = { provider: ProviderId; model: string; input: string; output: string; effort?: string; chartEffort?: string; note?: Text }

// API default effort per model. Gemini's comes from its catalog entry.
const DEFAULT_EFFORT: Partial<Record<string, Pick<Price, "effort" | "chartEffort">>> = {
  "Claude Fable 5.2": { effort: "high" },
  "Claude Opus 5.6": { effort: "medium" },
  "Claude Opus 5.5": { effort: "medium" },
  "Claude Sonnet 5.6": { effort: "medium" },
  "Claude Sonnet 5.5": { effort: "high" },
  "Claude Haiku 5.5": { effort: "medium" },
  "GPT-6.3 Astra": { chartEffort: "medium" },
  "GPT-6.2 Astra": { chartEffort: "medium" },
  "GPT-6 Astra": { chartEffort: "medium" },
  "GPT-6.2 Sol": { chartEffort: "medium" },
  "GPT-6.1 Sol": { effort: "medium" },
  "GPT-6.1 Terra": { effort: "medium" },
  "GPT-6 Luna": { effort: "medium" },
}

// Additional defaults verified in the vendor model documentation for the price table.
export const PRICE_TABLE_EFFORTS: Partial<Record<string, string>> = {
  "Claude Fable 5.1": "high",
  "Claude Fable 5": "high",
  "Claude Opus 5": "high",
  "Claude Opus 4.8": "high",
  "Claude Opus 4.7": "high",
  "Claude Opus 4.6": "high",
  "Claude Opus 4.5": "high",
  "Claude Sonnet 5": "high",
  "Claude Sonnet 4.6": "high",
  "Grok 4.7": "high",
  "Grok 4.6": "high",
  "Grok 4.5": "high",
  "Grok 4.3": "low",
}

const longPromptNote = (price: ListPrice): Text | undefined => price.longPrompt
  ? textPair("guidance_long_prompt_price", {
      limit: `${price.longPrompt.over / 1000}K`, rates: `${usd(price.longPrompt.input)} / ${usd(price.longPrompt.output)}`,
    })
  : undefined

// Within a vendor: strongest model line first, then newest version, the same order as the chart menus.
const byLine = (a: Price, b: Price) =>
  compareModels(a.model.replace(/^Claude /, ""), b.model.replace(/^Claude /, ""))

// Each vendor's current models that its pricing page prices; prices.json is refreshed with the
// other snapshots, so new models appear and retired ones go.
export const PRICES: readonly Price[] = [
  ...(["claude", "codex", "grok"] as const).flatMap((provider) => (prices.current[provider] ?? []).flatMap((model): Price[] => {
    if (comparisonRetirement(model)) return []
    const price = listPrice(provider, model)
    if (!price) return []
    return [{
      provider, model, input: usd(price.input), output: usd(price.output),
      ...DEFAULT_EFFORT[model],
      note: longPromptNote(price),
    }]
  }).sort(byLine)),
  ...prices.current.gemini.flatMap((id): Price[] => {
    if (comparisonRetirement(id)) return []
    const price = listPrice("gemini", id)
    if (!price) return []
    const model = catalog.models.find((entry) => entry.id === id)
    return [{
      provider: "gemini", model: model?.model ?? geminiName(id),
      input: usd(price.input), output: usd(price.output),
      effort: model?.defaultEffort,
      note: joinNotes(promotion(price), model ? antigravityNote(model) : ["", ""]),
    }]
  }).sort(byLine),
]

export type DailyChoice = { provider: string; model: string; effort: string }
export type MappedDailyChoice = {
  readonly provider: CliProvider
  readonly id?: string
  readonly name: string
  readonly displayModel: string
  readonly effort: string
}

// Confirmed My usage choices, independent of dispatch options and API defaults.
export const DAILY_CHOICES: readonly DailyChoice[] =
  personal.daily.map(({ provider, model, effort }) => ({ provider, model, effort }))

const keyOf = (value: string) => value.trim().toLowerCase()

const EFFORT_ALIASES: Readonly<Record<string, string>> = {
  "extra high": "xhigh",
  "extra-high": "xhigh",
  extrahigh: "xhigh",
}
const normalizeEffort = (effort: string | null) => {
  if (!effort) return undefined
  const key = keyOf(effort)
  return EFFORT_ALIASES[key] ?? key
}

// Explicit index mapping id, name, fullName, and aliases -> GuidanceModel per provider.
const MODEL_MAP_BY_PROVIDER: Record<CliProvider, ReadonlyMap<string, GuidanceModel>> = {
  claude: new Map(),
  codex: new Map(),
  gemini: new Map(),
}
const ALL_MODELS_MAP = new Map<string, GuidanceModel>()

for (const group of GUIDANCE) {
  const map = new Map<string, GuidanceModel>()
  for (const model of group.models) {
    for (const alias of [model.id, model.name, model.fullName, ...(model.aliases ?? [])]) {
      const key = keyOf(alias)
      map.set(key, model)
      ALL_MODELS_MAP.set(key, model)
    }
  }
  MODEL_MAP_BY_PROVIDER[group.provider] = map
}

export function mapDailyChoice(provider: CliProvider): MappedDailyChoice | undefined {
  const choice = DAILY_CHOICES.find((entry) => entry.provider === provider)
  if (!choice) return undefined
  const matched = MODEL_MAP_BY_PROVIDER[provider].get(keyOf(choice.model))
  const fallbackName = choice.model.trim()
  return {
    provider,
    id: matched?.id,
    name: matched?.name ?? fallbackName,
    displayModel: matched?.fullName ?? fallbackName,
    effort: normalizeEffort(choice.effort) ?? "",
  }
}

export function isDailyModel(provider: ProviderId, model: string, id?: string): boolean {
  const choice = DAILY_CHOICES.find((entry) => entry.provider === provider)
  if (!choice) return false
  if (provider in MODEL_MAP_BY_PROVIDER) {
    const map = MODEL_MAP_BY_PROVIDER[provider as CliProvider]
    const picked = map.get(keyOf(choice.model))
    const target = (id ? map.get(keyOf(id)) : undefined) ?? map.get(keyOf(model))
    if (picked && target) return picked.id === target.id
  }
  return keyOf(choice.model) === keyOf(model)
}

export function isDailyChoice(model: string, effort: string | null): boolean {
  const target = ALL_MODELS_MAP.get(keyOf(model))
  const targetKey = target ? target.id : keyOf(model)
  const targetEffort = normalizeEffort(effort)
  return DAILY_CHOICES.some((choice) => {
    const picked = ALL_MODELS_MAP.get(keyOf(choice.model))
    const pickedKey = picked ? picked.id : keyOf(choice.model)
    return pickedKey === targetKey && normalizeEffort(choice.effort) === targetEffort
  })
}

// The chart uses its existing markers, including chart-specific fallbacks.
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
