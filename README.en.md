# Niigata Tourism Ranking
**NIIGATA TOURISM ATLAS** — an independent interactive visualization of official tourism statistics from Niigata Prefecture. Shibata City is selected by default.

[日本語](README.md) | **[Open the web app](https://kumi0708.github.io/niigata-tourism-ranking/)**

![Shibata 2024 data snapshot](docs/images/data-snapshot.svg)

Shibata ranked **10th** in 2024, with **1,920,361** reported visits (−1.1% YoY). August was the peak month (340,816); Tsukioka Onsen was the most-visited reported major site (386,450).

## Features

- Select a year from 2020–2024 and rank all 30 municipalities by annual recorded tourist visits.
- Select or click a municipality to inspect monthly seasonality, year-on-year change, purpose breakdown and published major sites.
- View source-verified sites on a numbered, interactive GSI/Leaflet map; the selected year and municipality remain synchronized. Unmatched sites provide a named external map-search link rather than a guessed pin.
- Follow prefecture-wide recovery from the 2019 pre-pandemic baseline.
- Responsive dashboard for phone and desktop; no installation, API keys or backend.

## Actual browser captures

![Published dashboard, desktop and 390px / 320px mobile views](docs/images/browser-captures.svg)

The published build passed 32 real-data UI assertions (including map markers and source popups) at each of 1360, 390, and 320 px. [Browser smoke-test page](https://kumi0708.github.io/niigata-tourism-ranking/tools/ui-smoke.html).

## Site map

![Live map overview and site detail popup](docs/images/map-captures.svg)

The map joins municipality + site names to a separately sourced location dataset. Pins cite their location source and precision; representative areas and current reference locations are not presented as exact historical event venues. In 2024, 98 of the 208 site rows across 28 municipalities have locations, including all 9 Shibata records. Rankings for all 30 municipalities are still available. [Location sources and matching](docs/locations.md) · [GSI tiles](https://maps.gsi.go.jp/development/ichiran.html) · [Leaflet license](vendor/LICENSE-Leaflet.txt).

## Engineering

![Data pipeline](docs/images/pipeline.svg)

The data pipeline normalizes official PDF tables (2020–21) and Excel workbooks (2022–24). It identifies current-year vs previous-year rows, cleans spaced municipality names, and converts tables 5 (monthly), 6 (purpose) and 7 (major sites) into a static JSON dataset. Monthly and purpose totals are checked against annual municipality totals; major sites are a published subset, not an exhaustive total.

`data/tourism.json` is consumed by HTML/CSS/JavaScript. Run `python -m http.server 8000` in the repository root and open http://localhost:8000/. See [data notes](docs/data.md) for sources, validation and reproducibility. Conversion and validation scripts are in `tools/`.

## Source and license

Source: Niigata Prefecture, [Tourism Statistics](https://www.pref.niigata.lg.jp/sec/kankokikaku/1245960085415.html), annual Tourism Visitor Statistics Survey (calendar years). Retrieved 2026-12-29 and transformed for this app. The 2025 summary is not a detailed municipality dataset; it is not mixed into the yearly rankings.

[Niigata Open Data Terms](https://www.pref.niigata.lg.jp/site/userguide/od-kiyaku.html), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This independent visualization is not endorsed or guaranteed by Niigata Prefecture. Counts represent recorded visits, not distinct people or live crowds. The survey coverage and methods may change by year; interpret changes accordingly.
