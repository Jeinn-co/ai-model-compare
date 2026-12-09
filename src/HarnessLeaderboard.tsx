import type { Translate } from "./language"
import { useEffect, useMemo, useState } from "react"

type HarnessRow = {
  id: string
  rank: number
  overallRank: number
  name: string
  vendor: string
  color: string
  overall: number
  macro: number
  tb21: number | null
  deepswe: number | null
  cost: number | null
  trials: number
  version: string | null
  lens?: string
}

type SortBy = "macro" | "overall"

const SOURCE_URL = "https://huggingface.co/spaces/harness-hub/harness-leaderboard"
const TOP = 10

const pct = (value: number | null) => (value == null ? "—" : `${value.toFixed(1)}%`)
const usd = (value: number | null) => (value == null ? "—" : `$${value.toFixed(2)}`)

// Hugging Face Harness Leaderboard: fixes open-weight models and reasoning effort,
// varying only the CLI coding-agent harness across Terminal-Bench 2.1 and DeepSWE.
export default function HarnessLeaderboard({ t }: { t: Translate }) {
  const [rows, setRows] = useState<HarnessRow[] | null>(null)
  const [version, setVersion] = useState<string | null>(null)
  const [models, setModels] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [sortBy, setSortBy] = useState<SortBy>("macro")
  const [all, setAll] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const url = import.meta.env.DEV ? "/api/bench?source=harness" : `${import.meta.env.BASE_URL}data/harness.json`
    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json()) as { rows?: HarnessRow[]; version?: string | null; models?: string[]; error?: string }
        if (!response.ok || !body.rows?.length) throw new Error(body.error ?? String(response.status))
        setRows(body.rows)
        setVersion(body.version ?? null)
        setModels(Array.isArray(body.models) ? body.models : [])
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Failed to load")
      })
    return () => controller.abort()
  }, [])

  const listed = useMemo(() => {
    const copy = [...(rows ?? [])]
    if (sortBy === "overall") {
      copy.sort((a, b) => (a.overallRank || 999) - (b.overallRank || 999) || b.overall - a.overall || a.name.localeCompare(b.name))
    } else {
      copy.sort((a, b) => b.macro - a.macro || (a.rank || 999) - (b.rank || 999) || a.name.localeCompare(b.name))
    }
    return copy
  }, [rows, sortBy])

  const shown = all ? listed : listed.slice(0, TOP)

  return (
    <section className="arena" aria-labelledby="harness-leaderboard-title">
      <div className="arena-head">
        <div>
          <p className="eyebrow">Hugging Face Harness Leaderboard</p>
          <h2 id="harness-leaderboard-title">{t("harness_leaderboard")}</h2>
          <p className="arena-note">{t("harness_leaderboard_note")}</p>
        </div>
        <div className="segmented" role="group" aria-label={t("harness_leaderboard")}>
          {(["macro", "overall"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className={mode === sortBy ? "segment on" : "segment"}
              aria-pressed={mode === sortBy}
              onClick={() => {
                setSortBy(mode)
                setAll(false)
              }}
            >
              {t(mode === "macro" ? "harness_lb_sort_macro" : "harness_lb_sort_overall")}
            </button>
          ))}
        </div>
      </div>

      {error && !rows ? (
        <div className="table-wrap arena-empty">{t("harness_leaderboard_error")} ({error}).</div>
      ) : !rows ? (
        <div className="table-wrap arena-empty">{t("harness_leaderboard_loading")}</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="num">{t("rank")}</th>
                <th>{t("harness_name")}</th>
                <th className="num">{t("harness_lb_macro")}</th>
                <th className="num">{t("harness_lb_overall")}</th>
                <th className="num minor">TB 2.1</th>
                <th className="num minor">DeepSWE</th>
                <th className="num minor">{t("harness_lb_cost")}</th>
                <th className="minor">{t("harness_lb_version")}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.id}>
                  <td className="num">{sortBy === "overall" ? row.overallRank : row.rank}</td>
                  <td>
                    <span className="arena-model">
                      <span className="swatch" style={{ background: row.color }} />
                      {row.lens ? (
                        <a href={row.lens} target="_blank" rel="noopener noreferrer">{row.name}</a>
                      ) : (
                        row.name
                      )}
                      {row.vendor ? <span className="effort-term">{row.vendor}</span> : null}
                    </span>
                  </td>
                  <td className={sortBy === "macro" ? "num arena-score" : "num"}>{pct(row.macro)}</td>
                  <td className={sortBy === "overall" ? "num arena-score" : "num"}>{row.overall.toFixed(1)}</td>
                  <td className="num minor">{pct(row.tb21)}</td>
                  <td className="num minor">{pct(row.deepswe)}</td>
                  <td className="num minor">{usd(row.cost)}</td>
                  <td className="minor">{row.version ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="readout">
        <span>
          {models.length
            ? t("harness_leaderboard_models", { count: models.length, models: models.join(" · ") })
            : t("harness_leaderboard_footer")}
        </span>
        {version ? <span>{t("published")} {version}</span> : null}
        <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">huggingface.co/spaces/harness-hub/harness-leaderboard</a>
        {listed.length > TOP ? (
          <button type="button" className="segment" onClick={() => setAll((value) => !value)}>
            {all ? t("arena_show_top", { count: TOP }) : t("arena_show_all", { count: listed.length })}
          </button>
        ) : null}
      </p>
    </section>
  )
}
