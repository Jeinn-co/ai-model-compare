import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react"
import type { Text } from "./guidance-data"
import type { Translate } from "./language"
import type { Entry, Result, SearchView } from "./search-index"

type Index = typeof import("./search-index")
const PER_PAGE = 5
// Where the docked box sits below the top of the window; the same distance as .search-slot in views.css.
const DOCK_TOP = 25
const NOTHING: Result = { pages: [], named: 0, total: 0 }

// One search box over every page. The index is loaded when the reader first goes to the box.
export default function GlobalSearch({ t, pageName, pageUrl, onPick }: {
  t: Translate; pageName: (view: SearchView) => string; pageUrl: (view: SearchView) => string; onPick: (entry: Entry) => void
}) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState<SearchView | null>(null)
  const [index, setIndex] = useState<Index | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const inputId = useId()
  // Docked: the reader has scrolled past the box's own place, so it moves to the right end of the menu that stays on screen.
  const top = useRef<HTMLDivElement>(null)
  const [docked, setDocked] = useState(false)
  useEffect(() => {
    if (!top.current) return
    const observer = new IntersectionObserver(([entry]) => setDocked(!entry.isIntersecting && entry.boundingClientRect.top < DOCK_TOP),
      { rootMargin: `-${DOCK_TOP}px 0px 0px 0px` })
    observer.observe(top.current)
    return () => observer.disconnect()
  }, [])
  const { pages, named, total } = useMemo(() => index?.search(query) ?? NOTHING, [index, query])
  const showing = open && index !== null && query.trim() !== ""

  const load = () => { if (!index) void import("./search-index").then(setIndex) }

  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false) }
    window.addEventListener("pointerdown", close)
    return () => window.removeEventListener("pointerdown", close)
  }, [open])

  const pick = (entry: Entry) => { setOpen(false); onPick(entry) }
  const follow = (event: MouseEvent<HTMLAnchorElement>, entry: Entry) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    pick(entry)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Enter and the arrows belong to the input method while it is composing Chinese.
    if (event.nativeEvent.isComposing || !showing) return
    if (event.key === "Escape") {
      event.preventDefault()
      setOpen(false)
      input.current?.focus()
    } else if (event.key === "Enter" && event.target === input.current && total > 0) {
      event.preventDefault()
      pick(pages[0].hits[0])
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const stops = [input.current, ...(box.current?.querySelectorAll<HTMLElement>(".search-results a, .search-results button") ?? [])]
      const next = stops[stops.indexOf(document.activeElement as HTMLInputElement) + (event.key === "ArrowDown" ? 1 : -1)]
      event.preventDefault()
      next?.focus()
    }
  }

  return (
    <>
      <div ref={top} />
      <div className={docked ? "search-slot docked" : "search-slot"}>
        <div ref={box} className="search" role="search" onKeyDown={onKeyDown}
          onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
          <div className="search-field">
            <label htmlFor={inputId} className="search-label">{t("search_label")}</label>
            <svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" /></svg>
            <input ref={input} id={inputId} type="search" autoComplete="off" value={query} placeholder={t("search_placeholder")}
              onFocus={() => { load(); setOpen(true) }}
              onChange={(event) => { load(); setQuery(event.target.value); setExpanded(null); setOpen(true) }} />
          </div>
          {showing && (
            <div className="search-results">
              <p role="status" className={named ? "search-yes" : undefined}>
                <strong>{named ? t("search_included", { query: query.trim() }) : total ? t("search_mentioned", { query: query.trim() }) : t("search_none", { query: query.trim() })}</strong>
                {named > 0 && <span>{t("search_named", { count: named })}</span>}
                {total > named && <span>{t("search_mentions", { count: total - named })}</span>}
              </p>
              {pages.map(({ view, hits }) => (
                <section key={view} aria-label={pageName(view)}>
                  <h2>{pageName(view)} <span>{hits.length}</span></h2>
                  <ul>
                    {(expanded === view ? hits : hits.slice(0, PER_PAGE)).map((entry, i) => (
                      <li key={`${entry.anchor} ${entry.name[0]} ${i}`}>
                        <a href={pageUrl(view)} onClick={(event) => follow(event, entry)}>
                          <strong>{say(entry.name)}</strong>
                          <span className="search-path">{say(entry.path)}</span>
                          {entry.note && <span className="search-note">{say(entry.note)}</span>}
                        </a>
                      </li>
                    ))}
                  </ul>
                  {hits.length > PER_PAGE && expanded !== view && (
                    <button type="button" onClick={() => setExpanded(view)}>{t("search_show_all", { count: hits.length })}</button>
                  )}
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
