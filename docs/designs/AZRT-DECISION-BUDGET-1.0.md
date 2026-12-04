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

Every row has `rollout: "canary"`. While the latest window for a version is over budget, `canary` is true and `promote` is false. That flag stops promoting the version. A window within budget has `canary` false and `promote` true. `canaryGate` reads that latest window. A chain that does not verify holds the canary (`canary` true, `promote` false) and returns no counts.

A rollback receipt records that an agent action was rolled back. It does not remove or rewrite any receipt.

## Sealed report

`sealBudgetReport` recomputes the rows and appends one `budget_report` receipt. Caller-supplied rows are ignored. Verify recomputes those rows from the decision receipts that precede the report. A body that does not match is `BUDGET-REPORT-DIVERGE`. A hash that does not recompute is `hash_mismatch`. A broken `prev_hash` is `prev_hash_mismatch`.

## Boundary

Cap-7 and `.aziel` text on a row is a name. `name_resolved` is false. The sealed boundary says Cap-7 is not ICANN and not a public egress IP. `paid_sat` is `HELD`. XM SDARS and the satellite relay stay held. Nothing in this module turns those on. No DNS change.

Not live until a later cut wires a door and AZBot CLEAR says so. This cut does not. Softwares stay 42. `tools/list` stays 36.
