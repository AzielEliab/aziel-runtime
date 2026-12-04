# AZRT-TOOL-SCOPE-1.0 — scoped tools and risk tiers

Author: Aziel Eliab only. Status: not live. Source: @noah_z_zhang. The caller labeled this RIB-066.

AZRT-ACK-CLOCK-1.0 already uses the label RIB-066 for page delivery and a named human ack. That clock is a different module (`src/ack-clock.js`). This gate does not change it.

Code: `src/tool-scope.js`. Tests: `scripts/verify-tool-scope.mjs`.

Scope narrows a presented token. It is not a second catalog and it does not grant tools. The same check runs on every tool door: MCP `tools/call`, `POST /v1/fraggate/call` (including `background: true` and `job_id`, before a job starts), and session `open`, `policy`, `exec`, and `close`.

| scope | who | tools/list |
|---|---|---|
| `public` | no Authorization header and no `X-Aziel-Runtime-Token` | the full list (36), same as before |
| `operator` | bearer matches `RUNTIME_TOKEN` | the full list (36) |
| `read` | bearer matches `RUNTIME_READ_TOKEN` | `read_only` tools only |
| `write` | bearer matches `RUNTIME_WRITE_TOKEN` | `read_only` and `low_risk_write` |
| `read` | a presented bearer that is empty, malformed, or not one of those secrets | `read_only` tools only. Never the public list |

No bearer at all stays public. A presented bearer is never wider than the token it matches, and an unrecognized one is read.

When `REQUIRE_TOKEN=1`, session mutate still requires a bearer. `RUNTIME_TOKEN`, `RUNTIME_READ_TOKEN`, and `RUNTIME_WRITE_TOKEN` are accepted. Any other bearer is `token_mismatch` (401). After that check, scope still refuses a tool the token's list does not include.

The schema pin stays the hash of the full list. Adding `risk_tier` and `cost_incurring` on each tool changes that hash at deploy. A session pinned to the previous hash refuses `SCHEMA-DRIFT` until it opens again. A narrowed list does not mint a second pin.

Every listed tool declares `risk_tier` (`read_only`, `low_risk_write`, or `high_risk`) and `cost_incurring` (boolean). Both are stamped on the call receipt: the MCP result, the FragGate ledger row when that call writes one, the sealed refusal, and a new session exec receipt. Rows sealed before this spec do not grow those fields, and they still verify.

`high_risk` is `mesh_leave`, `runtime_session_close`, `runtime_run`, `runtime_session_exec`, and `chainlock_seal`. `fraggate_call` stays `low_risk_write`. A read-only op on that door, with no background job, still runs on a plain first call. A mutating op on that door still uses the existing confirm or dry-run gate.

A `high_risk` or `cost_incurring` call without `confirm: true` refuses `CONFIRM-REQUIRED` and seals a refusal receipt. That includes session `exec` and session `close`, which are `high_risk`. `dry_run: true` on a `high_risk` tool still previews and writes nothing. A listed tool outside the caller's scope refuses `TOOL-OUT-OF-SCOPE` and seals the requested tool name. The sealed name is at most 128 characters. The receipt also stores the sha256 of the full name. A name that is not on the full list stays the existing unknown-tool error.

`cost-fixture` is not a listed tool and not a paid provider. The test runs that declaration through the same refuse function. Missing confirm is `CONFIRM-REQUIRED`. Confirm still refuses `COST-HELD`. Nothing is called.

No paid provider path is enabled. `cost_incurring` is false on every listed tool. A cost-incurring declaration stays refused: missing confirm is `CONFIRM-REQUIRED`, and confirm still refuses `COST-HELD`. Paid satellite stays HELD. Cap-7 is not ICANN. Remain-OFF stays untouched.

Not a Softwares card. No new MCP tool. `tools/list` stays 36 for an unauthenticated caller and for the operator token. Version stays 2.0.0-rc1. Receipts are hash-linked, sealed, and tamper-evident.
