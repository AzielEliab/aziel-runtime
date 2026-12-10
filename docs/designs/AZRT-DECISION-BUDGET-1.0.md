# AZRT-DECISION-BUDGET-1.0 — decision-level error budget

Author: Aziel Eliab only. Status: **not live**. Not a Softwares card. Not a new MCP tool. Not a Remain-OFF flip. Not a deploy. Version stays 2.0.0-rc1.

Source: RIB-069 (https://x.com/davidd_ai/status/2126202196740182147). Code: `src/decision-budget.js`. Tests: `scripts/verify-decision-budget.mjs`.

The kind is `aziel-runtime.decision-budget`. Each receipt is hash-linked, sealed, and tamper-evident. The hash is SHA-256 of `canonicalize(receipt without hash)`, the same canonicalizer as session receipts. `live` is false. `spec_status` is `not-live`.

This chain does not add fields to session receipts, ForgeReceipts bodies, ChainLock stamps, or FragGate ledger rows. Those seals verify unchanged.

## What the report counts

`readBudget` walks the sealed chain and returns one row per agent version and per window. A window is `window_ms` long, aligned to the epoch. A decision lands in the window that contains its `ts_ms`.

| field | sealed class |
|---|---|
| `actions` | `action` |
| `refusals` | `refusal` |
| `rollbacks` | `rollback` |
| `checkpoint_misses` | `checkpoint_miss` (alias `policy_checkpoint_miss`) |
| `reversed` | `reversed` |
| `total_actions` | every decision receipt in that window |

Budget-report receipts are not actions. A tally passed beside the chain is not a count. A row is over budget when a configured rate is exceeded: `count * 1_000_000 > cap_ppm * total_actions`. A rate equal to the cap stays within budget.

Caps are `max_refusal_rate`, `max_rollback_rate`, `max_checkpoint_miss_rate`, and `max_reversed_rate`. Each is a number from 0 to 1, or `{ num, den }`, stored on the receipt as parts per million. A class with no cap is counted and does not mark the row.

## Canary

Every row has `rollout: "canary"`. `canaryGate` holds (`canary` true, `promote` false) unless every one of these is true:

- The ledger verifies by recomputing every body hash. A stored hash field is not enough. `readBudget`, `sealBudgetReport`, and `canaryGate` do not use a verify cache.
- The caller passes `expected_tip` and `expected_length`. They must match the stored anchor and a fresh verify. Omitting either one holds (`BUDGET-TIP-REQUIRED`). A wrong tip or a wrong length holds (`BUDGET-TIP-MISMATCH`). `ledger.tip` is a same-object record. An append is refused unless that stored tip and `sealed_length` already equal the verified chain, so a dropped tail is not repaired by a later seal. `ledger.tip` is not an external shelf. The caller keeps the external tip and passes it back.
- The report rows recompute from the chain. A caller-supplied report, including `{ ok: true, rows: [] }`, does not promote.
- The budget has at least one rate cap. A missing or empty budget is `BUDGET-BAD-BUDGET`. When a `budget_report` for that `window_ms` is sealed, the gate reads the caps from that receipt. With no sealed report, the caps are validated and stay caller-asserted.
- `now` is the caller's evaluation clock. It is validated (safe integer, or a string with `Z` or a numeric offset). A string with no zone is refused, because it would be parsed as local time. The clock stays caller-asserted. This module does not read a wall clock, and it does not take the clock from the sealed report.
- `readBudget().promote` is a row summary. It is not a promotion decision. `canaryGate` is the decision.
- The version has sealed decisions in the window that contains `now`.
- No window at or before that clock is over budget, and no later window is over budget either. A later clean window does not clear an earlier breach.
- The chain is under `DECISION_CHAIN_CAP`. That hold applies to every version.
- The evaluation minute has not spent `DECISION_SEAL_CAP.total`, and this version has not spent `per_version` in that minute. One version at its cap does not hold the others. A past minute does not hold promotion forever when nothing was dropped.
- No refusal was dropped by a seal cap in this window or an earlier one. A dropped refusal seals a cap-exempt `cap_drop` marker (`drop_count`, `agent_version`, `decision_class`). The gate holds that version. A class or total cap holds every version. The next minute does not clear the drop.

A decision time more than `CLOCK_SKEW_MS` ahead of the seal clock is `BUDGET-BAD-TIME`. A time past the range `Date` can render, including `9e15` and `MAX_SAFE_INTEGER`, is the same code. `window_ms` is a safe integer of milliseconds up to `MAX_WINDOW_MS`. `true` and `"1e3"` are not windows. A malformed gate returns `BUDGET-GATE-HOLD` and does not throw.

Seals for one ledger are serialized. A repeated `decision_id` is `BUDGET-DUP-ID`. Dedupe for decisions is that id. Two ids at the same millisecond are two decisions. A budget report spends the total cap, the `budget_report` class cap, and each version named in its rows. The same window, budget, and decision tip is `BUDGET-DEDUPE`. Counts are read from the receipts, so a copied ledger does not reset them. `DECISION_SEAL_CAP.total` is 170 and `per_class` is 160. `DECISION_CHAIN_CAP` is 180. Both seal limits are below the chain cap, so each one can refuse while the chain still has room. Verify refuses a chain longer than 180 before it walks. Inside that cap it hashes each receipt once and folds each decision into a window's counts once per distinct window, not once per report.

A rollback receipt records that an agent action was rolled back. It does not remove or rewrite any receipt.

## Sealed report

`sealBudgetReport` recomputes the rows and appends one `budget_report` receipt. Caller-supplied rows are ignored. Verify recomputes those rows from the decision receipts that precede the report. A body that does not match is `BUDGET-REPORT-DIVERGE`. A hash that does not recompute is `hash_mismatch`. A broken `prev_hash` is `prev_hash_mismatch`.

## Boundary

Cap-7 and `.aziel` text on a row is a name. `name_resolved` is false. The sealed boundary says Cap-7 is not ICANN and not a public egress IP. `paid_sat` is `HELD`. XM SDARS and the satellite relay stay held. Nothing in this module turns those on. No DNS change.

Not live until a later cut wires a door and AZBot CLEAR says so. This cut does not. Softwares stay 42. `tools/list` is 37 (cap 40). This cut adds no decision-budget tool.
