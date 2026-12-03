# Rebuild GMIS on another computer

The development work is on the public GitHub fork at
<https://github.com/KarinKalinta/mineralflows>, branch
`feat/gmis-copper-integration`. Clone that branch until
<https://github.com/cjt3-alt/mineralflows/pull/13> is merged. After a merge,
clone the upstream `main` branch instead. The GitHub copy includes the GUI,
published snapshots, refresh scripts, workflows, and this hand-off. It does
not need this PC's local database or cached downloads to run.

## Windows setup (PowerShell)

Install Git, Node.js 24 (with npm), and Python 3.12. Then run:

```powershell
git clone --branch feat/gmis-copper-integration https://github.com/KarinKalinta/mineralflows.git GMIS
cd GMIS
npm ci
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r etl/requirements.txt
npm run typecheck
npm run lint
npm test
npm run build
.venv\Scripts\python.exe -m ruff check etl/
.venv\Scripts\python.exe -m ruff format --check etl/
.venv\Scripts\python.exe -m unittest etl.gmis.test_refresh_thailand
npm run dev
```

Open <http://localhost:5173/?workspace=materials&material=copper> for the
Thailand trade view. The map view is
<http://localhost:5173/?country=THA&lens=trade>. Stop the server with Ctrl+C.
The Thailand table contacts `tradereport.moc.go.th` directly when opened and
once per hour; **Refresh now** rechecks it on demand. The source publishes
monthly statistics, not individual transactions as they occur. If the new
computer cannot reach the API, the table identifies its saved snapshot and
keeps the last published figures visible.
For Linux/macOS, use `.venv/bin/python` in place of
`.venv\Scripts\python.exe`.

## Refresh the two published feeds

```powershell
.venv\Scripts\python.exe etl/gmis/refresh_prices.py
.venv\Scripts\python.exe etl/gmis/refresh_thailand.py
.venv\Scripts\python.exe -m unittest etl.gmis.test_refresh_thailand
git diff -- public/data/gmis_prices.json public/data/gmis_thailand.json
```

The first script checks the World Bank Pink Sheet. The second checks the
Thailand Ministry of Commerce import/export APIs for the latest published
month. Both leave the checked-in snapshot unchanged when source content has
not changed. The Thailand script refuses an incomplete code/direction
snapshot; if it fails, keep the last good file and investigate the source.
The daily [GMIS refresh workflow](.github/workflows/refresh-gmis-prices.yml)
does this on GitHub and opens a PR for review. GitHub schedules run from the
repository's default branch, so this workflow becomes active only after the
feature PR is merged and Actions are enabled there.

## Local UN Comtrade research connector

The Comtrade connector is separate from the public Thailand feed. Install its
optional package only if local research is needed:

```powershell
.venv\Scripts\python.exe -m pip install comtradeapicall==1.4.0
.venv\Scripts\python.exe -m unittest etl.gmis.test_gmis
.venv\Scripts\python.exe -m etl.gmis.sync --material copper --period 2023 --reporter 152 --partner 156 --hs-code 740311 --flow X
```

The keyless API preview has a 500-row limit per partition. A subscription key
can be placed in the `COMTRADE_KEY` environment variable, never in the repo.
Fetched rows and revision history are stored in ignored
`etl/gmis/data/trade.sqlite`. The file is not needed to rebuild the GUI.
Review UN Comtrade's current redistribution terms before publishing any of
those rows or derived observations.

## Offline fallback

If GitHub is unavailable, the `GMIS-development.bundle` supplied alongside
this working copy holds the full repository history and development branch:

```powershell
git clone --branch feat/gmis-copper-integration GMIS-development.bundle GMIS
```

Then follow the same setup steps. The GitHub branch is the primary hand-off;
the bundle is a backup.
