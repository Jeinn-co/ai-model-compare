import { providerById } from "./bench"
import { AI_GATEWAY_GROUPS, AGENT_TOOL_GROUPS, AGENT_TOOL_ROLES, CLOUD_PLATFORMS, LLM_GROUPS, LOCAL_TOOL_GROUPS, RESIDENT_AGENTS, type Text } from "./guidance-data"
import { textPair } from "./language"
import { REF_PAGES, groupTools, type RefPageId } from "./reference-data"

export type SearchView = "compare" | RefPageId
// `anchor` is an id the page already has: the group or the table the entry is listed in.
export type Entry = { view: SearchView; anchor: string; name: Text; note?: Text; path: Text }
type Field = Text | string | undefined
type Indexed = Entry & { names: string; text: string }

const normalize = (value: string) => value.normalize("NFKC").toLowerCase()
const flatten = (fields: readonly Field[]) => normalize(fields.flat().filter(Boolean).join(" "))
const both = (name: string): Text => [name, name]

function buildIndex(): Indexed[] {
  const index: Indexed[] = []
  // `alias` is another name of the entry, such as the English term behind a translated label.
  const add = (view: SearchView, anchor: string, path: readonly (Text | undefined)[], name: Text, note?: Text, alias?: string, ...more: Field[]) => {
    const steps = path.filter((step) => step !== undefined).filter((step, i, all) => i === 0 || step[0] !== all[i - 1][0])
    const trail: Text = [steps.map((step) => step[0]).join(" › "), steps.map((step) => step[1]).join(" › ")]
    index.push({ view, anchor, name, note, path: trail, names: flatten([name, alias]), text: flatten([name, alias, note, ...more, trail]) })
  }

  for (const page of Object.values(REF_PAGES)) {
    let chapter: Text | undefined
    for (const section of page.sections) {
      chapter = section.chapter ?? chapter
      const id = `${page.id}-${section.id}`
      const path = [chapter, section.title]
      add(page.id, `${id}-title`, [chapter], section.title, section.note)
      if (section.kind !== "comparisons" && section.groups.length > 1) {
        for (const group of section.groups) add(page.id, `${id}-${group.id}`, path, group.label, group.note)
      }
      if (section.kind === "terms") {
        for (const group of section.groups) for (const row of group.rows) {
          add(page.id, `${id}-${group.id}`, [...path, group.label], row.label ?? both(row.name), row.note, row.name)
        }
      } else if (section.kind === "tools") {
        for (const group of section.groups) for (const tool of groupTools(group)) {
          add(page.id, `${id}-${group.id}`, [...path, group.label], both(tool.name), tool.note, undefined, tool.owner)
        }
      } else {
        for (const item of section.items) {
          add(page.id, `${id}-${item.id}`, path, item.title, item.summary, undefined, ...item.columns, ...item.table.flatMap((row) => [row.aspect, row.left, row.right]), ...item.verdict)
        }
      }
    }
  }

  for (const group of AI_GATEWAY_GROUPS) for (const row of group.gateways) {
    add("agents", `gateway-${group.id}`, [textPair("ai_gateways"), textPair(group.id === "hosted" ? "gateway_hosted" : "gateway_selfhosted")], both(row.name), row.note, undefined, row.maker, row.basis)
  }
  const toolTitle = textPair("agent_tools")
  for (const role of AGENT_TOOL_ROLES) {
    add("agents", `role-${role.id}`, [toolTitle, textPair("agent_roles")], both(role.name), role.definition,
      role.fullName, role.title, role.example)
  }
  for (const group of AGENT_TOOL_GROUPS) {
    const anchor = `harness-${group.id}`
    add("agents", anchor, [toolTitle], group.label, group.task)
    for (const row of group.tools) {
      add("agents", anchor, [toolTitle, group.label], both(row.name), row.scenario, undefined, row.note, row.maker, row.author,
        group.task, ...row.surfaces.map((surface) => textPair(`harness_surface_${surface}`)),
        row.openness && textPair(`llm_${row.openness}`), row.models && textPair(`agent_models_${row.models}`))
    }
  }
  for (const row of RESIDENT_AGENTS) {
    add("agents", "resident-title", [textPair("resident_agents")], both(row.name), row.features, undefined, row.company ?? providerById(row.provider).creator, ...(row.items ?? []))
  }
  for (const cloud of CLOUD_PLATFORMS) {
    add("compare", "model-access-title", [textPair("model_access")], both(cloud.platform), cloud.note, undefined, cloud.owner, cloud.cloud, ...cloud.models.map((model) => model.name))
  }
  for (const group of LLM_GROUPS) for (const row of group.rows) {
    add("compare", "llm-title", [textPair("llm_families"), textPair(`llm_country_${group.flag}`)], both(row.model), row.note, undefined, row.owner, row.top, row.latest)
  }
  for (const group of LOCAL_TOOL_GROUPS) for (const tool of group.tools) {
    add("compare", `local-tools-${group.id}`, [textPair("local_tools"), textPair(`local_tools_group_${group.id}`)], both(tool.name), tool.note, undefined, tool.owner)
  }
  return index
}

const INDEX = buildIndex()

// A whole word: "ha" is in "High availability (HA)" but not in "hashing". Chinese has no word breaks.
const wholeWord = (query: string) => {
  const pattern = new RegExp(`(?<![a-z0-9])${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`)
  return (text: string) => pattern.test(text)
}

export type PageHits = { view: SearchView; hits: readonly Entry[] }
// `named` counts the entries that carry the query as a name; the other hits only mention it.
export type Result = { pages: readonly PageHits[]; named: number; total: number }

// Both languages are searched whichever one is shown, and every word must match.
export function search(input: string): Result {
  const query = normalize(input).trim().replace(/\s+/g, " ")
  if (!query) return { pages: [], named: 0, total: 0 }
  const isQuery = wholeWord(query)
  // A short word turns up inside many longer ones, so in the notes it has to stand alone.
  const words = query.split(" ").map((word) => {
    const alone = /^[a-z0-9]{1,3}$/.test(word) ? wholeWord(word) : null
    return (entry: Indexed) => entry.names.includes(word) || (alone ? alone(entry.text) : entry.text.includes(word))
  })
  // A capital inside the word tells names apart: "ReAct" is not "React".
  const typed = input.normalize("NFKC").trim()
  const hasCase = (entry: Indexed) => entry.name.some((name) => name.includes(typed))
  const strict = /[a-z][A-Z]/.test(typed) && INDEX.some(hasCase)
  const rank = (entry: Indexed) => {
    if (strict && !hasCase(entry)) return 3
    return entry.name.some((name) => normalize(name) === query) ? 0 : isQuery(entry.names) ? 1 : entry.names.includes(query) ? 2 : 3
  }
  let named = 0
  let total = 0
  const pages = new Map<SearchView, { entry: Indexed; rank: number }[]>()
  for (const entry of INDEX) {
    if (!words.every((matches) => matches(entry))) continue
    const hits = pages.get(entry.view) ?? []
    if (!hits.length) pages.set(entry.view, hits)
    const place = rank(entry)
    hits.push({ entry, rank: place })
    total += 1
    if (place < 2) named += 1
  }
  const sorted = [...pages]
    .map(([view, hits]) => ({ view, hits: hits.sort((a, b) => a.rank - b.rank) }))
    .sort((a, b) => a.hits[0].rank - b.hits[0].rank)
    .map(({ view, hits }) => ({ view, hits: hits.map((hit) => hit.entry) }))
  return { pages: sorted, named, total }
}
