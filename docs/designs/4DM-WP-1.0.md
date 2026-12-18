# 4DM-WP-1.0 — 4DMap

Author: Aziel Eliab only.

Status: live product specification (2026-09-10). Softwares-tab product slug `4dmap` (Plain bucket). Not a sequential gate. Not LIVE fabric.

---

Aziel Eliab · 4DMap · four-axis inspection frame

4DMap
Four-axis inspection frame T / Δ / Γ / Π

4DM-WP-1.0 10 September 2026 Author: Aziel Eliab Status: live in-process engine on aziel-runtime. Slug `4dmap`. Worker home https://4dmap-download-tracker.vibelock.workers.dev/ (product Worker may land same wave).

## 0. Sentence

Inspect a declared object on four axes at once. Do not invent a mark. Do not score truth. Do not sit in the sequential-gate line.

## 1. Claim

4DMap is an inspection frame. After AZPIPE admits a payload and FragGate routes to an isolated engine, 4DMap frames what may be pinned, spanned, joined, and walked. The four axes are simultaneous, not a hop list. Not an extra door (`domains_are_doors:false`).

- **T** — time / temporal class. Neighbors: TemporalLock, StaticClock, ChronoLock.
- **Δ** — change / difference. Neighbors: TemporalLock, TrajectoryLock.
- **Γ** — class / genus / spectral class. Neighbor: SpectralLock. Class time cannot be backdated.
- **Π** — path / projection / walk. Neighbor: TrajectoryLock.

Cards hold declared pins. Spans connect two pinned axes on one card. Joins cite a join type. Walks order existing cards. ChainLock may stamp a walk hash. 4DMap does not write the ChainLock vault.

FragGate claims cite join types: pin, span, join, walk, overlay, cite, neighbor, inspect.

Identity is Aziel Eliab only. UI=MCP. EmbryoLock stays stub. `GET /v1/mesh` never enables. Packed catalog (RL-WP-0.1-runtime) stays the 0-KV hot path.

## 2. What it is not

- Not a sequential gate. DecisionGATE remains the five-gate line (D/E/I/G/R). 4DMap does not replace it and does not sit on the AZPIPE hop list.
- Not TemporalLock, StaticClock, ChronoLock, TrajectoryLock, or SpectralLock. Those are neighbor engines under the same FragGate door.
- Not a truth score. `truth_score` is stub-refused.
- Not a Lumen panel. `lumen_panel` is stub-refused.
- Not an invented mark. `invent_mark` is stub-refused. Pin and span require a declared mark already on the card.
- Not a backdated class. `backdate_class` is stub-refused. Γ / class time cannot precede card genesis or an earlier pin.
- Not LIVE fabric (AZPIPE, SweepGate, ChainLock, LOCKSET, packed catalog, QNS-CD).
- Not EmbryoLock. EmbryoLock stays stub / local-not-hosted.
- Not a mesh enable. Each software card keeps `mesh.enabled_default: false` and the same `qns_cd` pointer as peers.

## 3. Pipeline placement

Public locked hop list (runtime 1.6.15 / SUITE-PIPE-1.6.15):

`PUBLIC/UI/Agents → FragGate → SweepGate → ChainLock-IN → DecisionGATE → AZPIPE → Domain Doors (4DMap inspection) → TemporalLock → StaticClock → ChainLock-OUT → Response/Receipt`

4DMap is **not** a sequential hop and **not** LIVE fabric. Placement:

1. FragGate classifies the CallEnvelope (live / stub / halluc).
2. SweepGate airlocks. ChainLock-IN stamps inbound. DecisionGATE runs after that stamp.
3. AZPIPE admits (fld3-wire fold/static is internal). Isolated engine exec runs inside the Worker isolate.
4. **4DMap sits here** — inspection frame — framing T/Δ/Γ/Π on declared cards for that isolated engine result. Neighbors may be cited. ChainLock may stamp a walk. Not an extra door.

Changing product names does not move 4DMap onto the sequential-gate line. The old fold-centric AZPIPE list is internal fld3-wire only.

## 4. LIVE ops

Reached only via `fraggate_call` / `POST /v1/fraggate/call` with `{ slug: "4dmap", op }`.

| op | act |
| --- | --- |
| health | Liveness. Does not increment download KV. |
| skill | Product skill markdown. |
| pin | Pin a declared mark. Opens a card when `card_id` is omitted. |
| span | Span two axes on one card, or two existing cards (Δ). |
| stack | Stack declared cards onto Γ. |
| gap | Record a declared Δ gap. |
| fork | Keep a sibling fork. No winner. |
| walk | Walk `card_ids` or a tip `prev_hash` chain. Not a sequential gate. |
| lens | Silent lens. Empty hit is Π-EMPTY. |
| class | Pin a declared Π class. Empty label is Π-EMPTY. |
| cohort | Pin a declared Π cohort. |
| absence | Absence lens. Silent miss is Π-EMPTY. |
| cap | ZionPattern confidence cap 75%. Not P(the world is true). |
| join | Join two existing cards. Π→T backdate refuses. |
| list | List cards, walks, and kept forks. |
| example | Synthetic T pin. Never a real-case finding. |
| card_new | Open an inspection card with empty T/Δ/Γ/Π slots. |
| card_pin | Pin a **declared** mark onto one axis. |
| card_span | Span two axes that already have pins. |
| card_join | Join two existing cards. Claim cites `join_type`. |
| card_walk | Walk an ordered list of existing cards. Returns `walk_hash`. ChainLock may stamp. |
| card_list | List cards and walks in this isolate. |
| verify_hash | Recompute a card or walk hash. |
| frame_status | Read the inspection frame (axes, neighbors, join types, not-a-door law). |
| axis_describe | Describe one axis and its neighbors. |
| walk_trace | Trace a declared walk. Not a sequential gate. |
| card_export | Export a declared card or isolate snapshot. Hash-closed. |
| card_import | Import a previously exported card. Hash mismatch refuses. |
| verify_chain | Verify card prev_hash or walk card-hash chain. |
| neighbor_cite | Cite a neighbor engine on a declared card (`neighbor` or `cite`). |
| memory_cite | Optional AKM-TRIAD-1.0 fabric cite of a 4DM-CARD. Card hash unchanged. |
| memory_observe | Observation packet for FragGate `memory_observe`. Not forwarded from this op. |
| library_pin | 4DM-PIN-FRAME from paper date, event, and lat/lon or gazetteer id. |
| plot | Inspection plot of lattice pins. REAL and MOCK stay labeled. |
| possibility | Labeled time×geo possibility and cited bayesian input, kept separate. |
| pattern_recall | Recurring feature hashes on the hashchain lattice. |
| lattice_tip | Append-only lattice tips. |
| poison_refuse | Append a refuse-set card. Feature hash only. |
| news_status | Read standalone AZNews and the 4DMap join. An empty source stays AZNEWS-SOURCE-ABSENT. The global live flag stays false. |
| news_pin | Land one news item as a date × event × place pin. Refuses AZNEWS-SOURCE-ABSENT when no item was fetched or supplied. |
| news_open | Open the news item that matches a pin, or a stored item when path is standalone. Refuses when nothing is stored. |
| news_ingest | Standalone AZNews store. Wording, images, and score go on both hash chains. Does not pin the map. |
| news_sources | Press Gazette English-language top 50 (August 2026, Similarweb via Press Gazette). A row stays configured-but-not-live until a fetch stores an item. |
| news_weather | Open-Meteo by UN M49 subregion. A missing observation is a gap. Weather is not marked live globally unless every region was fetched. |
| news_black_swan | Cited historical black-swan rows. A row with a date can pin. A missing day stays unpinned. |

AZNews is not a Softwares card and not an MCP tool. It is callable on its own (`news_ingest`) and as a 4DMap join (`news_pin`, `news_open`). The corpus library map cite (`https://www.azielcorpuslibrary.net/map`, cite only, merged false) is not this join. Operator honesty sheet (standalone + join, flags, refuses, gaps): [`docs/audit/AZNEWS-4DMAP-INTEGRATION-HONESTY.md`](../audit/AZNEWS-4DMAP-INTEGRATION-HONESTY.md). No public Aziel news feed is configured. An empty pin refuses `AZNEWS-SOURCE-ABSENT`. A labeled fixture may prove the path and does not set merged or the global live flag. A caller-supplied real item can mark that item live and, once it is on a pin or opened from the map, mark the join merged. The global live flag stays false. Installed stays false. Receipts use a primary hash chain and a secondary hash chain. When the user is offline, the secondary hash is that document's primary hash plus the username, so the document is not written twice. That lattice is not marked live. Cross-tether with AZ-OS is a comment on the receipt. This repository does not update AZ-OS.

Stub refuse (never hosted): `truth_score`, `lumen_panel`, `invent_mark`, `backdate_class`.

Product 0.3.0 public door ops run in-process. Library pin, plot, possibility, pattern recall, lattice tip, poison refuse, memory cite, and memory observe use a 4DM-CARD lattice. Earlier inspection verbs stay on the multi-axis card store. Catalog version is 0.3.0. `engine_digest` is the runtime isolate artifact. Do not invent a product Worker digest here. FragGate remains the single door.

## 5. Catalog

- Slug: `4dmap`
- Bucket: Plain (name does not end in Lock / Gate / Clock)
- Sort: Plain A–Z with peers
- Status: live
- `worker_home`: `https://4dmap-download-tracker.vibelock.workers.dev/`
- `mesh.enabled_default`: false
- `qns_cd`: same pointer as peers (`QNS-CD-1.0`, local `https://github.com/AzielEliab/qnm-node`, Worker cites only)
- True in-process engine. `engine_digest` required. Cloudflare isolate is the jail.

## 6. Cite

Eliab, Aziel. (2026). 4DM-WP-1.0 [Design]. https://github.com/AzielEliab/aziel-runtime/blob/main/docs/designs/4DM-WP-1.0.md

Eliab, Aziel. (2026). 4DMap 0.3.0 [Software]. Apache-2.0. https://github.com/AzielEliab/4dmap

## Addendum 2026-12-18 — 4DM-LAYER-CONTRACT-1.0 port (AzielEliab/4dmap #15)

AzielEliab/4dmap #15 (merge commit `f38b38b16522c0d0989d7741797afcf62bae9f39`) added `4DM-LAYER-CONTRACT-1.0`: the Phase 0 data-layer contract, the Phase 1 MVP layer catalog, and the keyless dual globe viewer config. That work is ported into this runtime at `src/engines/4dmap/data-layers.js` and served through four read-only FragGate ops on slug `4dmap`: `layers_catalog`, `layers_epoch`, `layer_validate`, and `viewer_config`. Every earlier `FOURDMAP_OPS` entry is unchanged.

FragGate stays THE single door (`new_door: false`, `domains_are_doors: false`, `sequential_gate: false`). Layer honesty flags stay `installed: false`, `engine_installed: false`, `live: false`, `infilled: false`. `paths.flights` stays held as `ABSENT` / `Π-EMPTY`. The viewer stays keyless (`cesium_ion_token: null`, `zero_spend: true`): MapLibre GL JS + deck.gl by default on mobile, keyless CesiumJS by default on desktop, with the internal Layers → Globe engine switcher persisted in `localStorage`. The runtime port also tightens strict signed ISO epoch parsing, normalized and recursive forbidden-key and honesty-flag scans, fail-closed unparseable epochs, and guarded `viewport_width` / `max_touch_points` parsing. Contract detail: [`docs/designs/4DM-LAYER-CONTRACT-1.0.md`](./4DM-LAYER-CONTRACT-1.0.md). Verification: `scripts/verify-4dmap-data-layers.mjs`.
