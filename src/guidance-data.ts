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

export const AGENT_TOOL_ROLES = [
  {
    id: "ide", name: "IDE", fullName: "Integrated Development Environment",
    title: ["Edit and debug", "整合開發環境"],
    definition: ["You work directly with files, symbols and a debugger.", "開發者直接編輯程式碼、查找定義、下斷點。"],
    example: ["If the API receives an empty reason, use VS Code to set a breakpoint in the form handler to inspect the value before submission.", "畫面已填原因，API 卻收到空字串。在 VS Code 對送出表單的函式下斷點，找出值在哪一步消失。"],
  },
  {
    id: "ade", name: "ADE", fullName: "Agentic Development Environment",
    title: ["Assign and review", "代理式開發環境"],
    definition: ["You assign work to agents, monitor their sessions and review changes.", "開發者分派任務、追蹤代理進度、審查改動。"],
    example: ["In Kepler, attach both repositories to one ticket and compare their pull requests for inconsistent validation.", "在 Kepler 把兩個 repo 掛在同一張工單，對照兩邊的 PR，確認驗證規則一致。"],
  },
  {
    id: "coding", name: "Harness", fullName: "Agent Harness",
    title: ["Run the agent", "代理執行框架"],
    definition: ["The model proposes actions. The harness manages context, checks permissions, runs tools and returns results to the model.", "模型提出動作。Harness 管理上下文、檢查權限、呼叫工具，再把結果交回模型。"],
    example: ["Run OpenCode in Kepler. Use Plan to locate validation rules, then switch to Build to edit them.", "在 Kepler 啟動 OpenCode，用 Plan 找出驗證規則，確認後切到 Build，讓代理改檔。"],
  },
] as const

// Group by the job each tool does. Separate clients get separate entries only when their roles differ.
// Model ownership, interfaces and licensing are secondary facts. See README for inclusion criteria.
type AgentSurface = "cli" | "ide" | "desktop" | "cloud" | "web" | "skills" | "plugin" | "mcp"
type AgentTool = Pick<ToolRow, "name" | "url" | "note" | "rising" | "aiNative" | "aiReplaceable" | "lowUse"> & {
  maker: string
  author?: string
  scenario: Text
  surfaces: readonly AgentSurface[]
  models?: "own" | "multi"
  openness?: Openness
}

export const AGENT_TOOL_GROUPS: readonly { id: string; label: Text; task: Text; tools: readonly AgentTool[] }[] = [
  { id: "ide", label: ["Editors and IDEs", "編輯器與 IDE"], task: ["Edit and debug code yourself", "自己寫程式、追程式碼、下斷點"], tools: [
    { name: "VS Code", scenario: ["Trace an empty form field to the request", "追查表單送出後，哪一步把欄位清空"], maker: "Microsoft", url: "https://code.visualstudio.com/docs", openness: "partial", surfaces: ["desktop", "web"], note: ["Edit files, navigate definitions and debug. Switch to the Agents window to supervise parallel work.", "在編輯器跳到定義、改檔和除錯。要追蹤多個代理的進度，可切到 Agents 視窗。"] },
    { name: "Antigravity IDE", scenario: ["Complete a validator as you type", "手寫驗證函式時補齊下一段邏輯"], aiNative: true, maker: "Google", url: "https://antigravity.google/docs/features/", surfaces: ["desktop"], note: ["Use Tab completion while editing. Antigravity App manages tasks and the agy CLI runs them from a terminal.", "在編輯器用 Tab 補全程式碼。管理任務看 Antigravity App，終端機執行看 agy。"] },
    { name: "Grok Build", scenario: ["Delegate a fix while editing another file", "自己改畫面，同時派代理修另一個檔案"], aiNative: true, maker: "SpaceX", models: "multi", url: "https://grok.com/product/build", surfaces: ["desktop", "cli", "cloud"], note: ["Edit code and delegate work from the Agents window. Formerly Cursor, renamed on 2026-11-30.", "在編輯器寫程式，也能從 Agents 視窗派工。原名 Cursor，於 2026-11-30 更名。"] },
    { name: "Kiro", scenario: ["Break a vague feature request into tasks", "需求只有一句話，想先拆出規格和實作步驟"], aiNative: true, maker: "AWS", models: "multi", url: "https://kiro.dev", surfaces: ["desktop", "cli", "web", "cloud"], note: ["Turn a requirement into a specification, design and implementation tasks, then follow them in the IDE.", "把需求整理成規格、技術設計與實作任務，在 IDE 裡逐項完成。"] },
  ] },
  { id: "ade", label: ["Agentic development environments (ADE)", "代理式開發環境（ADE）"], task: ["Assign tasks, monitor sessions and review changes", "派工、追蹤代理進度、審查改動"], tools: [
    { name: "T3 Code", scenario: ["Find which turn introduced a regression", "找出 AI 哪一輪改壞了驗證規則"], rising: true, maker: "Ping.gg", openness: "open", url: "https://t3.codes/docs/diffs", surfaces: ["desktop", "web"], note: ["Review the diff for one turn of a conversation and send line comments back to the agent.", "按對話審查改動。可只看某一輪的差異，針對特定行留言給代理。"] },
    { name: "Orca", scenario: ["Take a hotfix without shelving a feature", "同一個 repo 開發到一半，臨時插單修 bug"], rising: true, maker: "Stably", openness: "open", url: "https://orca.dev/docs", surfaces: ["desktop"], note: ["Give each parallel task its own Git worktree, agent session, terminal and browser tab.", "另開 Git 工作目錄（worktree）修 bug，保留原任務的未提交檔案、代理對話與終端機。"] },
    { name: "Kepler", scenario: ["Coordinate a UI and API change across repos", "一張 Jira 跨 repo 修改前端與 API"], aiNative: true, maker: "GitKraken", openness: "closed", url: "https://help.gitkraken.com/kepler/tasks-and-resources/", surfaces: ["desktop"], note: ["Track a Jira issue across repositories with its branches, agent sessions, notes and pull requests in one task.", "把兩個 repo 的分支、代理對話和 PR 掛在同一張工單，追蹤兩邊的進度。"] },
    { name: "Antigravity App", scenario: ["Check which subtask is waiting for review", "想知道哪個子任務正等你審查"], aiNative: true, maker: "Google", url: "https://antigravity.google/docs/features/?app=antigravity", surfaces: ["desktop", "web", "cloud"], note: ["Use the Software Engineering layout to track subagents, isolate work in worktrees and review diffs.", "在軟體開發模式追蹤子代理，用 worktree 隔離任務並審查差異。"] },
    { name: "Codex App", scenario: ["Track several Codex tasks across projects", "同時追蹤不同專案的 Codex 任務"], aiNative: true, maker: "OpenAI", url: "https://openai.com/index/introducing-the-codex-app/", surfaces: ["desktop"], note: ["Run parallel Codex tasks across projects and review changes in separate worktrees.", "跨專案管理多個 Codex 任務，分別審查各個 worktree 裡的改動。"] },
    { name: "VS Code Agents", scenario: ["Switch from reviewing a task to debugging it", "審查代理改動時，想直接下斷點追問題"], aiNative: true, maker: "Microsoft", url: "https://code.visualstudio.com/docs/agents/run/agents-window", surfaces: ["desktop"], note: ["Monitor multiple sessions in the Agents window and open a task in the editor for debugging.", "VS Code 內建的 Agents 視窗。可同時追蹤多個工作階段，隨時回到編輯器除錯。"] },
    { name: "Warp", scenario: ["Review a failing build alongside its shell output", "在終端機對照建置錯誤與代理提出的修復"], aiNative: true, maker: "Warp", url: "https://docs.warp.dev/agents/", surfaces: ["cli", "desktop", "cloud"], note: ["Coordinate Warp Agent and third-party coding agents from a terminal and review their changes.", "從終端機管理 Warp Agent 和其他程式代理，查看指令輸出與改動。"] },
    { name: "MiniMax Code", scenario: ["Preview a page while agents split the work", "把網頁拆給多個代理做，邊改邊看預覽"], aiNative: true, maker: "MiniMax", models: "own", url: "https://code.minimax.io/docs/code/welcome", surfaces: ["cli", "desktop", "cloud"], note: ["Use Agent Team to divide work and preview the result in the workspace browser.", "用 Agent Team 拆解任務並分工，在工作區的瀏覽器預覽成果。"] },
    { name: "ZCode", scenario: ["Review queued changes before committing", "想逐項核准指令，提交前再檢查差異"], aiNative: true, maker: "Z.ai", models: "own", url: "https://zcode.z.ai/en/docs/agent-framework", surfaces: ["desktop"], note: ["Queue tasks, approve commands and review changes with the built-in ZCode Agent.", "用桌面工作區安排任務佇列、核准指令，審查內建 ZCode Agent 的改動。"] },
  ] },
  { id: "coding", label: ["Coding agents and harnesses", "程式代理與執行框架（Harness）"], task: ["Let an agent read files, make edits and run commands", "讓代理讀檔、改程式、執行指令"], tools: [
    { name: "Pi", scenario: ["Add a project-specific command to your agent", "把團隊常用的查單指令接進代理"], rising: true, maker: "Earendil", author: "Mario Zechner", openness: "open", url: "https://pi.dev", surfaces: ["cli"], note: ["Extend the terminal agent with your own tools and skills. For shared apps, see Pi Roam.", "用工具和技能擴充命令列代理。要做多人共用的應用，見 Pi Roam。"] },
    { name: "Oh My Pi", scenario: ["Trace references during a terminal refactor", "在終端機重構時，讓代理查符號引用與除錯"], rising: true, maker: "Stencil Labs", author: "Can Bölük", openness: "open", url: "https://omp.sh", surfaces: ["cli"], note: ["A standalone Pi fork with language server (LSP) and debugger integration.", "可獨立執行的 Pi 分支，整合語言伺服器（LSP）與除錯器。"] },
    { name: "DeepSeek Harness (DSH)", scenario: ["Prototype a plugin in a local web workspace", "在本機網頁工作區試做代理外掛"], rising: true, maker: "DeepSeek", models: "multi", openness: "open", url: "https://github.com/deepseek-ai/deepseek-harness", surfaces: ["cli", "web"], note: ["Extend the agent with plugins and run dsh web for a local workspace. Developer preview.", "以外掛擴充代理，用 dsh web 開啟本機工作區。目前為開發者預覽版。"] },
    { name: "Claude Code", scenario: ["Plan a cross-file refactor with approval gates", "跨多個檔案重構，需要限制可執行的指令"], aiNative: true, maker: "Anthropic", models: "own", url: "https://code.claude.com/docs", surfaces: ["cli", "ide", "desktop", "cloud"], note: ["Explore a repository, plan a change and edit multiple files with permission controls for tool calls.", "讀取專案、規劃改動並修改多個檔案，可限制代理使用工具的權限。"] },
    { name: "Codex CLI", scenario: ["Fix a bug in the branch already checked out", "在目前分支交辦修復，從終端機看差異"], aiNative: true, maker: "OpenAI", models: "multi", openness: "open", url: "https://developers.openai.com/codex/cli/", surfaces: ["cli"], note: ["Run Codex in the current directory, approve commands and inspect changes. Codex App manages parallel sessions.", "在目前目錄執行 Codex，核准指令並查看改動。要管理多個工作階段，見 Codex App。"] },
    { name: "Antigravity CLI (agy)", scenario: ["Call an agent from a shell script", "從 Shell 腳本呼叫代理處理重複工作"], aiNative: true, maker: "Google", models: "multi", url: "https://antigravity.google/docs/cli/hub/", surfaces: ["cli", "web"], note: ["Run interactive or scripted tasks from a shell. Use agy --hub for the browser interface.", "在終端機互動或用 agy -p 執行腳本任務。用 agy --hub 開啟網頁介面。"] },
    { name: "OpenCode", scenario: ["Review a plan before letting the agent edit", "想先看影響範圍，同意後才讓代理改檔"], aiNative: true, maker: "Anomaly", openness: "open", url: "https://opencode.ai/docs/agents/", surfaces: ["cli", "ide", "desktop"], note: ["Use Plan to explore and Build to edit files. Run it inside T3 Code, Orca or Kepler.", "用 Plan 分析、Build 改檔，可依代理或指令設定權限。可在 T3 Code、Orca、Kepler 中執行。"] },
    { name: "Qwen Code", scenario: ["Repeat a terminal task without interaction", "把互動式任務改成批次執行"], aiNative: true, maker: "Alibaba", models: "own", url: "https://github.com/QwenLM/qwen-code", surfaces: ["cli", "web", "ide"], note: ["Run coding tasks interactively in a terminal or automate them in headless mode.", "可在終端機互動改程式，也能透過非互動模式執行自動化任務。"] },
    { name: "Muse Code", scenario: ["Use Muse Spark in a CI job", "在 CI 流程用 Muse Spark 處理程式碼"], aiNative: true, maker: "Meta", models: "own", url: "https://dev.meta.ai/products/muse-code/", surfaces: ["cli"], note: ["Run Muse Spark on coding tasks in a terminal or CI pipeline with sandboxing and approvals.", "在終端機或 CI 流程交給 Muse Spark 改程式，搭配沙箱和核准機制。"] },
    { name: "Kimi Code", scenario: ["Continue a CLI session in the browser", "命令列開始的工作，想從瀏覽器接著做"], aiNative: true, maker: "Moonshot AI", models: "own", url: "https://www.kimi.com/code/docs/en/kimi-code-cli/changelog.html", surfaces: ["cli", "ide", "desktop", "web"], note: ["Run coding sessions from the CLI or open them with kimi web. Replaces the legacy Python Kimi CLI.", "從命令列執行開發任務，也能用 kimi web 開啟網頁介面。已接替舊版 Python Kimi CLI。"] },
    { name: "Mistral Vibe", scenario: ["Move between local and remote coding tasks", "在本機改程式，另開遠端任務"], aiNative: true, maker: "Mistral AI", models: "own", url: "https://docs.mistral.ai/vibe", surfaces: ["cli", "ide", "desktop", "cloud"], note: ["Work on code in a terminal or editor, or start a remote session. Formerly Le Chat. The CLI uses Apache 2.0.", "在終端機或編輯器改程式，也能開遠端工作階段。原名 Le Chat，CLI 採 Apache 2.0。"] },
    { name: "Goose", scenario: ["Connect a local model to an internal tool", "用地端模型搭配內部 MCP 工具"], aiNative: true, maker: "Agentic AI Foundation", openness: "open", url: "https://github.com/aaif-goose/goose", surfaces: ["cli", "desktop"], note: ["Connect tools through MCP and run tasks with a local model or a model provider.", "用 MCP 串接工具，選擇地端模型或模型供應商來執行任務。"] },
    { name: "Gemini CLI", scenario: ["Maintain an existing Gemini API key workflow", "維護既有的 Gemini API 金鑰腳本"], aiReplaceable: true, maker: "Google", models: "own", url: "https://github.com/google-gemini/gemini-cli", surfaces: ["cli"], note: ["Personal Google sign-in moved to Antigravity CLI. API key and enterprise use continue.", "個人方案的 Google 登入已轉到 Antigravity CLI。仍為 API 金鑰與企業用戶發版。"] },
  ] },
  { id: "editor", label: ["In-editor assistants", "編輯器內的程式助理"], task: ["Get completions and delegate edits without leaving your IDE", "在現有 IDE 裡補全程式碼、請代理改檔"], tools: [
    { name: "Codex IDE extension", scenario: ["Refactor just the selected function", "只想重構反白選取的函式"], aiNative: true, maker: "OpenAI", url: "https://developers.openai.com/codex/ide/", surfaces: ["ide"], note: ["Use open files and selected code as context for an edit, then review the diff in your editor.", "把開啟的檔案和反白程式碼交給 Codex，在編輯器內檢視修改差異。"] },
    { name: "Antigravity IDE extensions", scenario: ["Keep your current IDE and add Antigravity", "保留原來的 IDE，接入 Antigravity"], aiNative: true, maker: "Google", url: "https://antigravity.google/docs/features/", surfaces: ["ide"], note: ["Use the agent panel and inline review inside an existing editor such as VS Code or a JetBrains IDE.", "在 VS Code 或 JetBrains 等既有 IDE 使用代理側欄，直接在程式碼旁審查改動。"] },
    { name: "GitHub Copilot", scenario: ["Get inline suggestions while implementing a feature", "邊寫功能邊取得行內建議"], aiNative: true, maker: "GitHub", url: "https://github.com/features/copilot", surfaces: ["cli", "ide", "desktop", "cloud"], note: ["Get inline suggestions or use agent mode to change several files. Also supports cloud tasks.", "撰寫時取得行內建議，或開啟代理模式跨檔修改。也能派發雲端任務。"] },
    { name: "Cline", scenario: ["Approve an agent’s edits in your editor", "在編輯器逐步核准代理的改動"], aiNative: true, maker: "Replit", openness: "open", url: "https://cline.bot", surfaces: ["cli", "ide", "desktop"], note: ["Review the plan and approve edits in the editor. Replit acquired Cline in December 2026. The core remains Apache 2.0.", "在編輯器檢視計畫、核准改動。Replit 於 2026 年 12 月收購 Cline，核心仍採 Apache 2.0。"] },
    { name: "Kilo Code", scenario: ["Run parallel worktrees inside your IDE", "不離開編輯器，平行處理多個分支"], aiNative: true, maker: "Anaconda", openness: "open", url: "https://kilo.ai/docs/automate/agent-manager", surfaces: ["cli", "ide", "desktop", "cloud"], note: ["Use the extension sidebar for edits or Agent Manager for parallel worktrees. Acquired by Anaconda in July 2026.", "用擴充套件側欄改檔，或在 Agent Manager 平行管理多個 worktree。2026 年 7 月由 Anaconda 收購。"] },
    { name: "Tabnine", scenario: ["Complete repetitive code in the current file", "補齊同一個檔案中重複的程式碼"], aiNative: true, maker: "Tricentis", url: "https://docs.tabnine.com", surfaces: ["cli", "ide"], note: ["Suggest code in the editor based on the surrounding context. The CLI is built on OpenCode. Acquired by Tricentis in July 2026.", "根據編輯器中的上下文補全程式碼，CLI 以 OpenCode 為基礎。2026 年 7 月由 Tricentis 收購。"] },
    { name: "Junie", scenario: ["Delegate a fix from JetBrains Air", "在 JetBrains Air 直接交辦修復"], aiReplaceable: true, maker: "JetBrains", url: "https://junie.jetbrains.com", surfaces: ["cli", "ide"], note: ["Delegate changes in JetBrains Air or the CLI. The standalone IDE plugin retired on 2026-12-03.", "在 JetBrains Air 或 CLI 指派改動。原本的獨立 IDE 外掛已於 2026-12-03 退場。"] },
  ] },
  { id: "remote", label: ["Cloud development agents", "雲端開發代理"], task: ["Delegate a task to a remote environment", "把開發任務交給遠端環境執行"], tools: [
    { name: "Codex Cloud", scenario: ["Hand off a repository task without local setup", "不在本機建環境，把 repo 任務交給 Codex"], aiNative: true, maker: "OpenAI", url: "https://developers.openai.com/codex/cloud/", surfaces: ["cloud"], note: ["Delegate a repository task to an OpenAI-managed environment and review the resulting changes.", "將 repo 任務交給 OpenAI 託管的環境執行，完成後審查改動。"] },
    { name: "Antigravity Remote Agents", scenario: ["Leave an agent running when you go offline", "本機要離線，仍要讓 Google 代跑任務"], aiNative: true, maker: "Google", url: "https://antigravity.google/docs/remote-agents/", surfaces: ["cloud"], note: ["Keep tasks running on Google-managed machines while your own computer is offline.", "讓 Google 託管的遠端主機執行背景任務，本機離線後仍能繼續。"] },
    { name: "Devin", scenario: ["Delegate a browser-based fix to a remote VM", "交辦需要瀏覽器重現的問題，稍後回來審查"], aiNative: true, maker: "Cognition", models: "multi", url: "https://docs.devin.ai/desktop/devin", surfaces: ["cli", "desktop", "cloud"], note: ["Run tasks on a cloud VM after closing your laptop. Review the result in Devin Desktop, formerly Windsurf.", "把任務交給雲端虛擬機，闔上筆電也能繼續執行。可在 Devin Desktop（原 Windsurf）審查成果。"] },
    { name: "OpenHands", scenario: ["Run an isolated agent on your own server", "要在自己的伺服器隔離執行代理"], aiNative: true, maker: "OpenHands", openness: "open", url: "https://docs.openhands.dev/overview/introduction", surfaces: ["cli", "web", "cloud"], note: ["Run coding agents in isolated environments on OpenHands Cloud, your own server or a local machine.", "讓程式代理在隔離環境執行任務，可選 OpenHands Cloud、自架伺服器或本機。"] },
    { name: "Replit Agent", scenario: ["Build and publish a working prototype", "從一句需求做到可分享的線上原型"], aiNative: true, maker: "Replit", url: "https://docs.replit.com/features/agent/overview", surfaces: ["cloud"], note: ["Describe an app, let the agent build it in a hosted workspace and publish it from Replit.", "用文字描述應用，讓代理在雲端工作區建立專案，再從 Replit 發布。"] },
  ] },
  { id: "personal", label: ["Self-hostable personal agents", "可自架的個人代理"], task: ["Remember context and handle recurring work across conversations", "跨對話保留記憶、排程處理日常任務"], tools: [
    { name: "Hermes Agent", scenario: ["Schedule a daily report that remembers preferences", "每天依照之前指定的格式整理報告"], aiNative: true, maker: "Nous Research", models: "multi", openness: "open", url: "https://hermes-agent.nousresearch.com/", surfaces: ["cli", "desktop", "cloud"], note: ["Keep memories and skills across sessions, schedule reports and receive them through chat. Also runs inside Orca.", "跨工作階段保留記憶與技能，排程產出報告並從通訊軟體接收。也能在 Orca 中執行。"] },
    { name: "OpenClaw", scenario: ["Receive tasks through a messaging app", "從通訊軟體交辦例行工作給常駐助理"], aiNative: true, maker: "OpenClaw Foundation", openness: "open", url: "https://docs.openclaw.ai/clawd", surfaces: ["cli", "desktop"], note: ["Connect an always-on assistant to messaging channels and automate recurring tasks with a gateway you run.", "用自架閘道串接通訊軟體，讓常駐助理接收訊息並定期處理任務。"] },
  ] },
  { id: "collaboration", label: ["Team workspaces for agents", "團隊代理協作"], task: ["Share a task board or build a shared app", "在共用看板派工，或為團隊自訂協作介面"], tools: [
    { name: "Multica", scenario: ["Assign a ticket to an agent and review its changes as a team", "把工單指派給代理，再和同事一起審查改動"], aiNative: true, maker: "Multica", url: "https://github.com/multica-ai/multica", surfaces: ["web", "desktop"], note: ["Assign issues to people or agents on a shared board and review the diff on the issue. Self-hostable, with source available under the Multica License.", "在現成看板上把工單分給人或代理，直接在工單裡看程式碼差異。可自架，原始碼採 Multica License 授權。"] },
    { name: "Pi Roam", scenario: ["Build a shared approval screen for a team", "替團隊做可跨裝置共用的審批畫面"], aiNative: true, maker: "Earendil Works", openness: "open", url: "https://pi.dev/roam", surfaces: ["desktop", "web"], note: ["Build apps with plugins and share a live session across devices. The coding app is one plugin. For the terminal agent, see Pi. Currently in alpha.", "用外掛建立應用，讓多人跨裝置參與同一個工作階段。程式開發只是其中一個應用。命令列代理見 Pi。目前為 Alpha 版。"] },
  ] },
  { id: "orchestration", label: ["Specs, workflows and agent roles", "規格、開發流程與代理分工"], task: ["Define what changes, how to implement it and who reviews it", "先定義要改什麼，再安排實作步驟與審查分工"], tools: [
    { name: "OpenSpec", scenario: ["Review a change to an existing validation rule before coding", "原本退回原因可留空，改成必填前先確認哪些情況適用"], rising: true, maker: "Fission AI", openness: "open", url: "https://github.com/Fission-AI/OpenSpec", surfaces: ["cli", "skills"], note: ["Write a proposal and describe only the requirements that change. Review the differences, then merge them into the current spec when archiving the change.", "用提案列出這次新增、修改或移除的規則。團隊先審規格差異，完成後再歸檔並更新現行規格。"] },
    { name: "Superpowers", scenario: ["Get an agent to agree on a design before it starts editing", "讓代理先釐清需求、確認設計，再動手改檔"], aiNative: true, maker: "obra", author: "Jesse Vincent", openness: "open", url: "https://github.com/obra/superpowers", surfaces: ["skills"], note: ["Install the skills in an agent such as Claude Code or Codex to turn an approved design into small implementation tasks and review the results.", "裝進 Claude Code、Codex 等既有代理，讓代理依照技能指引，把確認過的設計拆成小任務，逐步實作與審查。"] },
    { name: "OmO (Oh My OpenAgent)", scenario: ["Assign different agents to implementation and review", "讓不同代理各自負責實作與審查"], aiNative: true, maker: "YeonGyu-Kim", url: "https://omo.dev/docs", surfaces: ["cli"], note: ["Configure specialist roles and model routing for agents such as OpenCode and Pi. Formerly Oh My OpenCode. Source available under SUL-1.0.", "為 OpenCode、Pi 等代理設定專責角色與模型路由。原名 Oh My OpenCode，採 SUL-1.0 原始碼可見授權。"] },
  ] },
  { id: "context", label: ["Agent memory and code indexing", "代理記憶與程式碼索引"], task: ["Recover past decisions or trace dependencies in the current code", "找回先前的決策，或追查目前程式碼的相依關係"], tools: [
    { name: "Claude-Mem", scenario: ["Recall why the team allowed an empty reason in the last session", "開新對話後，找回上次討論為何允許退回原因留空"], rising: true, maker: "thedotmack", author: "Alex Newman", openness: "open", url: "https://github.com/thedotmack/claude-mem", surfaces: ["plugin"], note: ["The plugin records and summarizes agent activity across sessions. Retrieve the earlier rationale and compare it with the current spec.", "外掛記錄代理的操作並整理摘要。下次對話可找回當時的理由，再對照現行規格確認是否仍適用。"] },
    { name: "CodeGraph", scenario: ["Find every caller of a shared validator before editing it", "修改共用驗證函式前，查哪些地方會呼叫它"], rising: true, maker: "colbymchenry", author: "Colby McHenry", openness: "open", url: "https://github.com/colbymchenry/codegraph", surfaces: ["cli", "mcp"], note: ["Index symbols and calls locally. Query the graph from the CLI or let an agent use MCP to trace which forms and APIs depend on the validator.", "在本機建立符號與呼叫關係索引。可用 CLI 查詢，或讓代理透過 MCP 追出受影響的表單與 API。"] },
  ] },
  { id: "localproxy", label: ["Provider switching and routing", "供應商切換與路由"], task: ["Choose which account or model handles a request", "切換帳號或決定請求送到哪個模型"], tools: [
    { name: "CC Switch", scenario: ["Switch work and personal provider profiles", "切換公司和個人的供應商設定"], aiNative: true, maker: "farion1231", url: "https://github.com/farion1231/cc-switch", surfaces: ["desktop"], note: ["Manage providers, MCP servers and skills for Claude Code, Codex, OpenCode and other agents.", "集中管理 Claude Code、Codex、OpenCode 等代理的供應商、MCP 伺服器與技能。"] },
    { name: "Claude Code Router (ccr)", scenario: ["Route requests to another model endpoint", "將既有 CLI 的請求轉到地端或第三方模型"], aiReplaceable: true, maker: "musistudio", url: "https://github.com/musistudio/claude-code-router#quick-start", surfaces: ["cli", "desktop"], note: ["Route Claude Code, Codex and OpenCode to third-party or local models. CLI downloads on npm fell 81% from Jun 15–Aug 2 to Nov 9–Dec 27, 2026. Excludes the desktop app.", "將 Claude Code、Codex 和 OpenCode 轉接到第三方或地端模型。2026 年 11/9–12/27 的 CLI 下載量較 6/15–8/2 下降 81%（npm，不含桌面版）。"] },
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
