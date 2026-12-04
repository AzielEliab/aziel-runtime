# AZRT-TOOL-SCOPE-1.0 — scoped tools and risk tiers

Author: Aziel Eliab only. Status: not live. Source: @noah_z_zhang. The caller labeled this RIB-066.

AZRT-ACK-CLOCK-1.0 already uses the label RIB-066 for page delivery and a named human ack. That clock is a different module (`src/ack-clock.js`). This gate does not change it.

Code: `src/tool-scope.js`. Tests: `scripts/verify-tool-scope.mjs`.

A caller sees the tools their scope allows.

| scope | who | tools/list |
|---|---|---|
| `public` | no token, or a token that is not a configured scope token | the full list (36) |
| `operator` | bearer matches `RUNTIME_TOKEN` | the full list (36) |
| `read` | bearer matches `RUNTIME_READ_TOKEN` | `read_only` tools only |
| `write` | bearer matches `RUNTIME_WRITE_TOKEN` | `read_only` and `low_risk_write` |

The schema pin stays the hash of the full list. A narrowed list does not mint a second pin.

Every listed tool declares `risk_tier` (`read_only`, `low_risk_write`, or `high_risk`) and `cost_incurring` (boolean). Both are stamped on the call receipt: the MCP result, the FragGate ledger row when that call writes one, the sealed refusal, and a new session exec receipt. Rows sealed before this spec do not grow those fields, and they still verify.

`high_risk` is `mesh_leave`, `runtime_session_close`, `runtime_run`, `runtime_session_exec`, and `chainlock_seal`. `fraggate_call` stays `low_risk_write`. A read-only op on that door, with no background job, still runs on a plain first call. A mutating op on that door still uses the existing confirm or dry-run gate.

A `high_risk` or `cost_incurring` call without `confirm: true` refuses `CONFIRM-REQUIRED` and seals a refusal receipt. `dry_run: true` on a `high_risk` tool still previews and writes nothing. A listed tool outside the caller's scope refuses `TOOL-OUT-OF-SCOPE` and seals the requested tool name. A name that is not on the full list stays the existing unknown-tool error.

No paid provider path is enabled. `cost_incurring` is false on every listed tool. A cost-incurring declaration stays refused: missing confirm is `CONFIRM-REQUIRED`, and confirm still refuses `COST-HELD`. Paid satellite stays HELD. Cap-7 is not ICANN. Remain-OFF stays untouched.

Not a Softwares card. No new MCP tool. `tools/list` stays 36 for an unauthenticated caller and for the operator token. Version stays 2.0.0-rc1. Receipts are hash-linked, sealed, and tamper-evident.
