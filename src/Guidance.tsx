import { useState } from "react"
import { providerById, type ProviderId, type Row } from "./bench"
import type { Translate } from "./language"
import { AGENT_MARKS, MARK_PATHS } from "./logos"
// Full-colour marks (LobeHub Icons 1.107.0 *-color); an img keeps each one's gradient ids to itself.
import claudeColor from "./assets/marks/claude-color.svg"
import claudeDuet from "./assets/marks/claude-duet.svg"
import chatgptMark from "./assets/marks/chatgpt.svg"
import deepmindColor from "./assets/marks/deepmind-color.svg"
import geminiColor from "./assets/marks/gemini-color.svg"
import metaColor from "./assets/marks/meta-color.svg"
import metaAiColor from "./assets/marks/metaai-color.svg"
import museColor from "./assets/marks/muse-color.svg"
import openaiMark from "./assets/marks/openai.svg"

import { DAILY_CHOICES, GUIDANCE, KEY_SHARE, CLI_TERMS, EFFORT_GUIDANCE, RESIDENT_AGENTS, PLAN_LINKS, ESTIMATED_MEDIUM, PRICES, SOURCES, type Text, type Line, type Price } from "./guidance-data"

// A 24x24 mark: a full-colour image, or a single path (monochrome marks follow the text colour).
type MarkProps = { src: string; adaptive?: boolean } | { d: string; color?: string; viewBox?: string; width?: number; adaptive?: boolean }
function Mark(props: MarkProps) {
  if ("src" in props) return <img className={props.adaptive ? "logo logo-adaptive" : "logo"} src={props.src} alt="" />
  return (
    <svg className={props.adaptive ? "logo logo-adaptive" : "logo"} viewBox={props.viewBox ?? "0 0 24 24"} style={{ width: props.width }} aria-hidden="true">
      <path d={props.d} fill={props.color ?? "currentColor"} fillRule="evenodd" clipRule="evenodd" />
    </svg>
  )
}

// Company, brand and assistant marks per provider for the always-on assistant table; a missing
// entry means the icon set has no mark for it yet.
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
  grok: { d: MARK_PATHS.grok, color: providerById("grok").color },
  muse: { src: metaAiColor },
}
const ASSISTANT_MARK: Partial<Record<ProviderId, MarkProps>> = {
  claude: { src: claudeDuet },
  codex: { d: MARK_PATHS.dots, color: "#94a3b8", adaptive: true },
  gemini: BRAND_MARK.gemini,
  grok: { d: MARK_PATHS.grokbot },
  muse: { src: museColor, adaptive: true },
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
// Worth a second look in the price table: a score of 60 or more, or a price above $10 per 1M tokens.
const SCORE_ALERT = 60
const PRICE_ALERT = 10

export default function Guidance({ t, aaRows }: { t: Translate; aaRows: readonly Row[] }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const shareLang = t.language === "zh" ? "zh" : "en"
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

      <h3 className="guidance-label">{t("key_share_title")}</h3>
      <ul className="key-share-list">
        {KEY_SHARE.items.map((item) => (
          <li key={item.lead.en}>
            {item.lead[shareLang]}
            {" · "}
            {item.body[shareLang].split(/`([^`]+)`/).map((part, index) => (
              index % 2 ? <code key={index}>{part}</code> : part
            ))}
          </li>
        ))}
      </ul>
      {KEY_SHARE.sources.length > 0 && (
        <p className="key-share-sources">
          {KEY_SHARE.sources.map((source, index) => (
            <span key={source.url}>
              {index > 0 && " · "}
              <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label[shareLang]}</a>
            </span>
          ))}
        </p>
      )}

      <h3 className="guidance-label">{t("effort_vendor_wording")}</h3>
      <p className="arena-note">{t("effort_vendor_wording_note")}</p>
      <div className="table-wrap guidance-efforts">
        <table>
          <thead>
            <tr>
              <th>CLI</th>
              <th>effort</th>
              <th>{t("official_guidance")}</th>
            </tr>
          </thead>
          {EFFORT_GUIDANCE.map(({ provider, model, levels }) => {
            const cli = CLI_TERMS[provider]
            const modelName = aaName(model)
            return (
              <tbody key={provider}>
                {levels.map(({ effort, text }, index) => (
                  <tr key={effort} className={DAILY_CHOICES.some((choice) =>
                    choice.provider === provider && choice.model === modelName && choice.effort.toLowerCase() === effort
                  ) ? "on" : undefined}>
                    {index === 0 && (
                      <th scope="rowgroup" rowSpan={levels.length}>
                        <span className="arena-model guidance-cli">
                          <Mark {...AGENT_MARKS[provider]} />
                          {cli.name}
                        </span>
                        <code className="effort-term">{cli.cli}</code>
                        <span className="effort-term">{cli.effort}</span>
                        <strong className="effort-term">{model}</strong>
                      </th>
                    )}
                    <td>{effort}</td>
                    <td className="minor">{say(text)}</td>
                  </tr>
                ))}
              </tbody>
            )
          })}
        </table>
      </div>
      <div className="guidance-permissions">
        <p className="guidance-permissions-title">Permission</p>
        <ul>
          {EFFORT_GUIDANCE.map(({ provider }) => {
            const cli = CLI_TERMS[provider]
            return (
              <li key={provider}>
                <span className="guidance-permissions-row">
                  <strong>{cli.name}</strong>
                  <span>{cli.permission}</span>
                  <code>{`${cli.cli} ${cli.bypass}`}</code>
                </span>
              </li>
            )
          })}
        </ul>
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
                    <Mark {...AGENT_MARKS[row.provider]} />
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

      <p className="readout">
        <strong>{t("native_subagent_dispatch")}</strong>
        <a href="https://code.claude.com/docs/en/sub-agents">Claude Code <code>Agent</code></a>
        <a href="https://learn.chatgpt.com/docs/agent-configuration/subagents">Codex <code>spawn_agent</code></a>
        <a href="https://antigravity.google/docs/subagents">Antigravity <code>invoke_subagent</code></a>
      </p>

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
                <td className={(value(row, "input") ?? 0) > PRICE_ALERT ? "num attention" : "num"}>{row.input}</td>
                <td className={(value(row, "output") ?? 0) > PRICE_ALERT ? "num attention" : "num"}>{row.output}</td>
                <td className={(scoreOf(row.model) ?? 0) >= SCORE_ALERT ? "num attention" : "num"}>{scoreOf(row.model)?.toFixed(1) ?? "—"}</td>
                <td className={row.effort === ESTIMATED_MEDIUM ? "minor" : undefined} style={{ whiteSpace: "pre-line" }}>{typeof row.effort === "string" ? row.effort : say(row.effort)}</td>
                <td className="minor">{row.note ? say(row.note) : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="readout">
        <span>{t("subscription_plans")}</span>
        {PLAN_LINKS.map((plan) => (
          <a key={plan.url} href={plan.url} target="_blank" rel="noreferrer">{plan.name}</a>
        ))}
      </p>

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

export function ResidentAgents({ t }: { t: Translate }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  return (
    <section className="arena guidance" aria-labelledby="resident-title">
      <div className="arena-head">
        <h2 id="resident-title">{t("resident_agents")}</h2>
      </div>
      <div className="table-wrap guidance-efforts">
        <table>
          <thead>
            <tr>
              <th>{t("resident_vendor")}</th>
              <th>{t("resident_brand")}</th>
              <th>{t("resident_agent")}</th>
              <th>{t("resident_taiwan")}</th>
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
                <td>
                  <span className={`resident-avail ${row.taiwan ? "yes" : "no"}`}>
                    {t(row.taiwan ? "resident_avail_yes" : "resident_avail_no")}
                  </span>
                </td>
                <td className="wrap">{say(row.region)}</td>
                <td className="minor">{say(row.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
