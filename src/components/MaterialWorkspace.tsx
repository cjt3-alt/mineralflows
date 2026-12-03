import { useEffect, useState } from 'react'
import registry from '../../etl/gmis/registry.json'
import priceFeed from '../../public/data/gmis_prices.json'
import thaiFeed from '../../public/data/gmis_thailand.json'
import { fetchThaiTrade, thaiTradeUrl, type ThaiTradeResult } from '../data/thailandLive.ts'

export interface MapCoverage {
  flowCount: number
  siteCount: number
  latestTradeYear: number | null
}

export interface MaterialWorkspaceProps {
  selectedId: string
  onSelect: (id: string) => void
  onOpenMap: () => void
  mapCoverage: Readonly<Record<string, MapCoverage>>
}

const materialKinds: Record<string, string> = {
  element: 'Element',
  alloy: 'Alloy',
  material_family: 'Material family',
}

const stageNames: Record<string, string> = {
  ore_and_concentrate: 'Ore and concentrate',
  primary_metal: 'Primary metal',
  refined_metal: 'Refined metal',
  unwrought_metal: 'Unwrought metal',
  unwrought_alloy: 'Unwrought alloy',
  semi_finished: 'Semi-finished',
  other_articles: 'Other articles',
}

const sourceNotes: Record<string, { text: string; url: string; label: string }> = {
  steel: {
    text: 'Worldsteel publishes monthly crude steel production. This is a production measure, not a steel price or trade route.',
    url: 'https://worldsteel.org/data/steel-data-viewer/',
    label: 'Worldsteel data viewer',
  },
  titanium: {
    text: 'USGS publishes annual titanium mineral concentrate and titanium metal statistics. These are different production stages.',
    url: 'https://www.usgs.gov/centers/national-minerals-information-center/mineral-commodity-summaries',
    label: 'USGS mineral summaries',
  },
  brass: {
    text: 'Brass has trade categories for copper-zinc alloys, but no standalone price or production feed is published here yet.',
    url: 'https://comtrade.un.org/en/api-docs',
    label: 'UN Comtrade API',
  },
}

function quantityText(basis: string): string {
  return basis === 'reported_net_weight_of_ore'
    ? 'Ore or concentrate mass'
    : 'Reported net weight'
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

export function MaterialWorkspace({
  selectedId,
  onSelect,
  onOpenMap,
  mapCoverage,
}: MaterialWorkspaceProps) {
  const selected = (registry.materials.find((material) => material.id === selectedId) ?? registry.materials[0])!
  const [liveTrade, setLiveTrade] = useState<{ key: string; result?: ThaiTradeResult; error?: boolean } | null>(null)
  const [refreshToken, setRefreshToken] = useState(0)
  const requestKey = `${selected.id}:${refreshToken}`
  const checking = liveTrade?.key !== requestKey
  const liveError = liveTrade?.key === requestKey && liveTrade.error === true
  useEffect(() => {
    const controller = new AbortController()
    const codes = registry.entries.filter((entry) => entry.metal === selected.id)
    fetchThaiTrade(selected.id, codes, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        if (result.period < thaiFeed.period) throw new Error('Live API returned an older period than the saved snapshot')
        setLiveTrade({ key: requestKey, result })
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setLiveTrade({ key: requestKey, error: true })
      })
    return () => controller.abort()
  }, [selected.id, requestKey])
  useEffect(() => {
    const timer = window.setInterval(() => setRefreshToken((current) => current + 1), 60 * 60 * 1000)
    return () => window.clearInterval(timer)
  }, [])
  const entries = registry.entries.filter((entry) => entry.metal === selected.id)
  const coverage = mapCoverage[selected.id]
  const hasMapData = !!coverage && (coverage.flowCount > 0 || coverage.siteCount > 0)
  const prices = priceFeed.observations.filter((item) => item.material === selected.id)
  const latestPrice = prices.at(-1)
  const recentPrices = prices.slice(-6).reverse()
  const sourceNote = sourceNotes[selected.id]
  const currentLive = liveTrade?.key === requestKey ? liveTrade.result : null
  const thaiRecords = currentLive?.records ?? thaiFeed.records.filter((item) => item.material === selected.id)
  const thaiPeriod = currentLive?.period ?? thaiFeed.period
  const thaiChecked = currentLive
    ? `Live API checked ${new Date(currentLive.checkedAt).toLocaleString()}`
    : `Saved snapshot checked ${thaiFeed.retrieved_at}`
  const thaiRecord = (code: string, direction: string) =>
    thaiRecords.find((item) => item.hs_code === code && item.direction === direction)

  return (
    <main id="materials" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto bg-void px-4 py-6 text-ink sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="border-b border-line pb-5">
          <h2 className="font-display text-xl font-semibold">Thailand metal trade</h2>
          <p className="mt-1 text-sm text-dim">
            Monthly imports and exports by HS category, with benchmark prices and map coverage kept separate.
          </p>
        </div>

        <div className="grid gap-8 py-6 md:grid-cols-[14rem_minmax(0,1fr)]">
          <nav aria-label="Materials" className="border-b border-line pb-4 md:border-r md:border-b-0 md:pr-5">
            <ul className="grid grid-cols-2 gap-1 sm:grid-cols-4 md:grid-cols-1">
              {registry.materials.map((material) => {
                const available = mapCoverage[material.id]
                const published = !!available && (available.flowCount > 0 || available.siteCount > 0)
                return (
                  <li key={material.id}>
                    <button
                      type="button"
                      aria-current={material.id === selected.id ? 'page' : undefined}
                      onClick={() => onSelect(material.id)}
                      className={`w-full border-l-2 px-3 py-2 text-left text-sm transition-colors hover:bg-surface-raised ${
                        material.id === selected.id
                          ? 'border-accent bg-surface text-ink'
                          : 'border-transparent text-dim'
                      }`}
                    >
                      <span className="block font-medium">{material.name}</span>
                      <span className="block text-xs text-muted">
                        {published ? 'Thai trade · map routes' : 'Thai import/export data'}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </nav>

          <section aria-labelledby="material-title" className="min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
              <div>
                <h3 id="material-title" className="font-display text-2xl font-semibold">
                  {selected.name}
                </h3>
                <p className="mt-1 text-sm text-muted">{materialKinds[selected.kind]}</p>
              </div>
              {hasMapData && (
                <button
                  type="button"
                  onClick={onOpenMap}
                  className="border border-line-strong px-3 py-1.5 text-sm text-ink hover:border-accent"
                >
                  View Thailand map →
                </button>
              )}
            </div>

            <p className="max-w-3xl border-b border-line py-5 text-sm text-dim">{selected.scope_note}</p>

            <div className="border-b border-line py-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold">Thailand imports and exports</h4>
                <div className="flex items-center gap-3">
                  <span role="status" className="text-xs text-muted">{thaiPeriod} · {thaiChecked}{checking ? ' · checking source…' : ''}</span>
                  <button type="button" onClick={() => setRefreshToken((current) => current + 1)} disabled={checking} className="border border-line-strong px-2 py-1 text-xs text-ink hover:border-accent disabled:text-muted">Refresh now</button>
                </div>
              </div>
              <p className="mt-2 max-w-3xl text-sm text-dim">
                Latest published monthly trade value in USD, grouped by HS 2022 category. The table checks Thailand's Ministry of Commerce API on load and hourly. Categories represent different product forms and are not added together.
              </p>
              {liveError && <p className="mt-2 text-xs text-alert">Live source unavailable; showing the saved snapshot. Use Refresh now to retry.</p>}
              <div className="mt-4 overflow-x-auto border-y border-line">
                <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                  <thead className="text-xs text-muted"><tr><th className="py-2 pr-4 font-medium">HS category</th><th className="py-2 pr-4 text-right font-medium">Imports · month</th><th className="py-2 pr-4 text-right font-medium">Exports · month</th><th className="py-2 pr-4 text-right font-medium">Imports · YTD</th><th className="py-2 text-right font-medium">Exports · YTD</th></tr></thead>
                  <tbody>{entries.map((entry) => {
                    const imports = thaiRecord(entry.hs_code, 'import')
                    const exports = thaiRecord(entry.hs_code, 'export')
                    return <tr key={entry.hs_code} className="border-t border-line align-top">
                      <th scope="row" className="py-3 pr-4 font-normal"><span className="font-mono text-xs text-ink">{entry.hs_code}</span><span className="mt-1 block max-w-[15rem] text-xs text-dim">{entry.description}</span><span className="mt-1 block text-xs font-normal"><a href={thaiTradeUrl('import', thaiPeriod, entry.hs_code)} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-2">Import source ↗</a><span className="mx-2 text-muted">·</span><a href={thaiTradeUrl('export', thaiPeriod, entry.hs_code)} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-2">Export source ↗</a></span></th>
                      <td className="py-3 pr-4 text-right tabular-nums">{imports ? usd.format(imports.value_usd) : '—'}</td>
                      <td className="py-3 pr-4 text-right tabular-nums">{exports ? usd.format(exports.value_usd) : '—'}</td>
                      <td className="py-3 pr-4 text-right tabular-nums text-dim">{imports ? usd.format(imports.ytd_value_usd) : '—'}</td>
                      <td className="py-3 text-right tabular-nums text-dim">{exports ? usd.format(exports.ytd_value_usd) : '—'}</td>
                    </tr>
                  })}</tbody>
                </table>
              </div>
              <p className="mt-3 text-xs text-muted">YTD: January through {thaiPeriod}. This is trade value, not metal weight, domestic consumption, or a full-material total. Exports may include re-exports.</p>
              <a href={thaiFeed.source_url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs text-accent underline underline-offset-2">Thailand Ministry of Commerce source ↗</a>
            </div>

            <div className="border-b border-line py-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold">Monthly benchmark price</h4>
                <span className="text-xs text-muted">World Bank Pink Sheet · checked {priceFeed.retrieved_at}</span>
              </div>
              {latestPrice ? (
                <>
                  <p className="mt-3 font-display text-2xl font-semibold tabular-nums">
                    {latestPrice.value.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                    <span className="ml-2 font-sans text-sm font-normal text-dim">{latestPrice.unit}</span>
                  </p>
                  <p className="mt-1 text-xs text-muted">{latestPrice.period} monthly average; published after the month ended.</p>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[340px] border-collapse text-left text-xs">
                      <thead><tr className="border-b border-line text-muted"><th className="py-2 font-medium">Month</th><th className="py-2 text-right font-medium">Price</th></tr></thead>
                      <tbody>{recentPrices.map((item) => <tr key={item.period} className="border-b border-line"><td className="py-2">{item.period}</td><td className="py-2 text-right tabular-nums">{item.value.toLocaleString('en-US', { maximumFractionDigits: 2 })}</td></tr>)}</tbody>
                    </table>
                  </div>
                  <a href={priceFeed.source_url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs text-accent underline underline-offset-2">World Bank source ↗</a>
                </>
              ) : (
                <p className="mt-2 text-sm text-dim">No World Bank Pink Sheet price series for {selected.name.toLowerCase()}.</p>
              )}
              {sourceNote && <p className="mt-3 text-sm text-dim">{sourceNote.text} <a href={sourceNote.url} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-2">{sourceNote.label} ↗</a></p>}
            </div>

            <div className="grid gap-5 border-b border-line py-5 sm:grid-cols-2">
              <div>
                <h4 className="text-sm font-semibold">Published map</h4>
                {hasMapData ? (
                  <p className="mt-2 text-sm text-dim">
                    {coverage.flowCount} trade routes and {coverage.siteCount} sites
                    {coverage.latestTradeYear !== null ? `; latest trade year ${coverage.latestTradeYear}` : ''}.
                    These are the existing MineralFlows records.
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-dim">No published map dataset for this material.</p>
                )}
              </div>
              <div>
                <h4 className="text-sm font-semibold">UN Comtrade ingestion</h4>
                <p className="mt-2 text-sm text-dim">
                  Codes configured for local retrieval. Retrieved observations are not published in this GUI.
                </p>
              </div>
            </div>

            <div className="py-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold">HS 2022 trade categories</h4>
                <span className="text-xs text-muted">{entries.length} starter codes · valid from 2022</span>
              </div>
              <div className="mt-3 overflow-x-auto border-y border-line">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead className="text-xs text-muted">
                    <tr>
                      <th scope="col" className="py-2 pr-4 font-medium">Code</th>
                      <th scope="col" className="py-2 pr-4 font-medium">Stage</th>
                      <th scope="col" className="py-2 pr-4 font-medium">Category</th>
                      <th scope="col" className="py-2 font-medium">Weight basis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) => (
                      <tr key={entry.hs_code} className="border-t border-line align-top">
                        <th scope="row" className="py-3 pr-4 font-mono text-xs font-medium text-ink">
                          {entry.hs_code}
                        </th>
                        <td className="py-3 pr-4 text-dim">{stageNames[entry.stage] ?? entry.stage}</td>
                        <td className="py-3 pr-4 text-dim">{entry.description}</td>
                        <td className="py-3 text-dim">{quantityText(entry.quantity_basis)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-xs text-muted">
                Weight is the reported commodity mass, not pure metal content. Different stages are not summed.
              </p>
              <a
                href={registry.source_url}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block text-xs text-accent underline underline-offset-2 hover:text-ink"
              >
                WCO HS 2022 definitions ↗
              </a>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
