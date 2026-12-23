import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type MouseEvent, type RefObject } from "react"
import { type Text, type ToolRow } from "./guidance-data"
import { AgentEcosystemSections, ToolDetailsTable } from "./Guidance"
import type { Translate } from "./language"
import { REF_PAGES, groupTools, type ComparisonItem, type RefPage, type RefPageId, type RefSection, type TermGroup, type ToolGroup } from "./reference-data"
import { AGENT_ECOSYSTEM, createMatch, filterEcosystem, filterSections, trendOf, trendRank, TRENDS, type AgentEcosystem, type Trend } from "./reference-filter"
import "./reference.css"

// Jump within the page without touching the URL: a #hash change fires popstate, which the app
// treats as navigation. The href stays so the link still opens in a new tab.
function jump(event: MouseEvent<HTMLAnchorElement>, pick: (id: string) => void) {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  const target = document.getElementById(event.currentTarget.hash.slice(1))
  if (!target) return
  event.preventDefault()
  pick(target.id)
  target.tabIndex = -1
  target.focus({ preventScroll: true })
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  target.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" })
}

// One line inside a chapter of the side menu. A section with several groups is a heading, and its groups are nested under it.
type Entry = { target: string; label: string; nested?: boolean; number?: number }
// A chapter is a heading in the side menu, which breaks the page down.
type Chapter = { target: string; label: string; count: number; entries: Entry[] }

// The anchor the reader is at: the last one whose top has passed the top of the window.
// Takes the ids as one string so the scroll listener is not re-attached on every render.
// Groups near the end of the page cannot reach the top, so there the one the reader picked counts.
function useCurrentAnchor(targets: string, nav: RefObject<HTMLElement | null>, content: RefObject<HTMLDivElement | null>) {
  const [current, setCurrent] = useState<string | null>(null)
  const picked = useRef<string | null>(null)
  const remeasure = useRef(() => {})
  useEffect(() => {
    const ids = targets.split(" ").filter(Boolean)
    let frame = 0
    const measure = () => {
      frame = 0
      // A page the reader has left stays mounted but hidden.
      if (!nav.current || nav.current.offsetParent === null) return
      const atBottom = window.scrollY > 4 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      if (atBottom) {
        const element = picked.current && ids.includes(picked.current) ? document.getElementById(picked.current) : null
        const inView = element !== null && element.getBoundingClientRect().top >= 0
        setCurrent(inView ? picked.current : (ids[ids.length - 1] ?? null))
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
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule)
    if (content.current) observer?.observe(content.current)
    schedule()
    return () => {
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      observer?.disconnect()
      if (frame) cancelAnimationFrame(frame)
    }
  }, [targets, nav, content])
  // At the bottom a jump may not scroll at all, so ask for a measure here too.
  const pick = useCallback((id: string) => {
    picked.current = id
    remeasure.current()
  }, [])
  return [current, pick] as const
}

function buildChapters(page: RefPage, sections: readonly RefSection[], ecosystem: AgentEcosystem, t: Translate) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const chapters: Chapter[] = []
  page.sections.forEach((section, index) => {
    const id = `${page.id}-${section.id}`
    const title = `${id}-title`
    if (section.chapter || chapters.length === 0) {
      chapters.push({ target: "", label: say(section.chapter ?? section.title), count: 0, entries: [] })
    }
    const chapter = chapters[chapters.length - 1]
    const visible = sections.find((item) => item.id === section.id)
    if (visible) {
      chapter.target ||= title
      chapter.count += countRows(visible)
      const visibleIds = new Set((visible.kind === "comparisons" ? visible.items : visible.groups).map((item) => item.id))
      const groups: Entry[] = section.kind === "comparisons"
        ? section.items.filter((item) => visibleIds.has(item.id)).map((item) => ({ target: `${id}-${item.id}`, label: say(item.title) }))
        : section.groups.flatMap((group, position) => visibleIds.has(group.id) ? [{ target: `${id}-${group.id}`, label: say(group.label), number: section.id === page.rail?.section ? position + 1 : undefined }] : [])
      const next = page.sections[index + 1]
      const alone = Boolean(section.chapter) && (!next || Boolean(next.chapter))
      if (alone) chapter.entries.push(...groups)
      else if ((section.kind === "comparisons" ? section.items : section.groups).length === 1) chapter.entries.push({ target: title, label: say(section.title) })
      else chapter.entries.push({ target: title, label: say(section.title) }, ...groups.map((group) => ({ ...group, nested: true })))
    }
    if (page.id === "agents" && section.id === "tools") {
      const entries: Entry[] = []
      if (ecosystem.gateways.length) entries.push({ target: "gateway-title", label: say(["Gateways", "閘道"]) }, ...ecosystem.gateways.map((group) => ({ target: `gateway-${group.id}`, label: t(group.id === "hosted" ? "gateway_hosted" : "gateway_selfhosted"), nested: true })))
      if (ecosystem.harnesses.length) entries.push({ target: "harness-title", label: say(["Coding harnesses", "程式代理"]) }, ...ecosystem.harnesses.map((group) => ({ target: `harness-${group.id}`, label: t(`harness_group_${group.id}`), nested: true })))
      if (ecosystem.residents.length) entries.push({ target: "resident-title", label: say(["Assistants", "常駐助理"]) })
      if (entries.length) chapters.push({ target: entries[0].target, label: say(["Gateways and agent products", "閘道與代理產品"]), count: ecosystem.gateways.reduce((sum, group) => sum + group.gateways.length, 0) + ecosystem.harnesses.reduce((sum, group) => sum + group.harnesses.length, 0) + ecosystem.residents.length, entries })
    }
  })
  return chapters.filter((chapter) => chapter.target)
}

export default function ReferencePage({ t, pageId }: { t: Translate; pageId: RefPageId }) {
  const page = REF_PAGES[pageId]
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const anchor = (section: RefSection) => `${page.id}-${section.id}`
  const [query, setQuery] = useState("")
  const [trend, setTrend] = useState<Trend | null>(null)
  const searching = Boolean(query.trim())
  const filtering = searching || trend !== null
  const match = useMemo(() => createMatch(query), [query])
  const sections = useMemo(() => filtering ? filterSections(page.sections, match, trend) : page.sections, [filtering, page, match, trend])
  const ecosystem = useMemo(() => pageId === "agents" && filtering ? filterEcosystem(match, trend) : AGENT_ECOSYSTEM, [pageId, filtering, match, trend])
  const chapters = useMemo(() => buildChapters(page, sections, ecosystem, t), [page, sections, ecosystem, t])
  const total = useMemo(() => buildChapters(page, page.sections, AGENT_ECOSYSTEM, t).reduce((sum, chapter) => sum + chapter.count, 0), [page, t])
  const shown = chapters.reduce((sum, chapter) => sum + chapter.count, 0)
  const nav = useRef<HTMLElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const targets = [...new Set(chapters.flatMap((chapter) => [chapter.target, ...chapter.entries.map((entry) => entry.target)]))]
  const [current, pick] = useCurrentAnchor(targets.join(" "), nav, content)
  const active = chapters.find((chapter) => chapter.target === current || chapter.entries.some((entry) => entry.target === current)) ?? chapters[0]
  const reset = () => { setQuery(""); setTrend(null) }

  return (
    <div className={`ref-page ref-${page.id}`}>
      <SideMenu nav={nav} chapters={chapters} active={active} current={current} pick={pick} label={say(page.mapLabel)} />

      <div ref={content} className="ref-content">
        <ReferenceSearch t={t} query={query} setQuery={setQuery} trend={trend} setTrend={setTrend} shown={shown} total={total} reset={reset} filtering={filtering} />
        {!active && <p className="ref-empty">{t("ref_no_results")}</p>}
        {page.sections.map((original) => {
          const section = sections.find((item) => item.id === original.id)
          return (
            <Fragment key={original.id}>
              {!section ? null : section.kind === "tools" ? (
                <ToolList t={t} id={anchor(section)} title={say(section.title)}
                  note={section.note ? say(section.note) : undefined} groups={section.groups}
                  positions={original.kind === "tools" && original.id === page.rail?.section ? original.groups.map((group) => group.id) : undefined} searching={searching} />
              ) : section.kind === "comparisons" ? (
                <ComparisonList t={t} id={anchor(section)} title={say(section.title)}
                  note={section.note ? say(section.note) : undefined} items={section.items} />
              ) : (
                <TermList t={t} id={anchor(section)} title={say(section.title)}
                  note={section.note ? say(section.note) : undefined} groups={section.groups}
                  grouped={original.kind === "terms" && (original.groups.length > 1 || original.groups.some((group) => group.source))} />
              )}
              {pageId === "agents" && original.id === "tools" && <AgentEcosystemSections t={t} ecosystem={ecosystem} />}
            </Fragment>
          )
        })}
      </div>
    </div>
  )
}

// The page broken down into chapters. Wide screens show the list left of the text, with only the
// current chapter open; narrower ones show one bar with the chapter name that opens the full list.
function SideMenu({ nav, chapters, active, current, pick, label }: {
  nav: RefObject<HTMLElement | null>; chapters: readonly Chapter[]; active: Chapter | undefined; current: string | null; pick: (id: string) => void; label: string
}) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const toggle = useRef<HTMLButtonElement>(null)
  const entry = active?.entries.find((item) => item.target === current)
  const list = useRef<HTMLOListElement>(null)
  // A long list scrolls on its own, so keep the marked line in view without moving the page.
  useEffect(() => {
    const link = list.current?.querySelector<HTMLElement>('[aria-current="location"]')
    if (!list.current || !link) return
    const box = list.current.getBoundingClientRect()
    const item = link.getBoundingClientRect()
    if (item.top < box.top) list.current.scrollTop -= box.top - item.top
    else if (item.bottom > box.bottom) list.current.scrollTop += item.bottom - box.bottom
  }, [current, open])
  const go = (event: MouseEvent<HTMLAnchorElement>) => { jump(event, pick); setOpen(false) }
  return (
    <nav ref={nav} className="ref-side" aria-label={label}
      onKeyDown={(event) => { if (event.key === "Escape" && open) { setOpen(false); toggle.current?.focus() } }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
      <button ref={toggle} type="button" className="ref-side-bar" disabled={!active} aria-expanded={Boolean(active && open)} aria-controls={listId} onClick={() => setOpen(!open)}>
        <strong>{active?.label ?? label}</strong>
        {entry ? <span>{entry.label}</span> : null}
      </button>
      <ol ref={list} id={listId} className={open && active ? "ref-side-list open" : "ref-side-list"}>
        {chapters.map((chapter) => (
          <li key={chapter.target} className={chapter === active ? "ref-side-chapter active" : "ref-side-chapter"}>
            <a href={`#${chapter.target}`} onClick={go}
              aria-current={chapter !== active ? undefined : entry ? "true" : "location"}>
              {chapter.label}
              {chapter.count > 0 ? <span className="ref-side-count">{chapter.count}</span> : null}
            </a>
            {chapter.entries.length > 1 || (chapter.entries.length === 1 && chapter.entries[0].target !== chapter.target) ? (
              <ol>
                {chapter.entries.map((item) => (
                  <li key={item.target} className={item.nested ? "nested" : undefined}>
                    <a href={`#${item.target}`} aria-current={item === entry ? "location" : undefined} onClick={go}>
                      {item.number !== undefined && <span className="ref-side-number">{item.number}</span>}{item.label}
                    </a>
                  </li>
                ))}
              </ol>
            ) : null}
          </li>
        ))}
      </ol>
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
    <section className="arena guidance ref-section" aria-labelledby={titleId}>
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
            <table className="ref-comp-table" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  {item.columns.map((col) => <th key={col[0]} scope="col" role="columnheader">{say(col)}</th>)}
                </tr>
              </thead>
              <tbody role="rowgroup">
                {item.table.map((row) => (
                  <tr key={row.aspect[0]} role="row">
                    <th scope="row" role="rowheader">{say(row.aspect)}</th>
                    <td role="cell"><span className="ref-cell-label" aria-hidden="true">{say(item.columns[1])}</span>{say(row.left)}</td>
                    <td role="cell"><span className="ref-cell-label" aria-hidden="true">{say(item.columns[2])}</span>{say(row.right)}</td>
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
function TermList({ t, id, title, note, groups, grouped }: { t: Translate; id: string; title: string; note?: string; groups: readonly TermGroup[]; grouped: boolean }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const titleId = `${id}-title`
  return (
    <section className="arena guidance ref-section" aria-labelledby={titleId}>
      <div className="arena-head">
        <div>
          <h2 id={titleId}>{title}</h2>
          {note ? <p className="arena-note">{note}</p> : null}
        </div>
      </div>
      {groups.map((group) => {
        const rows = !group.ordered ? [...group.rows].sort((a, b) => trendRank(a) - trendRank(b)) : group.rows
        return (
          <div key={group.id} id={`${id}-${group.id}`} className="ref-term-group">
            {grouped ? <h3>{say(group.label)} <span className="ref-count">{group.rows.length || null}</span></h3> : null}
            {group.note ? <p className="ref-stage-note">{say(group.note)}</p> : null}
            {rows.length > 0 ? <ul className="ref-term-list">
              {rows.map((row) => (
                <li key={row.name}>
                  <MarkedName t={t} trend={trendOf(row)} name={row.label ? say(row.label) : row.name} url={row.url} />
                  <span className="ref-description">{say(row.note)}</span>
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

const LOW_USE: Text = ["definitely past its peak", "確定過氣了"]
const AI_REPLACEABLE: Text = ["unrelated to AI and on the way down", "和 AI 無關，也在走下坡"]
const AI_NATIVE: Text = ["AI-native, works very well with AI", "AI 原生，和 AI 很搭"]
const RISING: Text = ["set to take off, strong momentum", "未來會很火，爆發力強"]
const MAINSTREAM: Text = ["steady", "持平"]
// The color key under every tools section, in the same order the tools are sorted.
const LEGEND: readonly (readonly [Trend, Text, Text])[] = [
  ["rising", ["Light red", "淡紅色"], RISING],
  ["ai-native", ["Blue", "藍色"], AI_NATIVE],
  ["mainstream", ["Black", "黑色"], MAINSTREAM],
  ["ai-replaceable", ["Light yellow", "淡黃色"], AI_REPLACEABLE],
  ["low-use", ["Gray", "灰色"], LOW_USE],
]
const TREND_LABEL = {
  rising: "ref_trend_rising", "ai-native": "ref_trend_ai_native", mainstream: "ref_trend_steady",
  "ai-replaceable": "ref_trend_declining", "low-use": "ref_trend_past",
} as const

function ReferenceSearch({ t, query, setQuery, trend, setTrend, shown, total, reset, filtering }: {
  t: Translate; query: string; setQuery: (value: string) => void; trend: Trend | null; setTrend: (value: Trend | null) => void;
  shown: number; total: number; reset: () => void; filtering: boolean
}) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const inputId = useId()
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="ref-search" role="search" aria-label={t("ref_search_label")}>
      <div className="ref-search-field">
        <label htmlFor={inputId} className="ref-visually-hidden">{t("ref_search_label")}</label>
        <svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" /></svg>
        <input ref={input} id={inputId} type="search" autoComplete="off" value={query} placeholder={t("ref_search_placeholder")} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <div className="ref-filter-row">
        <div className="ref-filters" role="group" aria-label={t("ref_trend_filter")}>
          <button type="button" aria-pressed={trend === null} onClick={() => setTrend(null)}>{t("ref_all")}</button>
          {TRENDS.map((key) => (
            <button key={key} type="button" className={`ref-mark ${key}`} aria-pressed={trend === key} onClick={() => setTrend(trend === key ? null : key)}>
              <span className="ref-signal" aria-hidden="true" />{t(TREND_LABEL[key])}
            </button>
          ))}
        </div>
      </div>
      <div className="ref-result-line">
        <span role="status">{filtering ? t("ref_result_count", { shown, total }) : t("ref_item_count", { count: total })}</span>
        {trend && <span>{t("ref_trend_scope")}</span>}
        {filtering && <button type="button" className="ref-clear" onClick={() => { reset(); input.current?.focus() }}>{t("ref_clear")}</button>}
        <details className="ref-color-key">
          <summary>{t("ref_color_key")}</summary>
          <ul className="ref-legend">
            {LEGEND.map(([key, color, meaning]) => <li key={key}><span className={`ref-mark ${key}`}><span className="ref-signal" aria-hidden="true" />{say(color)}</span>{say([": ", "："])}{say(meaning)}</li>)}
          </ul>
        </details>
      </div>
    </div>
  )
}

function MarkedName({ t, trend, name, url, description }: { t: Translate; trend: Trend; name: string; url?: string; description?: string }) {
  const label = t(TREND_LABEL[trend])
  const content = <><span className="ref-signal" aria-hidden="true" />{name}<span className="ref-visually-hidden"> ({label})</span></>
  return <span className={`ref-mark ref-name ${trend}`} title={description ? `${description} · ${label}` : label}>
    {url ? <a href={url} target="_blank" rel="noopener noreferrer">{content}</a> : content}
  </span>
}

function ToolNames({ t, tools, showNotes }: { t: Translate; tools: readonly ToolRow[]; showNotes: boolean }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  return (
    <ul className={showNotes ? "ref-tool-list with-notes" : "ref-tool-list"}>
      {[...tools].sort((a, b) => trendRank(a) - trendRank(b)).map((tool) => (
        <li key={tool.name}>
          <MarkedName t={t} name={tool.name} trend={trendOf(tool)} url={tool.url} description={say(tool.note)} />
          {showNotes && <span className="ref-description">{say(tool.note)}</span>}
        </li>
      ))}
    </ul>
  )
}

function ToolStage({ t, id, group, number, searching }: { t: Translate; id: string; group: ToolGroup; number?: number; searching: boolean }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const [expanded, setExpanded] = useState(false)
  const showNotes = expanded || searching
  const sortedTools = (tools: readonly ToolRow[]) => [...tools].sort((a, b) => trendRank(a) - trendRank(b))
  return (
    <li id={id} className="ref-stage">
      <div className="ref-stage-head">
        <h3>{number !== undefined && <span className="ref-stage-number">{number}</span>}{say(group.label)} <span className="ref-count">{groupTools(group).length}</span></h3>
        {!group.detailed && !searching && <button type="button" className="ref-detail-toggle" aria-expanded={expanded} aria-controls={`${id}-rows`} onClick={() => setExpanded(!expanded)}>{expanded ? t("ref_hide_details") : t("ref_show_details")}</button>}
      </div>
      {group.note ? <p className="ref-stage-note">{say(group.note)}</p> : null}
      <div id={`${id}-rows`}>
        {group.detailed ? (
          <ToolDetailsTable t={t} id={id} nameHeader={t("tool_name")}
            groups={"parts" in group ? group.parts.map((part) => ({
              id: part.id,
              label: part.note ? `${say(part.label)} · ${say(part.note)}` : say(part.label),
              tools: sortedTools(part.tools),
            })) : [{ id: "details", tools: sortedTools(group.tools) }]}
            markTool={trendOf} titleTool={(row) => t(TREND_LABEL[trendOf(row)])} />
        ) : "parts" in group ? (
          <dl className="ref-parts">
            {group.parts.map((part) => (
              <div key={part.id} className="ref-part">
                <dt>{say(part.label)}{part.note ? <span className="ref-part-note">{say(part.note)}</span> : null}</dt>
                <dd><ToolNames t={t} tools={part.tools} showNotes={showNotes} /></dd>
              </div>
            ))}
          </dl>
        ) : <ToolNames t={t} tools={group.tools} showNotes={showNotes} />}
      </div>
    </li>
  )
}

function ToolList({ t, id, title, note, groups, positions, searching }: { t: Translate; id: string; title: string; note?: string; groups: readonly ToolGroup[]; positions?: string[]; searching: boolean }) {
  const titleId = `${id}-title`
  return (
    <section className="arena guidance ref-section" aria-labelledby={titleId}>
      <div className="arena-head">
        <div>
          <h2 id={titleId}>{title}</h2>
          {note ? <p className="arena-note">{note}</p> : null}
        </div>
      </div>
      <ol className="ref-pipeline">
        {groups.map((group) => (
          <ToolStage key={group.id} t={t} id={`${id}-${group.id}`} group={group} number={positions ? positions.indexOf(group.id) + 1 : undefined} searching={searching} />
        ))}
      </ol>
    </section>
  )
}
