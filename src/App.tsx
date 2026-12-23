import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from "react"
import {
  APP_VERSION,
  EXTENDED_PROVIDERS,
  REPO_URL,
  SOURCES,
  SOURCE_AXES,
  Y_AXES,
  defaultTicked,
  findProviderById,
  formatCost,
  formatLatency,
  formatSteps,
  formatTokens,
  formatScore,
  formatSpeed,
  formatVerbosity,
  modelLine,
  previousGenerations,
  sourceMeta,
  yValue,
  type ProviderId,
  type Row,
  type SourceId,
  type StoredProviderId,
  type YAxis,
} from "./bench"
import { createTranslator, initialLanguage, LANGUAGE_KEY, type Language } from "./language"
import { applyTheme, initialTheme, THEME_KEY, type Theme } from "./theme"
import Arena from "./Arena"
import Guidance, { EcosystemSections } from "./Guidance"
import { comparisonRetirement } from "./model-retirements"
import Chart from "./Chart"
import Legend from "./Legend"
import GlobalSearch from "./GlobalSearch"
import { locate } from "./locate"
import type { RefPageId } from "./reference-data"
import type { Entry } from "./search-index"
import "./views.css"

const Timeline = lazy(() => import("./Timeline"))
const ReferencePage = lazy(() => import("./Reference"))

type View = "compare" | "timeline" | RefPageId

// The first menu level: each group holds the pages of the second level, and opens on the first one.
const VIEW_GROUPS: readonly { id: "models" | "ai" | "engineering" | "management"; views: readonly [View, ...View[]] }[] = [
  { id: "models", views: ["compare", "timeline"] },
  { id: "ai", views: ["agents", "essentials"] },
  { id: "engineering", views: ["architecture", "engineering", "devops", "security"] },
  { id: "management", views: ["management", "more"] },
]
const VIEWS: readonly View[] = VIEW_GROUPS.flatMap((group) => group.views)
const REF_VIEWS: readonly RefPageId[] = ["agents", "essentials", "devops", "security", "architecture", "engineering", "management", "more"]
const VIEW_TAB = { compare: "performance_and_cost", timeline: "release_trends", agents: "view_agents", essentials: "view_essentials", devops: "view_devops", security: "view_security", architecture: "view_architecture", engineering: "view_engineering", management: "view_management", more: "view_more" } as const
const VIEW_INTRO = { agents: "view_agents_intro", essentials: "view_essentials_intro", devops: "view_devops_intro", security: "view_security_intro", architecture: "view_architecture_intro", engineering: "view_engineering_intro", management: "view_management_intro", more: "view_more_intro" } as const
const VIEW_TITLE: Record<View, string> = {
  compare: "AI Model Compare — Score vs. Cost",
  timeline: "AI Model Compare — Release trends",
  agents: "AI Model Compare — AI Agents",
  essentials: "AI Model Compare — Knowledge in the AI era",
  devops: "AI Model Compare — DevOps / SRE",
  security: "AI Model Compare — Security",
  architecture: "AI Model Compare — System architecture",
  engineering: "AI Model Compare — Software engineering",
  management: "AI Model Compare — Project management",
  more: "AI Model Compare — More concepts",
}

function initialView(): View {
  const view = new URLSearchParams(window.location.search).get("view")
  return VIEWS.includes(view as View) ? (view as View) : "compare"
}

function formatFetchedAt(value: string) {
  const at = new Date(value)
  if (Number.isNaN(at.getTime())) return value
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} ${pad(at.getHours())}:${pad(at.getMinutes())}`
}

type Loaded = { rows: Row[]; fetchedAt: string | null; version: string | null }

const NO_ROWS: Row[] = []

function initialSource(): SourceId {
  const source = new URLSearchParams(window.location.search).get("source")
  return source && source in SOURCES ? (source as SourceId) : "aacoding"
}

function initialYAxis(): YAxis {
  const y = new URLSearchParams(window.location.search).get("y")
  return SOURCE_AXES[initialSource()].includes(y as YAxis) ? (y as YAxis) : "score"
}

// Chip switches and menu ticks are remembered in this browser only. One set of ticks is
// shared by every source, so switching source keeps the same models checked; `seen` marks
// the models already given a default, so a model that shows up later starts unticked.
// Storage can be missing or blocked (private window, preview), so every access is guarded.
const STORAGE_KEY = "ai-model-compare:visibility:v5"
const PREVIOUS_KEY = "ai-model-compare:visibility:v4"
// v3/v2 kept earlier visibility shapes; extended families always start hidden on upgrade.
const LEGACY_KEY = "ai-model-compare:visibility:v3"

type Ticks = { hidden: ReadonlySet<string>; seen: ReadonlySet<string> }

function loadVisibility(): { providers: ProviderId[]; ticks: Ticks } {
  const empty: Ticks = { hidden: new Set(), seen: new Set() }
  try {
    const current = window.localStorage.getItem(STORAGE_KEY)
    const previous = current ?? window.localStorage.getItem(PREVIOUS_KEY)
    const data = JSON.parse(previous ?? window.localStorage.getItem(LEGACY_KEY) ?? "{}")
    const ticks = Array.isArray(data?.hidden) && Array.isArray(data?.seen)
      ? { hidden: new Set<string>(data.hidden), seen: new Set<string>(data.seen) }
      : empty
    const stored: StoredProviderId[] = Array.isArray(data.providers) ? data.providers : []
    const providers = stored
      .filter((id) => id !== "cursor")
      .map((id) => findProviderById(id)?.id)
      .filter((id): id is ProviderId => id !== undefined)
    // On a fresh browser or upgrade from v4/v3, start with extended families hidden.
    if (!current) {
      return {
        providers: [...new Set([...providers, ...EXTENDED_PROVIDERS])],
        ticks,
      }
    }
    return { providers, ticks }
  } catch {
    return { providers: [...EXTENDED_PROVIDERS], ticks: empty }
  }
}

function saveVisibility(providers: ReadonlySet<ProviderId>, ticks: Ticks) {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ providers: [...providers], hidden: [...ticks.hidden], seen: [...ticks.seen] }),
    )
  } catch {
    // Not remembered this time; the page still works.
  }
}

export default function App() {
  const [view, setView] = useState<View>(initialView)
  const [visitedViews, setVisitedViews] = useState<ReadonlySet<View>>(() => new Set([initialView()]))
  const compareStarted = visitedViews.has("compare")
  const [language, setLanguage] = useState<Language>(initialLanguage)
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const t = useMemo(() => createTranslator(language), [language])
  useEffect(() => {
    document.documentElement.lang = language === "zh" ? "zh-Hant" : "en"
    document.title = language === "zh" ? `AI Model Compare — ${t(VIEW_TAB[view])}` : VIEW_TITLE[view]
    try { localStorage.setItem(LANGUAGE_KEY, language) } catch { /* Storage is optional. */ }
  }, [language, view, t])
  useEffect(() => {
    applyTheme(theme)
    try { localStorage.setItem(THEME_KEY, theme) } catch { /* Storage is optional. */ }
  }, [theme])
  useEffect(() => {
    const onPointer = () => document.documentElement.classList.add("mouse")
    const onKey = () => document.documentElement.classList.remove("mouse")
    window.addEventListener("pointerdown", onPointer, true)
    window.addEventListener("keydown", onKey, true)
    return () => {
      window.removeEventListener("pointerdown", onPointer, true)
      window.removeEventListener("keydown", onKey, true)
    }
  }, [])
  const [source, setSource] = useState<SourceId>(initialSource)
  const [yAxis, setYAxis] = useState<YAxis>(initialYAxis)
  const [hidden, setHidden] = useState<ReadonlySet<ProviderId>>(() => new Set(loadVisibility().providers))
  const [ticks, setTicks] = useState<Ticks>(() => loadVisibility().ticks)
  const hiddenModels = ticks.hidden

  useEffect(() => saveVisibility(hidden, ticks), [hidden, ticks])
  // Every source is fetched up front and kept, so switching shows the other one at once
  // instead of dropping the chart for a loading line.
  const [loaded, setLoaded] = useState<Partial<Record<SourceId, Loaded>>>({})
  const [errors, setErrors] = useState<Partial<Record<SourceId, string>>>({})
  const rows = loaded[source]?.rows ?? NO_ROWS
  const fetchedAt = loaded[source]?.fetchedAt ?? null
  const version = loaded[source]?.version ?? null
  const error = loaded[source] ? null : (errors[source] ?? null)
  const [hover, setHover] = useState<string | null>(null)
  const [pinned, setPinned] = useState<string | null>(null)

  useEffect(() => {
    const sync = () => {
      const next = initialView()
      setView(next)
      setVisitedViews((prev) => prev.has(next) ? prev : new Set([...prev, next]))
      setSource(initialSource())
      setYAxis(initialYAxis())
    }
    window.addEventListener("popstate", sync)
    return () => window.removeEventListener("popstate", sync)
  }, [])

  const viewUrl = (next: View) => {
    const url = new URL(window.location.href)
    if (next === "compare") url.searchParams.delete("view")
    else url.searchParams.set("view", next)
    return `${url.pathname}${url.search}${url.hash}`
  }

  // The search result the reader opened last; a new object each time, so the same one can be opened again.
  const [target, setTarget] = useState<{ view: View; anchor: string; name: string } | null>(null)
  useEffect(() => target ? locate(target.anchor, target.name) : undefined, [target])
  const openEntry = (entry: Entry) => {
    pickView(entry.view)
    setTarget({ view: entry.view, anchor: entry.anchor, name: entry.name[language === "zh" ? 1 : 0] })
  }

  const pickView = (next: View) => {
    if (next === view) return
    window.history.pushState(null, "", viewUrl(next))
    setView(next)
    setVisitedViews((prev) => prev.has(next) ? prev : new Set([...prev, next]))
  }

  // The menu stays on screen while reading, so a page opened from it starts right under the menu
  // instead of at the depth the last page was scrolled to.
  const menuTop = useRef<HTMLDivElement>(null)
  const menuUsed = useRef(false)
  useLayoutEffect(() => {
    if (!menuUsed.current) return
    menuUsed.current = false
    if (menuTop.current && menuTop.current.getBoundingClientRect().top < 0) menuTop.current.scrollIntoView({ block: "start", behavior: "instant" })
  }, [view])

  useEffect(() => {
    if (!pinned) return
    const clear = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPinned(null)
    }
    window.addEventListener("keydown", clear)
    return () => window.removeEventListener("keydown", clear)
  }, [pinned])

  useEffect(() => {
    if (!compareStarted) return
    const controller = new AbortController()
    for (const id of Object.keys(SOURCES) as SourceId[]) {
      // The dev server answers live; the published site reads the snapshot the GitHub Pages
      // workflow writes every 8 hours.
      const url = import.meta.env.DEV ? `/api/bench?source=${id}` : `${import.meta.env.BASE_URL}data/${id}.json`
      fetch(url, { signal: controller.signal })
        .then(async (response) => {
          const body = (await response.json()) as {
            rows?: (Omit<Row, "provider"> & { provider: StoredProviderId })[]
            changed?: boolean
            error?: string
            fetchedAt?: string
            version?: string | null
          }
          if (!response.ok || !body.rows?.length) throw new Error(body.error ?? String(response.status))
          const rows = body.rows
            .filter((row) => !comparisonRetirement(row.model))
            .flatMap((row): Row[] => {
              const provider = findProviderById(row.provider)
              return provider ? [{ ...row, provider: provider.id }] : []
            })
          const next = { rows, fetchedAt: body.fetchedAt ?? null, version: body.version ?? null }
          setLoaded((current) => ({ ...current, [id]: body.changed === false && current[id] ? current[id] : next }))
          setErrors((current) => ({ ...current, [id]: undefined }))
        })
        .catch((reason: unknown) => {
          if (controller.signal.aborted) return
          setErrors((current) => ({ ...current, [id]: reason instanceof Error ? reason.message : "Failed to load" }))
        })
    }
    return () => controller.abort()
  }, [compareStarted])

  // A model no source has shown before gets its default tick once. A new default
  // (Opus 5.6 arriving) is ticked and the older versions of its line are unticked.
  useEffect(() => {
    if (rows.length === 0) return
    setTicks((current) => {
      const models = [...new Set(rows.map((row) => row.model))]
      const unseen = models.filter((model) => !current.seen.has(model))
      if (unseen.length === 0) return current
      const ticked = defaultTicked(rows)
      const newLines = new Set(unseen.filter((model) => ticked.has(model)).map((model) => modelLine(model).line))
      const replaced = models.filter(
        (model) => current.seen.has(model) && !ticked.has(model) && newLines.has(modelLine(model).line),
      )
      return {
        hidden: new Set([...current.hidden, ...replaced, ...unseen.filter((model) => !ticked.has(model))]),
        seen: new Set([...current.seen, ...unseen]),
      }
    })
  }, [rows])

  const writeUrl = (nextSource: SourceId, nextY: YAxis) => {
    const url = new URL(window.location.href)
    if (nextSource === "aacoding") url.searchParams.delete("source")
    else url.searchParams.set("source", nextSource)
    if (nextY !== "score") url.searchParams.set("y", nextY)
    else url.searchParams.delete("y")
    window.history.replaceState(null, "", url)
  }

  const pickSource = (next: SourceId) => {
    if (next === source) return
    const nextY = SOURCE_AXES[next].includes(yAxis) ? yAxis : "score"
    writeUrl(next, nextY)
    setPinned(null)
    setHover(null)
    setSource(next)
    setYAxis(nextY)
  }

  const pickYAxis = (next: YAxis) => {
    if (next === yAxis) return
    writeUrl(source, next)
    setPinned(null)
    setHover(null)
    setYAxis(next)
  }
  const meta = sourceMeta(source, version)

  const visible = useMemo(
    () => rows.filter((row) => !hidden.has(row.provider) && !hiddenModels.has(row.model)),
    [rows, hidden, hiddenModels],
  )
  const plotted = useMemo(
    () => visible.filter((row) => yValue(row, yAxis) != null),
    [visible, yAxis],
  )
  const active = pinned ?? hover
  const focus = plotted.find((row) => row.label === active) ?? null
  // Grey marks GPT versions behind the newest of their line in this source, even when the newer is unticked.
  const previous = useMemo(() => previousGenerations([...new Set(rows.map((row) => row.model))]), [rows])

  // The chip only switches the whole CLI on or off; the ticks in its menu are kept.
  const toggle = (id: ProviderId) => {
    setHidden((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    setPinned(null)
  }

  const setModels = (models: readonly string[], show: boolean) => {
    setTicks((current) => {
      const next = new Set(current.hidden)
      for (const model of models) {
        if (show) next.delete(model)
        else next.add(model)
      }
      return { ...current, hidden: next }
    })
    if (show) {
      const providers = new Set(rows.filter((row) => models.includes(row.model)).map((row) => row.provider))
      setHidden((current) => new Set([...current].filter((id) => !providers.has(id))))
    }
    setPinned(null)
  }

  const viewGroup = VIEW_GROUPS.find((group) => group.views.includes(view)) ?? VIEW_GROUPS[0]
  const openView = (event: MouseEvent<HTMLAnchorElement>, next: View) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (next === view) return
    menuUsed.current = true
    pickView(next)
  }

  const scoreLabel = source === "aa" ? t("intelligence") : t("score")

  return (
    <main className={view === "compare" || view === "timeline" ? "sheet" : "sheet reference-view"}>
      <header className="head">
        <p className="eyebrow">{view === "compare" ? meta.eyebrow : t(VIEW_TAB[view])}</p>
        <div className="title-row">
          <h1>AI Model Compare <span className="version">v{APP_VERSION}</span></h1>
          <div className="toolbar">
            <button
              type="button"
              className="theme-toggle"
              role="switch"
              aria-checked={theme === "dark"}
              aria-label={t("theme_dark_aria")}
              onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")}
            >
              <svg viewBox="0 0 36 36" aria-hidden="true">
                <g className="theme-sun" transform="translate(6 6)">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19" />
                </g>
                <path className="theme-moon" transform="translate(6 6)" d="M20 15a8 8 0 0 1-11-11 8 8 0 1 0 11 11Z" />
              </svg>
            </button>
            <button
              type="button"
              className="language"
              aria-label={t("language_aria")}
              onClick={() => setLanguage(language === "zh" ? "en" : "zh")}
            >
              <svg className="toolbar-icon" viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="8" cy="8" r="6.25" />
                <path d="M1.75 8h12.5M8 1.75c1.8 1.9 2.6 3.9 2.6 6.25S9.8 12.35 8 14.25C6.2 12.35 5.4 10.35 5.4 8S6.2 3.65 8 1.75" />
              </svg>
              <span>{t("language_target")}</span>
            </button>
          </div>
        </div>
        <p className="deck">
          {view === "compare" ? t("each_point_is_a_model_score_vs_cost_per_task")
            : view === "timeline" ? t("release_trends_intro") : t(VIEW_INTRO[view])}
        </p>
      </header>

      <GlobalSearch t={t} pageName={(item) => t(VIEW_TAB[item])} pageUrl={viewUrl} onPick={openEntry} />

      <div ref={menuTop} />
      <nav className="view-menu" aria-label={t("comparison_views")}>
        <div className="view-tabs">
          {VIEW_GROUPS.map((group) => (
            <a key={group.id} href={viewUrl(group.views[0])} className={group === viewGroup ? "view-tab on" : "view-tab"}
              aria-current={group === viewGroup ? "true" : undefined}
              onClick={(event) => openView(event, group === viewGroup ? view : group.views[0])}>
              {t(`view_group_${group.id}`)}
            </a>
          ))}
        </div>
        <div className="view-pages">
          {viewGroup.views.map((item) => (
            <a key={item} href={viewUrl(item)} className={view === item ? "view-page on" : "view-page"}
              aria-current={view === item ? "page" : undefined}
              onClick={(event) => openView(event, item)}>
              {t(VIEW_TAB[item])}
            </a>
          ))}
        </div>
      </nav>

      {visitedViews.has("timeline") ? (
        <div hidden={view !== "timeline"}>
          <Suspense fallback={null}>
            <Timeline language={language} active={view === "timeline"} />
          </Suspense>
        </div>
      ) : null}

      {REF_VIEWS.map((id) => visitedViews.has(id) ? (
        <div key={id} hidden={view !== id}>
          <Suspense fallback={null}>
            <ReferencePage t={t} pageId={id} target={target?.view === id ? target : null} />
          </Suspense>
        </div>
      ) : null)}

      {compareStarted ? <div hidden={view !== "compare"}>

      <div className="controls">
        <div className="control">
          <span className="control-label" id="source-label">
            {t("source")}
          </span>
          <div className="segmented" role="group" aria-labelledby="source-label">
            {(Object.keys(SOURCES) as SourceId[]).map((id) => (
              <button
                key={id}
                type="button"
                className={id === source ? "segment on" : "segment"}
                aria-pressed={id === source}
                onClick={() => pickSource(id)}
              >
                {SOURCES[id].name}
              </button>
            ))}
          </div>
          <span className="control-note">{t(`source_note_${source}`)}</span>
        </div>

        <div className="control">
            <span className="control-label" id="axis-label">
              {t("y_axis")}
            </span>
            <div className="segmented" role="group" aria-labelledby="axis-label">
              {Y_AXES.filter((axis) => SOURCE_AXES[source].includes(axis)).map((axis) => (
                <button
                  key={axis}
                  type="button"
                  className={axis === yAxis ? "segment on" : "segment"}
                  aria-pressed={axis === yAxis}
                  onClick={() => pickYAxis(axis)}
                >
                  {axis === "score" ? scoreLabel : t(`axis_${axis}`)}
                </button>
              ))}
            </div>
            <span className="control-note">{t(yAxis === "score" ? `axis_note_score_${source}` : `axis_note_${yAxis}`)}</span>
          </div>

        <div className="control control-wide">
          <div className="control-header">
            <span className="control-label">{t("models")}</span>
            {source === "cursorbench" && rows.length > 0 && !rows.some((row) => row.provider === "codex") ? (
              <span className="control-note">{t("no_codex_cursorbench_has_not_scored_a_current_gpt_model")}</span>
            ) : null}
          </div>
          <Legend
            t={t}
            rows={rows}
            previous={previous}
            hiddenProviders={hidden}
            hiddenModels={hiddenModels}
            onToggleProvider={toggle}
            onSetModels={setModels}
          />
        </div>
      </div>

      {error ? (
        <div className="chart chart-empty">{t("couldn_t_load")} {meta.name} ({error}).</div>
      ) : rows.length === 0 ? (
        <div className="chart chart-empty">{t("loading")} {meta.name}…</div>
      ) : (
        <div className="chart-scroll">
          <Chart
            t={t}
            source={source}
            rows={visible}
            previous={previous}
            unit={meta.unit}
            scoreName={meta.scoreName}
            scoreLabel={scoreLabel}
            yAxis={yAxis}
            active={active}
            onHover={setHover}
            onPick={(label) => setPinned((current) => (current === label ? null : label))}
          />
        </div>
      )}

      <ul className="chart-key" aria-label={t("point_symbols")}>
        <li>
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="7" fill="currentColor" stroke="var(--paper)" strokeWidth="2.5" />
          </svg>
          {t("large_filled_dot_my_regular_choice")}
        </li>
        <li>
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="5.5" fill="var(--paper)" stroke="currentColor" strokeWidth="2.5" />
          </svg>
          {t("hollow_circle_api_default")}
        </li>
        <li>
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="12" cy="12" r="3.5" fill="currentColor" />
          </svg>
          {t("large_filled_dot_ring_regular_and_default")}
        </li>
      </ul>

      <p className="arena-note">{t("my_regular_choice_note")}</p>

      <p className="readout">
        {focus ? (
          <>
            <strong>{focus.label}</strong>
            <span>
              {scoreLabel} {formatScore(focus.score, meta.unit)}
            </span>
            <span>{t("cost")} {formatCost(focus.cost)}</span>
            {focus.tbench41 ? <span>{t("axis_tbench41")} {formatScore(focus.tbench41, "%")}</span> : null}
            {focus.frontierCode ? <span>{t("axis_frontierCode")} {formatScore(focus.frontierCode, "%")}</span> : null}
            {formatSpeed(focus.speed) ? <span>{t("speed")} {formatSpeed(focus.speed)}</span> : null}
            {formatVerbosity(focus.verbosity) ? <span>{t("verbosity")} {formatVerbosity(focus.verbosity)}</span> : null}
            {formatLatency(focus.latency) ? <span>{t("latency")} {formatLatency(focus.latency)}</span> : null}
            {formatTokens(focus.tokens) ? <span>{t("tokens")} {formatTokens(focus.tokens)}</span> : null}
            {formatSteps(focus.steps) ? <span>{t("steps")} {formatSteps(focus.steps)}</span> : null}
            {focus.ci ? <span>±{focus.ci.toFixed(1)} {t("pts_95")}</span> : null}
            {focus.agent ? <span>{t("agent")} {focus.agent}</span> : null}
          </>
        ) : source === "aa" ? (
          t("hover_over_a_point_to_see_intelligence_cost_speed_verbosity")
        ) : source === "aacoding" ? (
          t("hover_over_a_point_to_see_coding_cost_speed_verbosity")
        ) : source === "tbench" ? (
          t("hover_over_a_point_to_see_score_cost_and_tokens")
        ) : (
          t("hover_over_a_point_to_see_score_cost_tokens_and")
        )}
      </p>

      <Guidance t={t} aaRows={loaded.aacoding?.rows ?? NO_ROWS} />

      <Arena t={t} />

      <EcosystemSections t={t} />

      <footer className="foot">
        <span>
          {t("data")}: <a href={meta.url}>{meta.name}</a>
        </span>
        {fetchedAt ? <span>{t("updated")} {formatFetchedAt(fetchedAt)}</span> : null}
        <a href={REPO_URL}>{REPO_URL.replace(/^https:\/\//, "")}</a>
      </footer>
      </div> : null}

      <ScrollToTopButton label={t("scroll_to_top")} />
    </main>
  )
}

function ScrollToTopButton({ label }: { label: string }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 320)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  if (!visible) return null

  return (
    <button
      type="button"
      className="scroll-top"
      aria-label={label}
      title={label}
      onClick={() => {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        window.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" })
        const main = document.querySelector("main")
        if (main instanceof HTMLElement) {
          main.tabIndex = -1
          main.focus({ preventScroll: true })
        }
      }}
    >
      <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10 15V5" />
        <path d="M5 10l5-5 5 5" />
      </svg>
    </button>
  )
}
