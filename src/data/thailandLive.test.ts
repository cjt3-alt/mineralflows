import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchThaiTrade, thaiTradeUrl } from './thailandLive.ts'

afterEach(() => vi.unstubAllGlobals())

const partner = (year: number, month: number, country: string, value: string, ytd: string) => ({
  year: String(year),
  month: String(month),
  country_code: country,
  country_name_en: country,
  value_usd: value,
  acc_value_usd: ytd,
})

describe('Thailand live trade', () => {
  it('skips an unpublished zero-placeholder month and fetches both directions for each code', async () => {
    const calls: URL[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: URL) => {
      const url = new URL(input)
      calls.push(url)
      const month = Number(url.searchParams.get('month'))
      const code = url.searchParams.get('hs_code')
      const isImport = url.pathname.includes('/import')
      const rows = month === 11
        ? [partner(2026, 11, 'US', '0', '0')]
        : code === '710812' && isImport
          ? [partner(2026, 10, 'US', '10', '100'), partner(2026, 10, 'JP', '20', '200')]
          : [partner(2026, 10, 'US', '5', '50')]
      return { ok: true, json: async () => rows }
    }))

    const result = await fetchThaiTrade('gold', [
      { hs_code: '710812', stage: 'unwrought_metal' },
      { hs_code: '710813', stage: 'semi_finished' },
    ], undefined, new Date('2026-12-03T00:00:00Z'))

    expect(result.period).toBe('2026-10')
    expect(result.records).toHaveLength(4)
    expect(result.records.find((row) => row.hs_code === '710812' && row.direction === 'import')).toMatchObject({
      value_usd: 30,
      ytd_value_usd: 300,
      partner_count: 2,
    })
    expect(calls).toHaveLength(6)
    expect(calls.every((url) => url.searchParams.get('limit') === '0')).toBe(true)
    expect(thaiTradeUrl('export', '2026-10', '710812')).toContain('exportharmonizecountries?year=2026&month=10&hs_code=710812&limit=0')
  })

  it('rejects missing values rather than converting them to zero', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => [partner(2026, 10, 'US', '', '10')],
    })))
    await expect(fetchThaiTrade('gold', [{ hs_code: '710812', stage: 'unwrought_metal' }], undefined, new Date('2026-11-03T00:00:00Z'))).rejects.toThrow('missing trade value')
  })
})
