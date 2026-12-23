import { Fragment, useEffect, useRef, useState, type MouseEvent, type RefObject } from "react"
import { AI_GATEWAY_GROUPS, HARNESS_GROUPS, RESIDENT_AGENTS, type Text, type ToolRow } from "./guidance-data"
import { AgentEcosystemSections, ToolDetailsTable } from "./Guidance"
import type { Translate } from "./language"
import { REF_PAGES, groupTools, type ComparisonItem, type RefPageId, type RefSection, type TermGroup, type ToolGroup } from "./reference-data"
import "./reference.css"

// Jump within the page without touching the URL: a #hash change fires popstate, which the app
// treats as navigation. The href stays so the link still opens in a new tab.
function jump(event: MouseEvent<HTMLAnchorElement>) {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  const target = document.getElementById(event.currentTarget.hash.slice(1))
  if (!target) return
  event.preventDefault()
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  target.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" })
}

// A stop is one place the page nav can jump to; numbered stops are steps in order.
type Stop = { target: string; label: string; count: string; numbered: boolean }

// The stop whose section the reader is in: the last one whose top has passed under the sticky nav.
function useCurrentStop(stops: readonly Stop[], nav: RefObject<HTMLElement | null>) {
  const [current, setCurrent] = useState<string | null>(null)
  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const bar = nav.current
      if (!bar || bar.offsetParent === null) return
      const barBottom = bar.getBoundingClientRect().bottom + 8
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      if (atBottom && stops.length > 0) {
        setCurrent(stops[stops.length - 1].target)
        return
      }
      let found: string | null = null
      for (const stop of stops) {
        const element = document.getElementById(stop.target)
        if (!element) continue
        const clearance = parseFloat(getComputedStyle(element).scrollMarginTop) || 0
        const line = Math.max(barBottom, clearance + 4)
        if (element.getBoundingClientRect().top <= line) found = stop.target
      }
      setCurrent(found)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure) }
    const bar = nav.current
    const page = bar?.parentElement
    const updateClearance = () => {
      if (!bar || !page) return
      if (getComputedStyle(bar).position === "sticky" && bar.offsetHeight > 0) {
        page.style.setProperty("--nav-clearance", `${bar.offsetHeight + 12}px`)
      } else {
        page.style.removeProperty("--nav-clearance")
      }
      schedule()
    }
    const resize = new ResizeObserver(updateClearance)
    if (bar) resize.observe(bar)
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", updateClearance)
    updateClearance()
    return () => {
      resize.disconnect()
      page?.style.removeProperty("--nav-clearance")
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", updateClearance)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [stops, nav])
  return current
}

// One reference page: a nav that stays at the top while reading, then each section as a list: tools as a pipeline, terms one per line.
export default function ReferencePage({ t, pageId }: { t: Translate; pageId: RefPageId }) {
  const page = REF_PAGES[pageId]
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const anchor = (section: RefSection) => `${page.id}-${section.id}`
  const railSection = page.rail ? page.sections.find((section) => section.id === page.rail?.section) : undefined
  // Sections outside the rail come first as plain stops; the rail's groups follow, numbered.
  const stops: Stop[] = []
  for (const section of page.sections) {
    if (section === railSection && section.kind === "tools") {
      for (const group of section.groups) {
        stops.push({ target: `${anchor(section)}-${group.id}`, label: say(group.label), count: t("ref_tool_count", { count: groupTools(group).length }), numbered: true })
      }
    } else {
      stops.push({ target: `${anchor(section)}-title`, label: say(section.title), count: t("ref_item_count", { count: countRows(section) }), numbered: false })
    }
    if (pageId === "agents" && section.id === "tools") {
      stops.push(
        { target: "gateway-title", label: say(["Gateways", "閘道"]), count: t("ref_item_count", { count: AI_GATEWAY_GROUPS.reduce((sum, group) => sum + group.gateways.length, 0) }), numbered: false },
        { target: "harness-title", label: say(["Coding harnesses", "程式代理"]), count: t("ref_item_count", { count: HARNESS_GROUPS.reduce((sum, group) => sum + group.harnesses.length, 0) }), numbered: false },
        { target: "resident-title", label: say(["Assistants", "常駐助理"]), count: t("ref_item_count", { count: RESIDENT_AGENTS.length }), numbered: false },
      )
    }
  }
  const stopsKey = stops.map((stop) => stop.target).join(" ")
  // Same targets keep the same array, so the scroll listener is not re-attached on every render.
  const stableStops = useStableStops(stops, stopsKey)
  const nav = useRef<HTMLElement>(null)
  const current = useCurrentStop(stableStops, nav)
  const numbered = stops.some((stop) => stop.numbered)

  return (
    <div className={`ref-page ref-${page.id}`}>
      <nav ref={nav} className={numbered ? "ref-nav ref-rail" : "ref-nav ref-map"} aria-label={say(page.mapLabel)}>
        <ol>
          {stops.map((stop) => (
            <li key={stop.target} className={stop.numbered ? "step" : "plain"}>
              <a href={`#${stop.target}`} onClick={jump} aria-current={current === stop.target ? "location" : undefined}>
                <span className="ref-rail-name">{stop.label}</span>
                <span className="ref-rail-count">{stop.count}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <ul className="ref-legend ref-page-legend" aria-label={say(["Color key", "顏色說明"])}>
        {LEGEND.map(([className, color, meaning]) => (
          <li key={className}><span className={className}>{say(color)}</span>{say([": ", "："])}{say(meaning)}</li>
        ))}
      </ul>

      {page.sections.map((section) => (
        <Fragment key={section.id}>
          {section.kind === "tools" ? (
            <ToolList t={t} id={anchor(section)} title={say(section.title)}
              note={section.note ? say(section.note) : undefined} groups={section.groups} numbered={section === railSection} />
          ) : section.kind === "comparisons" ? (
            <ComparisonList t={t} id={anchor(section)} title={say(section.title)}
              note={section.note ? say(section.note) : undefined} items={section.items} />
          ) : (
            <TermList t={t} id={anchor(section)} title={say(section.title)}
              note={section.note ? say(section.note) : undefined} groups={section.groups} />
          )}
          {pageId === "agents" && section.id === "tools" && <AgentEcosystemSections t={t} />}
        </Fragment>
      ))}
    </div>
  )
}

function useStableStops(stops: Stop[], key: string) {
  const ref = useRef<{ key: string; stops: Stop[] }>({ key, stops })
  if (ref.current.key !== key) ref.current = { key, stops }
  return ref.current.stops
}

function countRows(section: RefSection) {
  if (section.kind === "tools") return section.groups.reduce((sum, group) => sum + groupTools(group).length, 0)
  if (section.kind === "comparisons") return section.items.length
  return section.groups.reduce((sum, group) => sum + group.rows.length, 0)
}

function ComparisonList({ t, id, title, note, items }: { t: Translate; id: string; title: string; note?: string; items: readonly ComparisonItem[] }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const titleId = `${id}-title`
  const base = import.meta.env.BASE_URL
  return (
    <section className="arena guidance" aria-labelledby={titleId}>
      <div className="arena-head">
        <div>
          <h2 id={titleId}>{title}</h2>
          {note ? <p className="arena-note">{note}</p> : null}
        </div>
      </div>
      {items.map((item) => (
        <article key={item.id} id={`${id}-${item.id}`} className="ref-comp">
          <h3>{say(item.title)}</h3>
          <p className="ref-comp-summary">{say(item.summary)}</p>
          <div className="ref-comp-table-wrap" tabIndex={0} role="region" aria-label={say(item.title)}>
            <table className="ref-comp-table">
              <thead>
                <tr>
                  {item.columns.map((col) => <th key={col[0]} scope="col">{say(col)}</th>)}
                </tr>
              </thead>
              <tbody>
                {item.table.map((row) => (
                  <tr key={row.aspect[0]}>
                    <th scope="row">{say(row.aspect)}</th>
                    <td>{say(row.left)}</td>
                    <td>{say(row.right)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {item.diagrams.length > 0 ? <div className="ref-comp-diagrams">
            {item.diagrams.map((diagram) => {
              const src = `${base}${say(diagram.image)}`
              return (
                <figure key={diagram.image[0]} className="ref-comp-figure">
                  <figcaption>
                    <strong>{say(diagram.title)}</strong>
                    <span>{say(diagram.caption)}</span>
                  </figcaption>
                  <a href={src} target="_blank" rel="noopener noreferrer" title={say(["Open full-size image (new tab)", "點開檢視原圖（開新分頁）"])}>
                    <img src={src} alt={say(diagram.caption)} width={1344} height={756} loading="lazy" />
                  </a>
                </figure>
              )
            })}
          </div> : null}
          <div className="ref-comp-verdict">
            <strong>{say(["Selection takeaway", "一句話選型結論"])}</strong>
            <ul>
              {item.verdict.map((line) => <li key={line[0]}>{say(line)}</li>)}
            </ul>
          </div>
        </article>
      ))}
    </section>
  )
}

// Terms as a plain list, one per line: the name, then what it means.
function TermList({ t, id, title, note, groups }: { t: Translate; id: string; title: string; note?: string; groups: readonly TermGroup[] }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const titleId = `${id}-title`
  // A section with one group needs no group heading: the section title already names it.
  const grouped = groups.length > 1 || groups.some((group) => group.source)
  const colored = groups.some((group) => group.rows.some((row) => markClass(row) !== undefined))
  return (
    <section className="arena guidance" aria-labelledby={titleId}>
      <div className="arena-head">
        <div>
          <h2 id={titleId}>{title}</h2>
          {note ? <p className="arena-note">{note}</p> : null}
        </div>
      </div>
      {groups.map((group) => {
        const rows = colored && !group.ordered ? [...group.rows].sort((a, b) => rank(a) - rank(b)) : group.rows
        return (
          <div key={group.id} id={`${id}-${group.id}`} className="ref-term-group">
            {grouped ? <h3>{say(group.label)}</h3> : null}
            {group.note ? <p className="ref-stage-note">{say(group.note)}</p> : null}
            <ul className={grouped ? "ref-term-list nested" : "ref-term-list"}>
              {rows.map((row) => (
                <li key={row.name}>
                  <span className="ref-term-name">
                    {row.url ? (
                      <a href={row.url} target="_blank" rel="noopener noreferrer" className={markClass(row)}
                        title={markTitle(row) ? say(markTitle(row)!) : undefined}>{row.label ? say(row.label) : row.name}</a>
                    ) : <span className={markClass(row)}>{row.label ? say(row.label) : row.name}</span>}
                  </span>
                  {say([": ", "："])}
                  {say(row.note)}
                </li>
              ))}
            </ul>
            {group.source ? (
              <p className="ref-stage-note">{say(["Source: ", "出處："])}<a href={group.source.url} target="_blank" rel="noopener noreferrer">{say(group.source.label)}</a></p>
            ) : null}
          </div>
        )
      })}
    </section>
  )
}

type Momentum = Pick<ToolRow, "lowUse" | "aiReplaceable" | "aiNative" | "rising">
const LOW_USE: Text = ["definitely past its peak", "確定過氣了"]
const AI_REPLACEABLE: Text = ["unrelated to AI and on the way down", "和 AI 無關，也在走下坡"]
const AI_NATIVE: Text = ["AI-native, works very well with AI", "AI 原生，和 AI 很搭"]
const RISING: Text = ["set to take off, strong momentum", "未來會很火，爆發力強"]
const MAINSTREAM: Text = ["steady", "持平"]
// The color key under every tools section, in the same order the tools are sorted.
const LEGEND: readonly (readonly [string, Text, Text])[] = [
  ["rising", ["Light red", "淡紅色"], RISING],
  ["ai-native", ["Blue", "藍色"], AI_NATIVE],
  ["mainstream", ["Black", "黑色"], MAINSTREAM],
  ["ai-replaceable", ["Light yellow", "淡黃色"], AI_REPLACEABLE],
  ["low-use", ["Gray", "灰色"], LOW_USE],
]
// One color per item. Gray wins over light yellow; light red wins over blue.
const markClass = (item: Momentum) =>
  item.lowUse ? "low-use" : item.aiReplaceable ? "ai-replaceable" : item.rising ? "rising" : item.aiNative ? "ai-native" : undefined
const markTitle = (item: Momentum) =>
  item.lowUse ? LOW_USE : item.aiReplaceable ? AI_REPLACEABLE : item.rising ? RISING : item.aiNative ? AI_NATIVE : undefined
// Order within a group: light red (rising), blue (AI-native), plain, light yellow (ai-replaceable), gray (low-use).
const rank = (item: Momentum) =>
  item.lowUse ? 4 : item.aiReplaceable ? 3 : item.rising ? 0 : item.aiNative ? 1 : 2

// Tools as a pipeline: each group is a stop on a vertical line, in the order work flows, with the
// tool names run together as one line. Numbered stops repeat the rail's numbers.
function ToolList({ t, id, title, note, groups, numbered }: { t: Translate; id: string; title: string; note?: string; groups: readonly ToolGroup[]; numbered: boolean }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const titleId = `${id}-title`
  const sortedTools = (tools: readonly ToolRow[]) => [...tools].sort((a, b) => rank(a) - rank(b))
  const names = (tools: readonly ToolRow[]) => (
    <p className="ref-tools">
      {sortedTools(tools).map((tool, index) => (
        <Fragment key={tool.name}>
          {index > 0 ? say([", ", "、"]) : null}
          <a href={tool.url} target="_blank" rel="noopener noreferrer" className={markClass(tool)}
            title={markTitle(tool) ? `${say(tool.note)}${say([" (", "（"])}${say(markTitle(tool)!)}${say([")", "）"])}` : say(tool.note)}>{tool.name}</a>
        </Fragment>
      ))}
    </p>
  )
  const details = (group: ToolGroup) => (
    <ToolDetailsTable t={t} id={`${id}-${group.id}`} nameHeader={t("tool_name")}
      groups={"parts" in group ? group.parts.map((part) => ({
        id: part.id,
        label: part.note ? `${say(part.label)} · ${say(part.note)}` : say(part.label),
        tools: sortedTools(part.tools),
      })) : [{ id: "details", tools: sortedTools(group.tools) }]}
      markTool={markClass} titleTool={(row) => {
        const title = markTitle(row)
        return title ? say(title) : undefined
      }} />
  )
  return (
    <section className="arena guidance" aria-labelledby={titleId}>
      <div className="arena-head">
        <div>
          <h2 id={titleId}>{title}</h2>
          {note ? <p className="arena-note">{note}</p> : null}
        </div>
      </div>
      <ol className={numbered ? "ref-pipeline numbered" : "ref-pipeline"}>
        {groups.map((group) => (
          <li key={group.id} id={`${id}-${group.id}`} className="ref-stage">
            <h3>{say(group.label)}</h3>
            {group.note ? <p className="ref-stage-note">{say(group.note)}</p> : null}
            {group.detailed ? details(group) : "parts" in group ? (
              <dl className="ref-parts">
                {group.parts.map((part) => (
                  <div key={part.id} className="ref-part">
                    <dt>
                      {say(part.label)}
                      {part.note ? <span className="ref-part-note">{say(part.note)}</span> : null}
                    </dt>
                    <dd>{names(part.tools)}</dd>
                  </div>
                ))}
              </dl>
            ) : names(group.tools)}
          </li>
        ))}
      </ol>
    </section>
  )
}
