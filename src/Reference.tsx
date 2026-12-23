import { Fragment, useEffect, useRef, useState, type MouseEvent, type RefObject } from "react"
import type { Text, ToolRow } from "./guidance-data"
import type { Translate } from "./language"
import { REF_PAGES, groupTools, type ComparisonDiagram, type ComparisonItem, type RefPageId, type RefSection, type TermGroup, type ToolGroup } from "./reference-data"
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
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    schedule()
    return () => {
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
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

      {page.sections.map((section) => section.kind === "tools" ? (
        <ToolList key={section.id} t={t} id={anchor(section)} title={say(section.title)}
          note={section.note ? say(section.note) : undefined} groups={section.groups} numbered={section === railSection} />
      ) : section.kind === "comparisons" ? (
        <ComparisonList key={section.id} t={t} id={anchor(section)} title={say(section.title)}
          note={section.note ? say(section.note) : undefined} items={section.items} />
      ) : (
        <TermList key={section.id} t={t} id={anchor(section)} title={say(section.title)}
          note={section.note ? say(section.note) : undefined} groups={section.groups} />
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

// Two cards side by side, each read top-down: rows of boxes, with arrows where work flows to the next row.
function Diagram({ say, diagram }: { say: (text: Text) => string; diagram: ComparisonDiagram }) {
  return (
    <figure className="ref-comp-figure">
      <figcaption>
        <strong>{say(diagram.title)}</strong>
        <span>{say(diagram.caption)}</span>
      </figcaption>
      <div className="ref-dia">
        {diagram.sides.map((side) => (
          <div key={side.name} className={`ref-dia-side tone-${side.tone}`}>
            <div className="ref-dia-head">
              <strong>{side.name}</strong>
              <span>{say(side.tag)}</span>
            </div>
            <ol className="ref-dia-stages">
              {side.stages.map((stage, index) => (
                <li key={index}>
                  {stage.flow ? <span className="ref-dia-arrow" aria-hidden="true">↓</span> : null}
                  <div className={stage.label ? "ref-dia-group" : undefined}>
                    {stage.label ? <strong className="ref-dia-label">{say(stage.label)}</strong> : null}
                    <ul className={stage.lead ? "ref-dia-boxes lead" : "ref-dia-boxes"}>
                      {stage.boxes.map((box) => (
                        <li key={box.name[0]} className={box.outline}>
                          {box.note ? <strong>{say(box.name)}{box.beta ? <span className="ref-dia-beta">beta</span> : null}</strong> : say(box.name)}
                          {box.note ? <span>{say(box.note)}</span> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </ol>
            {side.takeaway ? <p className="ref-dia-takeaway">{say(side.takeaway)}</p> : null}
          </div>
        ))}
      </div>
      {diagram.checked ? <p className="ref-dia-checked">{say(diagram.checked)}</p> : null}
    </figure>
  )
}

function ComparisonList({ t, id, title, note, items }: { t: Translate; id: string; title: string; note?: string; items: readonly ComparisonItem[] }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const titleId = `${id}-title`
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
            {item.diagrams.map((diagram) => <Diagram key={diagram.title[0]} say={say} diagram={diagram} />)}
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
        const rows = colored ? [...group.rows].sort((a, b) => rank(a) - rank(b)) : group.rows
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
  const names = (tools: readonly ToolRow[]) => (
    <p className="ref-tools">
      {/* The sort is stable, so each set keeps its order. */}
      {[...tools].sort((a, b) => rank(a) - rank(b)).map((tool, index) => (
        <Fragment key={tool.name}>
          {index > 0 ? say([", ", "、"]) : null}
          <a href={tool.url} target="_blank" rel="noopener noreferrer" className={markClass(tool)}
            title={markTitle(tool) ? `${say(tool.note)}${say([" (", "（"])}${say(markTitle(tool)!)}${say([")", "）"])}` : say(tool.note)}>{tool.name}</a>
        </Fragment>
      ))}
    </p>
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
            {"parts" in group ? (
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
