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
- The caller passes `expected_tip` and `expected_length`. They must match the stored anchor and a fresh verify. Omitting either one holds (`BUDGET-TIP-REQUIRED`). A wrong tip or a wrong length holds (`BUDGET-TIP-MISMATCH`). `ledger.tip` and `sealed_length` are fields on the ledger object. They are not an independent shelf. A caller who can write those fields can point them at a chain. The gate still requires that caller to pass the same tip again. A dropped last receipt is caught only when the caller passes a tip saved outside the ledger object. Reading `ledger.tip` after the drop, or setting it to the zero hash, does not catch the drop. Every receipt hash is 64 lowercase hex characters and must equal the recomputed body. The zero hash is not a tip once the ledger has receipts. An append is refused unless those fields already equal the verified chain, so a dropped tail is not repaired by a later seal.
- The report rows recompute from the chain. A caller-supplied report, including `{ ok: true, rows: [] }`, does not promote.
- The budget has at least one rate cap. A missing or empty budget is `BUDGET-BAD-BUDGET`. The gate uses the per-key minimum of the caller caps and every sealed `budget_report` for that `window_ms`. A later report does not replace an earlier one, and a looser cap does not win. A report for a different window is not a cap for this one. `opts.budget`, when present, has to normalize. `NaN`, a string such as `"0.01"`, a negative rate, `Infinity`, or an unknown key is `BUDGET-BAD-BUDGET`. That value is not ignored in favor of the report budget. With no caller budget, the caps are validated and stay caller-asserted off the report, unless a sealed report for this window supplies a cap. Verify rejects a sealed report whose budget does not normalize (`BUDGET-REPORT-SHAPE`).
- `now` is the caller's evaluation clock. It is validated (safe integer, or a string with `Z` or a numeric offset). A string with no zone is refused, because it would be parsed as local time. The clock stays caller-asserted. This module does not read a wall clock, and it does not take the clock from the sealed report.
- `readBudget().promote` is a row summary. It is not a promotion decision. `canaryGate` is the decision.
- The version has sealed decisions in the window that contains `now`.
- No window at or before that clock is over budget, and no later window is over budget either. A later clean window does not clear an earlier breach.
- The chain is under `DECISION_CHAIN_CAP`. That hold applies to every version.
- The evaluation minute has not spent `DECISION_SEAL_CAP.total`, and this version has not spent `per_version` in that minute. One version at its cap does not hold the others. A past minute does not hold promotion forever when nothing was dropped.
- No refusal, rollback, checkpoint miss, or reversed record was dropped by a seal cap or by an id collision for this version. Each dropped record seals a cap-exempt `cap_drop` marker (`drop_count`, `agent_version`, `decision_class`). An id collision uses `cap: "id"`. The hold is that version only. It is not a hold on every version. The marker window is the decision time (`ts_ms`), not the seal time. A later minute does not clear it, including when the window is one minute. One marker is sealed per colliding id and version. The first retry that omits `ts` is a new collision: it seals one marker and the canary holds. Only a later repeat of that same id and version appends nothing, and that repeat still holds. `clearCapDrop` is a tip-guarded ledger-holder clear. It names that marker `seq` and must present the tip and length already stored on the ledger. `actor` and `reason` are required and caller-asserted. `operator_identity` is `none`. This runtime holds no separate key. A cleared marker does not hold. The next collision of that id and version seals a new marker and holds again. The first retry that omits `ts` seals one marker and holds. Only a later repeat appends nothing, and that repeat still holds. A clear whose clock is before the marker is refused. When the chain is at `DECISION_CHAIN_CAP` (180), the clear cannot append; rotate by opening a new ledger. The old ledger stays hash-linked. A new version is not held by another version's marker. A marker dated ahead of the gate, within the seal skew, holds the current window. A marker with `drop_count` below 1 does not hold.

A decision time more than `CLOCK_SKEW_MS` ahead of the seal clock is `BUDGET-BAD-TIME`. A time past the range `Date` can render, including `9e15` and `MAX_SAFE_INTEGER`, is the same code. `window_ms` is a safe integer of milliseconds up to `MAX_WINDOW_MS`. `true` and `"1e3"` are not windows. A malformed gate returns `BUDGET-GATE-HOLD` and does not throw.

Seals for one ledger are serialized. A `decision_id` is not scoped to a version. An exact replay — the same id, class, version, and `ts_ms` — is idempotent and writes nothing. The same id with a different class, a different version, or a different `ts_ms` is a collision, not a second decision. When that record is a refusal, rollback, checkpoint miss, or reversed action, it seals one `cap_drop` marker (`cap: "id"`) for that id and the version that tried to seal it, and the canary holds. A later repeat of that same collision does not seal another marker. An action that reuses an id returns `BUDGET-DUP-ID` and writes nothing. `clearCapDrop` is the tip-guarded ledger-holder clear: it names the marker seq, must match the stored tip, and records a caller-asserted actor and reason with `operator_identity` `none`. A cleared marker is ignored, so the next collision seals a new one. The first retry that omits `ts` seals one marker and holds. Only a later repeat of that id and version appends nothing, and that repeat still holds. A chain at 180 rotates by opening a new ledger. Two different ids at the same millisecond are two decisions. A cap of 0 is a real cap: one numerator against it is over budget. An unknown budget key is refused. A caller cap still applies after a report is sealed; the sealed report does not replace it. A drop at the total cap still seals a marker. A budget report spends the total cap, the `budget_report` class cap, and each version named in its rows. The same window, budget, and decision tip is `BUDGET-DEDUPE`. Counts are read from the receipts, so a copied ledger does not reset them. `DECISION_SEAL_CAP.total` is 170 and `per_class` is 160. `DECISION_CHAIN_CAP` is 180. Both seal limits are below the chain cap, so each one can refuse while the chain still has room. Verify refuses a chain longer than 180 before it walks. Inside that cap it hashes each receipt once and folds each decision into a window's counts once per distinct window, not once per report.

A rollback receipt records that an agent action was rolled back. It does not remove or rewrite any receipt.

## Sealed report

`sealBudgetReport` recomputes the rows and appends one `budget_report` receipt. Caller-supplied rows are ignored. Verify recomputes those rows from the decision receipts that precede the report. A body that does not match is `BUDGET-REPORT-DIVERGE`. A hash that does not recompute is `hash_mismatch`. A broken `prev_hash` is `prev_hash_mismatch`.

## Boundary

Cap-7 and `.aziel` text on a row is a name. `name_resolved` is false. The sealed boundary says Cap-7 is not ICANN and not a public egress IP. `paid_sat` is `HELD`. XM SDARS and the satellite relay stay held. Nothing in this module turns those on. No DNS change.

Not live until a later cut wires a door and AZBot CLEAR says so. This cut does not. Softwares stay 42. `tools/list` is 37 (cap 40). This cut adds no decision-budget tool.
