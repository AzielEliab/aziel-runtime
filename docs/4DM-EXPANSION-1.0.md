# 4DM-EXPANSION-1.0 — Grok Bot handoff

Aziel Eliab · additive draft. No production merge, release, remote activation or baseline admission.

## Implemented first increment

Ten deterministic synthetic calculators HA-14–23 through the existing `audit_engine` dispatch and CLI. No new execution door. The original 128 analytical layer IDs, 16 domains and 16 meta-pattern IDs remain untouched. The new metric catalog is an additive set of submetrics linked to existing parent IDs; all are ABSENT, not live data layers. Existing receipt golden vector is unchanged. HA-23 calls the existing AZConsequence chain verifier, not a new causal inference implementation. Outputs are B/C only, include a canonical input hash and deterministic finding ID, and are not persisted as ledger receipts automatically.

```sh
4dmap audit --engine HA-14 --payload '{"action":"catalog"}' --json
4dmap audit --engine HA-14 --payload '{"surface":"MOCK","fixture":{"currency":"X","base_period":"A","target_period":"B","items":[{"id":"item","quantity":"2","base_price":"3","target_price":"6"}]}}' --json
```

Only MOCK fixture calculations are enabled. Catalog requests do not calculate. Identifiers, decimals, field sets and row count are bounded. No real historical data acquisition, authentication or source-admission integration is claimed. Synthetic data cannot enter historical baseline A. A hash verifies calculator content, not provenance or historical truth. All APIs remain subject to the existing authorization and packaging boundaries; no new hosted write or runtime registry publishing.

Runtime dual-mode: `fraggate_call` slug `4dmap` op `audit_engine` with the same payload (`engine` is injected the same way the standalone CLI injects `--engine`). Same FragGate door. Author: Aziel Eliab only.

HA-23 `input_hash` is JCS SHA-256 of the float-free summary `{ engine: "HA-23", chain_hashes, count, tip }` because AZConsequence envelopes carry JSON float posteriors that receipt JCS refuses. Catalog requests that set `surface` to anything other than `MOCK` refuse; omitted or `MOCK` returns the held catalog.

## Engine contracts

| ID | Fixture calculation | Real-data work remaining |
|---|---|---|
| HA-14 ValueTrace | Fixed-basket index 100 × target/base cost; purchasing power base/target cost; wage/basket count | Primary price books, currency regimes, commodity grades, weights, region/time comparability; wages, taxes, property, scarcity, banks |
| HA-15 KnowledgeTrace | Validate directed noncyclic citation graph and chronology; compute link lags, earliest attestation in fixture | Source lineage, date intervals, multilingual selectors, archival loss, publication coverage |
| HA-16 LanguageTrace | Group attestations by language, region, period | Manuscript evidence, geolocation uncertainty, textual lineage; no lexical identity/migration inference |
| HA-17 ResourceFlow | Closing = opening + production + imports − consumption − exports − losses; residual vs supplied closing | Unit conversion, inventory boundaries, supply chain, uncertainty, provenance; aggregate only |
| HA-18 Civilization Lifecycle | First/last positive observations, missing coverage | Documented settlement/organization definitions, left/right censoring, observation effort; no collapse from missing data |
| HA-19 Environmental Reconstruction | Sum interval bounds for piecewise constant independent scenario rates | Time/space registration, correlated uncertainty, hindcasts, observed vs modeled, tectonics, soil, climate, bathymetry and physical process models |
| HA-20 Counterfactual | Alternative minus baseline stipulated scenario values | Frozen causal estimand/design, validated counterfactual model, holdouts, sensitivity; no causal claim |
| HA-21 Data Gap Intelligence | Conditional interval-width reduction per cost; deterministic rank | Candidate source availability, verified independence, calibrated evidence likelihood, predeclared utility and constraints; no empirical VOI claim |
| HA-22 ScaleShift | Sum numerators / sum denominators for stipulated disjoint cells | Geometry union and non-overlap proof, compatible measures, coverage, ecological fallacy checks |
| HA-23 Consequence Bridge | Cite-only verify existing supplied AZConsequence chain; empty chain unresolved | Actual verified chain integration and parent refs, authorization, scoped real-source eligibility and independent validation |

## Work remaining

1. Reconcile submetric source adapter manifests with canonical layer registry. Every provider, release, license, original selector, measurement unit, temporal/spatial support and revision must be explicit. No assumed coverage; no private tracking, precise vulnerable heritage sites, tactical attacks or infrastructure operational detail.
2. Expand catalog submetrics in Workbench under parent layers with ABSENT/HELD badges and explicitly separate selections. The current API exposes submetrics; no new rendered layer or acquisition worker is included in this increment.
3. Admit eligible source observations via History Lock; do not treat descriptive archival claims or modeled historical reconstructions as verified facts. Use source lineage grouping, canonical time support, confidence bounds, missingness and cross-layer comparison controls.
4. Integrate derived findings with existing derivation receipt rail, snapshot root, source dependencies, invalidation, review, append-only corrections and verified exports. Do not modify legacy hash algorithms.
5. Use protected local/authorized runtime paths; register capabilities only after approval. Real data remains HELD until tests validate the source-specific model and the operator approves it.
6. Run full repository suite and UI/CLI/API integration, independently reproduce arithmetic and check legacy golden hashes. Do not merge or deploy automatically.

## Test receipt

26 test functions passed locally using stdlib unittest runner and exact dependency modules retrieved from the pinned main revision (eff09a2b81be68fd066a759b5a6a33223f78f307). This was a partial source checkout, not a full repository install. The full repository suite and production data tests are pending. Run `python -m pytest -q` in the full repository, or `PYTHONPATH=. python tests/test_audit_expansion.py` for focused tests.

Grok Bot: implement the gates above on this branch or an explicitly reviewed successor. No production merge without Aziel's approval.
