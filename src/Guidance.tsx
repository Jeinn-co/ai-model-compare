import { useState, type CSSProperties, type ReactNode } from "react"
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

import { AI_GATEWAY_GROUPS, CLOUD_PLATFORMS, CLOUD_TOP, INDEPENDENT_HARNESSES, DAILY_CHOICES, GUIDANCE, HARNESS_GROUPS, KEY_SHARE, LLM_GROUPS, CLI_TERMS, EFFORT_GUIDANCE, RESIDENT_AGENTS, PLAN_LINKS, ESTIMATED_MEDIUM, PRICES, SOURCES, type Text, type Line, type Price } from "./guidance-data"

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

// One list row per line; a picked line gets the highlighted row.
function Rows({ lines, t }: { lines: readonly Line[]; t: Translate }) {
  return (
    <ul className="guidance-rows">
      {lines.map((line) => {
        const text = <Rich text={line[t.language === "zh" ? 1 : 0]} />
        return (
          <li key={line[0]} className={line[2] ? "guidance-pick" : undefined}>
            {text}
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
              <th>{t("effort_use")}</th>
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
                        <span className="effort-term">{model}</span>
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
                  <span>{cli.name}</span>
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
              <th>{t("model_choice")}</th>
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
        <span>{t("native_subagent_dispatch")}</span>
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
        <div>
          <h2 id="resident-title">{t("resident_agents")}</h2>
        </div>
      </div>
      <div className="table-wrap guidance-efforts reference-table reference-resident">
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

// Which model families each major cloud platform resells; the five compared families are set in bold.
// The top CLOUD_TOP platforms show by default; the rest open below them like an accordion.
export function CloudPlatforms({ t }: { t: Translate }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  const [open, setOpen] = useState(false)
  const extra = CLOUD_PLATFORMS.length - CLOUD_TOP
  const row = (cloud: (typeof CLOUD_PLATFORMS)[number], collapsible: boolean) => {
    // Collapsible rows wrap each cell's content so the height can animate from zero.
    const cell = (content: ReactNode) => (collapsible ? <div className="collapse-cell"><div>{content}</div></div> : content)
    return (
      <tr key={cloud.platform}>
        <td className="cloud-vendor" style={{ "--brand": cloud.color } as CSSProperties}>
          {cell(<a href={cloud.url} target="_blank" rel="noopener noreferrer">{cloud.platform}</a>)}
        </td>
        <td>
          {cell(<span className="owner-name">{cloud.owner}</span>)}
        </td>
        <td className="tags-cell">
          {cell(
            <span className="model-tags">
              {cloud.models.map((model) => (
                <span key={model.name} className={model.major ? "model-tag major" : "model-tag"}>
                  {model.name}{model.preview && ` (${t("cloud_preview")})`}
                </span>
              ))}
            </span>,
          )}
        </td>
        <td className="minor">{cell(cloud.note && say(cloud.note))}</td>
      </tr>
    )
  }
  return (
    <section className="arena guidance" aria-labelledby="cloud-title">
      <div className="arena-head">
        <div>
          <h2 id="cloud-title">{t("cloud_platforms")}</h2>
          <p className="arena-note">{t("cloud_platforms_note")}</p>
        </div>
      </div>
      <div className="table-wrap guidance-efforts reference-table reference-cloud">
        <table>
          <thead>
            <tr>
              <th>{t("cloud_platform")}</th>
              <th>{t("harness_maker")}</th>
              <th>{t("cloud_models")}</th>
              <th>{t("harness_note")}</th>
            </tr>
          </thead>
          <tbody>{CLOUD_PLATFORMS.slice(0, CLOUD_TOP).map((cloud) => row(cloud, false))}</tbody>
          <tbody id="cloud-more" className={open ? "cloud-more open" : "cloud-more"} inert={!open}>
            {CLOUD_PLATFORMS.slice(CLOUD_TOP).map((cloud) => row(cloud, true))}
          </tbody>
        </table>
      </div>
      {extra > 0 && (
        <button type="button" className="see-more" aria-expanded={open} aria-controls="cloud-more" onClick={() => setOpen((value) => !value)}>
          {t(open ? "cloud_see_less" : "cloud_see_more", { n: extra })}
          <svg className="toolbar-chev" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M2 3.75l3 3 3-3" />
          </svg>
        </button>
      )}
    </section>
  )
}

// Well-known AI gateways and model routers, split by hosted vs self-hosted / enterprise.
export function AiGateways({ t }: { t: Translate }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  return (
    <section className="arena guidance" aria-labelledby="gateway-title">
      <div className="arena-head">
        <div>
          <h2 id="gateway-title">{t("ai_gateways")}</h2>
          <p className="arena-note">{t("ai_gateways_note")}</p>
        </div>
      </div>
      <div className="table-wrap guidance-efforts reference-table reference-harnesses">
        <table>
          <thead>
            <tr>
              <th>{t("gateway_name")}</th>
              <th>{t("harness_maker")}</th>
              <th>{t("gateway_billing")}</th>
              <th>{t("harness_note")}</th>
            </tr>
          </thead>
          {AI_GATEWAY_GROUPS.map((group) => (
            <tbody key={group.id}>
              <tr className="harness-group" style={{ "--brand": group.color } as CSSProperties}>
                <th colSpan={4} scope="colgroup">{t(`gateway_group_${group.id}`)}</th>
              </tr>
              {group.gateways.map((row) => (
                <tr key={row.name}>
                  <td className="cloud-vendor" style={{ "--brand": group.color } as CSSProperties}>
                    <a href={row.url} target="_blank" rel="noopener noreferrer">{row.name}</a>
                  </td>
                  <td>
                    <span className="owner-name">{row.maker}</span>
                  </td>
                  <td className="minor">{say(row.basis)}</td>
                  <td className="minor">{say(row.note)}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="readout">
        <span>{t("ai_gateways_sources")}</span>
      </p>
    </section>
  )
}

// Well-known agent harnesses grouped by who makes them, with the surfaces each one ships.
export function Harnesses({ t }: { t: Translate }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  return (
    <section className="arena guidance" aria-labelledby="harness-title">
      <div className="arena-head">
        <div>
          <h2 id="harness-title">{t("harnesses")}</h2>
          <p className="arena-note">{t("harnesses_note")}</p>
        </div>
      </div>
      <div className="table-wrap guidance-efforts reference-table reference-harnesses">
        <table>
          <thead>
            <tr>
              <th>{t("harness_name")}</th>
              <th>{t("harness_maker")}</th>
              <th>{t("harness_surfaces")}</th>
              <th>{t("harness_basis")}</th>
              <th>{t("harness_note")}</th>
            </tr>
          </thead>
          {HARNESS_GROUPS.map((group) => (
            <tbody key={group.id}>
              <tr className="harness-group" style={{ "--brand": group.color } as CSSProperties}>
                <th colSpan={5} scope="colgroup">{t(`harness_group_${group.id}`)}</th>
              </tr>
              {group.harnesses.map((row) => (
                <tr key={row.name}>
                  <td className="cloud-vendor" style={{ "--brand": row.color ?? group.color } as CSSProperties}>
                    <a href={row.url} target="_blank" rel="noopener noreferrer">{row.name}</a>
                  </td>
                  <td>
                    <span className="owner-name">{row.maker}</span>
                    {row.author && <span className="effort-term">{row.author}</span>}
                  </td>
                  <td className="tags-cell">
                    <span className="model-tags">
                      {row.multiModel ? <span className="model-tag major">{t("harness_multi_model")}</span> : null}
                      {row.surfaces.map((surface) => (
                        <span key={surface} className="model-tag">{t(`harness_surface_${surface}`)}</span>
                      ))}
                    </span>
                  </td>
                  <td className="minor">{say(row.basis)}</td>
                  <td className="minor">{row.note && say(row.note)}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="readout">
        <span>{t("harnesses_sources")}</span>
        <a href="https://huggingface.co/spaces/harness-hub/harness-leaderboard" target="_blank" rel="noopener noreferrer">HF Harness Leaderboard</a>
        <a href="https://survey.stackoverflow.co/2026/" target="_blank" rel="noopener noreferrer">Stack Overflow 2026</a>
      </p>
    </section>
  )
}

type FlagCode = NonNullable<(typeof LLM_GROUPS)[number]["flag"]>

// 5-pointed star centred at (0, 0), outer radius 1, pointing up.
const FLAG_STAR = "M0 -1 .225 -.309 .951 -.309 .363 .118 .588 .809 0 .382 -.588 .809 -.363 .118 -.951 -.309 -.225 -.309Z"
const US_STAR_ROWS: readonly (readonly [number, readonly number[]])[] = [
  [2.2, [2.4, 6.13, 9.87, 13.6]],
  [4.6, [4.27, 8, 11.73]],
  [7, [2.4, 6.13, 9.87, 13.6]],
  [9.4, [4.27, 8, 11.73]],
  [11.8, [2.4, 6.13, 9.87, 13.6]],
]
const CN_SMALL_STARS: readonly (readonly [number, number, number])[] = [
  [10, 2, 23],
  [12, 4, 46],
  [12, 7, -2],
  [10, 9, 21],
]

// Inline 3:2 SVG flags so country headers render reliably on Windows without emoji font fallback.
function Flag({ code }: { code: FlagCode }) {
  if (code === "fr") {
    return (
      <svg className="flag" viewBox="0 0 30 20" aria-hidden="true">
        <rect width="10" height="20" fill="#0055a4" />
        <rect x="10" width="10" height="20" fill="#ffffff" />
        <rect x="20" width="10" height="20" fill="#ef4135" />
      </svg>
    )
  }
  if (code === "cn") {
    return (
      <svg className="flag" viewBox="0 0 30 20" aria-hidden="true">
        <rect width="30" height="20" fill="#de2910" />
        <path d={FLAG_STAR} fill="#ffde00" transform="translate(5 5) scale(3)" />
        {CN_SMALL_STARS.map(([x, y, angle]) => (
          <path key={`${x}-${y}`} d={FLAG_STAR} fill="#ffde00" transform={`translate(${x} ${y}) rotate(${angle})`} />
        ))}
      </svg>
    )
  }
  return (
    <svg className="flag" viewBox="0 0 39 26" aria-hidden="true">
      <rect width="39" height="26" fill="#ffffff" />
      <path d="M0 0h39v2H0zm0 4h39v2H0zm0 4h39v2H0zm0 4h39v2H0zm0 4h39v2H0zm0 4h39v2H0zm0 4h39v2H0z" fill="#b22234" />
      <rect width="16" height="14" fill="#3c3b6e" />
      {US_STAR_ROWS.map(([y, xs]) =>
        xs.map((x) => (
          <path key={`${x}-${y}`} d={FLAG_STAR} fill="#ffffff" transform={`translate(${x} ${y}) scale(0.85)`} />
        )),
      )}
    </svg>
  )
}

// The model families that matter most, grouped by country and openness, with hosting derived from the cloud table.
export function LlmFamilies({ t }: { t: Translate }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  return (
    <section className="arena guidance" aria-labelledby="llm-title">
      <div className="arena-head">
        <div>
          <h2 id="llm-title">{t("llm_families")}</h2>
          <p className="arena-note">{t("llm_families_note")}</p>
        </div>
      </div>
      <div className="table-wrap guidance-efforts reference-table reference-llms">
        <table>
          <thead>
            <tr>
              <th>{t("llm_models")}</th>
              <th>{t("harness_maker")}</th>
              <th>{t("llm_harness")}</th>
              <th>{t("llm_hosts")}</th>
              <th>{t("harness_note")}</th>
              <th>{t("llm_chips")}</th>
            </tr>
          </thead>
          {LLM_GROUPS.map((group) => (
            <tbody key={group.id}>
              <tr
                className="harness-group"
                data-flag={group.flag}
                style={{ "--brand": group.open ? "#16a34a" : "#64748b" } as CSSProperties}
              >
                <th colSpan={6} scope="colgroup">
                  <span className="arena-model">
                    {group.flag ? <Flag code={group.flag} /> : null}
                    {say(group.country)} · {group.label ? say(group.label) : t(group.open ? "llm_open" : "llm_closed")}
                  </span>
                </th>
              </tr>
              {group.rows.map((row) => (
                <tr key={row.model ?? row.harness?.name ?? row.owner}>
                  <td className="cloud-vendor" style={{ "--brand": row.color } as CSSProperties}>
                    {row.model ? (
                      <span className={row.major ? "model-tag major" : "model-tag"}>{row.model}</span>
                    ) : (
                      <span className="minor">—</span>
                    )}
                  </td>
                  <td>
                    <span className="owner-name">{row.owner}</span>
                  </td>
                  <td>
                    {row.harness ? (
                      <a href={row.harness.url} target="_blank" rel="noopener noreferrer">{row.harness.name}</a>
                    ) : (
                      <span className="minor">—</span>
                    )}
                  </td>
                  <td className="tags-cell">
                    {row.model ? (
                      <span className="model-tags">
                        {CLOUD_PLATFORMS.filter((cloud) => cloud.models.some((model) => model.name === row.model)).map((cloud) => (
                          <span key={cloud.platform} className="model-tag">{cloud.cloud}</span>
                        ))}
                      </span>
                    ) : (
                      <span className="minor">—</span>
                    )}
                  </td>
                  <td className="minor">{row.note && say(row.note)}</td>
                  <td className="minor">{row.chips ? say(row.chips) : "—"}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  )
}

// Coding agents without an LLM of their own, kept out of the LLM table because they have no model, hosting or chips to show.
export function IndependentHarnesses({ t }: { t: Translate }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  return (
    <section className="arena guidance" aria-labelledby="independent-title">
      <div className="arena-head">
        <div>
          <h2 id="independent-title">{t("independent_harnesses")}</h2>
          <p className="arena-note">{t("independent_harnesses_note")}</p>
        </div>
      </div>
      <div className="table-wrap guidance-efforts reference-table reference-independent">
        <table>
          <thead>
            <tr>
              <th>{t("harness_name")}</th>
              <th>{t("harness_maker")}</th>
              <th>{t("harness_note")}</th>
            </tr>
          </thead>
          <tbody>
            {INDEPENDENT_HARNESSES.map((row) => (
              <tr key={row.name}>
                <td className="cloud-vendor" style={{ "--brand": row.color } as CSSProperties}>
                  <a href={row.url} target="_blank" rel="noopener noreferrer">{row.name}</a>
                </td>
                <td>
                  <span className="owner-name">{row.owner}</span>
                </td>
                <td className="minor">{say(row.note)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}