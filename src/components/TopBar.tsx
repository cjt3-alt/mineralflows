import type { Mineral } from '../data/schema.ts'

/**
 * The navigation: a wordmark and the method. The map's own controls (lens, search) live on the map. Nothing decorative. An
 * earlier version carried a live UTC clock, a "dataset loaded" light and a
 * classification banner; none of them said anything true or useful, and they
 * made a page of public data look like it was cosplaying a command centre.
 *
 * With one mineral active, it is named quietly beside the wordmark; with
 * several, the names become the toggles. Chips are driven entirely by
 * `minerals.json`, so a mineral appears here by switching it on in the data.
 */

export interface TopBarProps {
  workspace: 'map' | 'materials'
  onChangeWorkspace: (workspace: 'map' | 'materials') => void
  minerals: Mineral[]
  /** Empty means every mineral is showing. */
  selectedMineralIds: string[]
  onToggleMineral: (id: string) => void
  onClearMinerals: () => void
  /** The trade year on screen, from the flows. */
  dataYear: number | null
  onOpenAbout: () => void
  compact?: boolean
}

/** The gap, drawn: mined (a ring) and refined (a disc), joined. The same glyph as the dumbbell chart. */
function Mark() {
  return (
    <svg aria-hidden="true" width="28" height="16" viewBox="0 0 28 16" className="shrink-0">
      <line x1="7" y1="8" x2="19" y2="8" stroke="var(--mf-line-strong)" strokeWidth="1.5" />
      <circle cx="4.5" cy="8" r="3.5" fill="none" stroke="var(--mf-text-dim)" strokeWidth="1.75" />
      <circle cx="21.5" cy="8" r="5" fill="var(--mf-accent)" />
    </svg>
  )
}

export function TopBar({
  workspace,
  onChangeWorkspace,
  minerals,
  selectedMineralIds,
  onToggleMineral,
  onClearMinerals,
  dataYear,
  onOpenAbout,
  compact = false,
}: TopBarProps) {
  const showingAll = selectedMineralIds.length === 0
  const single = minerals.length === 1 ? minerals[0] : undefined

  return (
    <header
      className={`flex h-12 shrink-0 items-center border-b border-line bg-void px-4 sm:px-8 ${compact ? 'gap-3' : 'gap-5'}`}
    >
      <div className="flex items-center gap-2.5">
        <Mark />
        <h1
          className="font-display whitespace-nowrap text-ink uppercase"
          style={{
            fontSize: compact ? '0.75rem' : '0.9375rem',
            letterSpacing: compact ? '0.02em' : '0.04em',
            fontStretch: compact ? '112%' : '125%',
            fontWeight: 600,
          }}
        >
          GMIS
        </h1>
      </div>

      <nav aria-label="Main navigation" className="flex h-full items-stretch gap-1">
        {(['map', 'materials'] as const).map((item) => (
          <button
            key={item}
            type="button"
            aria-current={workspace === item ? 'page' : undefined}
            onClick={() => onChangeWorkspace(item)}
            className={`border-b-2 px-2 text-xs transition-colors sm:px-3 sm:text-sm ${
              workspace === item
                ? 'border-accent text-ink'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {item === 'map' ? 'Map' : 'Thailand trade'}
          </button>
        ))}
      </nav>

      {workspace === 'map' && !compact && single && (
        <p className="hud-label hidden items-center gap-2 whitespace-nowrap text-muted lg:flex">
          <span
            aria-hidden="true"
            className="inline-block h-1.5 w-1.5"
            style={{ backgroundColor: single.color }}
          />
          {single.name}
          {dataYear !== null && <span className="text-line-strong">/</span>}
          {dataYear !== null && <span>Trade {dataYear}</span>}
        </p>
      )}

      {workspace === 'map' && minerals.length > 1 && (
        <div className="flex min-w-0 flex-wrap items-center gap-1.5" role="group" aria-label="Minerals">
          {minerals.map((mineral) => {
            const pressed = !showingAll && selectedMineralIds.includes(mineral.id)
            return (
              <button
                key={mineral.id}
                type="button"
                aria-pressed={pressed}
                onClick={() => onToggleMineral(mineral.id)}
                className="toggle hud-label flex items-center gap-1.5 border border-line px-2 py-0.5 text-dim hover:text-ink"
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2"
                  style={{ backgroundColor: mineral.color }}
                />
                {mineral.name}
              </button>
            )
          })}
          {!showingAll && (
            <button type="button" onClick={onClearMinerals} className="hud-label text-muted hover:text-ink">
              All
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={onOpenAbout}
        className="hud-label ml-auto whitespace-nowrap border border-line-strong px-2.5 py-1.5 text-dim transition-colors hover:border-ink hover:text-ink sm:px-3"
      >
        {compact ? 'Method' : workspace === 'materials' ? 'Map sources' : 'Sources & method'}
      </button>
    </header>
  )
}
