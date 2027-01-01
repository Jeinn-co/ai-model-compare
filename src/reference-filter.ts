import { AI_GATEWAY_GROUPS, AGENT_TOOL_GROUPS, RESIDENT_AGENTS, type ToolRow } from "./guidance-data"
import type { RefSection, ToolGroup } from "./reference-data"

export type Trend = "rising" | "ai-native" | "mainstream" | "ai-replaceable" | "low-use"
export const TREND_LABEL = {
  rising: "ref_trend_rising", "ai-native": "ref_trend_ai_native", mainstream: "ref_trend_steady",
  "ai-replaceable": "ref_trend_declining", "low-use": "ref_trend_past",
} as const

type Momentum = Pick<ToolRow, "lowUse" | "aiReplaceable" | "aiNative" | "rising">

export const trendOf = (item: Momentum): Trend =>
  item.lowUse ? "low-use" : item.aiReplaceable ? "ai-replaceable" : item.rising ? "rising" : item.aiNative ? "ai-native" : "mainstream"

export const TRENDS: readonly Trend[] = ["rising", "ai-native", "mainstream", "ai-replaceable", "low-use"]
export const trendRank = (item: Momentum) => TRENDS.indexOf(trendOf(item))

// The rows of one trend. Comparisons carry no trend, so a filter leaves them out.
export function filterSections(sections: readonly RefSection[], trend: Trend): RefSection[] {
  const keep = <T extends Momentum>(rows: readonly T[]) => rows.filter((row) => trendOf(row) === trend)
  const result: RefSection[] = []
  for (const section of sections) {
    if (section.kind === "terms") {
      const groups = section.groups.map((group) => ({ ...group, rows: keep(group.rows) })).filter((group) => group.rows.length)
      if (groups.length) result.push({ ...section, groups })
    } else if (section.kind === "tools") {
      const groups = section.groups.flatMap<ToolGroup>((group) => {
        if ("parts" in group) {
          const parts = group.parts.map((part) => ({ ...part, tools: keep(part.tools) })).filter((part) => part.tools.length)
          return parts.length ? [{ ...group, parts }] : []
        }
        const tools = keep(group.tools)
        return tools.length ? [{ ...group, tools }] : []
      })
      if (groups.length) result.push({ ...section, groups })
    }
  }
  return result
}

export const AGENT_ECOSYSTEM = { gateways: AI_GATEWAY_GROUPS, agentTools: AGENT_TOOL_GROUPS, residents: RESIDENT_AGENTS }
export type AgentEcosystem = typeof AGENT_ECOSYSTEM

// Gateways and resident assistants have no trend. Keep matching tools and their navigation groups.
export function filterEcosystem(trend: Trend | null): AgentEcosystem {
  if (!trend) return AGENT_ECOSYSTEM
  const agentTools = AGENT_TOOL_GROUPS.map((group) => ({
    ...group,
    tools: group.tools.filter((row) => trendOf(row) === trend),
  })).filter((group) => group.tools.length)
  return { gateways: [], agentTools, residents: [] }
}
