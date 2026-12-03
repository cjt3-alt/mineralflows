/** Direct read of the Thailand Ministry of Commerce's published monthly HS trade API. */

export interface ThaiTradeRecord {
  material: string
  hs_code: string
  stage: string
  direction: 'import' | 'export'
  partner_count: number
  value_usd: number
  ytd_value_usd: number
  top_partners: { country_code: string; country_name: string; value_usd: number; ytd_value_usd: number }[]
}

export interface ThaiTradeResult {
  period: string
  checkedAt: string
  records: ThaiTradeRecord[]
}

interface ApiRow {
  year: string
  month: string
  country_code: string
  country_name_en: string
  value_usd: string
  acc_value_usd: string
}

const API = 'https://tradereport.moc.go.th/api/'

export function thaiTradeUrl(direction: 'import' | 'export', period: string, code: string): string {
  const [year, month] = period.split('-')
  const url = new URL(`${API}${direction}harmonizecountries`)
  url.search = new URLSearchParams({ year: year ?? '', month: String(Number(month)), hs_code: code, limit: '0' }).toString()
  return url.toString()
}

function previousMonth(year: number, month: number): [number, number] {
  return month === 1 ? [year - 1, 12] : [year, month - 1]
}

async function fetchRows(
  direction: 'import' | 'export',
  year: number,
  month: number,
  code: string,
  signal?: AbortSignal,
): Promise<ApiRow[]> {
  const url = new URL(`${API}${direction}harmonizecountries`)
  url.search = new URLSearchParams({ year: String(year), month: String(month), hs_code: code, limit: '0' }).toString()
  const response = await fetch(url, { signal: signal ?? null, cache: 'no-store' })
  if (!response.ok) throw new Error(`Thai trade API returned ${response.status}`)
  const rows: unknown = await response.json()
  if (!Array.isArray(rows)) throw new Error('Thai trade API returned a non-list response')
  for (const row of rows) {
    if (typeof row !== 'object' || row === null ||
      String(row.year) !== String(year) || String(row.month) !== String(month)) {
      throw new Error('Thai trade API returned a different period')
    }
  }
  return rows as ApiRow[]
}

function number(value: string): number {
  if (typeof value !== 'string' || value.trim() === '') throw new Error('Thai trade API returned a missing trade value')
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error('Thai trade API returned an invalid trade value')
  return parsed
}

function summarize(rows: ApiRow[], material: string, code: string, stage: string, direction: 'import' | 'export'): ThaiTradeRecord {
  if (rows.length === 0) throw new Error(`Thai trade API has no ${direction} rows for ${code}`)
  const seen = new Set<string>()
  const partners = rows.map((row) => {
    const country = String(row.country_code ?? '').trim()
    if (!country || seen.has(country)) throw new Error(`Thai trade API has a missing or duplicate partner for ${code}`)
    seen.add(country)
    return {
      country_code: country,
      country_name: String(row.country_name_en ?? '').trim(),
      value_usd: number(row.value_usd),
      ytd_value_usd: number(row.acc_value_usd),
    }
  })
  partners.sort((a, b) => b.value_usd - a.value_usd || a.country_code.localeCompare(b.country_code))
  return {
    material,
    hs_code: code,
    stage,
    direction,
    partner_count: partners.length,
    value_usd: partners.reduce((total, partner) => total + partner.value_usd, 0),
    ytd_value_usd: partners.reduce((total, partner) => total + partner.ytd_value_usd, 0),
    top_partners: partners.slice(0, 5),
  }
}

export async function fetchThaiTrade(
  material: string,
  entries: readonly { hs_code: string; stage: string }[],
  signal?: AbortSignal,
  now = new Date(),
): Promise<ThaiTradeResult> {
  let [year, month] = previousMonth(now.getUTCFullYear(), now.getUTCMonth() + 1)
  let found = false
  for (let attempt = 0; attempt < 4; attempt++) {
    const probe = await fetchRows('import', year, month, '710812', signal)
    if (probe.some((row) => number(row.value_usd) > 0)) {
      found = true
      break
    }
    ;[year, month] = previousMonth(year, month)
  }
  if (!found) throw new Error('Thai trade API has no published month in the latest four months')

  const queries = entries.flatMap((entry) => (['import', 'export'] as const).map(async (direction) =>
    summarize(
      await fetchRows(direction, year, month, entry.hs_code, signal),
      material,
      entry.hs_code,
      entry.stage,
      direction,
    ),
  ))
  const records = await Promise.all(queries)
  return {
    period: `${year}-${String(month).padStart(2, '0')}`,
    checkedAt: new Date().toISOString(),
    records,
  }
}
