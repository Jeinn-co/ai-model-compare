import { Fragment, useCallback, useEffect, useId, useRef, useState, type MouseEvent, type RefObject } from "react"
import { AI_GATEWAY_GROUPS, HARNESS_GROUPS, RESIDENT_AGENTS, type Text, type ToolRow } from "./guidance-data"
import { AgentEcosystemSections, ToolDetailsTable } from "./Guidance"
import type { Translate } from "./language"
import { REF_PAGES, groupTools, type ComparisonItem, type RefPageId, type RefSection, type TermGroup, type ToolGroup } from "./reference-data"
import "./reference.css"

// Jump within the page without touching the URL: a #hash change fires popstate, which the app
// treats as navigation. The href stays so the link still opens in a new tab.
function jump(event: MouseEvent<HTMLAnchorElement>, pick: (id: string) => void) {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  const target = document.getElementById(event.currentTarget.hash.slice(1))
  if (!target) return
  event.preventDefault()
  pick(target.id)
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  target.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" })
}

type Anchor = { target: string; label: string }
// A stop is one section in the page nav; its groups fill the side menu while the reader is in it.
type Stop = Anchor & { count: string; numbered: boolean; groups: readonly Anchor[] }

// The anchor the reader is at: the last one whose top has passed under the sticky bars.
// Takes the ids as one string so the scroll listener is not re-attached on every render.
// Groups near the end of the page cannot reach the top, so there the one the reader picked counts.
function useCurrentAnchor(targets: string, nav: RefObject<HTMLElement | null>) {
  const [current, setCurrent] = useState<string | null>(null)
  const picked = useRef<string | null>(null)
  const remeasure = useRef(() => {})
  useEffect(() => {
    const ids = targets.split(" ")
    let frame = 0
    const measure = () => {
      frame = 0
      const bar = nav.current
      if (!bar || bar.offsetParent === null) return
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      if (atBottom) {
        const element = picked.current && ids.includes(picked.current) ? document.getElementById(picked.current) : null
        const inView = element !== null && element.getBoundingClientRect().top >= 0
        setCurrent(inView ? picked.current : ids[ids.length - 1])
        return
      }
      let found: string | null = null
      for (const id of ids) {
        const element = document.getElementById(id)
        if (!element) continue
        const clearance = parseFloat(getComputedStyle(element).scrollMarginTop) || 0
        if (element.getBoundingClientRect().top <= clearance + 4) found = id
      }
      setCurrent(found)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure) }
    remeasure.current = schedule
    const bar = nav.current
    const page = bar?.parentElement
    const updateHeight = () => {
      if (!bar || !page) return
      const pinned = getComputedStyle(bar).position === "sticky"
      page.style.setProperty("--nav-height", `${pinned ? bar.offsetHeight : 0}px`)
      schedule()
    }
    const resize = new ResizeObserver(updateHeight)
    if (bar) resize.observe(bar)
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", updateHeight)
    updateHeight()
    return () => {
      resize.disconnect()
      page?.style.removeProperty("--nav-height")
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", updateHeight)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [targets, nav])
  // At the bottom a jump may not scroll at all, so ask for a measure here too.
  const pick = useCallback((id: string) => {
    picked.current = id
    remeasure.current()
  }, [])
  return [current, pick] as const
}

// One reference page: sections across the top, the current section's groups down the side, then each section as a list: tools as a pipeline, terms one per line.
export default function ReferencePage({ t, pageId }: { t: Translate; pageId: RefPageId }) {
  const page = REF_PAGES[pageId]
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const anchor = (section: RefSection) => `${page.id}-${section.id}`
  const railSection = page.rail ? page.sections.find((section) => section.id === page.rail?.section) : undefined
  const items = (count: number) => count > 0 ? t("ref_item_count", { count }) : t("ref_pending")
  const stops: Stop[] = []
  for (const section of page.sections) {
    const id = anchor(section)
    const groups = section.kind === "comparisons"
      ? section.items.map((item) => ({ target: `${id}-${item.id}`, label: say(item.title) }))
      : section.groups.map((group) => ({ target: `${id}-${group.id}`, label: say(group.label) }))
    stops.push({ target: `${id}-title`, label: say(section.title), count: items(countRows(section)), numbered: section === railSection, groups })
    if (pageId === "agents" && section.id === "tools") {
      stops.push(
        { target: "gateway-title", label: say(["Gateways", "閘道"]), count: items(AI_GATEWAY_GROUPS.reduce((sum, group) => sum + group.gateways.length, 0)), numbered: false,
          groups: AI_GATEWAY_GROUPS.map((group) => ({ target: `gateway-${group.id}`, label: t(group.id === "hosted" ? "gateway_hosted" : "gateway_selfhosted") })) },
        { target: "harness-title", label: say(["Coding harnesses", "程式代理"]), count: items(HARNESS_GROUPS.reduce((sum, group) => sum + group.harnesses.length, 0)), numbered: false,
          groups: HARNESS_GROUPS.map((group) => ({ target: `harness-${group.id}`, label: t(`harness_group_${group.id}`) })) },
        { target: "resident-title", label: say(["Assistants", "常駐助理"]), count: items(RESIDENT_AGENTS.length), numbered: false, groups: [] },
      )
    }
  }
  const nav = useRef<HTMLElement>(null)
  const [current, pick] = useCurrentAnchor(stops.flatMap((stop) => [stop.target, ...stop.groups.map((group) => group.target)]).join(" "), nav)
  const isIn = (stop: Stop) => stop.target === current || stop.groups.some((group) => group.target === current)
  const active = stops.find(isIn)

  return (
    <div className={`ref-page ref-${page.id}`}>
      <nav ref={nav} className="ref-nav" aria-label={say(page.mapLabel)}>
        <ol>
          {stops.map((stop) => (
            <li key={stop.target}>
              <a href={`#${stop.target}`} onClick={(event) => jump(event, pick)} aria-current={stop === active ? "location" : undefined}>
                <span className="ref-nav-name">{stop.label}</span>
                <span className="ref-nav-count">{stop.count}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <GroupMenu stop={active ?? stops[0]} current={current} pick={pick} label={say(["Groups in this section", "本段小組"])} />

      <div className="ref-content">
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
    </div>
  )
}

// The groups of the section being read. Wide screens show the list beside the text; narrower
// ones show one bar with the section name that opens the list. One group needs no menu.
function GroupMenu({ stop, current, pick, label }: { stop: Stop; current: string | null; pick: (id: string) => void; label: string }) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const hasMenu = stop.groups.length > 1
  const group = stop.groups.find((item) => item.target === current)
  const list = useRef<HTMLOListElement>(null)
  // A long list scrolls on its own, so keep the marked group in view without moving the page.
  useEffect(() => {
    const link = list.current?.querySelector<HTMLElement>("[aria-current]")
    if (!list.current || !link) return
    const box = list.current.getBoundingClientRect()
    const item = link.getBoundingClientRect()
    if (item.top < box.top) list.current.scrollTop -= box.top - item.top
    else if (item.bottom > box.bottom) list.current.scrollTop += item.bottom - box.bottom
  }, [current, open])
  return (
    <nav className="ref-side" aria-label={label}
      onKeyDown={(event) => { if (event.key === "Escape") setOpen(false) }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
      {hasMenu ? (
        <button type="button" className="ref-side-bar" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
          <strong>{stop.label}</strong>
          {group ? <span>{group.label}</span> : null}
        </button>
      ) : <p className="ref-side-bar"><strong>{stop.label}</strong></p>}
      {hasMenu ? (
        <ol ref={list} id={listId} className={`ref-side-list${stop.numbered ? " numbered" : ""}${open ? " open" : ""}`}>
          {stop.groups.map((item) => (
            <li key={item.target}>
              <a href={`#${item.target}`} aria-current={item === group ? "location" : undefined}
                onClick={(event) => { jump(event, pick); setOpen(false) }}>{item.label}</a>
            </li>
          ))}
        </ol>
      ) : null}
    </nav>
  )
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
            {rows.length > 0 ? <ul className={grouped ? "ref-term-list nested" : "ref-term-list"}>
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
            </ul> : null}
            {group.pending ? <p className="ref-stage-note ref-pending">{t("ref_pending")}</p> : null}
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
// tool names run together as one line. Numbered stops match the numbers in the side menu.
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
