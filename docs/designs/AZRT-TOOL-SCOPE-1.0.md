# AZRT-TOOL-SCOPE-1.0 — scoped tools and risk tiers

Author: Aziel Eliab only. Status: not live. Source: @noah_z_zhang. The caller labeled this RIB-066.

AZRT-ACK-CLOCK-1.0 already uses the label RIB-066 for page delivery and a named human ack. That clock is a different module (`src/ack-clock.js`). This gate does not change it.

Code: `src/tool-scope.js`. Tests: `scripts/verify-tool-scope.mjs`.

Scope narrows a presented token. It is not a second catalog and it does not grant tools. With no bearer, the caller gets the public list (37 tools, including `fraggate_preview` from main). That public list is not a scope boundary. Scope is a boundary when a bearer is presented, and session mutate stays operator-only when `REQUIRE_TOKEN=1` except the four doors below.

The scope check runs on these doors: MCP `tools/call`, `POST /v1/fraggate/call` (foreground, and `background` / `job_id` before a job starts), `POST /v1/interface` and MCP `interface/orchestrate` when they dispatch FragGate, `POST /v1/memory/observe`, `resolve`, `calibrate`, and `recall`, `POST /v1/memory/rebuild-index` (operator only), and `POST /v1/mesh/join`, `leave`, `heartbeat`, and `broadcast` when a bearer is presented, and session `open`, `policy`, `exec`, and `close`. Other session mutate routes, `POST /v1/tether/push`, `POST /v1/lattice/wrap`, and a workspace lookup that names a session keep the operator token only. A read or write token on those routes is `token_mismatch` (401). A missing bearer on those mesh and memory POST routes stays the public path, the same as before this gate. `GET /v1/memory/{id}` (and its history and calibration reads) and `GET /v1/mesh`, `/v1/mesh/status`, and `/v1/mesh/nodes` stay unscoped because they do not append.

| scope | who | tools/list |
|---|---|---|
| `public` | no Authorization header and no `X-Aziel-Runtime-Token` | the full list (37), same as before this gate |
| `operator` | bearer matches `RUNTIME_TOKEN` | the full list (37) |
| `read` | bearer matches `RUNTIME_READ_TOKEN` | `read_only` tools only |
| `write` | bearer matches `RUNTIME_WRITE_TOKEN` | `read_only` and `low_risk_write` |
| `read` | a presented bearer that is empty, malformed, or not one of those secrets | `read_only` tools only. Never the public list |

No bearer at all stays public. A presented bearer is never wider than the token it matches, and an unrecognized one is read. Scope narrows only a presented bearer. `POST /operator` runs `executeLocal` and is not a scope door. That path is unchanged from main. The X-reply pre-screen runs after the scope check.

When `REQUIRE_TOKEN=1`, `sessionMutateAuth` accepts only `RUNTIME_TOKEN`. A read or write token is not that token. It reaches session `open`, `policy`, `exec`, and `close` only, and those four run the scope check first. `stop`, `revoke`, and `pause` are not in that set: a scope token is `token_mismatch` there, the same as on main. `confirm` on the scope check is boolean `true` only. The strings `true` and `yes`, and the numbers `1` and `"1"`, do not confirm.

The build-attest digest covers `package.json`, `package-lock.json`, `src/build-attest.js`, and `src/build-meta.js`. It does not cover the rest of `src`.

The schema pin stays the hash of the full list. Adding `risk_tier` and `cost_incurring` on each tool changes that hash at deploy. A session pinned to the previous hash refuses `SCHEMA-DRIFT` until it opens again. A narrowed list does not mint a second pin.

Every listed tool declares `risk_tier` (`read_only`, `low_risk_write`, or `high_risk`) and `cost_incurring` (boolean). Both are stamped on the call receipt: the MCP result, the FragGate ledger row when that call writes one, the sealed refusal, and a new session exec receipt. Rows sealed before this spec do not grow those fields, and they still verify.

`high_risk` is `mesh_leave`, `runtime_session_close`, `runtime_run`, `runtime_session_exec`, and `chainlock_seal`. `fraggate_call` stays `low_risk_write` on the tool list. The call itself takes the tier of `parseTarget`'s slug and op, the same parse the door runs. `name`, `slug`, `product`, and `tool` must resolve to one target, and `op` and `verb` must name one op, or the call refuses `TARGET-CONFLICT`. Aliases that resolve to the same catalog target, such as `mesh` and `qnm`, are one target. Session exec uses that same check. Mesh leave through `fraggate_call` is `high_risk`. A slug/op that is not in the catalog is unknown and is denied to a read or write token. The operator token is the admin token and is not narrowed. A read-only catalog op, with no background job, still runs on a plain first call. A known mutating op that is not high-risk still uses the existing confirm or dry-run gate. Mesh, memory, and session scope lookup and dispatch share one path normalizer: lowercase, strip a trailing slash, collapse duplicate slashes, and decode one percent-encoding. `sot-sync` is a write on the mesh HTTP door, the interface `mesh_sot_sync` door, and `fraggate_call`. An interface route dispatches only when the caller supplies boolean `true`.

A `high_risk` or `cost_incurring` call without `confirm: true` refuses `CONFIRM-REQUIRED` and seals a refusal receipt. That includes session `exec` and session `close`, which are `high_risk`. `dry_run: true` on a `high_risk` tool still previews and writes nothing. A listed tool outside the caller's scope refuses `TOOL-OUT-OF-SCOPE` and seals the requested tool name. The sealed name is at most 128 characters. The receipt also stores the sha256 of the full name. A name that is not on the full list stays the existing unknown-tool error.

A test can mark `fraggate_call` cost-incurring for one call. That mark is not a listed tool and not a paid provider. The call goes through `POST /v1/fraggate/call`. Missing confirm is `CONFIRM-REQUIRED`. Boolean `confirm: true` still refuses `COST-HELD`. Nothing is called.

No paid provider path is enabled. `cost_incurring` is false on every listed tool. A cost-incurring declaration stays refused: missing confirm is `CONFIRM-REQUIRED`, and confirm still refuses `COST-HELD`. Paid satellite stays HELD. Cap-7 is not ICANN. Remain-OFF stays untouched.

Not a Softwares card. This gate adds no MCP tool. `fraggate_preview` is the catalog name from main, so `tools/list` is 37 for an unauthenticated caller and for the operator token. Version stays 2.0.0-rc1. Receipts are hash-linked, sealed, and tamper-evident.

Correction 2026-12-17: the sentence above that says `dry_run: true` on a `high_risk` tool still previews and writes nothing stays as written for tools whose dry-run path writes nothing, such as `chainlock_seal`. It is wrong for session exec and session close. Those two run on the HTTP door when dry-run is set. A call without boolean `confirm: true` refuses `CONFIRM-REQUIRED` and writes nothing, including when `dry_run` is true. Mesh and memory POST limits use the same path normalizer as dispatch. Not live.

Correction 2026-12-17: a `/v1/session/` path whose decoded form is outside printable ASCII answers 404 and does not run. A line separator, a CJK character, and an emoji are in that set, on GET and POST. Close and exec with `confirm: true` do not close the session and do not add a session receipt. Not live.
