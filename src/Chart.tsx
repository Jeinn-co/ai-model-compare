import { isApiDefaultEffort, isDailyChoice } from "./guidance-data"
import type { Translate } from "./language"
import { useEffect, useRef, useState } from "react"
import {
  formatCost,
  formatCostTick,
  formatScore,
  formatY,
  niceCeil,
  seriesColor,
  tickValues,
  yValue,
  type Row,
  type SourceId,
  type YAxis,
} from "./bench"

const VB_W = 960
const VB_H = 540
const SOURCE_THRESHOLD_DEFAULTS: Partial<Record<SourceId, number>> = {
  aacoding: 55,
  aa: 55,
}
const THRESHOLD_STORAGE_PREFIX = "ai-model-compare:score-threshold:"

function loadThreshold(source: SourceId): number | null {
  const fallback = SOURCE_THRESHOLD_DEFAULTS[source]
  if (fallback == null) return null
  try {
    const raw = window.localStorage.getItem(`${THRESHOLD_STORAGE_PREFIX}${source}`)
    const parsed = raw != null ? Number(raw) : Number.NaN
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) return parsed
  } catch {
    // Storage is optional.
  }
  return fallback
}

type Label = {
  key: string
  text: string
  x: number
  y: number
  color: string
  anchor: "start" | "end"
}

type Props = {
  t: Translate
  source: SourceId
  rows: Row[]
  previous: ReadonlyMap<string, number>
  unit: string
  scoreName: string
  scoreLabel: string
  yAxis: YAxis
  active: string | null
  onHover: (label: string | null) => void
  onPick: (label: string | null) => void
}

function effortIndex(effort: string | null) {
  if (!effort) return 99
  // None is reasoning off (ARC, Terminal-Bench): the cheapest end of the line.
  const order = ["None", "Minimal", "Low", "Medium", "High", "Extra High", "Max"]
  const index = order.indexOf(effort)
  return index === -1 ? 98 : index
}

export default function Chart({ t, source, rows: visibleRows, previous, unit, scoreName, scoreLabel, yAxis, active, onHover, onPick }: Props) {
  const axisLabel = t(`chart_axis_${yAxis}`)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [threshold, setThreshold] = useState(() => loadThreshold(source))
  const [draggingThreshold, setDraggingThreshold] = useState(false)
  const [narrow, setNarrow] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 720px)").matches,
  )

  useEffect(() => {
    setThreshold(loadThreshold(source))
  }, [source])

  useEffect(() => {
    const media = window.matchMedia("(max-width: 720px)")
    const apply = () => setNarrow(media.matches)
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [])

  const pad = {
    l: yAxis === "score" ? 64 : 72,
    r: 20,
    t: 22,
    b: 46,
  }

  if (visibleRows.length === 0) {
    return <div className="chart chart-empty">{t("turn_on_at_least_one_provider")}</div>
  }

  const rows = visibleRows.filter((row) => yValue(row, yAxis) != null)
  const values = rows.map((row) => yValue(row, yAxis)).filter((value): value is number => value != null)
  if (values.length === 0) {
    return <div className="chart chart-empty">{t("none_of_these_models_have_data_for_this_y_axis")}</div>
  }
  const xMax = niceCeil(Math.max(...rows.map((row) => row.cost)) * 1.08)
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const yMin = yAxis === "score" ? Math.max(0, Math.floor((lo - 4) / 5) * 5) : 0
  const yMax = yAxis === "score" ? Math.ceil((hi + 2) / 5) * 5 : niceCeil(hi * 1.08) || 1
  const plotW = VB_W - pad.l - pad.r
  const plotH = VB_H - pad.t - pad.b
  const ySpan = yMax - yMin || 1

  const xOf = (cost: number) => pad.l + ((xMax - cost) / xMax) * plotW
  const yOf = (value: number) => pad.t + ((yMax - value) / ySpan) * plotH

  const xTicks = tickValues(0, xMax, 6)
  const yTicks = tickValues(yMin, yMax, 6)

  const colorOf = (model: string, provider: Row["provider"]) => seriesColor(model, provider, previous.get(model))

  const byModel = new Map<string, Row[]>()
  for (const row of rows) {
    const list = byModel.get(row.model)
    if (list) list.push(row)
    else byModel.set(row.model, [row])
  }

  const widthOf = (text: string) => text.length * 7.4
  const labels: Label[] = []
  if (!narrow) {
    for (const [model, points] of byModel) {
      const top = points.reduce((best, row) => {
        const value = yValue(row, yAxis) ?? 0
        const bestValue = yValue(best, yAxis) ?? 0
        return value > bestValue ? row : best
      })
      const x = xOf(top.cost)
      const anchor = x + 10 + widthOf(model) > VB_W - pad.r ? "end" : "start"
      labels.push({
        key: model,
        text: model,
        x: x + (anchor === "end" ? -10 : 10),
        y: yOf(yValue(top, yAxis) ?? 0) - 8,
        color: colorOf(top.model, top.provider),
        anchor,
      })
    }
    const hits = (a: Label, b: Label) => {
      const aLeft = a.anchor === "end" ? a.x - widthOf(a.text) : a.x
      const bLeft = b.anchor === "end" ? b.x - widthOf(b.text) : b.x
      const xOverlap = aLeft < bLeft + widthOf(b.text) + 8 && bLeft < aLeft + widthOf(a.text) + 8
      return xOverlap && Math.abs(a.y - b.y) < 20
    }
    for (let pass = 0; pass < 14; pass += 1) {
      labels.sort((a, b) => a.y - b.y || a.x - b.x)
      let moved = false
      for (let index = 1; index < labels.length; index += 1) {
        for (let earlier = 0; earlier < index; earlier += 1) {
          if (hits(labels[index], labels[earlier])) {
            labels[index].y = labels[earlier].y + 20
            moved = true
          }
        }
      }
      if (!moved) break
    }
    const top = pad.t + 12
    const bottom = pad.t + plotH - 6
    for (const label of labels) {
      if (label.y > bottom) label.y = bottom
      if (label.y < top) label.y = top
    }
  }

  const focus = rows.find((row) => row.label === active) ?? null
  const emphasis = focus?.model ?? null
  const focusYValue = focus ? yValue(focus, yAxis) : null
  const focusX = focus ? xOf(focus.cost) : null
  const focusY = focusYValue != null ? yOf(focusYValue) : null
  const focusColor = focus ? colorOf(focus.model, focus.provider) : null

  const saveThreshold = (next: number) => {
    setThreshold(next)
    try {
      window.localStorage.setItem(`${THRESHOLD_STORAGE_PREFIX}${source}`, String(next))
    } catch {
      // Storage is optional.
    }
  }

  const updateThresholdFromClientY = (clientY: number) => {
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    if (rect.height <= 0) return
    const svgY = ((clientY - rect.top) / rect.height) * VB_H
    const raw = yMax - ((svgY - pad.t) / plotH) * ySpan
    const clamped = Math.min(yMax, Math.max(yMin, raw))
    saveThreshold(Math.round(clamped))
  }

  return (
    <svg
      ref={svgRef}
      className="chart"
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      role="img"
      aria-labelledby="chart-desc"
      // A click on empty space clears a pinned point; clicks on points stop before here.
      onClick={() => onPick(null)}
    >
      <title id="chart-desc">
        {t("chart_description", { score: scoreName, axis: axisLabel })}
      </title>
      <rect x={pad.l} y={pad.t} width={plotW} height={plotH} fill="var(--surface)" />
      {yTicks.map((tick) => (
        <g key={`y-${tick}`}>
          <line
            x1={pad.l}
            x2={pad.l + plotW}
            y1={yOf(tick)}
            y2={yOf(tick)}
            stroke="var(--chart-grid)"
          />
          <text
            x={pad.l - 10}
            y={yOf(tick) + 4}
            textAnchor="end"
            className="tick"
            opacity={focusY !== null && Math.abs(yOf(tick) - focusY) < 18 ? 0 : 1}
          >
            {yAxis === "score" ? `${tick}${unit}` : formatY(tick, yAxis)}
          </text>
        </g>
      ))}
      {xTicks.map((tick) => (
        <g key={`x-${tick}`}>
          <line
            x1={xOf(tick)}
            x2={xOf(tick)}
            y1={pad.t}
            y2={pad.t + plotH}
            stroke="var(--chart-grid-soft)"
          />
          <text
            x={xOf(tick)}
            y={pad.t + plotH + 22}
            textAnchor="middle"
            className="tick"
            opacity={focusX !== null && Math.abs(xOf(tick) - focusX) < 36 ? 0 : 1}
          >
            {formatCostTick(tick)}
          </text>
        </g>
      ))}
      <text x={pad.l} y={16} className="axis-name">
        {yAxis === "score" ? scoreLabel : axisLabel}
      </text>
      <text x={pad.l + plotW / 2} y={pad.t + plotH + 40} textAnchor="middle" className="axis-name">
        {t("cost_per_task")}
      </text>
      {yAxis === "score" && threshold !== null && yMin <= threshold && threshold <= yMax ? (
        <g
          style={{ cursor: "ns-resize", touchAction: "none" }}
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => {
            event.stopPropagation()
            const fallback = SOURCE_THRESHOLD_DEFAULTS[source]
            if (fallback != null) saveThreshold(fallback)
          }}
          onPointerDown={(event) => {
            event.stopPropagation()
            event.currentTarget.setPointerCapture(event.pointerId)
            setDraggingThreshold(true)
            updateThresholdFromClientY(event.clientY)
          }}
          onPointerMove={(event) => {
            if (!draggingThreshold) return
            updateThresholdFromClientY(event.clientY)
          }}
          onPointerUp={() => setDraggingThreshold(false)}
          onPointerCancel={() => setDraggingThreshold(false)}
        >
          <line
            x1={pad.l}
            x2={pad.l + plotW}
            y1={yOf(threshold)}
            y2={yOf(threshold)}
            stroke="transparent"
            strokeWidth={18}
          />
          <line
            x1={pad.l}
            x2={pad.l + plotW}
            y1={yOf(threshold)}
            y2={yOf(threshold)}
            stroke="var(--chart-threshold)"
            strokeWidth={draggingThreshold ? 2 : 1.5}
            strokeDasharray="6 4"
            strokeOpacity={draggingThreshold ? 0.78 : 0.42}
          />
          <text
            x={pad.l + plotW - 6}
            y={yOf(threshold) - 6}
            textAnchor="end"
            className="tick"
            fill="var(--chart-threshold)"
            fillOpacity={draggingThreshold ? 0.95 : 0.65}
            fontWeight={600}
          >
            {`${threshold}${unit}`}
          </text>
        </g>
      ) : null}
      {[...byModel.entries()].map(([model, points]) => {
        const color = colorOf(model, points[0].provider)
        const hot = emphasis === model
        const dim = emphasis !== null && !hot
        const ordered = [...points].sort((a, b) => effortIndex(a.effort) - effortIndex(b.effort))
        const d = ordered
          .map((row, index) => {
            const cmd = index === 0 ? "M" : "L"
            return `${cmd}${xOf(row.cost).toFixed(1)} ${yOf(yValue(row, yAxis) ?? 0).toFixed(1)}`
          })
          .join(" ")
        const label = labels.find((item) => item.key === model)
        return (
          <g key={model} className="series" opacity={dim ? 0.16 : 1}>
            <path
              d={d}
              fill="none"
              stroke={color}
              strokeOpacity={hot ? 1 : 0.45}
              strokeWidth={hot ? 3 : 2.25}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {ordered.map((row) => {
              const on = row.label === active
              const apiDefault = isApiDefaultEffort(row.model, row.effort)
              const daily = isDailyChoice(row.model, row.effort)
              const radius = (daily ? 7 : 5.5) + (on ? 1 : 0)
              return (
                <g
                  key={row.label}
                  role="button"
                  tabIndex={0}
                  className="point-hit"
                  aria-pressed={on}
                  aria-label={`${row.model} ${row.effort ?? ""}: ${formatScore(row.score, unit)}, ${formatCost(row.cost)} ${t("per_task")}${apiDefault ? `; ${t("api_default_effort")}` : ""}${daily ? `; ${t("my_regular_choice")}` : ""}`}
                  transform={`translate(${xOf(row.cost).toFixed(1)} ${yOf(yValue(row, yAxis) ?? 0).toFixed(1)})`}
                  onPointerEnter={() => onHover(row.label)}
                  onPointerLeave={() => onHover(null)}
                  onFocus={() => onHover(row.label)}
                  onBlur={() => onHover(null)}
                  onClick={(event) => {
                    event.stopPropagation()
                    onPick(row.label)
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" && event.key !== " ") return
                    event.preventDefault()
                    onPick(row.label)
                  }}
                >
                  <circle r={16} fill="transparent" />
                  {apiDefault && daily ? (
                    <circle
                      className="point-default"
                      r={radius - 0.5}
                      fill="none"
                      stroke={color}
                      strokeWidth={2.5}
                      pointerEvents="none"
                      aria-hidden="true"
                    />
                  ) : null}
                  <circle
                    className="point"
                    // Both: ring plus a small centre dot inside the regular dot's footprint.
                    r={apiDefault && daily ? radius - 3.5 : radius}
                    fill={apiDefault && !daily ? "var(--surface)" : color}
                    fillOpacity={hot || emphasis === null ? 1 : 0.45}
                    stroke={apiDefault && !daily ? color : apiDefault ? "none" : "var(--surface)"}
                    strokeWidth={2.5}
                  />
                </g>
              )
            })}
            {label ? (
              <text
                x={label.x}
                y={label.y}
                textAnchor={label.anchor}
                fill={label.color}
                className="model-label"
                stroke="var(--surface)"
                strokeWidth="4"
                paintOrder="stroke fill"
              >
                {label.text}
              </text>
            ) : null}
          </g>
        )
      })}
      {focus && focusX !== null && focusY !== null && focusColor ? (
        <g className="crosshair" pointerEvents="none">
          <line
            x1={pad.l}
            x2={pad.l + plotW}
            y1={focusY}
            y2={focusY}
            stroke={focusColor}
            strokeWidth={1.25}
            strokeDasharray="2.5 4"
          />
          <line
            x1={focusX}
            x2={focusX}
            y1={focusY}
            y2={pad.t + plotH}
            stroke={focusColor}
            strokeWidth={1.25}
            strokeDasharray="2.5 4"
          />
          <text
            x={pad.l - 10}
            y={focusY + 5}
            textAnchor="end"
            fill={focusColor}
            className="cross-value"
          >
            {focusYValue != null ? formatY(focusYValue, yAxis, unit) : ""}
          </text>
          <text
            x={focusX}
            y={pad.t + plotH + 22}
            textAnchor="middle"
            fill={focusColor}
            className="cross-value"
          >
            {formatCost(focus.cost)}
          </text>
          <text
            x={focusX > pad.l + 120 ? focusX - 14 : focusX + 14}
            y={focusY - 16}
            textAnchor={focusX > pad.l + 120 ? "end" : "start"}
            fill={focusColor}
            className="cross-name"
          >
            <tspan x={focusX > pad.l + 120 ? focusX - 14 : focusX + 14} dy="0">
              {focus.model}
            </tspan>
            {focus.effort ? (
              <tspan x={focusX > pad.l + 120 ? focusX - 14 : focusX + 14} dy="16">
                ({focus.effort.toLowerCase()})
              </tspan>
            ) : null}
          </text>
        </g>
      ) : null}
    </svg>
  )
}
