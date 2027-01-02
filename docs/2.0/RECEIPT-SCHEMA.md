# Receipt schema — Aziel Runtime 2.0.0-rc1

**Author / identity:** **Aziel Eliab** only  
**Sources:** `src/session-core.js`, `src/fraggate/door.js`, `src/fraggate/ledger.js`, `src/engines/forgereceipts/engine.js`, `src/azpipe.js`, `src/chainlock/ops.js`

This is the **live** receipt contract. Callers verify hashes; they do not treat a receipt as an exec ticket (replay still goes through FragGate).

---

## 1. Session receipt (`aziel-runtime.receipt`)

Kind: `RECEIPT_KIND = "aziel-runtime.receipt"`  
Id: `sess_` + 32 hex (`SESSION_ID_RE`)  
Cap: `RECEIPT_CAP = 64`  
Genesis prev: `ZERO_HASH` = 64 zero hex chars

### Signed fields (`signReceipt`)

Hash is SHA-256 of `canonicalize(unsigned)` where `unsigned` is the receipt **without** `hash`. Canonicalization is sorted-key JSON (`canonicalize()` in `session-core.js`).

| Field | Type | Notes |
|-------|------|-------|
| `kind` | string | always `aziel-runtime.receipt` |
| `version` | string | session `runtime_version` (`RUNTIME_VERSION`) |
| `session_id` | string | `sess_` + 32 hex |
| `seq` | integer | 1-based, contiguous |
| `event` | string | `open` \| `policy` \| `exec` \| `close` |
| `ts` | string | ISO-8601 |
| `author` | string | `Aziel Eliab` |
| `identity` | string | `Aziel Eliab` |
| `runtime` | string | `aziel-runtime` |
| `owner` | string | `aziel-runtime` |
| `owner_note` | string | owned by this session process |
| `payload` | object | event-specific |
| `prev_hash` | 64 hex | previous receipt hash in this session chain, or `ZERO_HASH` |
| `request_id` | string | logical action. Same value across retries. New receipts only |
| `attempt_n` | integer | 1-based attempt of that `request_id` |
| `parent_receipt_id` | string or null | prior attempt's receipt `hash`. Null on the first attempt. Not `prev_hash` and not FragGate ledger `prev` |
| `correlation_id` | string or null | optional client correlation. Sealed on the receipt (null when omitted) |
| `outcome` | string | `retry`, `failed`, or `completed`. `completed` is the attempt that finished the action |
| `hash` | 64 hex | SHA-256 of canonical unsigned body, including the attempt fields on new receipts |

### Exec `payload.result`

| Field | Notes |
|-------|-------|
| `status` | HTTP-like status from the engine run |
| `latency_ms` | number |
| `request_digest` | SHA-256 of request bytes |
| `response_digest` | SHA-256 of response bytes |
| `response_bytes` | number |
| `content_type` | string or null |
| `error` | string or null |
| `upstream` | null when local true-engine |
| `mode` | `local` \| `proxy_fallback` |
| `true_engine_runtime` | boolean |
| `engine_digest` | hex when `mode === "local"` and digest present; else null |
| `engine_slug` | catalog slug |
| `engine_op` | op |
| `ran_in` | `"aziel-runtime"` when local |

### Chain verify

`verifyChain` / `verifyChainStrict` error tokens:

- `bad_kind`
- `prev_hash_mismatch`
- `seq_mismatch`
- `hash_mismatch` (strict recomputes SHA-256)
- `MODEL-VERSION-SWAP` (RIB-068: provider `model_version` changed under the same `requested_alias`)
- `MODEL-FINDING-TAMPER` (a sealed model finding on the receipt does not match the recomputed finding)
- `MODEL-PROVENANCE-PARTIAL` (some model fields are present and the triple is not valid)
- `HARNESS-FINGERPRINT-MISMATCH` (RIB-071: stored prompt or schema does not recompute to the stamped `harness_fingerprint` hashes)
- `HARNESS-FINGERPRINT-MALFORMED` (the fingerprint is not the four-field hash object)
- `HARNESS-FINGERPRINT-PROMPT-TEXT` (prompt text was copied onto the fingerprint)

Model fields are additive and only on model-backed receipts. A receipt with none of `requested_alias`, `model_id`, and `model_version` is unchanged. The spec is not LIVE until AZBot CLEAR. Findings are hash-linked and not signed. Cap-7 and `.aziel` strings in those fields are names only. Cap-7 is not ICANN. Paid satellite stays HELD.

A prior receipt is **not** a skip ticket. Passing a receipt into `fraggate_call` still runs FragGate.

Offline re-check (no Worker):

```bash
node scripts/verify-receipt-fixture.mjs
```

Fixture: [`fixtures/session-receipt-chain.json`](../../fixtures/session-receipt-chain.json). Same algorithm as `signReceipt`.

---

## 2. FragGate result envelope

### Accept (`door.js` `accept`)

| Field | Value |
|-------|-------|
| `ok` | `true` |
| `code` | `FG-OK` |
| `door` | `fraggate` |
| `kernel` | `https://github.com/AzielEliab/fraggate` |
| `name` | registry display name |
| `slug` | catalog slug |
| `op` | requested op |
| `result` | engine JSON |
| `gate` | `{ final_state, blocked_at, lineage[] }` or null |
| `ledger_tip` | ask/refuse tip |
| `engine` | `{ engine_digest, ran_in, true_engine_runtime, mode, status }` |

### Refuse (`door.js` `refuse`)

| Field | Value |
|-------|-------|
| `ok` | `false` |
| `code` | see [REFUSAL-CONTRACT.md](REFUSAL-CONTRACT.md) |
| `door` | `fraggate` |
| `kernel` | FragGate GitHub URL |
| `name` / `slug` / `op` | as resolved |
| `message` | human refuse text |
| `result` | `null` |
| `gate` | DecisionGATE view when blocked there |
| `ledger_tip` | tip with `asked: true`, `refused: true` |
| `exist` | `{ mcp, see, pointer, note, live_ops, allowlist }` |

### Pipe decorations (`decoratePipe`)

Present on accepted (and some refuse) envelopes:

`pipe`, `pipeline_strip`, `domain_doors`, `domain_layer`, `lamb_lens`, `sentinel`, `provenance`, `receipt` (ChainLock-OUT exit), `temporal`, `staticclock`, `roseclock`, `forgereceipts`, optional `entry` (ChainLock-IN).

UI op aliases may set `canonical_op` + `aliased: true`.

### Client transport refuse (not a FragGate receipt)

When the **stdio bridge**, session CLI, Docker/Glama image, or ToolBench HTTP client cannot reach the Worker (`ENOTFOUND` / `getaddrinfo` / timeout), the client returns this envelope. It is **not** `door.accept`, **not** a ledger tip, and **not** local validation of a remote call.

| Field | Value |
|-------|-------|
| `ok` | `false` |
| `remote` | `false` |
| `code` | `FG-DNS` (resolution) or `FG-NET` (other transport) |
| `kind` | `dns` \| `network-error` |
| `fraggate_receipt` | `false` |
| `local_validation` | `false` |
| `fabricated` | `false` |
| `door` | `null` |
| `result` | `null` |
| `ledger_tip` | `null` |

`--local` / `AZIEL_RUNTIME_MCP=local` is the only honest in-process path. A DNS miss must not switch to that path. Source: [`src/remote-transport.js`](../../src/remote-transport.js). How to verify a **real** `fraggate_call` hash: [`INSPECT.md`](INSPECT.md).

---

## 3. FragGate ledger tip

Kind: `LEDGER_KIND = "aziel-runtime.fraggate.ledger"`  
Cap: `LEDGER_CAP = 64`

`ledgerTipView`:

| Field | Notes |
|-------|-------|
| `kind` | `aziel-runtime.fraggate.ledger` |
| `seq` | integer |
| `tip` | current tip hash |
| `asked` | boolean |
| `refused` | boolean |
| `code` | FG / pipeline code |
| `name` | string or null |
| `op` | string or null |
| `prev` | previous tip |
| `hash` | current tip |

Append body also stores `gate` and `at` (ISO time). Hash is SHA-256 of `canonicalize(body)` without the `hash` field.

---

## 4. ForgeReceipts engine receipt

Minted by slug `forgereceipts` (and stamped on AZPIPE outbound as `forgereceipts`).

Receipt object:

| Field | Notes |
|-------|-------|
| `timestamp` | UTC |
| `summary` | string ≤ 500 |
| `evidence` | composed evidence string |
| `confidence` | float in `[0.0, 1.0]` |
| `prev_hash` | genesis prev on local mint |
| `hash` | SHA-256 of `canonicalBytes(...)`. New receipts include `request_id`, `attempt_n`, `parent_receipt_id`, `correlation_id`, and `outcome` in that canonical body. Same note with a different `attempt_n` is a different hash. Receipts sealed without integer `attempt_n` keep the older five-field hash (`timestamp`, `summary`, `evidence`, `confidence`, `prev_hash`) |
| `receipt_id` | this receipt's `hash`. `parent_receipt_id` of the next attempt points here |
| `request_id` | logical action. Same across retries |
| `attempt_n` | 1-based integer |
| `parent_receipt_id` | prior attempt's `hash`, or null on the first. Not FragGate ledger `prev` |
| `correlation_id` | optional client id. JSON null when omitted, and that null is inside the hash |
| `outcome` | `retry`, `failed`, or `completed` |
| `kind` | default `incident` |
| `child_impact` | context string |
| `note` | original note |
| `context` | object. Not a substitute for the hashed attempt fields |

Verify requires `timestamp`, `summary`, `evidence`, `hash`. Tamper → `match: false`. Local mint is `durable: false`, `stored: false`. Not a court filing.

AZPIPE outbound `forgereceipts` stamp includes `hash`, `rose_transition_hash`, `temporallock_hash`, `chainlock_out`.

---

## 5. ChainLock card (fabric stamp)

Inbound / outbound stamps (`chainlock/ops.js`) use card fields:

`id`, `c`, `k`, `t`, `h`, `fh`, `s`, `f`, `g`, optional `r`, `pipe`.

Refuse code `FG-CL` is a ChainLock-domain refuse, not a FragGate halluc.

---

## 6. Production limits (receipt-adjacent)

| Limit | Value | Source |
|-------|-------|--------|
| Receipt cap | 64 | `RECEIPT_CAP` |
| Session TTL | 6 hours | `SESSION_TTL_MS` |
| Opens / IP / min | 20 | `RATE_OPEN_PER_MIN` |
| Execs / IP / min | 60 | `RATE_EXEC_PER_MIN` |
| Default max payload | 65536 bytes | `DEFAULT_MAX_PAYLOAD_BYTES` |

Optional `RUNTIME_TOKEN` / `X-Aziel-Runtime-Token` gates **session mutate only** when `REQUIRE_TOKEN=1`. Public `fraggate_call` stays open.

---

## 7. ACT-RECEIPT-1.0 (public mesh copy)

Kind: fabric plugin (not a Softwares-tab product, not a FragGate slug).  
Origin: `https://www.azielcorpuslibrary.net/receipts`  
Append: `POST https://www.azielcorpuslibrary.net/v1/receipts/append`  
Header: `x-aziel-receipt` when `RECEIPT_APPEND_TOKEN` (or `LIBRARY_RECEIPT_TOKEN`) is set.  
Fail-open: missing token or corpus errors never break engines.

Four fields (hash includes `previous_hash`):

| Field | Notes |
|-------|-------|
| `hash` | SHA-256 of canonical `{ previous_hash, request, output, event }` |
| `request` | One sentence. No bodies, tokens, or PII. |
| `output` | One sentence. Status-class only. |
| `event` | `surface`, `path`, `method`, `status`, `tool`, `spec`, `runtime_version`. No user / IP / geo. |

Genesis `previous_hash` is `ZERO_HASH` (64 zero hex). Runtime `GET /v1/receipts` cites the public chain. `GET /v1/receipts/tip` and `GET /v1/receipts/proxy` proxy the corpus tip. Empty (ZERO_HASH / null) or dark tip is SLOT (`ACT-RECEIPT-TIP-EMPTY` / `ACT-RECEIPT-TIP-DARK`) — not success. Fail-open is append-skip only. ForgeReceipts is not this public tip.

MESH-VAULT lite may mint catalog / download / mesh events when the token is set. This is not a substitute for session receipts, the FragGate ledger, or ForgeReceipts. Software pull / download is a catalog event, not site resurrection. A pulled site (token revoked, Worker dropped, DNS killed) dies with the pull. Receipts do not restore godlock.uk. Phoenix is wait / re-seal only.

**NO-LIE / NO-REWRITE:** a mutated receipt fails its hash. There is no rewrite key. Fail-open skip is a missing append, not a fake receipt. Law: `docs/designs/NO-LIE-NO-REWRITE-1.0.md`. Does not replace the CROSS-NETWORK-SURVIVAL-1.0 machine tip.

---

## 8. ACT-RECEIPT-1.1 identity anchor (FED-MESH-1.0)

The four-field hash in section 7 stays `ACT-RECEIPT-1.0`. A federated receipt may add `identity_anchor` beside that hash. The anchor is not inside the four-field hash, so a 1.0 receipt with no anchor stays valid.

`identity_anchor` fields: `v` (`FED-MESH-1.0`), `handle` (`#` plus 11 Crockford characters), `public_key` (base64url raw Ed25519), `seq` (per-handle monotonic integer), `prev` (SHA-256 of the previous anchor statement, or 64 zero hex at genesis), `receipt_hash` (the section 7 hash), `sig` (Ed25519 over the anchor statement, signature excluded).

ChainLock keeps one chain per handle (`caller: fed-` + the lowercase handle body, chain `mesh`). TemporalLock timeslates that chain with a per-relay `click_index`. That order is local to the relay. It is not a worldwide total order.

Verification refuses a duplicate sequence, two anchors that claim the same `prev` with different statement hashes, a handle whose key did not sign, a sequence gap, and a mutated receipt. No user geo or personal info. The handle is pseudonymous. Law: `docs/designs/FED-MESH-1.0.md`.

---

## 9. Additive receipt-integrity fields (2.0.x, optional)

Absent on every receipt minted before them, so old hashes and `verifyChainStrict` results are unchanged (`scripts/verify-anchor.mjs` checks `fixtures/pre-anchor-receipts.json` and `fixtures/session-receipt-chain.json`). When present they are inside the row hash.

| Field | On | Spec |
|-------|----|------|
| `anchor` `{spec, log, n, statement_hash}` | ChainLock stamps, FragGate ledger rows, session receipts (open, exec) | [AZRT-ANCHOR-1.0](../designs/AZRT-ANCHOR-1.0.md) |
| `integrity` `{spec, level, levels}` (verify output, not hashed) | `chainlock_verify` chains, session `verified`, `/v1/anchor/row` | [AZRT-INTEGRITY-LEVEL-1.0](../designs/AZRT-INTEGRITY-LEVEL-1.0.md) |
| `refusal`, `goal_key`, `follows` | `refusals` chain stamps (internal) | [AZRT-REFUSAL-RECEIPT-1.0](../designs/AZRT-REFUSAL-RECEIPT-1.0.md), [AZRT-GOAL-LINK-1.0](../designs/AZRT-GOAL-LINK-1.0.md) |
| `goal_key`, `context_hash`, `node_ids`, `schema_hash` | FragGate ledger rows | AZRT-GOAL-LINK-1.0, [AZRT-CONTEXT-HASH-1.0](../designs/AZRT-CONTEXT-HASH-1.0.md), [AZRT-SCHEMA-PIN-1.0](../designs/AZRT-SCHEMA-PIN-1.0.md) |
| `schema_hash`, `expect`, `expect_hash` (open), `spec_ref` (later), `verdict` (close), `context_hash`, `context_n`, `node_ids` (exec) | session receipts | [AZRT-EXPECT-SPEC-1.0](../designs/AZRT-EXPECT-SPEC-1.0.md), AZRT-SCHEMA-PIN-1.0, AZRT-CONTEXT-HASH-1.0 |
| `refusal_receipt`, `follows_refusal`, `context` (envelope, not hashed) | tools/call results | AZRT-REFUSAL-RECEIPT-1.0 |

Ack and resolution clocks are not fields on these rows. They are a separate kind, `aziel-runtime.ack-clock`, and they are not live. See section 10.

---

## 10. Ack and resolution clocks (AZRT-ACK-CLOCK-1.0, not live)

Kind: `aziel-runtime.ack-clock`. Spec: `AZRT-ACK-CLOCK-1.0`. Code: `src/ack-clock.js`. Tests: `scripts/verify-ack-clocks.mjs`. Paper: [AZRT-ACK-CLOCK-1.0](../designs/AZRT-ACK-CLOCK-1.0.md).

This is its own hash-linked log. It is not a session receipt, not a ForgeReceipts body, not a ChainLock stamp, and not a FragGate ledger row. Hash is SHA-256 of `canonicalize(receipt without hash)`, the same canonicalizer as session receipts. There is no signature field. `live` is false. `spec_status` is `not-live`.

A row that was sealed before this kind exists is unchanged: session fixtures, pre-anchor ChainLock stamps, FragGate ledger rows, and a ForgeReceipts body without attempt fields still verify. This kind does not add keys to those canonical bytes.

Events: `page_delivered`, `human_ack`, `ack_miss`, `read_receipt`, `auto_reply`, `reassign`, `resolved`, `reopen`, `intake_linked`, `intake_proposed`, `intake_confirmed`, `intake_rejected`.

RIB-066: delivery and a named human ack are different rows. Delivery arms `budget_ms`. A miss seals `ack_miss` and, when a next person is on the ladder, a new `page_delivered`. Read receipts and auto-replies seal a row with `stops_clock: false`. `ack_latency_ms` and `resolution_ms` are separate. Weekly ack latency is the mean of `human_ack` rows in a time window, recomputed from the chain.

RIB-064: `reassign` restarts ack for a new owner and does not move `resolution_started_ms`. Reassign back to the original owner uses that owner's first ack start. If that first ack already stopped the clock, it stays stopped. Every reassign increments `handoff_count`. Past two (`handoff_count > 2`) sets `handoff_flagged`.

RIB-065 and RIB-067: `total_age_ms` is from the original open. `reopen` increments `reopen_count` (the second sets `reopen_flagged`) and sets `re_resolve_started_ms` on a row whose `original_receipt_hash` is the first seal. The same requester and issue key, while the item is unresolved or within 30 days of `resolved_ms`, matches that item instead of opening a new one. Twitter backlog RIB-058 seals that match as `intake_proposed` until `intake_confirmed` (re-enters, bumps `reopen_count`) or `intake_rejected` (does not re-enter). A legacy `intake_linked` row still verifies as a reopen. AZRT-ANCHOR-COVERAGE-1.0's RIB-058 label is the coverage verifier, not this state machine.

Cap-7 and `.aziel` strings on a row stay names (`name_resolved: false`). The sealed `boundary` says Cap-7 is not ICANN and not a public egress IP. `paid_sat` is `HELD`. Not a Softwares card. Not an MCP tool. Not a public door.

## 11. Counterparty, calibration, and portable receipts (not live)

Kind stays `aziel-runtime.receipt`. New events `counterparty`, `probe`, and `aer` are additive rows on the session chain. Old chains that lack them verify as before (`status: "absent"`). No signature field is added. No key is minted.

| Event | Spec | What is sealed |
|-------|------|----------------|
| `counterparty` | AZRT-COUNTERPARTY-RECEIPT-1.0 (RIB-021) | Counterparty statement bound to an earlier policy-gated exec. `signed: false`. |
| `probe` | AZRT-CALIBRATION-PROBE-1.0 (RIB-022) | Pre-registered wrong premise, then `premise × response × verdict`. |
| `aer` | AZRT-AER1-EXPORT-1.0 (RIB-025, `draft-zambo-aer1-08`) | Portable receipt. Canonical bytes cover tool call, inputs, and outputs. |

`GET /v1/session/{id}/aer` requires no account. `aer1_conformance` is `draft-zambo-aer1-08` with kit `v1.4.0` result `43/43`. `aer1_chain_corpus` is `not_in_v1.4.0_tag`. Paper: [AZRT-RIB-021-022-025](../designs/AZRT-RIB-021-022-025.md).

---

## 12. Decision-level error budget (AZRT-DECISION-BUDGET-1.0, not live)

Kind: `aziel-runtime.decision-budget`. Spec: `AZRT-DECISION-BUDGET-1.0`. Code: `src/decision-budget.js`. Tests: `scripts/verify-decision-budget.mjs`. Paper: [AZRT-DECISION-BUDGET-1.0](../designs/AZRT-DECISION-BUDGET-1.0.md).

This is its own hash-linked log. It is not a session receipt, not a ForgeReceipts body, not a ChainLock stamp, and not a FragGate ledger row. Hash is SHA-256 of `canonicalize(receipt without hash)`, the same canonicalizer as session receipts. The receipt is sealed and tamper-evident. `live` is false. `spec_status` is `not-live`.

A row sealed before this kind exists is unchanged. This kind does not add keys to those canonical bytes.

Events: `decision`, `budget_report`, `cap_drop`.

A `decision` row records `agent_version`, `decision_class` (`action`, `refusal`, `rollback`, `checkpoint_miss`, `reversed`), and `ts_ms`. `policy_checkpoint_miss` is the checkpoint-miss class. `readBudget` is read-only. Per agent version and per `window_ms` window it counts `total_actions`, `actions`, `refusals`, `rollbacks`, `checkpoint_misses`, and `reversed` from decision rows only. A budget-report row is not an action. A caller-supplied tally is not a count.

Caps are parts per million: `max_refusal_rate`, `max_rollback_rate`, `max_checkpoint_miss_rate`, `max_reversed_rate`. At least one cap is required. A missing or empty budget is `BUDGET-BAD-BUDGET`. A class is over budget when `count * 1_000_000 > cap_ppm * total_actions`. Equal to the cap stays within budget.

`canaryGate` holds on any doubt and does not throw (`BUDGET-GATE-HOLD`). It recomputes every body hash. The caller must pass `expected_tip` and `expected_length`. They have to match the stored anchor and a fresh verify. Omitting either one is `BUDGET-TIP-REQUIRED`. A wrong tip or length is `BUDGET-TIP-MISMATCH`. `ledger.tip` is a same-object record. An append is refused unless that stored tip and sealed length already equal the verified chain, so a dropped tail is not repaired by a later seal. `readBudget().promote` is a row summary, not a promotion decision. When a `budget_report` for the window is sealed, the gate reads the caps from that receipt. With no sealed report, the caps stay caller-asserted. The evaluation clock stays caller-asserted either way. A time string needs `Z` or a numeric offset. The version needs decisions in the window that contains `now`. An over-budget window at or before that clock holds, and so does a later over-budget window. The chain cap holds every version. The total seal cap holds every version for that evaluation minute. A dropped refusal, rollback, checkpoint miss, or reversed record seals a cap-exempt `cap_drop` marker for that version only. The marker window is the decision time. A later minute does not clear it. A marker dated ahead of the gate, within the seal skew, holds the current window. The gate caps are the per-key minimum of the caller caps and every sealed report for that window. `ledger.tip` is a field on the ledger object, not an independent shelf. One version at its own cap, with no drop, does not hold the others, and the next minute can promote.

Seals on one ledger are serialized. A `decision_id` is not scoped to a version. An exact replay (same id, class, version, and `ts_ms`) is idempotent. Any other reuse by a refusal, rollback, checkpoint miss, or reversed action seals one `cap_drop` marker (`cap: "id"`) for that id and version. Repeats do not append. `clearCapDrop` is a tip-guarded ledger-holder clear. It names that marker seq, must present the stored tip, and records a caller-asserted `actor` and `reason` with `operator_identity` `none`. A cleared marker is ignored, so the next collision seals a new marker. The first retry that omits `ts` seals one marker and holds. Only a later repeat of that id and version appends nothing, and that repeat still holds. A chain at 180 rotates by opening a new ledger. An action reuse returns `BUDGET-DUP-ID` and writes nothing. `ledger.tip` and `sealed_length` stay fields on the ledger object. They are not an independent shelf. A budget report spends the total cap, the `budget_report` class, and each version it names. The same window, budget, and decision tip is `BUDGET-DEDUPE`. Counts come from the receipts. `DECISION_SEAL_CAP.total` is 170 and `per_class` is 160, both below `DECISION_CHAIN_CAP` 180. Verify refuses a chain longer than 180 before the walk. It hashes each receipt once and folds each decision into a window once per distinct window, not once per report. A chain that does not verify holds the canary and seals nothing further.

`sealBudgetReport` recomputes the rows and appends one `budget_report`. Verify recomputes those rows from the decision receipts before the report. A mismatch is `BUDGET-REPORT-DIVERGE`.

A rollback row records that an agent action was rolled back. It does not remove or rewrite a receipt.

Cap-7 and `.aziel` strings on a row stay names (`name_resolved: false`). The sealed `boundary` says Cap-7 is not ICANN and not a public egress IP. `paid_sat` is `HELD`. Not a Softwares card. Not an MCP tool. Not a public door.

---

## 13. Harness fingerprint (AZRT-HARNESS-FINGERPRINT-1.0, not live)

RIB-071 adds `harness_fingerprint` on new session receipts and new FragGate ledger rows after the isolate registers its inputs: `system_prompt_hash` (MCP initialize instructions, not an LLM prompt), `tool_schema_hash`, `harness_version`, and `model_id` (self-reported; session extras do not set it). Hashes only. An uninitialized isolate stamps nothing. Canonical key order does not change `tool_schema_hash`. `POST /v1/harness/diff` reports which validated fields changed and does not echo a bad shape. Production `retain` is false and the instructions exceed 2048 bytes, so production receipts carry no `harness_stored`. Verify status is `not_recomputed` (shape-only) until a stored copy is recomputed, and `recomputed_match` only after every receipt in the window was recomputed and matched. `recomputed_match` means the stored copy matches the stamp. It is self-consistent only, not an outside check. `partial` means at least one receipt was recomputed and another was not: a leading row may have no stamp, or a stamp may have no `harness_stored`. `partial` has `ok` null. A receipt with no fingerprint after a stamped one is advisory (`HARNESS-FINGERPRINT-ABSENT`) and does not by itself fail the hash chain. With no `harness_stored`, a well-formed stamp stays `not_recomputed`. `schema_hash` is sha256 of `{ spec: "AZRT-SCHEMA-PIN-1.0", tools }`. `tool_schema_hash` is sha256 of the tools array alone, so the two digests differ. Production fingerprint `model_id` is null. `session-do.js` does not register harness inputs, so production Durable Object session receipts are unstamped. A partial model triple is still stored and verify reports `MODEL-PROVENANCE-PARTIAL`. `harness_stored` must include both fields. The spec is not LIVE.

## 14. Tool scope on the call receipt (AZRT-TOOL-SCOPE-1.0, not live)

`risk_tier` and `cost_incurring` are additive. A new MCP result, a new FragGate ledger row for that call, a sealed refusal of that call, and a new session exec receipt carry both. Older rows omit them and still verify. Putting those fields on each tool changes the tools schema hash at deploy. A session that pinned the previous hash refuses `SCHEMA-DRIFT` until it opens again. The hash covers the fields when they are present, so a later edit is visible. The receipt is hash-linked, sealed, and tamper-evident.

A sealed `requested_tool` is at most 128 characters. `requested_tool_sha256` is the sha256 of the full name the caller sent.

`risk_tier` is `read_only`, `low_risk_write`, or `high_risk`. `cost_incurring` is boolean. Listed tools are `cost_incurring: false`. No paid provider path is enabled. Paid satellite stays HELD. Cap-7 is not ICANN.

This is not the ack-clock log in section 10. That log also carries the label RIB-066. Paper: [AZRT-TOOL-SCOPE-1.0](../designs/AZRT-TOOL-SCOPE-1.0.md).

## 15. Independent verification (AZRT-INDEPENDENT-VERIFY-1.0, not live)

Kind stays `aziel-runtime.receipt`. New event `verify` is an additive row on the session chain. Old chains that lack it stay `unverified` and still verify. No key is minted.

Correction 2026-12-10: N counts name strings, not authenticated parties. `verifier_identity` is `unauthenticated-name`. `verifier_ids_authenticated` is false. The runtime computes `result`.

Correction 2026-12-10, caller identity: the sealed set is seven id fields (`receipt.writer_id`, `receipt.agent_id`, `payload.writer_id`, `payload.agent_id`, `intent.writer_id`, `attribution.agent_id`, `intent.attribution.agent_id`) plus `caller_identity` on the receipt, the payload, and attribution, and the name after the first colon.

Correction 2026-12-17: the sealed caller set also includes `intent.caller_identity` and `intent.attribution.caller_identity`. A verifier name does not recompute the target. The runtime does. The name fold is partial. It is not the full default Unicode case fold.

| Event | Spec | What is sealed |
|-------|------|----------------|
| `verify` | AZRT-INDEPENDENT-VERIFY-1.0 (RIB-072) | `{target_receipt_hash, verifier_id, verifier_tier, result, checked_at}`, hash-linked to the target. |
| `refused` | AZRT-REFUSAL-RECEIPT-1.0 | `SELF-CERTIFY-REFUSED` when `verifier_id` matches any sealed writer identity. The verification row is not appended. |

Status is `unverified` or `verified-by-N-names`. The check is tamper-evident. `verifier_id` is an unauthenticated name and is not bound to an Ed25519 key. A confusable letter in another script is a different name. Paper: [AZRT-INDEPENDENT-VERIFY-1.0](../designs/AZRT-INDEPENDENT-VERIFY-1.0.md).

---

## 16. Intent and outcome receipts (AZRT-INTENT-OUTCOME-1.0, not live)

Kind: `aziel-runtime.intent-outcome`. Spec: `AZRT-INTENT-OUTCOME-1.0`. Code: `src/intent-outcome.js`. Tests: `scripts/verify-intent-outcome.mjs`. Paper: [AZRT-INTENT-OUTCOME-1.0](../designs/AZRT-INTENT-OUTCOME-1.0.md).

2026-12-10 correction. An earlier draft of this section said the outcome was a seal and that production reconciled with a downstream system. Production does not. `dispatchSideEffect` calls `productionReconcile`, which returns `downstream: "none"`, and it does not pass `dispatch_timeout_ms`.

2026-12-17 correction. A sentence later in this section said `src/session-core.js` adds `verifyIntentOutcomes` inside `verifyChainStrict`, and that #413's head does not edit that function. That sentence was false. `verifyChainStrict` does not walk this log. `verifyLedger` checks the live in-memory rows. The same cut said a bad key and a finished call could fill all 64 rows until the isolate restarted. That was the lock. A bad key writes no row. An auth refusal drops its intent when that intent is still the tail. A finished pair, including `sent_no_ack`, rolls off the front when a new call needs room. A recompute that passes is `recomputed`. The hash is unkeyed, so that pass is not tamper-evident.

2026-12-17, second correction. A later sentence in this section said a presented token or `mcp-session-id` is hashed into `caller_scope`. That split keys by an unverified header. The same caller could repeat a finished key by changing `Authorization`, `X-Aziel-Runtime-Token`, or `mcp-session-id`, and the call dispatched again. The public door has no verified caller identity, so every key is one scope. A header change is the same key. One anonymous caller can still occupy a key another caller wanted. The same cut capped the finished-key index at 64. After the index forgot a key, a replay dispatched again. That index is not capped. A finished key, including `failed` and `sent_no_ack`, does not dispatch again while this isolate is up. The index is still in memory and is lost on restart. After restart the isolate no longer has the key, so a replay can dispatch. The receipt window stays 64 rows. Rollover records the dropped tip. A recompute of the live rows uses that tip. A copy that drops a leading pair and does not carry the tip does not recompute.

2026-12-17, third correction. This is not exactly-once. The finished-key index lives in one isolate. After a restart the same key dispatches again. The same key sent to a different isolate dispatches again. "Per isolate" means the other isolate does not see the first isolate's key. There is no shared store for this index. A refusal that cites an intent is not left behind when that intent rolls off. The prefix that leaves includes the finished pairs between that intent and the refusal. Rows already in the window are not rewritten, and a hole is not cut in the middle. If an in-flight intent sits in that prefix, the intent stays and the refusal stays with it.

2026-12-17, fourth correction. The third correction said the finished pairs between an intent and a later refusal leave with them. When that refusal is the newest row, dropping those pairs emptied the window. The next receipt then started at seq 1 with a zero prev_hash while the anchor still held the old tip, and verify stayed flagged until the window refilled. Those pairs stay. The refusal still leaves in that rollover, from the tail. The rows that stay are not rewritten, and a hole is not cut in the middle. The chain does not restart at seq 1.

2026-12-17, sixth correction. Two overlapping calls could leave an intent whose outcome was not the next row. Eviction stopped, and later side-effecting calls stayed `INTENT-CHAIN-CAP` until the isolate restarted. A finished intent now leaves with its outcome even when another intent sits between them. A refusal re-reads the intent in the same chain step that seals it, so it cannot cite an intent that already left. Stored rows are not rewritten, and a hole is not cut in the middle. An in-flight intent still stops the prefix. Restart and another isolate still dispatch the same key.

2026-12-17, fifth correction. The third correction said a refusal that cites an intent is not left behind when that intent rolls off. That was still wrong for a later key whose pair sat inside the head intent's prefix and whose own refusal sat further on. The prefix stopped at the head's refusal, that later pair left, and the later key's `DUPLICATE-INTENT` stayed at the head of the window. Verify stayed `INTENT-LINK-BROKEN` until the window refilled. The prefix now runs through that later refusal as well. Stored rows are not rewritten, and a hole is not cut in the middle. An in-flight intent still stops the prefix. When the citing refusal is the newest row, the pairs between it and the head stay. Restart and another isolate still dispatch the same key.

RIB-070. This is its own hash-linked log. It is not a session receipt and not a FragGate ledger row. Hash is SHA-256 of `canonicalize(receipt without hash)`. The hash is unkeyed. A row that is rewritten and re-hashed, with later `prev_hash` links rewritten to match, still recomputes. That is not a seal. `live` is false. `tamper_evident` is false. `store` is `memory`. `per_isolate` is true. `durable` is false. `lost_on_restart` is true. The receipt window holds 64 rows. Finished pairs, including `sent_no_ack`, leave from the front when a new call needs the intent row and the outcome row. A refusal that cites an intent leaves in that same rollover. When something newer than the refusal is in the window, the prefix through the refusal leaves, including the finished pairs between them. When the refusal is the newest row, those pairs stay and the refusal leaves from the tail. An in-flight intent in that span stays, and so does the refusal. Hashes of rows that stay are not rewritten. The next receipt does not restart at seq 1 with a zero prev_hash while the anchor still holds the old tip. The dropped tip is kept beside the window. `verifyLedger` recomputes the live rows against that tip. A copy that drops a leading pair without the tip does not recompute. If the two new rows still will not fit, the call is refused `INTENT-CHAIN-CAP` before dispatch and nothing is appended. The log is not checked by `verifyChainStrict`.

A side-effecting tool (`side_effecting: true`) stamps one `idempotency_key` on the intent receipt and on the outcome receipt. The key is generated when the caller omits it, and that `idem_` key is returned on the call result. `binding_hash` is the sha256 of canonical `{ tool, slug, op, args }`. `args` is the argument object with the key and the routing fields removed. The arguments are not stored. Reusing the key with a different binding is refused `IDEMPOTENCY-BINDING`. The outcome is `ok`, `failed`, or `sent_no_ack`, and `intent_hash` is the intent receipt hash. A recompute reports `BINDING-MISMATCH` when the outcome's tool, slug, or op does not match that intent. Every caller shares one key scope. `Authorization`, `X-Aziel-Runtime-Token`, and `mcp-session-id` are not a scope. A repeat key is refused `DUPLICATE-INTENT`. The finished-key index is not capped at 64. It keeps `ok`, `failed`, and `sent_no_ack` until this isolate restarts. After `sent_no_ack`, production refuses `RECONCILE-UNCONFIRMED` and does not dispatch again. A caller-supplied reconcile report of success records `ok` without dispatch. That path is not what `src/index.js` uses. One caller can still occupy a key another caller wanted, because the public door does not have a verified caller identity.

`INTENT-NO-OUTCOME` applies only when the intent has no linked outcome, this isolate is not currently dispatching that key, and the intent's `at` is at least 30s old. A call that is still running is not flagged, however long it takes. A `sent_no_ack` outcome is a linked outcome, so the window does not fire. There is no second dispatch to hang.

`POST /v1/memory/observe`, `/resolve`, `/calibrate`, and `/rebuild-index` are on this chain even when `confirm` is absent, because that HTTP path dispatches without the MCP confirm gate. `POST /v1/memory/recall` is a read and is not on this chain.

Non-side-effecting tools do not write this chain. Cap-7 is not ICANN. Paid satellite stays HELD. Not a Softwares card. Not a new MCP tool. A hand merge with another branch that edits `src/fraggate/ledger.js`, `package.json` `test:suite`, or `src/build-bundle-digest.js` re-emits the bundle digest. `verifyChainStrict` does not walk this log.

---

---

## 17. Shared local memory write receipts (AZRT-SHARED-MEMORY-1.0, status off)

Kind: `aziel-runtime.shared-memory`. Spec: `AZRT-SHARED-MEMORY-1.0`. Code: `src/shared-memory.js`. Tests: `scripts/verify-rib-067-memory.mjs`. Paper: [AZRT-SHARED-MEMORY-1.0](../designs/AZRT-SHARED-MEMORY-1.0.md).

This is its own local file, `memory.jsonl`. It is not a session receipt, not a ForgeReceipts body, not a ChainLock stamp, and not a FragGate ledger row. `live` is false.

Each row records `writer_agent_id`, `written_at`, `content_hash`, and `prev_hash`. `writer_agent_id` and `written_at` are caller-asserted. They are not authenticated. `written_at` is refused when the calendar day is impossible, the instant is the Unix epoch, or the instant is in the future. The row hash is SHA-256 of the canonical body. The log is hash-linked and tamper-evident. An update appends a row whose `supersedes` is `supersedes:<row hash>` of the previous row for that key. The prior row stays in the file. A read of the key returns every row and the agent id the caller asserted.

verify detects a mid-chain edit, delete, or reorder. It does not detect tail truncation, an emptied file, or a full-chain rewrite unless the tip hash is anchored elsewhere.

`.write.lock` is `pid` + `nonce` + start time. The pid is read again immediately before a rename, and the renamed token must be the dead one that was judged. A live holder is not renamed aside. Release removes the lock before it records the nonce, so a stealer does not see a released marker while that holder is still inside. A defunct pid is not a holder. A released nonce is not put back. After a restore link, the lock bytes are read again and the link is undone when they are still the displaced token and that owner has released. Publish claims `seq` N by linking a temp file, drops that claim if publish throws or rolls back, and renames the data file only when this writer's token still owns the lock and `prev_hash` and `seq` still match the tip (`MEM-TIP-CONFLICT` otherwise). Sixteen concurrent writers finish inside the wait. A longer queue can return `MEM-STORE-BUSY`. A trailing partial line is `MEM-TORN-TAIL` on verify; the next write drops it when the prefix verifies. A recycled pid, or the same number in another pid namespace, can be attributed to the wrong process. That limit stays open.

RIB-067 on this log is the @sojoerner shared-memory receipt (2026-11-26). Section 10 also uses the label RIB-067 for the ack clock (@smperng). The two logs do not read each other.

At write time, an id equal to this machine's account name is refused as `writer_agent_id` and is not copied into the row or the refusal. `verify` does not apply that refusal. Do not store secrets in shared memory. There is no size cap on the file, and each write rewrites the whole file. Cap-7 is not ICANN. Paid satellite stays HELD. Not a Softwares card. Not an MCP tool.

## 18. Evaluated scope and target coverage (AZRT-SCOPE-COVERAGE-1.0, RIB-076, not live)

Source post: @WahlSteve (https://x.com/WahlSteve/status/2133977010632347677). Code: `src/scope-coverage.js`. Tests: `scripts/verify-rib-076.mjs`.

An audit or check call (`decisiongate_check`, `fraggate_call` with a `check` or `audit` op, or a session exec of a `check` or `audit` op) may declare `scope_coverage` at the top level or inside `payload`: `{ declared_scope, required_targets?, targets_checked?, targets_missing?, targets_skipped? }`. The runtime stamps a normalized copy into the hash-linked FragGate ledger row or session exec receipt:

`{ spec, declared_scope, required_targets, targets_checked, targets_missing, targets_skipped, checked_count, coverage_status }`

`checked_count` is the number of distinct `targets_checked`. A required target that was not checked is added to `targets_missing`. `coverage_status` is computed by the runtime; a caller value is ignored:

- `vacuous`: a non-empty `declared_scope` or `required_targets` was declared and `checked_count` is 0.
- `partial`: some targets were checked, but a required target is missing or a target was skipped.
- `complete`: every required target was checked, and nothing is missing or skipped.

`verifyLedger` and `verifyChainStrict` report `scope_coverage`. A passing row (`FG-OK`, not refused; a 2xx exec) whose coverage is `vacuous` is flagged `SCOPE-COVERAGE-VACUOUS`, and verify `ok` is false. A stamped `coverage_status`, `checked_count`, or list that does not recompute is `SCOPE-COVERAGE-MISMATCH`. Editing `targets_checked`, `targets_missing`, or `coverage_status` breaks the row hash. The declaration is not forwarded to the engine. A call that sends no `scope_coverage` writes no field, so older receipts keep their hashes and verify as before. Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.

RIB-076 review fixes (AuditBot, 2026-12-19). The stamp gains an optional `truncated: true`, present only when the declaration was cut: a target list (`required_targets`, `targets_checked`, `targets_missing`, `targets_skipped`) held more than 64 distinct targets, a target name was longer than 200 characters, `declared_scope` was longer than its cap, or the derived `targets_missing` list overflowed 64. A truncated stamp is `partial`, or `vacuous` when `checked_count` is 0, and is never `complete`. `checked_count` 0 is always `vacuous`, including an empty declaration such as `{}` or an empty `declared_scope`. `verifyLedger` and `verifyChainStrict` re-normalize every stamped field (`spec`, `declared_scope`, `required_targets`, `targets_checked`, `targets_missing`, `targets_skipped`, `checked_count`, `coverage_status`, `truncated`) and report `SCOPE-COVERAGE-MISMATCH` when any differs; a `truncated` value other than `true` is `SCOPE-COVERAGE-INVALID`. A session exec reads `scope_coverage` from the top level or from `payload`, and removes it from `payload` before the engine runs. Receipts are hash-linked, sealed, and tamper-evident.

## 19. Per-call authorization snapshot (AZRT-AUTHZ-SNAPSHOT-1.0, RIB-059, not live)

Source: RIB-059. Code: `src/authz-snapshot.js`. Tests: `scripts/verify-rib-059-078.mjs`. Paper: [AZRT-AUTHZ-SNAPSHOT-1.0](../designs/AZRT-AUTHZ-SNAPSHOT-1.0.md).

A new exec or refused receipt carries `skill_revision`, `skill_hash`, `effective_scopes_hash`, and `authz_decision` (`allow` or `deny`) beside the existing `policy_hash`. The scopes hash is the canonical hash of the scopes in force at the call. Skill and scope bodies are not stored. A later call after a scope or skill-revision change carries the new hashes. Receipts that omit these fields keep their hashes and verify as before. AZRT-ANCHOR-COVERAGE-1.0 uses the label RIB-059 for a deadline watchdog; that module is unchanged. Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.

## 20. Delegated token session id (AZRT-DELEGATED-SID-1.0, RIB-078, not live)

Source: RIB-078. Code: `src/delegated-sid.js`. Tests: `scripts/verify-rib-059-078.mjs`. Paper: [AZRT-DELEGATED-SID-1.0](../designs/AZRT-DELEGATED-SID-1.0.md).

A delegated token may carry `session_id` (`sid`). The MCP door stamps `session_binding_digest` (and optional `agent_id`, `grantor_id`, `grant_snapshot_hash`) on the call receipt. The raw token is not stored. Back-channel logout records the `sid` on a hash-linked revocation log. The next MCP call with that `sid` refuses `SESSION_REVOKED` and seals a refusal receipt. Strict mode refuses a delegated token with no `sid` (`DELEGATED_TOKEN_MISSING_SID`). Callers that present no delegated token are unchanged. Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.

Addendum 2026-12-22 (RIB-059 / RIB-078 review). The HTTP session door stamps `skill_revision` and `effective_scopes_hash` from the live session policy, including a mid-session `allow_slugs` or `skill_revision` change. Delegated token `scopes` fold into `effective_scopes_hash`. The revoked-`sid` registry persists to a bound durable store; logout returns `sealed: true` only after that persist. An unbound or unreadable store fails closed. Concurrent logouts serialize so `seq` and `prev_hash` stay unique. Refusal idempotency includes `session_binding_digest` and `agent_id` when present, so two revoked `sid`s in the same minute do not replay each other's receipt.

Addendum 2026-12-22, second review (RIB-059 / RIB-078). The authz snapshot resolves the session only from the URL-bound session id. Body `session_id` and tool `args.id` / `args.session_id` cannot stamp another session's `skill_revision`. Revocations persist with compare-and-swap on the stored tip; a conflict retries and conflict exhaustion fails closed. The revoked set is rebuilt from the verified log. A damaged stored registry fails closed. An env with no store clears a previously bound store.

## 19. Log-rebuilt caps and cooldowns (AZRT-LOG-CAPS-1.0, RIB-061, not live)

Source: RIB-061. Code: `src/log-caps.js`. Tests: `scripts/verify-rib-061-062.mjs`. Paper: [AZRT-LOG-CAPS-1.0](../designs/AZRT-LOG-CAPS-1.0.md).

When a session configures `write_ahead_limit`, remaining quota and cooldowns are rebuilt from sealed `cap_journal` stamps on the receipt chain. A restart that drops memory cannot raise remaining quota above what the log shows. An unreadable or corrupted log refuses exec (`CAP-LOG-UNREADABLE` or `CAP-LOG-CORRUPT`). Sessions with no caps configured write no `cap_journal` and behave as before. AZRT-ANCHOR-COVERAGE-1.0 uses the label RIB-061 for an out-of-band dead-man; that module is unchanged. Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.

## 20. Non-bypassable harness controls (AZRT-HARNESS-CONTROLS-1.0, RIB-062, not live)

Source: RIB-062. Code: `src/harness-controls.js`. Tests: `scripts/verify-rib-061-062.mjs`. Paper: [AZRT-HARNESS-CONTROLS-1.0](../designs/AZRT-HARNESS-CONTROLS-1.0.md).

High-impact writes run a harness-side scan before exec. A skip (`--no-verify`, `no_verify`, or an env flag) refuses `CONTROL-BYPASSED` and seals a refusal receipt. A secret-bearing write cannot land solely because a client hook was bypassed. An honest clean scan still succeeds. Ordinary reads are unchanged. AZRT-ANCHOR-COVERAGE-1.0 uses the label RIB-062 for kill-to-page; that module is unchanged. Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.

Addendum 2026-12-22 (RIB-061 / RIB-062 review). Cap rebuild fails closed with `CAP-LOG-CORRUPT` when receipts are empty, the first receipt is not `open`, the tip hash does not match `head_hash`, or the sealed count disagrees. The sealed log is authoritative over `_limit_journal`; a disagreeing memory journal fails closed. Malformed `cap_journal` stamps fail closed. An accepted intent seals an `intent` receipt so an uncommitted slot survives restart. Skip detection also covers `no_verify` of `"1"` or `"yes"`, `NO_VERIFY`, `--no-verify` in `cmd` or `args`, and nested `options.no_verify` / `opts.no_verify`.

## 19. Trajectory verdict (AZRT-TRAJECTORY-1.0, RIB-063, not live)

Source: RIB-063. Code: `src/trajectory.js`. Tests: `scripts/verify-rib-063-077.mjs`. Paper: [AZRT-TRAJECTORY-1.0](../designs/AZRT-TRAJECTORY-1.0.md).

An expected-state spec may declare `checkpoints`, a list of named policy checks. Each check seals a `checkpoint` receipt with `pass: true`. verify reports a closed run as clean only when the verdict passes and every required checkpoint is present. A missing checkpoint is `trajectory_fail`, never an implicit pass. Specs without checkpoints still verify. AZRT-ANCHOR-COVERAGE-1.0 uses the label RIB-063 for kill-to-page; that module is unchanged. Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.

## 20. Two-tier witness anchoring cadence (AZRT-ANCHOR-TIER-1.0, RIB-077, not live)

Source: RIB-077. Code: `src/anchor-tier.js`. Tests: `scripts/verify-rib-063-077.mjs`. Paper: [AZRT-ANCHOR-TIER-1.0](../designs/AZRT-ANCHOR-TIER-1.0.md).

When a session sets `anchor_cadence: true`, receipts carry `anchor_tier` and `anchor_status`. High-risk and refused calls use `sync_external` and attempt an external head publish before returning. Routine steps use `async_merkle_checkpoint` and batch into a Merkle root at close. verify flags `SYNC-ANCHOR-PENDING` and `MERKLE-CHECKPOINT-MISMATCH`. No paid provider is used. Sessions without `anchor_cadence` are unchanged. Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.

Addendum 2026-12-22 (RIB-063 / RIB-077 review). `expectSpecOf` refuses a present `checkpoints` value that is not an array, contains a non-string, fails `^[A-Za-z0-9._:-]{1,80}$`, or repeats a name (`EXPECT-SPEC-INVALID`). verify reports `CHECKPOINT-DECL-INVALID` when a sealed declaration is invalid. Checkpoint passes count only on `event: "checkpoint"` with a top-level stamp. The open receipt is found by event, not by index. A sync anchor seals the receipt first, publishes that receipt's own `hash`, and records `anchored_hash`. A hanging publisher times out to `anchor_pending`. Non-hex Merkle leaves are rejected.

Addendum 2026-12-22, second review (RIB-063 / RIB-077). A sync receipt seals its pre-publish `anchor_status: "anchor_pending"` inside the hash. After publish, a hash-linked `anchor_result` receipt records `target_hash`, `anchor_status`, and `anchored_hash`. verify requires that result for every `sync_external` receipt. Editing a sealed pending receipt fails `hash_mismatch`. `expectSpecOf` also validates `checkpoints` nested under `expect.spec.checkpoints`.

Addendum 2026-12-22, third review (RIB-063 / RIB-077). A sync-tier receipt needs two free receipt slots before it is sealed or published: the target row and the following `anchor_result`. With one slot left, exec fails `receipt_cap` and the chain is unchanged. If both top-level `checkpoints` and nested `spec.checkpoints` are present, both are validated. Nested `checkpoints: null` fails at open and at verify.

## 21. AZContinuum evidence envelope (azc.event.v1, not live)

Source: AZContinuum Master Design 1.0 and standalone v0.1.0. Code: `src/engines/azcontinuum/`. Tests: `scripts/verify-azcontinuum.mjs`. FragGate slug `azcontinuum`. This adapter does not create a new execution door and does not rewrite Runtime session receipts.

Runtime session receipts remain `aziel-runtime.receipt` and stay hash-linked under Runtime `canonicalize(object without hash)`. They are not signed. AZContinuum may wrap a verified native digest; it never replaces `hash` with an AZC `event_id`.

Event schema `azc.event.v1`. Envelope fields: `core`, `id`, `sig`. Core fields (11): `schema`, `node`, `scope`, `seq`, `prev`, `refs`, `software`, `kind`, `commitment`, `projection`, `consent`. Checkpoint schema `azc.checkpoint.v1`. Snapshot schema `azc.snapshot.v1`. Refusal schema `azc.refusal.v1` fields: `schema`, `ok`, `refused`, `code`, `message`.

`node = SHA-256(raw Ed25519 public key)`. `event_id = SHA-256(AZC-EVENT-ID-V1 || 0x00 || canonical core)`. Signatures are verified only against an explicitly pinned public key. Private is the default. Shared scope is TARGET and refused. Public projection requires explicit consent and zero private refs. 4DMap export is read-only. Federation, telemetry, and user-data collection stay refused. Receipts described here are hash-linked and sealed. Not LIVE.

## 22. Cross-feature cap rebuild and intent room (#428 P2, not live)

Cap rebuild from the sealed log fails closed on structural chain-integrity errors (`hash_mismatch`, `prev_hash_mismatch`, truncation, missing `open`). Policy/verdict flags `SYNC-ANCHOR-PENDING` and `trajectory_fail` do not make the log corrupt. When caps and `anchor_cadence` are both set, a sync-tier exec needs three free receipt slots (`intent` + `exec` + `anchor_result`) before `intent` is sealed. Hitting the boundary fails `receipt_cap` and leaves no orphan `intent`. Not LIVE.

## 23. Perceptual fingerprint soft-binding (RIB-080, not live)

Media/artifact provenance receipts keep the primary `sha256` byte digest. An optional `perceptual_fingerprint` `{ algorithm, digest, bit_length }` is a soft binding for re-encoded copies. Lookup returns `{ match_confidence, matched_receipt_id, provenance_url, creator_attribution, match_kind }` where `match_kind` is `exact_sha256` or `perceptual_soft_binding`. Attribution is suppressed below a configurable confidence threshold. Re-encoded bytes are soft-bound, not bit-identical. Exact SHA-256 verification is unchanged. Not LIVE.

## 24. Memory staleness, supersede tombstones, consolidation (RIB-082, not live)

`memory_observe` may store optional `artifact_refs[]` (`path_or_uri`, `hash_alg` of `sha256` or `git_blob_sha1`, `digest`) inside the hash-linked ChainLock learn entry. `memory_recall` may accept `current_artifact_hashes` and attach an advisory `stale_warning` without hiding or deleting the sealed row. `supersede_memory` / `memory_supersede` append a hash-linked tombstone edge and flag the old row `superseded: true`. `consolidate_memory` / `memory_consolidate` report stale and contradicted/superseded candidates without mutating history. Not LIVE.

## 25. RFC 3161 tokens on Merkle checkpoint roots (RIB-083, not live)

When a session sets `rfc3161: true`, an async Merkle checkpoint may carry an RFC 3161 TimeStampToken over the checkpoint root SHA-256. The token is additive. TSA failure or timeout records `tsa_status: "pending"` and never blocks the write. Offline verification checks leaf → Merkle path → root → RFC 3161 messageImprint == root. The RIB-068 proof bundle may include the token. Tests inject a mock TSA and make no network call. Not LIVE.

## 26. Round 2 review fixes (RIB-080 / RIB-083, not live)

`POST /v1/provenance/receipts` with `dry_run: true` or `"true"` returns a preview with `written: false` and writes nothing. Registering both `sha256` and bytes refuses on mismatch. `bytes_b64` is capped at 512 KB. Duplicate `receipt_id` is 409. Non-http(s) `provenance_url` values other than a local path are refused. A malformed `perceptual_fingerprint` is refused rather than dropped. RFC 3161 stamping runs when `policy.rfc3161 === true`; hermetic tests use an injected fetcher or record `pending`. Offline proof verification binds `checkpoint_proof.merkle_root` to the close receipt checkpoint root, requires a DER token when `tsa_status` is `stamped`, reports `pending` as not timestamped, and rejects a top-level `rfc3161` that is missing `checkpoint_proof` or disagrees with it. Token parsing walks TimeStampResp / SignedData / TSTInfo, requires PKIStatus 0 or 1, and reports `signature_verified: false`. `tools/call` aliases stay off `tools/list` (37) and have validator schemas. Not LIVE.

## 27. Round 3 review fixes (RIB-080 / RIB-083, not live)

Offline proof verification binds the checkpoint root to a verified sealed `close` receipt carried in the bundle, with a Merkle inclusion proof under the same session head. An unauthenticated top-level `checkpoint_root` is never trusted. `checkpoint_proof.hashes` must be non-empty. A bundle that keeps `checkpoint_root` after `checkpoint_proof` and `rfc3161` are removed fails closed. Provenance registrations are serialized so concurrent writes cannot fork the hash chain. Local `provenance_url` paths reject control characters and backslashes. Not LIVE.
