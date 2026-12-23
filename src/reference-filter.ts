import { AI_GATEWAY_GROUPS, HARNESS_GROUPS, RESIDENT_AGENTS, type ToolRow } from "./guidance-data"
import type { RefSection, ToolGroup } from "./reference-data"

export type Trend = "rising" | "ai-native" | "mainstream" | "ai-replaceable" | "low-use"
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

export const AGENT_ECOSYSTEM = { gateways: AI_GATEWAY_GROUPS, harnesses: HARNESS_GROUPS, residents: RESIDENT_AGENTS }
export type AgentEcosystem = typeof AGENT_ECOSYSTEM
// These products carry no trend either.
export const NO_ECOSYSTEM: AgentEcosystem = { gateways: [], harnesses: [], residents: [] }
