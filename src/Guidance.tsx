import { useState } from "react"
import { providerById, type ProviderId, type Row } from "./bench"
import type { Translate } from "./language"
import { LOGO_PATHS, MARK_PATHS } from "./logos"
// Full-colour marks (LobeHub Icons 1.107.0 *-color); an img keeps each one's gradient ids to itself.
import claudeColor from "./assets/marks/claude-color.svg"
import claudeDuet from "./assets/marks/claude-duet.svg"
import chatgptMark from "./assets/marks/chatgpt.svg"
import deepmindColor from "./assets/marks/deepmind-color.svg"
import geminiColor from "./assets/marks/gemini-color.svg"
import metaColor from "./assets/marks/meta-color.svg"
import museColor from "./assets/marks/muse-color.svg"
import openaiMark from "./assets/marks/openai.svg"

import { DAILY_CHOICES, GUIDANCE, CLI_TERMS, EFFORT_LEVELS, RESIDENT_AGENTS, PROMOS, ESTIMATED_MEDIUM, PRICES, SOURCES, type Text, type Line, type Price } from "./guidance-data"

// A 24x24 mark: a full-colour image, or a single path (monochrome marks follow the text colour).
type MarkProps = { src: string; adaptive?: boolean } | { d: string; color?: string; viewBox?: string; width?: number }
function Mark(props: MarkProps) {
  if ("src" in props) return <img className={props.adaptive ? "logo logo-adaptive" : "logo"} src={props.src} alt="" />
  return (
    <svg className="logo" viewBox={props.viewBox ?? "0 0 24 24"} style={{ width: props.width }} aria-hidden="true">
      <path d={props.d} fill={props.color ?? "currentColor"} fillRule="evenodd" clipRule="evenodd" />
    </svg>
  )
}

const CLI_MARK: Record<keyof typeof CLI_TERMS, MarkProps> = {
  claude: { d: LOGO_PATHS.claude },
  codex: { d: LOGO_PATHS.codex },
  gemini: { d: MARK_PATHS.antigravity, viewBox: "0 0 180 180" },
}

// Company, brand and assistant marks per provider for the always-on assistant table; a missing
// entry means the icon set has no mark for it yet.
const brandColor = (provider: ProviderId) => providerById(provider).color
const COMPANY_MARK: Partial<Record<ProviderId, MarkProps>> = {
  claude: { d: MARK_PATHS.anthropic },
  codex: { src: openaiMark, adaptive: true },
  gemini: { src: deepmindColor },
  grok: { d: MARK_PATHS.spacex, viewBox: "40 0 2176 831", width: 28 },
  muse: { src: metaColor, adaptive: true },
}
const BRAND_MARK: Partial<Record<ProviderId, MarkProps>> = {
  claude: { src: claudeColor },
  codex: { src: chatgptMark, adaptive: true },
  gemini: { src: geminiColor },
  grok: { d: LOGO_PATHS.grok, color: brandColor("grok") },
  muse: { src: museColor, adaptive: true },
}
const ASSISTANT_MARK: Partial<Record<ProviderId, MarkProps>> = {
  claude: { src: claudeDuet },
  grok: { d: MARK_PATHS.grokbot },
  muse: BRAND_MARK.muse,
}

function Swatch({ provider }: { provider: ProviderId }) {
  return <span className="swatch" style={{ background: providerById(provider).color }} />
}

// Layout only, the text is shown unchanged: the part up to the first colon is styled as the name,
// and dollar amounts are set in the mono face used for numbers elsewhere.
function Rich({ text }: { text: string }) {
  const cut = text.search(/[:：]/) + 1
  const money = (part: string) =>
    part.split(/(\$[\d.]+)/).map((bit, i) => (i % 2 ? <span key={i} className="guidance-money">{bit}</span> : bit))
  return cut ? (
    <>
      <span className="guidance-lead">{text.slice(0, cut)}</span>
      {money(text.slice(cut))}
    </>
  ) : (
    <>{money(text)}</>
  )
}

// One list row per line; a `strong` line keeps its bold and gets the highlighted row.
function Rows({ lines, t }: { lines: readonly Line[]; t: Translate }) {
  return (
    <ul className="guidance-rows">
      {lines.map((line) => {
        const text = <Rich text={line[t.language === "zh" ? 1 : 0]} />
        return (
          <li key={line[0]} className={line[2] ? "guidance-pick" : undefined}>
            {line[2] ? <strong>{text}</strong> : text}
          </li>
        )
      })}
    </ul>
  )
}

// What each vendor's own pages say about choosing a model, plus standard API prices and the
// API's default effort. Like the LMArena list, it is not filtered by the chart chips.
// Sortable price-table columns. A first click sorts prices cheapest first and the score highest
// first, a second click reverses, a third returns to the vendor order below.
type SortKey = "input" | "output" | "score"
type Sort = { key: SortKey; dir: 1 | -1 } | null

// The AA rows name Claude models without "Claude " ("Opus 5.5"); the others match as written.
const aaName = (model: string) => model.replace(/^Claude /, "")

export default function Guidance({ t, aaRows }: { t: Translate; aaRows: readonly Row[] }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const [sort, setSort] = useState<Sort>(null)
  // Third-party score at effort high, the level used day to day; null until AA has loaded.
  const scoreOf = (model: string) =>
    aaRows.find((row) => row.model === aaName(model) && row.effort === "High")?.score ?? null
  const value = (row: Price, key: SortKey) =>
    key === "score" ? scoreOf(row.model) : row[key] === "—" ? null : Number(row[key].replace("$", ""))
  const shown = sort
    ? [...PRICES].sort((a, b) => {
        const x = value(a, sort.key), y = value(b, sort.key)
        if (x === null || y === null) return x === null ? (y === null ? 0 : 1) : -1  // missing values last
        return sort.dir * (x - y)
      })
    : PRICES
  const first = (key: SortKey): 1 | -1 => (key === "score" ? -1 : 1)
  const click = (key: SortKey) =>
    setSort((current) =>
      current?.key !== key ? { key, dir: first(key) } : current.dir === first(key) ? { key, dir: (-first(key)) as 1 | -1 } : null,
    )
  const header = (key: SortKey, label: string) => {
    const on = sort?.key === key
    const arrow = on ? (sort.dir === 1 ? "↑" : "↓") : "↕"
    return (
      <th className="num" aria-sort={on ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
        <button type="button" className={on ? "sort right guidance-sort on" : "sort right guidance-sort"} onClick={() => click(key)}>
          {label} <span aria-hidden="true">{arrow}</span>
        </button>
      </th>
    )
  }

  return (
    <section className="arena guidance" aria-labelledby="guidance-title">
      <div className="arena-head">
        <div>
          <p className="eyebrow">{t("vendor_docs")}</p>
          <h2 id="guidance-title">{t("official_guidance")}</h2>
        </div>
      </div>

      <h3 className="guidance-label">{t("effort_vendor_wording")}</h3>
      <p className="arena-note">{t("effort_vendor_wording_note")}</p>
      <div className="table-wrap guidance-efforts">
        <table>
          <thead>
            <tr>
              <th>CLI</th>
              <th>permission</th>
              <th>effort</th>
              <th>{t("official_guidance")}</th>
            </tr>
          </thead>
          <tbody>
            {EFFORT_LEVELS.map((row, i) => (
              <tr key={`${row.provider}-${row.effort}`}
                className={DAILY_CHOICES.some((choice) => choice.provider === row.provider && choice.effort.toLowerCase() === row.effort) ? "on" : undefined}>
                {/* Merged per-vendor cells; th keeps them out of the highlighted row's td styles. */}
                {EFFORT_LEVELS[i - 1]?.provider !== row.provider && (
                  <>
                    <th scope="rowgroup" rowSpan={EFFORT_LEVELS.filter((other) => other.provider === row.provider).length}>
                      <span className="arena-model guidance-cli">
                        <Mark {...CLI_MARK[row.provider]} />
                        {CLI_TERMS[row.provider].name}
                      </span>
                      <code className="effort-term">{CLI_TERMS[row.provider].cli}</code>
                      <span className="effort-term">{CLI_TERMS[row.provider].effort}</span>
                    </th>
                    <th rowSpan={EFFORT_LEVELS.filter((other) => other.provider === row.provider).length}>
                      {CLI_TERMS[row.provider].permission}
                      <code className="effort-term">{CLI_TERMS[row.provider].bypass}</code>
                    </th>
                  </>
                )}
                <td>{row.effort}</td>
                <td className="minor">{say(row.text)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="guidance-label">{t("resident_agents")}</h3>
      <div className="table-wrap guidance-efforts">
        <table>
          <thead>
            <tr>
              <th>{t("resident_vendor")}</th>
              <th>{t("resident_brand")}</th>
              <th>{t("resident_agent")}</th>
              <th>{t("resident_region")}</th>
              <th>{t("resident_status")}</th>
            </tr>
          </thead>
          <tbody>
            {RESIDENT_AGENTS.map((row) => (
              <tr key={row.provider}>
                <td>
                  <span className="arena-model">
                    {COMPANY_MARK[row.provider] && <Mark {...COMPANY_MARK[row.provider]!} />}
                    {row.company ?? providerById(row.provider).creator}
                  </span>
                </td>
                <td>
                  <span className="arena-model">
                    {BRAND_MARK[row.provider] && <Mark {...BRAND_MARK[row.provider]!} />}
                    {row.brand}
                  </span>
                </td>
                <td>
                  <span className="arena-model">
                    {ASSISTANT_MARK[row.provider] && <Mark {...ASSISTANT_MARK[row.provider]!} />}
                    <a href={row.url}>{row.name}</a>
                  </span>
                </td>
                <td className="wrap">{say(row.region)}</td>
                <td className="minor">{say(row.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="table-wrap">
        <table className="guidance-table">
          <thead>
            <tr>
              <th>CLI</th>
              <th>{t("official_guidance")}</th>
            </tr>
          </thead>
          <tbody>
            {GUIDANCE.map((row) => (
              <tr key={row.provider}>
                <td className="guidance-cli">
                  <span className="arena-model guidance-cli">
                    <Mark {...CLI_MARK[row.provider]} />
                    {CLI_TERMS[row.provider].name}
                  </span>
                </td>
                <td className="guidance-cell">
                  <Rows lines={row.lines} t={t} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="guidance-sortbar">
        <span>
          {sort
            ? t("guidance_sorted", { field: t(`sort_${sort.key}`),
                direction: t(sort.dir === 1 ? "sort_ascending" : "sort_descending") })
            : t("vendor_order_click_a_price_or_score_header_to_sort")}
        </span>
      </div>

      <div className="table-wrap guidance-prices">
        <table>
          <thead>
            <tr>
              <th>{t("model")}</th>
              {header("input", t("input_1m_tokens"))}
              {header("output", t("output_1m_tokens"))}
              {header("score", t("aa_score_high"))}
              <th>{t("api_default_effort")}</th>
              <th>{t("note")}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.model} className={DAILY_CHOICES.some((choice) => choice.model === aaName(row.model)) ? "on" : undefined}>
                <td>
                  <span className="arena-model">
                    <Swatch provider={row.provider} />
                    {row.model}
                  </span>
                </td>
                <td className="num">{row.input}</td>
                <td className="num">{row.output}</td>
                <td className={(scoreOf(row.model) ?? 0) >= 50 ? "num score-pass" : "num"}>{scoreOf(row.model)?.toFixed(1) ?? "—"}</td>
                <td className={row.effort === ESTIMATED_MEDIUM ? "minor" : undefined} style={{ whiteSpace: "pre-line" }}>{typeof row.effort === "string" ? row.effort : say(row.effort)}</td>
                <td className="minor">{row.note ? say(row.note) : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="guidance-card" style={{ marginTop: "1rem" }}>
        <h3 className="guidance-label">{t("promotions_and_black_friday")}</h3>
        <Rows lines={PROMOS} t={t} />
      </div>

      <p className="readout">
        <span>{t("standard_api_prices_in_us_dollars_not_subscription_quota")}</span>
        <span>
          {t("aa_score_artificial_analysis_intelligence_index_at_high_effort")}
        </span>
        <span>{t("guidance_estimated_effort_footnote")}</span>
        <span>{t("antigravity_pro_footnote")}</span>
      </p>
      <details className="guidance-sources">
        <summary>{t("sources")}</summary>
        <div className="readout">
          {SOURCES.map((source) => (
            <a key={source.url} href={source.url}>{say(source.name)}</a>
          ))}
        </div>
      </details>
    </section>
  )
}
