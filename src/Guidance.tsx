import { useState, type CSSProperties } from "react"
import { providerById, type ProviderId, type Row } from "./bench"
import type { Translate } from "./language"
import { trendOf, trendRank, type AgentEcosystem } from "./reference-filter"
import { MarkedName } from "./MarkedName"
import { AGENT_MARKS, MARK_PATHS } from "./logos"
// Full-colour marks (LobeHub Icons 1.107.0 *-color); an img keeps each one's gradient ids to itself.
import claudeDuet from "./assets/marks/claude-duet.svg"
import deepmindColor from "./assets/marks/deepmind-color.svg"
import geminiColor from "./assets/marks/gemini-color.svg"
import metaColor from "./assets/marks/meta-color.svg"
import museColor from "./assets/marks/muse-color.svg"
import openaiMark from "./assets/marks/openai.svg"

import { AGENT_TOOL_ROLES, CLOUD_PLATFORMS, GUIDANCE, KEY_SHARE, LLM_GROUPS, LOCAL_TOOL_GROUPS, CLI_TERMS, EFFORT_LEVELS, PLAN_LINKS, PRICE_TABLE_EFFORTS, PRICES, SOURCES, isDailyModel, mapDailyChoice, type GuidanceModel, type Openness, type ShareNotes, type Text, type Price, type ToolRow } from "./guidance-data"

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

// Company and assistant marks per provider for the always-on assistant table; a missing
// entry means the icon set has no mark for it yet.
const COMPANY_MARK: Partial<Record<ProviderId, MarkProps>> = {
  claude: { d: MARK_PATHS.anthropic },
  codex: { src: openaiMark, adaptive: true },
  gemini: { src: deepmindColor },
  grok: { d: MARK_PATHS.spacex, viewBox: "40 0 2176 831", width: 28 },
  muse: { src: metaColor, adaptive: true },
}
const ASSISTANT_MARK: Partial<Record<ProviderId, MarkProps>> = {
  claude: { src: claudeDuet },
  codex: { d: MARK_PATHS.dots, color: "#94a3b8", adaptive: true },
  gemini: { src: geminiColor },
  grok: { d: MARK_PATHS.grokbot },
  muse: { src: museColor, adaptive: true },
}

function Swatch({ provider }: { provider: ProviderId }) {
  return <span className="swatch" style={{ background: providerById(provider).color }} />
}

function Money({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\$[\d.]+)/).map((bit, i) => (i % 2 ? <span key={i} className="guidance-money">{bit}</span> : bit))}
    </>
  )
}

// Layout only, the text is shown unchanged: the part up to the first colon is styled as the lead,
// and dollar amounts are set in the mono face used for numbers elsewhere.
function Rich({ text }: { text: string }) {
  const cut = text.search(/[:：]/) + 1
  return cut ? (
    <>
      <span className="guidance-lead">{text.slice(0, cut)}</span>
      <Money text={text.slice(cut)} />
    </>
  ) : (
    <Money text={text} />
  )
}

// One list row per model plus the vendor's intro line; the mapped daily choice gets highlighted.
function Rows({ intro, models, pickedId, t }: {
  intro?: Text
  models: readonly GuidanceModel[]
  pickedId?: string
  t: Translate
}) {
  const lang = t.language === "zh" ? 1 : 0
  const sep = t.language === "zh" ? "：" : ": "
  return (
    <ul className="guidance-rows">
      {intro ? <li><Rich text={intro[lang]} /></li> : null}
      {models.map((model) => (
        <li key={model.id} className={model.id === pickedId ? "guidance-pick" : undefined}>
          <span className="guidance-lead">{model.name}{sep}</span>
          <Money text={model.desc[lang]} />
        </li>
      ))}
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

// Bilingual notes from the Notion page with their source links; backticks mark commands.
function ShareList({ notes, lang }: { notes: ShareNotes; lang: "en" | "zh" }) {
  return (
    <>
      <ul className="key-share-list">
        {notes.items.map((item) => (
          <li key={item.lead.en}>
            {item.lead[lang]}
            {" · "}
            {item.body[lang].split(/`([^`]+)`/).map((part, index) => (
              index % 2 ? <code key={index}>{part}</code> : part
            ))}
          </li>
        ))}
      </ul>
      {notes.sources.length > 0 && (
        <p className="key-share-sources">
          {notes.sources.map((source, index) => (
            <span key={source.url}>
              {index > 0 && " · "}
              <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label[lang]}</a>
            </span>
          ))}
        </p>
      )}
    </>
  )
}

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

      <h3 className="guidance-label">{t("sol_choice_title")}</h3>
      <ul className="key-share-list">
        <li>{t("sol_choice_reason")}</li>
        <li>{t("sol_choice_report")}</li>
      </ul>
      <p className="key-share-sources">
        <a href="https://github.com/openai/codex/issues/70932" target="_blank" rel="noopener noreferrer">{t("sol_choice_issue")}</a>
        {" · "}
        <a href="https://github.com/openai/codex/issues/70932#issuecomment-8249184471" target="_blank" rel="noopener noreferrer">{t("sol_choice_followup")}</a>
      </p>

      <h3 className="guidance-label">{t("key_share_title")}</h3>
      <ShareList notes={KEY_SHARE} lang={shareLang} />
      {KEY_SHARE.signals && (
        <>
          <h3 className="guidance-label">{t("key_share_signals_title")}</h3>
          <ShareList notes={KEY_SHARE.signals} lang={shareLang} />
        </>
      )}

      <h3 className="guidance-label" id="cli-guidance-title">{t("cli_guidance")}</h3>
      <p className="arena-note">{t("effort_vendor_wording_note")}</p>
      <div className="table-wrap">
        <table className="guidance-table" aria-labelledby="cli-guidance-title" role="table">
          <thead>
            <tr>
              <th scope="col">{t("model_choice")}</th>
              <th scope="col">{t("effort_levels")}</th>
            </tr>
          </thead>
          {GUIDANCE.map(({ provider, intro, models }) => {
            const cli = CLI_TERMS[provider]
            const daily = mapDailyChoice(provider)
            return (
              <tbody key={provider} role="rowgroup">
                <tr role="row">
                  <th className="guidance-cli" scope="rowgroup" colSpan={2} role="rowheader">
                    <span className="arena-model">
                      {AGENT_MARKS[provider] ? <Mark {...AGENT_MARKS[provider]!} /> : null}
                      {cli.name}
                      <code className="effort-term">{cli.cli}</code>
                    </span>
                  </th>
                </tr>
                <tr role="row">
                  <td className="guidance-cell" role="cell">
                    <span className="guidance-mobile-label">{t("model_choice")}</span>
                    <Rows intro={intro} models={models} pickedId={daily?.id} t={t} />
                  </td>
                  <td className="guidance-cell guidance-effort-cell" role="cell">
                    <span className="guidance-mobile-label">{t("effort_levels")}</span>
                    <p className="effort-term">{daily ? `${daily.displayModel} · ${cli.effort}` : cli.effort}</p>
                    <ul className="guidance-rows">
                      {EFFORT_LEVELS.map((effort) => (
                        <li key={effort} className={daily?.effort === effort ? "guidance-pick" : undefined}>
                          <span className="guidance-lead">{effort}</span> · {t(`effort_${provider}_${effort}`)}
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              </tbody>
            )
          })}
        </table>
      </div>
      <div className="guidance-permissions">
        <p className="guidance-permissions-title">Permission</p>
        <ul>
          {GUIDANCE.map(({ provider }) => {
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
              <tr key={row.model} className={isDailyModel(row.provider, row.model) ? "on" : undefined}>
                <td>
                  <span className="arena-model">
                    <Swatch provider={row.provider} />
                    {row.model}
                  </span>
                </td>
                <td className={(value(row, "input") ?? 0) > PRICE_ALERT ? "num attention" : "num"}>{row.input}</td>
                <td className={(value(row, "output") ?? 0) > PRICE_ALERT ? "num attention" : "num"}>{row.output}</td>
                <td className={(scoreOf(row.model) ?? 0) >= SCORE_ALERT ? "num attention" : "num"}>{scoreOf(row.model)?.toFixed(1) ?? "—"}</td>
                <td>{row.effort ?? PRICE_TABLE_EFFORTS[row.model]}</td>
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

function ResidentAgents({ t, rows }: { t: Translate; rows: AgentEcosystem["residents"] }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  return (
    <section className="arena guidance" aria-labelledby="resident-title">
      <div className="arena-head">
        <div>
          <h2 id="resident-title">{t("resident_agents")}</h2>
        </div>
      </div>
      <div className="table-wrap guidance-efforts reference-table reference-resident" role="region" aria-labelledby="resident-title" tabIndex={0}>
        <table role="table">
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">{t("resident_vendor")}</th>
              <th scope="col" role="columnheader">{t("resident_agent")}</th>
              <th scope="col" role="columnheader">{t("resident_features")}</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map((row) => (
              <tr key={row.name} role="row">
                <td role="cell">
                  <span className="ref-cell-label" aria-hidden="true">{t("resident_vendor")}</span>
                  <span className="arena-model">
                    {COMPANY_MARK[row.provider] && <Mark {...COMPANY_MARK[row.provider]!} />}
                    {row.company ?? providerById(row.provider).creator}
                  </span>
                </td>
                <td role="cell">
                  <span className="ref-cell-label" aria-hidden="true">{t("resident_agent")}</span>
                  <span className="arena-model">
                    {ASSISTANT_MARK[row.provider] && <Mark {...ASSISTANT_MARK[row.provider]!} />}
                    <a href={row.url} target="_blank" rel="noopener noreferrer">{row.name}</a>
                  </span>
                </td>
                <td className="minor" role="cell">
                  <span className="ref-cell-label" aria-hidden="true">{t("resident_features")}</span>
                  {say(row.features)}
                  {row.items && (
                    <ul className="resident-list">
                      {row.items.map((item, i) => <li key={i}>{say(item)}</li>)}
                    </ul>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// Reference tables list multiple values as plain text, not tags.
const listSeparator = (t: Translate) => t.language === "zh" ? "、" : ", "
const listText = (t: Translate, items: readonly string[]) => items.join(listSeparator(t))

// Model hosting belongs with the model catalogue and cost comparison.
function ModelAccess({ t }: { t: Translate }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  return (
    <section className="arena guidance" aria-labelledby="model-access-title">
      <div className="arena-head">
        <div>
          <h2 id="model-access-title">{t("model_access")}</h2>
          <p className="arena-note">{t("cloud_platforms_note")}</p>
        </div>
      </div>
      <div className="table-wrap guidance-efforts reference-table reference-access">
        <table>
          <thead>
            <tr>
              <th scope="col">{t("model_access_product")}</th>
              <th scope="col">{t("harness_maker")}</th>
              <th scope="col">{t("model_access_details")}</th>
              <th scope="col">{t("harness_note")}</th>
            </tr>
          </thead>
          <tbody>
            {CLOUD_PLATFORMS.map((cloud) => (
              <tr key={cloud.platform}>
                <td className="cloud-vendor" style={{ "--brand": cloud.color } as CSSProperties}>
                  <a href={cloud.url} target="_blank" rel="noopener noreferrer">{cloud.platform}</a>
                </td>
                <td><span className="owner-name">{cloud.owner}</span></td>
                <td>
                  {cloud.models.map((model, index) => (
                    <span key={model.name}>
                      {index > 0 && listSeparator(t)}
                      {model.major ? <strong>{model.name}</strong> : model.name}
                      {model.preview && ` (${t("cloud_preview")})`}
                    </span>
                  ))}
                </td>
                <td className="minor">{cloud.note && say(cloud.note)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="readout"><a href="https://www.srgresearch.com/articles/cloud-market-growth-rate-surges-to-well-over-50-per-year-q3-revenues-reach-168-billion" target="_blank" rel="noopener noreferrer">Synergy Research</a></p>
    </section>
  )
}

function AgentGateways({ t, groups }: { t: Translate; groups: AgentEcosystem["gateways"] }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  return (
    <section className="arena guidance" aria-labelledby="gateway-title">
      <div className="arena-head">
        <div>
          <h2 id="gateway-title">{t("ai_gateways")}</h2>
          <p className="arena-note">{t("ai_gateways_note")}</p>
        </div>
      </div>
      <div className="table-wrap guidance-efforts reference-table reference-access" role="region" aria-labelledby="gateway-title" tabIndex={0}>
        <table role="table">
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">{t("model_access_product")}</th>
              <th scope="col" role="columnheader">{t("harness_maker")}</th>
              <th scope="col" role="columnheader">{t("gateway_details")}</th>
              <th scope="col" role="columnheader">{t("harness_note")}</th>
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group.id} id={`gateway-${group.id}`} role="rowgroup">
              <tr className="harness-group" style={{ "--brand": group.color } as CSSProperties} role="row">
                <th colSpan={4} scope="rowgroup" role="rowheader">{t(group.id === "hosted" ? "gateway_hosted" : "gateway_selfhosted")}</th>
              </tr>
              {group.gateways.map((row) => (
                <tr key={row.name} role="row">
                  <td className="cloud-vendor" style={{ "--brand": group.color } as CSSProperties} role="cell">
                    <a href={row.url} target="_blank" rel="noopener noreferrer">{row.name}</a>
                  </td>
                  <td role="cell"><span className="ref-cell-label" aria-hidden="true">{t("harness_maker")}</span><span className="owner-name">{row.maker}</span></td>
                  <td className="minor" role="cell"><span className="ref-cell-label" aria-hidden="true">{t("gateway_details")}</span>{say(row.basis)}</td>
                  <td className="minor" role="cell"><span className="ref-cell-label" aria-hidden="true">{t("harness_note")}</span>{say(row.note)}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="readout">{t("ai_gateways_sources")}</p>
    </section>
  )
}

function AgentTools({ t, groups }: { t: Translate; groups: AgentEcosystem["agentTools"] }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  return (
    <section className="arena guidance" aria-labelledby="harness-title">
      <div className="arena-head">
        <div>
          <h2 id="harness-title">{t("agent_tools")}</h2>
          <p className="arena-note">{t("agent_tools_note")}</p>
        </div>
      </div>
      <section className="ref-term-group agent-roles" aria-labelledby="agent-roles">
        <h3 id="agent-roles">{t("agent_roles")}</h3>
        <p className="arena-note">{t("agent_ticket")}</p>
        <dl className="ref-parts">
          {AGENT_TOOL_ROLES.map((role) => (
            <div key={role.id} id={`role-${role.id}`} className="ref-part">
              <dt>
                <strong>{role.name}</strong> · {say(role.title)}
                <span className="ref-part-note" lang="en">{role.fullName}</span>
              </dt>
              <dd>
                {say(role.definition)}
                <span className="ref-part-note">{say(role.example)}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="table-wrap guidance-efforts reference-table reference-harnesses" role="region" aria-labelledby="harness-title" tabIndex={0}>
        <table role="table">
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">{t("harness_name")}</th>
              <th scope="col" role="columnheader">{t("agent_purpose")}</th>
              <th scope="col" role="columnheader">{t("harness_surfaces")}</th>
              <th scope="col" role="columnheader">{t("harness_maker")}</th>
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group.id} id={`harness-${group.id}`} role="rowgroup">
              <tr className="harness-group" style={{ "--brand": "#64748b" } as CSSProperties} role="row">
                <th colSpan={4} scope="rowgroup" role="rowheader">{say(group.label)} <span className="agent-task">· {say(group.task)}</span></th>
              </tr>
              {[...group.tools].sort((a, b) => trendRank(a) - trendRank(b)).map((row) => (
                <tr key={row.name} role="row">
                  <td role="cell">
                    <MarkedName t={t} name={row.name} trend={trendOf(row)} url={row.url} />
                  </td>
                  <td className="minor" role="cell">
                    <span className="ref-cell-label" aria-hidden="true">{t("agent_purpose")}</span>
                    <strong className="agent-scenario">{say(row.scenario)}</strong>
                    {say(row.note)}
                  </td>
                  <td className="tags-cell" role="cell">
                    <span className="ref-cell-label" aria-hidden="true">{t("harness_surfaces")}</span>
                    {listText(t, row.surfaces.map((surface) => t(`harness_surface_${surface}`)))}
                  </td>
                  <td role="cell">
                    <span className="ref-cell-label" aria-hidden="true">{t("harness_maker")}</span>
                    <span className="owner-name">{row.maker}</span>
                    {row.author && <p className="effort-term">{row.author}</p>}
                    {(row.openness || row.models) && (
                      <p className="effort-term">{[
                        row.openness && t(`llm_${row.openness}`),
                        row.models && t(`agent_models_${row.models}`),
                      ].filter(Boolean).join(" · ")}</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <details className="arena-note">
        <summary>{t("agent_criteria")}</summary>
        <p>{t("agent_criteria_note")} <a href="https://survey.stackoverflow.co/2026/" target="_blank" rel="noopener noreferrer">Stack Overflow 2026</a></p>
      </details>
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

const OPENNESS_COLOR: Record<Openness, string> = { open: "#16a34a", partial: "#d97706", closed: "#64748b" }

function OpennessTag({ openness, t }: { openness: Openness; t: Translate }) {
  return (
    <span className="openness-tag" style={{ "--brand": OPENNESS_COLOR[openness] } as CSSProperties}>
      {t(`llm_${openness}`)}
    </span>
  )
}

// Well-known LLMs, grouped by country and by whether people use them in the cloud or run them locally.
function LlmFamilies({ t }: { t: Translate }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  return (
    <section className="arena guidance" aria-labelledby="llm-title">
      <div className="arena-head">
        <div>
          <h2 id="llm-title">{t("llm_families")}</h2>
          <p className="arena-note">{t("llm_families_note")}</p>
        </div>
      </div>
      <div className="table-wrap guidance-efforts reference-table reference-llms reference-llm-families">
        <table>
          <thead>
            <tr>
              <th>{t("llm_models")}</th>
              <th>{t("harness_maker")}</th>
              <th>{t("llm_openness")}</th>
              <th>{t("harness_note")}</th>
              <th>{t("llm_top")}</th>
              <th>{t("llm_latest")}</th>
            </tr>
          </thead>
          {LLM_GROUPS.map((group) => (
            <tbody key={group.id}>
              <tr className="harness-group" data-flag={group.flag}>
                <th colSpan={6} scope="colgroup">
                  <span className="arena-model">
                    <Flag code={group.flag} />
                    {t(`llm_country_${group.flag}`)} · {t(`llm_${group.kind}`)}
                  </span>
                </th>
              </tr>
              {group.rows.map((row) => (
                <tr key={row.model}>
                  <td className="cloud-vendor" style={{ "--brand": row.color } as CSSProperties}>
                    <span>{row.model}</span>
                  </td>
                  <td>
                    <span className="owner-name">{row.owner}</span>
                  </td>
                  <td className="openness-cell">
                    <OpennessTag openness={row.openness} t={t} />
                  </td>
                  <td className="minor">{row.note && say(row.note)}</td>
                  <td>{row.top}</td>
                  <td>{row.latest}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  )
}

// Popular tools to run local models, watch them, and the extras most people add.
function LocalTools({ t }: { t: Translate }) {
  return (
    <ToolTable
      t={t}
      id="local-tools"
      title={t("local_tools")}
      note={t("local_tools_note")}
      nameHeader={t("tool_name")}
      groups={LOCAL_TOOL_GROUPS.map((group) => ({ id: group.id, label: t(`local_tools_group_${group.id}`), tools: group.tools }))}
    />
  )
}

type ToolTableGroup = { id: string; label?: string; tools: readonly ToolRow[] }

function ToolTable({ t, id, title, note, nameHeader, groups }: { t: Translate; id: string; title: string; note?: string; nameHeader: string; groups: readonly ToolTableGroup[] }) {
  const titleId = `${id}-title`
  return (
    <section className="arena guidance" aria-labelledby={titleId}>
      <div className="arena-head">
        <div>
          <h2 id={titleId}>{title}</h2>
          {note ? <p className="arena-note">{note}</p> : null}
        </div>
      </div>
      <ToolDetailsTable t={t} id={id} nameHeader={nameHeader} groups={groups} />
    </section>
  )
}

export function ToolDetailsTable({ t, id, nameHeader, groups, showTrends }: { t: Translate; id: string; nameHeader: string; groups: readonly ToolTableGroup[]; showTrends?: boolean }) {
  const say = (text: Text) => text[t.language === "zh" ? 1 : 0]
  return (
    <div className={`table-wrap guidance-efforts reference-table reference-llms${showTrends ? " reference-agent-tools" : ""}`} tabIndex={0} role="region" aria-label={nameHeader}>
      <table role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">{nameHeader}</th>
            <th scope="col" role="columnheader">{t("resident_vendor")}</th>
            <th scope="col" role="columnheader">{t("llm_openness")}</th>
            <th scope="col" role="columnheader">{t("harness_note")}</th>
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.id} id={`${id}-${group.id}`} role="rowgroup">
            {group.label && (
              <tr className="harness-group" style={{ "--brand": "#64748b" } as CSSProperties} role="row">
                <th colSpan={4} scope="rowgroup" role="rowheader">{group.label}</th>
              </tr>
            )}
            {group.tools.map((row) => (
              <tr key={row.name} role="row">
                <td className="cloud-vendor" style={{ "--brand": "#64748b" } as CSSProperties} role="cell">
                  {showTrends
                    ? <MarkedName t={t} name={row.name} trend={trendOf(row)} url={row.url} />
                    : <a href={row.url} target="_blank" rel="noopener noreferrer">{row.name}</a>}
                </td>
                <td role="cell">{showTrends && <span className="ref-cell-label" aria-hidden="true">{t("resident_vendor")}</span>}<span className="owner-name">{row.owner}</span></td>
                <td className="openness-cell" role="cell">{showTrends && <span className="ref-cell-label" aria-hidden="true">{t("llm_openness")}</span>}<OpennessTag openness={row.openness} t={t} /></td>
                <td className="minor" role="cell">{showTrends && <span className="ref-cell-label" aria-hidden="true">{t("harness_note")}</span>}{say(row.note)}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  )
}

export function EcosystemSections({ t }: { t: Translate }) {
  return (
    <>
      <ModelAccess t={t} />
      <LlmFamilies t={t} />
      <LocalTools t={t} />
    </>
  )
}

export function AgentEcosystemSections({ t, ecosystem }: { t: Translate; ecosystem: AgentEcosystem }) {
  return (
    <>
      {ecosystem.agentTools.length > 0 && <AgentTools t={t} groups={ecosystem.agentTools} />}
      {ecosystem.gateways.length > 0 && <AgentGateways t={t} groups={ecosystem.gateways} />}
      {ecosystem.residents.length > 0 && <ResidentAgents t={t} rows={ecosystem.residents} />}
    </>
  )
}
