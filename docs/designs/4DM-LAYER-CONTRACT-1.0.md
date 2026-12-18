# 4DM-LAYER-CONTRACT-1.0 — 4DMap Data-Layer Contract (Phase 0 & Phase 1)

**Author:** Aziel Eliab  
**Product:** 4DMap (`4DM-WP-1.0`)  
**Status:** Contract & Phase 1 MVP catalog (`installed: false`, `engine_installed: false`, `live: false`)

## Purpose

`4DM-LAYER-CONTRACT-1.0` defines how open geospatial and temporal datasets map onto the existing 4DMap four-axis inspection frame (`T`, `Δ`, `Γ`, `Π`) with zero spend, fail-closed provenance, explicit epistemic badges, and honest empty-era gaps.

Nothing in this contract turns 4DMap into a truth engine, Lumen, GIS, or LIVE fabric.

## Hard Invariants

1. **Honesty flags stay `false`:** `installed: false`, `engine_installed: false`, `live: false`. Any attempt to flip them raises `4DM-HONESTY-REFUSE`.
2. **Forbidden outputs refused:** `truth_score` (`4DM-TRUTH-REFUSE`) and `lumen_panel` (`4DM-LUMEN-REFUSE`) are never emitted.
3. **No invented marks:** `invent_mark` stays refused (`4DM-INVENT-REFUSE`). Pin only what the cited source file declares.
4. **Backdate rule intact (`4DM-BACKDATE-REFUSE`):** `Γ` class declarations are stamped at ingest time (`declared_at >= card genesis`), while the historical epoch being described rides on `T` (`valid_from`, `valid_to`). Deep-time BCE years use signed ISO years (e.g., `-9999` or `-009999-01-01` for 10,000 BCE).
5. **No hash, no card (`4DM-HASH-REQUIRED`):** Every `source` block must carry a 64-character lowercase hex `sha256` content hash. Test fixtures must explicitly set `fixture: true` and never fabricate live upstream hashes.
6. **Commercial-safe by default (`4DM-NONCOMMERCIAL-REFUSE`):** Datasets with `commercial_ok: false` are excluded by default unless explicitly opted in.
7. **Zero spend / keyless:** No Cesium ion tokens, no paid APIs, no requester-pays buckets. Public names use `.aziel` only.

## Epistemic Ladder

Every data-layer card declares one of six epistemic tags:

| Tag | Meaning | Examples | Display |
| --- | --- | --- | --- |
| `OBSERVED` | Recorded by an instrument or human at the time (or modern reference snapshot) | Natural Earth, GEBCO TID, Landsat, ICOADS | Plain pin / badge |
| `RECONSTRUCTED` | Observations plus statistical infill | NOAA ERSST v5 | Labeled `RECONSTRUCTED` |
| `MODELED` | Estimated from proxies and historical models | HYDE 3.3 | Labeled `MODELED`; never shown as observed |
| `PROJECTED` | Source estimate of a future epoch | Future projections | Separate label outside observed timeline |
| `POSSIBILITY` | Labeled time × geo possibility kept apart | Inferred route | Only via `possibility` op, never as a pin |
| `ABSENT` | No source covers this place and time (or layer is `HELD`) | Pre-1854 ERSST, Flight Tracks | `gap` / `Π-EMPTY`, drawn as empty, never infilled |

## Existing FragGate `4dmap` Ops (No New Door)

All layer workflows use the existing `POST /v1/fraggate/call` door with `slug: "4dmap"`:

- `card_new` — open a dataset-epoch card
- `card_pin` — pin `T` (`valid_from`, `valid_to`, `precision`) and `source` provenance
- `card_span` — link two already-pinned epoch cards on `Δ`
- `card_walk` — order existing cards into a `Π` walk
- `gap` / `absence` — record missing eras as `Π-EMPTY`
- `neighbor_cite`, `plot`, `verify_chain`, `card_export`

## Phase 1 MVP Layers

| Layer ID | Source | Epistemic | Epoch Range (`T`) | License | Status |
| --- | --- | --- | --- | --- | --- |
| `base.natural_earth` | Natural Earth | `OBSERVED` (snapshot) | Snapshot | Public domain | Available |
| `relief.gebco_2026` | GEBCO_2026 Grid + TID | `OBSERVED` (snapshot) | `2019-01-01` – `2026-12-31` | Free (GEBCO terms) | Available |
| `ocean.sst.ersst5` | NOAA ERSST v5 (`10.7289/V5T72FNM`) | `RECONSTRUCTED` | `1854-01-01` – `2026-12-31` | NOAA free open data | Available |
| `population.hyde33` | HYDE 3.3 (`10.24416/uu01-aezzit`) | `MODELED` | `-9999-01-01` – `2025-12-31` | CC BY 4.0 | Available |
| `paths.flights` | OpenSky Network | `ABSENT` (`Π-EMPTY`) | Held | Non-profit research only; no redistribution | **HELD** |

## Dual Globe Viewer Switcher (Device Default + User Override)

The 4DMap workbench supports two keyless globe viewer engines sharing one unified layer, time-slider (`T`), epistemic badge, and `Π-EMPTY` gap state:

- **Mobile / Phone default:** **MapLibre GL JS + deck.gl** (BSD-3 / MIT, lightweight vector/PMTiles + `TripsLayer` ready for `Π` walks).
- **Desktop / PC default:** **CesiumJS (keyless)** (Apache-2.0, zero Cesium ion token, true 3D terrain/bathymetry relief).
- **Internal user option:** Individuals can override the default in Layers → Globe engine (`Auto`, `MapLibre GL JS + deck.gl`, or `CesiumJS (keyless)`). Selection persists in `localStorage` (`fourdmap.viewer.engine.v1`) and switching engines preserves the active epoch `T` and toggled Phase 1 layers.

## aziel-runtime Port (2026-12-18)

Source of the sections above: `AzielEliab/4dmap` #15, merge commit `f38b38b16522c0d0989d7741797afcf62bae9f39` (`docs/4DM-LAYER-CONTRACT-1.0.md` in that repo), copied verbatim. Runtime module: `src/engines/4dmap/data-layers.js`.

In aziel-runtime the contract is served only through FragGate (`POST /v1/fraggate/call`, `slug: "4dmap"`). FragGate stays THE single door: `new_door: false`, `domains_are_doors: false`, `sequential_gate: false`. Four read-only ops were added next to every existing `FOURDMAP_OPS` entry:

| Op | Payload | Returns |
| --- | --- | --- |
| `layers_catalog` | `include_held` (default true), `include_non_commercial` (default false), `include_fixtures` | Phase 1 STAC-style catalog; optional deterministic fixture cards (`fixture: true`) |
| `layers_epoch` | `epoch`, `layers` (array or comma list) | Per-layer state at epoch `T`; out-of-range and held layers are `ABSENT` / `Π-EMPTY` |
| `layer_validate` | `card` (verify), or card fields (build), or `span_from` + `span_to` (Δ span) | Verified card / built card / span, or a typed refusal |
| `viewer_config` | `preference`, `user_agent`, `viewport_width`, `max_touch_points`, `coarse_pointer`, optional `switch_state` + `target_mode` | Dual globe viewer resolution; `cesium_ion_token: null`, `zero_spend: true` |

Runtime tightenings over the product code reviewed on `4dmap` #15 (P3 notes):

1. **Strict signed ISO parsing.** Only `YYYY`, `YYYY-MM`, `YYYY-MM-DD` with an optional leading `-` and ASCII digits are accepted. Trailing text (`1914Tgarbage`), era words (`1800 BC`), exponents (`1e3`), impossible days (`2020-02-31`, `1914-02-29`), and years outside `-999999..999999` are refused with `4DM-TIME-INVALID`. Ingest timestamps (`declared_at`, `Γ.declared_at`) must be ISO-8601 date-times with an explicit zone and a real calendar date.
2. **Normalized, recursive scans.** Forbidden contract keys are lower-cased and `-` is normalized to `_`, so `truth-score`, `Lumen-Panel`, and `invent-mark` are refused like their underscore forms. `installed`, `engine_installed`, `live`, `infilled`, and `new_door` must be exactly `false` wherever they appear, including nested objects and arrays.
3. **Unparseable epoch fails closed.** `layers_epoch` with an epoch that does not parse returns `ok: false`, `refused: true`, `code: 4DM-TIME-INVALID`, and every selected layer `active: false`, `ABSENT`, `Π-EMPTY`. A viewer switch with an unparseable epoch likewise leaves every layer inactive.
4. **Guarded device hints.** `viewport_width` and `max_touch_points` accept a safe non-negative integer or a string of 1–5 ASCII digits. Non-ASCII digits, huge strings, floats, and negatives fall back (no width / zero touch points) and never throw.
5. Storage access for the persisted switcher preference is guarded: blocked or throwing storage falls back to `auto` (device default).

Layer card digests are byte-compatible with the product: the four deterministic Phase 1 fixture cards verify with the same `card_hash` values as `AzielEliab/4dmap` at `f38b38b1`.
