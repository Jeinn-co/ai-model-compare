import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import TimelineChart from "./TimelineChart"
import { timelineColor } from "./timeline-chart-utils"
import { PROVIDERS, modelLine, modelLineRank } from "./bench"
import { AGENT_MARKS } from "./logos"
import { modelRetirement } from "./model-retirements"
import type { Language } from "./language"
import type { TimelineData, TimelineMetric, TimelineRow } from "./timeline-data"
import "./timeline-page.css"

const STORAGE_KEY = "ai-model-compare:timeline:v5"
// Carry metric and range over from v4; v5 tracks seen models dynamically like the main page.
const LEGACY_KEYS = ["ai-model-compare:timeline:v4", "ai-model-compare:timeline:v3", "ai-model-compare:timeline:v2"]
const SPAN = 26 // weeks: about the last six months
type Range = [number, number] // whole weeks on the slider, SPAN = today
const DEFAULT_RANGE: Range = [SPAN - 9, SPAN] // about the last two months
type Filters = { metric: TimelineMetric; range: Range; hidden: string[]; hiddenModels: string[]; seenModels: string[] }
const MAJOR_PROVIDERS = PROVIDERS.filter((provider) => !provider.extended)

// Every slider position is a whole number of weeks before today.
const dayAt = (step: number) => {
  const now = new Date()
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() - (SPAN - step) * 7)).toISOString().slice(0, 10)
}
// Thumb centres travel over (track − 16px thumb), so the fill uses the same span to sit under them.
const thumbAt = (step: number) => `calc(8px + ${step / SPAN} * (100% - 16px))`
const fillAt = (from: number, to: number) => ({ left: thumbAt(from), right: thumbAt(SPAN - to) })
const validRange =(value: unknown): value is Range => Array.isArray(value) && value.length === 2
  && value.every((step) => Number.isInteger(step) && step >= 0 && step <= SPAN) && value[0] < value[1]

const strings = (value: unknown) => Array.isArray(value) ? value.filter((item: unknown) => typeof item === "string") : []

// Series run strongest to weakest: known ones in the shared tier order, others by best ECI.
// Within a series the newest release comes first, so an unscored new model leads its line.
function groupsOf(rows: TimelineRow[]) {
  const bestEci = (items: TimelineRow[]) => Math.max(...items.map((row) => row.eci ?? -Infinity))
  const groups = new Map<string, TimelineRow[]>()
  for (const row of [...rows].sort((a, b) => b.releasedAt.localeCompare(a.releasedAt)
    || modelLine(b.name).version - modelLine(a.name).version || a.name.localeCompare(b.name))) {
    const line = modelLine(row.name.replace(/\s*\(.*\)$/, "")).line
      .replace(/\bmini\b/gi, "Mini").replace(/\bnano\b/gi, "Nano")
    groups.set(line, [...(groups.get(line) ?? []), row])
  }
  return [...groups].map(([line, items]) => ({
    line, title: items[0].name.startsWith("GPT-") && !line.startsWith("GPT") ? `GPT ${line}` : line, items,
  })).sort((a, b) => modelLineRank(a.line.replace(/^Claude /, "")) - modelLineRank(b.line.replace(/^Claude /, ""))
    || bestEci(b.items) - bestEci(a.items) || a.title.localeCompare(b.title))
}

function defaultTickedTimeline(rows: readonly TimelineRow[]) {
  const lineOf = (name: string) => modelLine(name.replace(/\s*\(.*\)$/, "")).line.replace(/^Claude /, "")
  const ticked = new Set<string>()
  for (const provider of MAJOR_PROVIDERS) {
    const models = rows.filter((row) => row.provider === provider.creator)
    if (!models.length) continue
    const [latest] = [...models].sort((a, b) => b.releasedAt.localeCompare(a.releasedAt)
      || modelLineRank(lineOf(a.name)) - modelLineRank(lineOf(b.name))
      || modelLine(b.name).version - modelLine(a.name).version
      || a.name.localeCompare(b.name))
    if (latest) ticked.add(latest.id)
  }
  return ticked
}

function initialFilters(): Filters {
  let filters: Filters = { metric: "score", range: DEFAULT_RANGE, hidden: [], hiddenModels: [], seenModels: [] }
  try {
    const current = localStorage.getItem(STORAGE_KEY)
    const legacy = LEGACY_KEYS.map((key) => localStorage.getItem(key)).find((value) => value !== null)
    const saved = JSON.parse(current ?? legacy ?? "{}")
    filters = {
      metric: saved.metric === "cost" ? "cost" : "score",
      range: validRange(saved.range) ? saved.range : DEFAULT_RANGE,
      hidden: current ? strings(saved.hidden) : [],
      hiddenModels: current ? strings(saved.hiddenModels) : [],
      seenModels: current ? strings(saved.seenModels) : [],
    }
  } catch { /* Browser storage is optional. */ }
  const params = new URLSearchParams(window.location.search)
  const metric = params.get("metric")
  if (params.get("view") === "timeline" && (metric === "score" || metric === "cost")) filters.metric = metric
  return filters
}

function hasMetric(row: TimelineRow, metric: TimelineMetric) {
  return metric === "score"
    ? row.eci != null && Number.isFinite(row.eci)
    : row.inputPrice != null && row.outputPrice != null && Number.isFinite(row.inputPrice)
      && Number.isFinite(row.outputPrice) && row.inputPrice >= 0 && row.outputPrice >= 0
}

function validReleasedAt(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
}

function validData(value: unknown): value is TimelineData {
  if (!value || typeof value !== "object" || !("rows" in value) || !Array.isArray(value.rows)) return false
  const nullableNumber = (number: unknown) => number === null || typeof number === "number" && Number.isFinite(number)
  return "fetchedAt" in value && typeof value.fetchedAt === "string"
    && "scoreSource" in value && typeof value.scoreSource === "string"
    && "priceSource" in value && typeof value.priceSource === "string"
    && value.rows.every((row: TimelineRow) => row && typeof row.id === "string" && typeof row.name === "string"
      && typeof row.provider === "string" && validReleasedAt(row.releasedAt)
      && [row.eci, row.eciLow, row.eciHigh, row.inputPrice, row.outputPrice].every(nullableNumber))
}

const COPY = {
  zh: {
    axis: "左側縱軸", score: "分數 · ECI", cost: "API 單價", period: "發布期間（近 6 個月）",
    from: "起始月份", to: "結束月份", providers: "模型",
    loading: "正在載入模型發布日期、ECI 與 API 單價…", failed: "無法載入發布趨勢資料",
    notes: "圖表說明",
    scoreNote: "橫軸是發布日期，縱軸是 ECI 綜合能力，越高越強。",
    costNote: "縱軸是 API 單價（美元／百萬 tokens）：每條直線上端 Output、下端 Input，中間刻痕是兩者平均。",
    rules: "未勾選或已下架的模型以淡色顯示。下架模型勾選後也維持淡色。",
    scope: "圖表和廠商下拉選單顯示同一個發布區間。拖曳滑桿或圖表調整區間，滑到模型上看數值，點一下固定。",
    input: "Input", output: "Output", mean: "平均",
    count: "個模型", plotted: "個可繪製", missing: "個尚未有此項資料", missingTitle: "缺少資料的模型",
    missingScore: "尚未評分", missingCost: "尚無完整 Input／Output 單價", empty: "目前的期間與廠商篩選沒有模型。",
    updated: "資料更新", source: "資料來源", scoreSource: "ECI 分數", priceSource: "API 單價",
    snapshot: "目前使用已儲存的資料快照。", scoreLimit: "ECI 會隨新增評測重新估計，發布日期不是評分日期。",
    priceLimit: "單價是資料更新時的標準價，不是發布當天價格；實際費用另受用量比例、快取與折扣影響。",
    unavailable: "未提供", allModels: "全部模型", chooseModels: "選擇模型：",
    retired: "已下架",
  },
  en: {
    axis: "Y axis", score: "Score · ECI", cost: "API price", period: "Release period (last 6 months)",
    from: "Start month", to: "End month", providers: "Models",
    loading: "Loading model release dates, ECI scores and API prices…", failed: "Could not load release trends",
    notes: "About this chart",
    scoreNote: "X axis: release date. Y axis: general ECI capability; higher is stronger.",
    costNote: "Y axis: API price (USD per million tokens). Each vertical line runs from Input (bottom) to Output (top); the middle tick is their average.",
    rules: "Unticked and retired models appear faded. Retired models stay faded when ticked.",
    scope: "The chart and creator menus show the same release period. Drag the slider or chart to move the period. Hover over a model to see its values or click to pin it.",
    input: "Input", output: "Output", mean: "Mean",
    count: "models", plotted: "plottable", missing: "without this metric", missingTitle: "Models with missing data",
    missingScore: "Not yet scored", missingCost: "Complete Input/Output prices unavailable", empty: "No models match this release period and creator selection.",
    updated: "Data updated", source: "Sources", scoreSource: "ECI scores", priceSource: "API prices",
    snapshot: "Showing the saved data snapshot.", scoreLimit: "ECI is re-estimated as benchmark data grows; a release date is not an evaluation date.",
    priceLimit: "API prices are standard rates at the data update, not historical launch prices; actual costs depend on token mix, caching and discounts.",
    unavailable: "Unavailable", allModels: "All models", chooseModels: "Choose models: ",
    retired: "Retired",
  },
}

export default function Timeline({ language, active = true }: { language: Language; active?: boolean }) {
  const text = COPY[language]
  const [filters, setFilters] = useState<Filters>(initialFilters)
  const [data, setData] = useState<TimelineData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [snapshot, setSnapshot] = useState(false)

  useEffect(() => {
    if (!active || data) return
    const controller = new AbortController()
    const load = async (url: string) => {
      const response = await fetch(url, { signal: controller.signal })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const result: unknown = await response.json()
      if (!validData(result)) throw new Error("Invalid timeline data")
      return result
    }
    const savedUrl = `${import.meta.env.BASE_URL}data/timeline.json`
    void (async () => {
      try {
        let result: TimelineData
        try {
          result = await load(import.meta.env.DEV ? "/api/timeline" : savedUrl)
        } catch (reason) {
          if (!import.meta.env.DEV || controller.signal.aborted) throw reason
          result = await load(savedUrl)
          setSnapshot(true)
        }
        setData(result)
        setError(null)
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason))
      }
    })()
    return () => controller.abort()
  }, [active, data])

  useEffect(() => {
    if (!active) return
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(filters)) } catch { /* Browser storage is optional. */ }
    const url = new URL(window.location.href)
    if (url.searchParams.get("view") === "timeline" && !url.searchParams.has("metric")) {
      url.searchParams.set("metric", filters.metric)
      window.history.replaceState(null, "", url)
    }
  }, [active, filters])

  useEffect(() => {
    const syncMetric = () => {
      const params = new URLSearchParams(window.location.search)
      const metric = params.get("metric")
      if (params.get("view") === "timeline" && (metric === "score" || metric === "cost")) {
        setFilters((current) => ({ ...current, metric }))
      }
    }
    window.addEventListener("popstate", syncMetric)
    return () => window.removeEventListener("popstate", syncMetric)
  }, [])

  const pickMetric = (metric: TimelineMetric) => {
    setFilters((current) => ({ ...current, metric }))
    if (!active) return
    const url = new URL(window.location.href)
    url.searchParams.set("view", "timeline")
    url.searchParams.set("metric", metric)
    window.history.replaceState(null, "", url)
  }

  const [open, setOpen] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  // Menu placement and dismissal follow Legend.tsx on the main page.
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const menu = menuRef.current
      const trigger = menu?.parentElement?.getBoundingClientRect()
      if (!menu || !trigger) return
      const right = document.documentElement.clientWidth - 12
      menu.style.left = `${Math.max(12 - trigger.left, Math.min(0, right - trigger.left - menu.offsetWidth))}px`
    }
    place()
    window.addEventListener("resize", place)
    return () => window.removeEventListener("resize", place)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!menuRef.current?.parentElement?.contains(event.target as Node)) setOpen(null)
    }
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(null) }
    document.addEventListener("pointerdown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  const [from, to] = filters.range
  const since = dayAt(from)
  const until = dayAt(to)
  const inPeriod = useMemo(() => (data?.rows ?? []).filter((row) => row.releasedAt >= since && row.releasedAt <= until),
    [data, since, until])
  const visibleProviders = useMemo(() => MAJOR_PROVIDERS.filter((provider) =>
    inPeriod.some((row) => row.provider === provider.creator)), [inPeriod])
  const setRange = (range: Range) => setFilters((current) => ({ ...current, range }))
  // Dragging the plot moves the period a week at a time, like the slider's middle grip: right shows older weeks.
  const panFrom = useRef<Range>(filters.range)
  const panChart = (fraction: number, start: boolean) => {
    if (start) { panFrom.current = [from, to]; return }
    const [a, b] = panFrom.current
    const shift = Math.max(-a, Math.min(SPAN - b, Math.round(-fraction * (b - a))))
    setRange([a + shift, b + shift])
  }
  const trackRef = useRef<HTMLDivElement>(null)
  // Dragging the filled middle moves the whole period without changing its length.
  const pan = (event: React.PointerEvent<HTMLSpanElement>) => {
    const width = trackRef.current?.offsetWidth
    if (!width) return
    const target = event.currentTarget
    const startX = event.clientX
    target.setPointerCapture(event.pointerId)
    const move = (moveEvent: PointerEvent) => {
      const shift = Math.max(-from, Math.min(SPAN - to, Math.round((moveEvent.clientX - startX) / width * SPAN)))
      setRange([from + shift, to + shift])
    }
    const stop = () => {
      target.removeEventListener("pointermove", move)
      target.removeEventListener("pointerup", stop)
      target.removeEventListener("pointercancel", stop)
    }
    target.addEventListener("pointermove", move)
    target.addEventListener("pointerup", stop)
    target.addEventListener("pointercancel", stop)
  }
  // Each provider defaults to its single newest release; when a newer model appears, it takes over.
  useEffect(() => {
    if (!inPeriod.length) return
    setFilters((current) => {
      const seen = new Set(current.seenModels)
      const unseen = inPeriod.filter((row) => !seen.has(row.id))
      if (!unseen.length) return current
      const defaultSet = defaultTickedTimeline(inPeriod)
      const newProviders = new Set(unseen.filter((row) => defaultSet.has(row.id)).map((row) => row.provider))
      const replaced = inPeriod
        .filter((row) => seen.has(row.id) && !defaultSet.has(row.id) && newProviders.has(row.provider))
        .map((row) => row.id)
      const hidden = new Set([
        ...current.hiddenModels,
        ...replaced,
        ...unseen.filter((row) => !defaultSet.has(row.id)).map((row) => row.id),
      ])
      return {
        ...current,
        hiddenModels: [...hidden],
        seenModels: [...new Set([...current.seenModels, ...unseen.map((row) => row.id)])],
      }
    })
  }, [inPeriod])
  const hiddenModels = filters.hiddenModels
  const selected = useMemo(() => inPeriod.filter((row) => !filters.hidden.includes(row.provider)
    && !hiddenModels.includes(row.id)), [inPeriod, filters.hidden, hiddenModels])
  const missing = selected.filter((row) => !hasMetric(row, filters.metric))
  const ticked = useMemo(() => new Set(selected.map((row) => row.id)), [selected])
  const toggleCreator = (provider: string) => setFilters((current) => ({
    ...current,
    hidden: current.hidden.includes(provider) ? current.hidden.filter((value) => value !== provider) : [...current.hidden, provider],
  }))
  const setModels = (provider: string, ids: readonly string[], visible: boolean) => setFilters((current) => ({
    ...current,
    hidden: visible ? current.hidden.filter((value) => value !== provider) : current.hidden,
    hiddenModels: visible ? current.hiddenModels.filter((id) => !ids.includes(id))
      : [...new Set([...current.hiddenModels, ...ids])],
  }))
  const checkbox = (provider: string, ids: readonly string[]) => {
    const shown = ids.filter((id) => !hiddenModels.includes(id)).length
    return {
      type: "checkbox" as const,
      checked: shown === ids.length,
      ref: (input: HTMLInputElement | null) => { if (input) input.indeterminate = shown > 0 && shown < ids.length },
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => setModels(provider, ids, event.target.checked),
    }
  }
  const updated = data && !Number.isNaN(Date.parse(data.fetchedAt))
    ? new Intl.DateTimeFormat(language === "zh" ? "zh-TW" : "en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.fetchedAt))
    : text.unavailable

  return (
    <section className="timeline-page" aria-label={language === "zh" ? "模型發布趨勢" : "Model release trends"}>
      <div className="controls">
        <div className="control">
          <span className="control-label" id="timeline-axis-label">{text.axis}</span>
          <div className="segmented" role="group" aria-labelledby="timeline-axis-label">
            {(["score", "cost"] as const).map((metric) => (
              <button key={metric} type="button" className={filters.metric === metric ? "segment on" : "segment"}
                aria-pressed={filters.metric === metric} onClick={() => pickMetric(metric)}>{text[metric]}</button>
            ))}
          </div>
        </div>
        {visibleProviders.length ? (
          <div className="control control-wide">
            <span className="control-label" id="timeline-creators-label">{text.providers}</span>
            <div className="legend timeline-creators" role="group" aria-labelledby="timeline-creators-label">
              {visibleProviders.map((provider) => {
                const creator = provider.creator
                const mark = AGENT_MARKS[provider.id]
                const models = inPeriod.filter((row) => row.provider === creator)
                const ids = models.map((row) => row.id)
                const shown = ids.filter((id) => !hiddenModels.includes(id)).length
                const groups = groupsOf(models)
                const isOpen = open === creator
                const menuId = `timeline-models-${provider.id}`
                return <div key={provider.id} className={isOpen ? "chip-group open" : "chip-group"}>
                  <button type="button" className={filters.hidden.includes(creator) ? "chip off" : "chip"}
                    aria-pressed={!filters.hidden.includes(creator)} onClick={() => toggleCreator(creator)}>
                    {mark ? (
                      "src" in mark ? (
                        <img className={mark.adaptive ? "logo logo-adaptive" : "logo"} src={mark.src} alt="" />
                      ) : (
                        <svg className="logo" viewBox={mark.viewBox ?? "0 0 24 24"} aria-hidden="true">
                          <path d={mark.d} fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
                        </svg>
                      )
                    ) : (
                      <span className="swatch" style={{ background: timelineColor(creator) }} aria-hidden="true" />
                    )}
                    {provider.name}
                    <span className="count">{shown === models.length ? models.length : `${shown}/${models.length}`}</span>
                  </button>
                  <button type="button" className="chip-caret" aria-label={`${text.chooseModels}${provider.name}`}
                    aria-haspopup="true" aria-expanded={isOpen} aria-controls={menuId}
                    onClick={() => setOpen(isOpen ? null : creator)}>▾</button>
                  {isOpen ? <div className="menu" id={menuId} role="group" aria-label={`${text.chooseModels}${provider.name}`} ref={menuRef}>
                    <label className="menu-row menu-all"><input {...checkbox(creator, ids)} />{text.allModels}</label>
                    {groups.map((group) => <div key={group.line} className="menu-group" role="group" aria-label={group.title}>
                      {groups.length > 1 || group.items.length > 1 ? <label className="menu-row menu-group-title">
                        <input {...checkbox(creator, group.items.map((row) => row.id))} />{group.title}
                      </label> : null}
                      {group.items.map((row) => {
                        const retirement = modelRetirement(row)
                        return <label key={row.id} className={`menu-row menu-item${retirement ? " timeline-retired" : ""}`}>
                        <input {...checkbox(creator, [row.id])} aria-description={retirement ? text.retired : undefined} />
                        <span className="swatch" style={{ background: timelineColor(creator) }} />
                        <span className="menu-name"><span className="menu-model-name">{row.name}</span>{!hasMetric(row, filters.metric)
                          ? <small className="timeline-menu-missing">{filters.metric === "score" ? text.missingScore : text.missingCost}</small> : null}</span>
                        <span className="count">{row.releasedAt}</span>
                      </label>})}
                    </div>)}
                  </div> : null}
                </div>
              })}
            </div>
          </div>
        ) : null}
      </div>

      {error && !data ? <div className="chart chart-empty" role="alert">{text.failed} ({error})</div>
        : !data ? <div className="chart chart-empty" role="status">{text.loading}</div>
          : !inPeriod.length ? <div className="chart chart-empty">{text.empty}</div>
            : <TimelineChart rows={inPeriod} metric={filters.metric} language={language} selected={ticked} onPan={panChart}
              span={[Date.parse(`${since}T00:00:00Z`), Date.parse(`${until}T00:00:00Z`)]} />}
        <div className="control timeline-period-control">
          <span className="control-label" id="timeline-period-label">{text.period}</span>
          <div className="timeline-range" role="group" aria-labelledby="timeline-period-label">
            <div className="timeline-range-track" ref={trackRef}>
              <span className="timeline-range-fill" style={fillAt(from, to)} />
              <span className="timeline-range-grab" onPointerDown={pan} style={fillAt(from, to)} />
              <input type="range" min={0} max={SPAN} step={1} value={from} aria-label={text.from} aria-valuetext={since}
                onChange={(event) => setRange([Math.min(Number(event.target.value), to - 1), to])} />
              <input type="range" min={0} max={SPAN} step={1} value={to} aria-label={text.to} aria-valuetext={until}
                onChange={(event) => setRange([from, Math.max(Number(event.target.value), from + 1)])} />
            </div>
            <output className="timeline-range-value">{since} – {until}</output>
          </div>
        </div>

      <section className="timeline-notes" aria-label={text.notes}>
        {filters.metric === "cost" ? <svg className="timeline-notes-key" viewBox="0 0 120 60" aria-hidden="true">
          <line x1={8} x2={8} y1={6} y2={54} className="timeline-key-line" />
          {([[6, text.output], [30, text.mean], [54, text.input]] as const).map(([y, label]) => <g key={label}>
            <line x1={4} x2={12} y1={y} y2={y} className="timeline-key-tick" />
            <text x={20} y={y + 4} className="timeline-key-text">{label}</text>
          </g>)}
        </svg> : null}
        <ul>
          <li>{filters.metric === "score" ? text.scoreNote : text.costNote}</li>
          <li>{text.rules}</li>
          <li>{text.scope}</li>
          <li>{filters.metric === "score" ? text.scoreLimit : text.priceLimit}</li>
        </ul>
      </section>

      {data ? (
        <>
          <p className="timeline-count" aria-live="polite">{selected.length} {text.count} · {selected.length - missing.length} {text.plotted} · {missing.length} {text.missing}</p>
          {missing.length ? (
            <section className="timeline-missing" aria-label={text.missingTitle}>
              <strong>{text.missingTitle} ({missing.length})</strong>
              <p>{filters.metric === "score" ? text.missingScore : text.missingCost}</p>
              <ul>{missing.map((row) => {
                const retirement = modelRetirement(row)
                return <li key={row.id} className={retirement ? "timeline-retired" : undefined}>
                  <span className="menu-model-name">{row.name}</span><time dateTime={row.releasedAt}>{row.releasedAt}</time>
                </li>
              })}</ul>
            </section>
          ) : null}
          <footer className="foot timeline-foot">
            <span>{text.source}: <a href={data.scoreSource}>{text.scoreSource}</a> · <a href={data.priceSource}>{text.priceSource}</a></span>
            <span>{text.updated}: {updated}</span>
            {snapshot ? <span>{text.snapshot}</span> : null}
          </footer>
        </>
      ) : null}
    </section>
  )
}
