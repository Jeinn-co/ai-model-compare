import type { Translate } from "./language"
import { TREND_LABEL, type Trend } from "./reference-filter"

export function MarkedName({ t, trend, name, url, description }: { t: Translate; trend: Trend; name: string; url?: string; description?: string }) {
  const label = t(TREND_LABEL[trend])
  const content = <><span className="ref-signal" aria-hidden="true" />{name}<span className="ref-visually-hidden"> ({label})</span></>
  return <span className={`ref-mark ref-name ${trend}`} title={description ? `${description} · ${label}` : label}>
    {url ? <a href={url} target="_blank" rel="noopener noreferrer">{content}</a> : content}
  </span>
}
