import { providerById } from "./bench"
import { AI_GATEWAY_GROUPS, HARNESS_GROUPS, RESIDENT_AGENTS, type Text, type ToolRow } from "./guidance-data"
import { textPair } from "./language"
import type { RefSection, ToolGroup } from "./reference-data"

export type Trend = "rising" | "ai-native" | "mainstream" | "ai-replaceable" | "low-use"
type Momentum = Pick<ToolRow, "lowUse" | "aiReplaceable" | "aiNative" | "rising">

export const trendOf = (item: Momentum): Trend =>
  item.lowUse ? "low-use" : item.aiReplaceable ? "ai-replaceable" : item.rising ? "rising" : item.aiNative ? "ai-native" : "mainstream"

export const TRENDS: readonly Trend[] = ["rising", "ai-native", "mainstream", "ai-replaceable", "low-use"]
export const trendRank = (item: Momentum) => TRENDS.indexOf(trendOf(item))

type SearchField = Text | string | undefined
type Match = (...fields: SearchField[]) => boolean
const normalize = (value: string) => value.normalize("NFKC").toLowerCase()

// Search both languages even when only one is displayed. Every word must match.
export function createMatch(query: string): Match {
  const words = normalize(query).trim().split(/\s+/).filter(Boolean)
  return (...fields) => {
    if (!words.length) return true
    const text = normalize(fields.flat().filter(Boolean).join(" "))
    return words.every((word) => text.includes(word))
  }
}

export function filterSections(sections: readonly RefSection[], match: Match, trend: Trend | null): RefSection[] {
  let chapter: Text | undefined
  const result: RefSection[] = []
  for (const section of sections) {
    chapter = section.chapter ?? chapter
    const context = [chapter, section.title, section.note]
    if (section.kind === "terms") {
      const groups = section.groups.flatMap((group) => {
        const fields = [...context, group.label, group.note, group.source?.label]
        const rows = group.rows.filter((row) => (!trend || trendOf(row) === trend) && match(...fields, row.name, row.label, row.note))
        return rows.length || (!trend && !group.rows.length && match(...fields)) ? [{ ...group, rows }] : []
      })
      if (groups.length) result.push({ ...section, groups })
    } else if (section.kind === "tools") {
      const groups = section.groups.flatMap<ToolGroup>((group) => {
        const fields = [...context, group.label, group.note]
        const matchesTool = (tool: ToolRow, ...part: SearchField[]) =>
          (!trend || trendOf(tool) === trend) && match(...fields, ...part, tool.name, tool.owner, tool.note)
        if ("parts" in group) {
          const parts = group.parts.map((part) => ({ ...part, tools: part.tools.filter((tool) => matchesTool(tool, part.label, part.note)) })).filter((part) => part.tools.length)
          return parts.length ? [{ ...group, parts }] : []
        }
        const tools = group.tools.filter((tool) => matchesTool(tool))
        return tools.length ? [{ ...group, tools }] : []
      })
      if (groups.length) result.push({ ...section, groups })
    } else if (!trend) {
      const items = section.items.filter((item) => match(...context, item.title, item.summary, ...item.columns,
        ...item.table.flatMap((row) => [row.aspect, row.left, row.right]),
        ...item.diagrams.flatMap((diagram) => [diagram.title, diagram.caption]), ...item.verdict))
      if (items.length) result.push({ ...section, items })
    }
  }
  return result
}

export const AGENT_ECOSYSTEM = { gateways: AI_GATEWAY_GROUPS, harnesses: HARNESS_GROUPS, residents: RESIDENT_AGENTS }
export type AgentEcosystem = typeof AGENT_ECOSYSTEM

export function filterEcosystem(match: Match, trend: Trend | null): AgentEcosystem {
  if (trend) return { gateways: [], harnesses: [], residents: [] }
  return {
    gateways: AI_GATEWAY_GROUPS.map((group) => ({ ...group, gateways: group.gateways.filter((row) =>
      match(textPair("ai_gateways"), textPair(group.id === "hosted" ? "gateway_hosted" : "gateway_selfhosted"), row.name, row.maker, row.basis, row.note)) })).filter((group) => group.gateways.length),
    harnesses: HARNESS_GROUPS.map((group) => ({ ...group, harnesses: group.harnesses.filter((row) =>
      match(textPair("harnesses"), textPair(`harness_group_${group.id}`), row.name, row.maker, row.author, row.note,
        ...row.surfaces.map((surface) => textPair(`harness_surface_${surface}`)), row.multiModel ? textPair("harness_multi_model_note") : undefined)) })).filter((group) => group.harnesses.length),
    residents: RESIDENT_AGENTS.filter((row) => match(textPair("resident_agents"), row.name, row.provider,
      row.company ?? providerById(row.provider).creator, row.features, ...(row.items ?? []))),
  }
}
