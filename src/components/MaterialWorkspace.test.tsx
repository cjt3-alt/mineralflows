// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MaterialWorkspace, type MapCoverage } from './MaterialWorkspace.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const coverage: Record<string, MapCoverage> = {
  copper: { flowCount: 500, siteCount: 120, latestTradeYear: 2024 },
}

describe('material workspace', () => {
  it('shows missing public data without presenting local trade samples as published', () => {
    render(
      <MaterialWorkspace
        selectedId="gold"
        onSelect={vi.fn()}
        onOpenMap={vi.fn()}
        mapCoverage={coverage}
      />,
    )
    expect(screen.getByRole('heading', { name: 'Gold' })).toBeTruthy()
    expect(screen.getByText('No published map dataset for this material.')).toBeTruthy()
    expect(screen.getByText(/Retrieved observations are not published in this GUI/)).toBeTruthy()
    expect(screen.getAllByText('710812')).toHaveLength(2)
    expect(screen.getByRole('heading', { name: 'Thailand imports and exports' })).toBeTruthy()
    expect(screen.getByText(/monthly average; published after the month ended/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /View Thailand map/ })).toBeNull()
  })

  it('lets a user select materials and open the existing copper map', async () => {
    const onSelect = vi.fn()
    const onOpenMap = vi.fn()
    const user = userEvent.setup()
    render(
      <MaterialWorkspace
        selectedId="copper"
        onSelect={onSelect}
        onOpenMap={onOpenMap}
        mapCoverage={coverage}
      />,
    )
    expect(screen.getByText(/500 trade routes and 120 sites/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /Brass/ }))
    expect(onSelect).toHaveBeenCalledWith('brass')
    await user.click(screen.getByRole('button', { name: /View Thailand map/ }))
    expect(onOpenMap).toHaveBeenCalledOnce()
  })

  it('labels brass as having no benchmark price without treating its trade codes as observations', () => {
    render(
      <MaterialWorkspace selectedId="brass" onSelect={vi.fn()} onOpenMap={vi.fn()} mapCoverage={coverage} />,
    )
    expect(screen.getByText('No World Bank Pink Sheet price series for brass.')).toBeTruthy()
    expect(screen.getByText(/No published map dataset for this material/)).toBeTruthy()
  })

  it('keeps the dated snapshot visible when the live API is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('network unavailable'))))
    render(<MaterialWorkspace selectedId="silver" onSelect={vi.fn()} onOpenMap={vi.fn()} mapCoverage={coverage} />)
    await waitFor(() => expect(screen.getByText(/Live source unavailable; showing the saved snapshot/)).toBeTruthy())
    expect(screen.getByRole('status').textContent).toContain('Saved snapshot checked')
    expect(screen.getByRole('button', { name: 'Refresh now' })).toBeTruthy()
  })
})
