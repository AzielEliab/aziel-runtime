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

- The ledger verifies, and `expected_tip` plus `expected_length` match that tip. Without them the gate holds. A dropped tail or a fully rewritten chain still hash-links, so the chain alone cannot show that loss.
- The report rows recompute from the chain. A caller-supplied report, including `{ ok: true, rows: [] }`, does not promote.
- The budget has at least one rate cap. A missing or empty budget is `BUDGET-BAD-BUDGET`.
- The version has sealed decisions in the window that contains `now`.
- No window at or before that clock is over budget. A later clean window does not clear an earlier breach.

A decision time more than `CLOCK_SKEW_MS` ahead of the seal clock is `BUDGET-BAD-TIME`. A time past the range `Date` can render, including `9e15` and `MAX_SAFE_INTEGER`, is the same code. `window_ms` is a safe integer of milliseconds. `true` and `"1e3"` are not windows.

Seals for one ledger are serialized. A repeated `decision_id` is `BUDGET-DUP-ID`. The same version, class, and time is `BUDGET-DEDUPE`. `DECISION_SEAL_CAP` bounds new seals per minute (total, per version, per class). `DECISION_CHAIN_CAP` bounds the chain length. Past either cap, the canary holds and nothing is appended. A verified tip and length are cached so a write does not rehash a chain that is still the one just verified.

A rollback receipt records that an agent action was rolled back. It does not remove or rewrite any receipt.

## Sealed report

`sealBudgetReport` recomputes the rows and appends one `budget_report` receipt. Caller-supplied rows are ignored. Verify recomputes those rows from the decision receipts that precede the report. A body that does not match is `BUDGET-REPORT-DIVERGE`. A hash that does not recompute is `hash_mismatch`. A broken `prev_hash` is `prev_hash_mismatch`.

## Boundary

Cap-7 and `.aziel` text on a row is a name. `name_resolved` is false. The sealed boundary says Cap-7 is not ICANN and not a public egress IP. `paid_sat` is `HELD`. XM SDARS and the satellite relay stay held. Nothing in this module turns those on. No DNS change.

Not live until a later cut wires a door and AZBot CLEAR says so. This cut does not. Softwares stay 42. `tools/list` stays 36.
