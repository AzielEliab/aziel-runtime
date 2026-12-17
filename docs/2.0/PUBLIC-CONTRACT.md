# Public contract — Aziel Runtime 2.0.0-rc1

**Frozen at:** runtime `2.0.0-rc1` on 1.9.3 heritage  
**Author / identity:** **Aziel Eliab** only  
**Kernel:** [AzielEliab/fraggate](https://github.com/AzielEliab/fraggate) `FG-0.1`

This document freezes the **live** public surface. Field names, paths, and codes are taken from this repository. Do not invent extra doors, flat `{slug}_{op}` MCP tools, or a second FragGate.

Crawler lead copy stays the canonical abstract in `src/seo.js` (`RUNTIME_ABSTRACT` / `RUNTIME_ONE_LINE`). Version notes stay **below** that abstract.

---

## 1. FragGate flow (mandatory)

Agents use **one door — discover, route, refuse**:

1. `fraggate_list` **or** `GET /v1/software` (hub Softwares tab: Plain → Gate → Lock)
2. `fraggate_describe` one `name` or `slug`
3. `fraggate_call` with `{ slug|name, op, payload? }`

HTTP equivalents:

| Step | MCP | HTTP |
|------|-----|------|
| List | `fraggate_list` | `GET /v1/fraggate/list` |
| Describe | `fraggate_describe` | `GET /v1/fraggate/describe?name=` / `?slug=` |
| Verify | `fraggate_verify` | `POST /v1/fraggate/verify` |
| Call | `fraggate_call` | `POST /v1/fraggate/call` |

`GET /v1/fraggate` returns the hashed registry summary plus `pipeline` / `pipeline_strip`.  
`GET /v1/fraggate/software` mirrors `GET /v1/software`.

Locked MASTER-33 hop order (cite: `GET /v1/azpipe/arch`, same payload as FragGate `pipeline`):

> Human → AZInterface → PUBLIC/UI/AGENT/API → FragGate → Lamb Lens → SweepGate → Sentinel → Provenance/Input Packet → ChainLock-IN → DecisionGATE → AZPIPE → Internal Domain Layer → optional ASE → RoseClock → TemporalLock → ChainLock-OUT → ForgeReceipts → Return

FragGate is THE single public executable door. Lamb Lens is fabric ethics **after** FragGate, not a second door. LambGate is not a hop. Domains are isolation labels (`domains_are_doors: false`).

`POST /p/{slug}/{op}` is a **proxy** and is **not** exec (`proxy_is_not_exec: true`). A proxy 200 is not a FragGate receipt.

---

## 2. MCP tool names (frozen)

Source of truth: `PUBLIC_MCP_TOOLS` in `src/fraggate/codes.js`. Live `POST /mcp` `tools/list` must equal this list. Cap: `PUBLIC_MCP_TOOL_MAX = 40`. Count: **37**. The 2.0.0-rc1 freeze count was 36. Additive read-only name `fraggate_preview` (dry_run only, `readOnlyHint: true`) is documented and stays within cap 40. `fraggate_call` is unchanged.

### Door (`PUBLIC_DOOR_TOOLS`)

| Name | Inputs |
|------|--------|
| `runtime_skill` | (none) |
| `fraggate_list` | (none) |
| `fraggate_describe` | `name?`, `slug?` |
| `fraggate_verify` | `name?`, `slug?`, `digest?` |
| `fraggate_call` | **`op` required**; `name?`, `slug?`, `payload?`, `claim?` |
| `fraggate_preview` | **`op` required**; `name?` or `slug?`; `payload?`. Dry run only. `readOnlyHint: true`. `confirm` is ignored. Does not execute. |
| `decisiongate_check` | `statement?`, `evidence?[]`, `impact_pos?[]`, `impact_neg?[]`, `values?[]`, `accountable?` |
| `library_lookup` | `q?`, `op?` (`search` \| `example` \| `skill` \| `health`) |

### Fabric (`PUBLIC_FABRIC_TOOLS`)

- Mesh: `mesh_status`, `mesh_enable` (**`bearer` required**), `mesh_disable` (**refuses `MESH-DISABLE-REFUSED`** — public suite disable refused), `mesh_join` (**`product` required**; optional `node_id` exactly 8–80 `[a-z0-9._-]`; `presence` `live`\|`locked`\|`isolated`; optional `heartbeat_mode` `active`\|`idle`\|`asleep`; durable until leave or 14 days; miss 3 beats → **stale**, not deleted; `{slug}-worker` **strict 5-minute TTL**; radios off → **`MESH-OFF`**), `mesh_heartbeat` (**`node_id` required**; one beat restores live from stale), `mesh_leave` (**`node_id` required**), `mesh_nodes`, `mesh_broadcast` (**`sha256` required**)
- ChainLock: `chainlock_append` (**`fact` required**), `chainlock_tip`, `chainlock_recall`, `chainlock_verify`, `chainlock_seal`
- AKM: `memory_observe` (**`fact` required**), `memory_resolve`, `memory_calibrate`, `memory_recall`, `memory_get`

### Helper (`PUBLIC_HELPER_TOOLS`) — advanced / internal

`Softwares` (hub catalog; `runtime_software` remains a tools/call alias and is not a second `tools/list` name), `runtime_bundle`, `runtime_pull` (**`slug` required**), `runtime_run` (**`slug` + `op` required**), `runtime_manifest`

### Session (`PUBLIC_SESSION_TOOLS`) — advanced / internal

`runtime_session_open`, `runtime_session_policy` (**`session_id`**), `runtime_session_exec` (**`session_id`, `slug`, `op`**), `runtime_session_receipt` (**`session_id`**), `runtime_session_receipts` (**`session_id`**), `runtime_session_close` (**`session_id`**)

A `tools/call` whose `name` is not on `tools/list` (and is not the `runtime_software` / `softwares` alias) is a JSON-RPC error, not a tool result: `error.code` `-32602`, `error.message` `Unknown tool: <name>`, no `result`, no `isError`. `error.data` still carries `FG-HALLUC-TOOL`. That name is not a new Software. A listed tool that refuses (`FG-STUB`, `FG-UNKNOWN-OP`, `FG-HALLUC-TOOL` for an unknown slug, `FG-LOCAL-ONLY`, `MCP-CONFIRM-REQUIRED`) stays an ordinary tool result with `isError: true`. `runtime_software` and `softwares` are call aliases of `Softwares` and are not extra `tools/list` names. Flat `{slug}_{op}` names are **not** listed. `exist.mcp` on a refuse envelope is a hint, not an exec allowlist (`existMcpHint()`).

Tool **names** are the contract (`PUBLIC_MCP_TOOLS`). `tools/list` **descriptions** follow the Glama TDQS 5.0 template (purpose / when / when-not / alternative / side-effects / returns / refusals). Parameter text, truthful MCP annotations (`readOnlyHint` / `destructiveHint` / `idempotentHint` / `openWorldHint`), and `outputSchema` may be enriched the same way without renaming tools or changing exec. That is metadata only — **names and routing stay frozen**. `fraggate_call` is **not** globally `readOnlyHint` or `idempotentHint` (side effects are operation-dependent). See `docs/GLAMA-TDQS.md`.

### MCP initialize

- Transport: `POST /mcp` (HTTP JSON-RPC) or stdio (`cli/mcp-stdio.mjs`). `DELETE /mcp` tears down `Mcp-Session-Id`. No fake SSE (`GET` with `Accept: text/event-stream` is 405).
- Preferred / claimed `protocolVersion`: `"2025-11-25"` (streamable HTTP session + protocol headers). Still accepts `"2025-06-18"` and `"2025-03-26"` (compatibility floor — not echoed as the claimed version unless `require_legacy_protocol=true`). `latest` / `validator_protocol_version` map to preferred. Invalid `MCP-Protocol-Version` is HTTP 400.
- Mutating MCP tools (`fraggate_call`, `runtime_run`, session mutate, `decisiongate_check`, mesh join/leave/enable/heartbeat/broadcast, chainlock append/seal, memory observe/resolve/calibrate) document `confirm` / `dry_run` and set `annotations.requiresConfirmation`. Those flags are **not** listed in `inputSchema.required` (connector refresh must not invent a new required arg). `tools/call` still requires `confirm=true` or `dry_run=true` (`MCP-CONFIRM-REQUIRED` otherwise). HTTP `POST /v1/fraggate/call` is unchanged. FragGate stays THE single door.
- `serverInfo`: `{ name: "aziel-runtime", version: RUNTIME_VERSION }` plus optional listing fields (`title`, `websiteUrl`, `description`) that restate `2.0.0-rc1` and that `1.6.2` is superseded heritage. Name and version stay the contract.
- `capabilities.tools.listChanged`: `false`
- `instructions`: `mcpInitializeInstructions()` — pipeline list → describe → call; identity Aziel Eliab only

Always send `User-Agent: Mozilla/5.0` on HTTP.

---

## 3. OpenAPI parity

`GET /openapi.json` (`openapi: "3.1.0"`) has `info.title = "Aziel Runtime"`, `info.version = RUNTIME_VERSION`, `info.summary = RUNTIME_ONE_LINE`, and `info.description` **starting with** `RUNTIME_ABSTRACT` (changelog below).

Documented agent path: `POST /v1/fraggate/call`. Catalog `/p/{slug}/{op}` paths are documented as **proxy only**.

Other public HTTP surfaces that stay in the contract:

| Method | Path | Role |
|--------|------|------|
| GET | `/v1/health` | Authority snapshot + honesty |
| GET | `/v1/ready` | Same snapshot + SESSION / token gate |
| GET | `/v1/runtime.json` (`/v1/runtime`) | Machine manifest. Public `GET /v1/manifest` is not a path. MCP `runtime_manifest` returns this JSON. |
| GET | `/v1/software` | Hub catalog |
| GET | `/v1/update/check?slug={slug}&version={installed}`, `/v1/update/manifest` | Client update. `slug` is required. Bare `GET /v1/update/check` is not a check. |
| POST | `/v1/session/open` | Session open |
| POST | `/v1/session/{id}/policy\|exec\|close` | Session mutate |
| GET | `/v1/session/{id}/receipt\|receipts` | Receipts |
| GET | `/v1/mesh`, `/v1/mesh/status`, `/v1/mesh/nodes` | QNM rollup (**GET never enables**) |
| GET | `/v1/mesh/az-generator` | Cap-7 semantic-bridge cite (MirageGrid `.az` duplication; standard internet does not reach Cap-7; `design_of: hub_designs`; Cap-7 `resolves_to_hub: false`; AZ domains resolve via hub HTTPS; 3 of 7 false sites) |
| GET | `/shelves`, `/v1/shelves` | COLD-MULTI-SHELF-1.0 cite matching corpus#96 `/shelves` (Plane A 5/2/1; Plane B SLOT — archive.org primary + `aziel-lockset-tip_202609` same blast_radius; Framagit `url` null; Plane C USB SLOT; `doi` null). Linked fields: `redline.spec`, Cap-7 `design_of` + `resolves_to_hub: false`, attack-sim refuse pointer |
| POST | `/v1/mesh/enable\|disable\|join\|heartbeat\|leave\|broadcast` | Mesh mutate (bearer / radios) |
| GET | `/v1/qns` | QNS cite only |
| GET | `/v1/azpipe/arch` | MASTER-33 cite/read |
| POST | `/v1/memory/observe\|resolve\|calibrate\|recall` | AKM (behind FragGate) |
| GET | `/v1/memory/{id}` | AKM read |
| GET | `/v1/uses`, `/v1/stats` | Use counters (no PII) |
| GET | `/v1/stats-rollups` | Read-only sibling views/downloads snapshot (best-effort; never invents) |
| POST | `/mcp` | MCP JSON-RPC (echo session + protocol headers; preferred `2025-11-25`) |
| DELETE | `/mcp` | Streamable HTTP session teardown (reuse → 404) |
| GET | `/.well-known/mcp/server-card.json` | Honest MCP server card (auth none / public) |
| GET | `/.well-known/oauth-protected-resource` | RFC 9728 public resource (no auth server) |

`/v1/rollback` stays **404**.

---

## 4. Health / version

`RUNTIME_VERSION` lives in `src/runtime-api.js` and `package.json`. Authority JSON (`GET /v1/health`, `GET /v1/ready`, `GET /v1/runtime.json`) share `authoritySnapshot()`:

| Field | Freeze |
|-------|--------|
| `product` | `aziel-runtime` |
| `name` / `title` | `Aziel Runtime` |
| `author` / `identity` | `Aziel Eliab` |
| `version` | `2.0.0-rc1` |
| `role` | `engine-runtime` |
| `layer` | `catalog+pull+proxy+session+in-process-engines+fraggate` |
| `door` | `fraggate` |
| `proxy_is_not_exec` | `true` |
| `isolate_is_the_jail` | `true` |
| `receipt_cap` | `64` |
| `session_ttl_ms` | `21600000` (6h) |
| `rate_open_per_minute` | `20` |
| `rate_exec_per_minute` | `60` |
| `rate_fraggate_call_per_minute` | `240` |
| `rate_fraggate_read_per_minute` | `360` |
| `rate_mcp_per_minute` | `240` |
| `token` | Read at serve time from `REQUIRE_TOKEN` (same reader as the session-mutate gate). Off, including a secret with the flag off: `optional-on-session-mutate`. On (`1` / `true` / `yes`): `required-on-session-mutate`. A missing `RUNTIME_TOKEN` still fail-closes `GET /v1/ready` (503). Public FragGate call stays open. |
| `true_engine_slugs` / `engine_slugs` | catalog true-engine slugs |
| `proxy_fallback_ops` | per-op only (see §6) |

Headers on authority responses:

- `X-Aziel-Runtime-Version` = `RUNTIME_VERSION`
- `X-Aziel-Runtime-Role` = `engine-runtime`
- `Cache-Control` / `CDN-Cache-Control` = `no-store`
- `Content-Security-Policy` (HTML allows existing inline style/script; API is `default-src 'none'; frame-ancestors 'none'`)
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: no-referrer`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`

`GET /v1/ready` additionally reports `ready`, `session_binding`, `require_token`, `token_configured`, `mutate_requires_token`, `fraggate_call_public` (**always `true`** — public FragGate call stays open on the shared **public-demo** workspace). Additive `workspace_isolation` labels public-demo (ephemeral, shared) vs private-workspace (session- or operator-token-scoped). `confirm:true` is not authentication.

Additive `durability` on `GET /v1/ready`, `GET /v1/fraggate` (+ list), and `GET /v1/mesh` labels the ephemeral FragGate ledger window (cap 64) versus ChainLock / SESSION durable commits when those Durable Objects are bound. **MemoryStore is never durable.** AKM Belief List isolate index is a derived cache; recollection authority is ChainLock learn (rebuildable). HTTP `dry_run` does not write.

F03 door gates: FragGate HTTP + MCP share per-IP rate limits (`RATE_LIMIT` 429). Direct `POST /v1/mesh/join|heartbeat|leave|broadcast|site-presence` is kind `mesh_mutate` (30/min). Direct `POST /v1/memory/*` is kind `memory_mutate` (60/min). Body over 256 KiB is `BODY_TOO_LARGE` (413). JSON deeper than 12 / wider than 4096 nodes is `BODY_TOO_DEEP` (400). Request budget default 25s is `REQUEST_DEADLINE` (408). `RATE` Durable Object is the Worker-feasible distributed quota when bound; isolate otherwise (`enforcement` is labeled). Mesh join stays presence-only (not a login mesh). `/p/{slug}/{op}` forwards documented tracker/catalog ops only (`PROXY-OP-REFUSED` for factory `/mcp`).

Historical notes live only in `version_history`. Never read a superseded row as the current version.

---

## 5. `engine_digest` / `registry_digest`

**Per-slug `engine_digest`:** SHA-256 hex of concatenated `path + "\n" + bytes + "\n"` for that slug’s `ENGINE_ARTIFACTS` (`src/engines/digest.js`). Regenerated by `scripts/hash-engines.mjs`. Embedded map: `ENGINE_DIGESTS`.

Appears as:

- Registry entry `digest` (`fraggate_list` / `fraggate_describe`)
- `/v1/software` card field `engine_digest`
- FragGate accept `engine.engine_digest`
- Session exec receipt `payload.result.engine_digest` when `mode === "local"`

**`registry_digest`:** SHA-256 of canonicalized `{ name, slug, digest, status, ops, stub_ops }` for every registry entry. On `GET /v1/fraggate`, `fraggate_list`, `fraggate_verify`, and `GET /v1/runtime.json`.

`fraggate_verify` with only `digest` checks the **registry** digest. With a name/slug it checks that entry’s engine digest.

---

## 6. Live / stub / local_only / proxy-fallback

`classifyCall(entry, op)` in `src/fraggate/registry.js` returns `kind`:

| `kind` | Meaning | FragGate code |
|--------|---------|---------------|
| `live` | slug in `LIVE_OPS` and op allowlisted (including UI aliases) | `FG-OK` on accept |
| `stub` | product-level stub, **or** op in `STUB_OPS[slug]` on a live or stub entry | `FG-STUB` |
| `unknown_op` | live slug, op not allowlisted | `FG-UNKNOWN-OP` |
| `halluc` | name not in registry | `FG-HALLUC-TOOL` |
| `local_only` | registry status `local_only`, including named stub verbs on that entry | `FG-LOCAL-ONLY` |

At freeze `NAMED_STUBS = []`. VeilLock is `local_only`. EmbryoLock is `live` with a local destructive boundary (wipe/scorch/unlock stay `FG-STUB`).

**Per-op `proxy_fallback`** (slug stays a true engine) — `PROXY_OPS` in `src/engines/registry.js`:

```js
{ "aziel-corpus": ["transcribe", "ocr"] }
```

`honestyFields().named_fallback_inventory.refused`:

`["exec", "shell", "blend", "chat", "smtp_send", "deanonymize", "unknown-tool"]`

Binding-only / unsupported isolate ops may still return `FG-LOCAL-ONLY` with message that proxy is not exec.

---

`GET /.well-known/mcp/server-card.json` and `GET /mcp` cite `gateway.role = edge-mcp-gateway`. That Worker `POST /mcp` **is** the edge MCP surface. It terminates into FragGate. It is not a second door.

---

## 7. What this freeze does **not** change

- Remain-OFF inventory (33 items) stays OFF / REFUSE / GATED.
- Isolation `software_count` stays **33**. Architecture-fit slugs (`zkattest`, `mmconsensus`, `toolbench`) are **placements** (domain null), reached only via FragGate — not extra isolation softwares and not new MCP tools. See [ARCHITECTURE-FIT-FIVE.md](ARCHITECTURE-FIT-FIVE.md).
- No Glama `glama.json` semantic change (maintainers + listing metadata already enriched).
- No MCP protocol version change.
- No flattening of `tools/list`.
- No public SMTP, remote shell, VPN hop, deanonymize, Tor/phoenix, or unknown-tool fallback.
- No invented OAuth IdP / Zenodo DOI / Framagit URL / Glama UUID / .

Correction 2026-12-17: the earlier `token` row stays as written. `authoritySnapshot.token` is `required-on-privileged`. Privileged routes (session private state, tether push, lattice wrap) require the operator token in every configuration. `REQUIRE_TOKEN` does not reopen them. A missing `RUNTIME_TOKEN` fail-closes those routes. When `REQUIRE_TOKEN` is on and the secret is missing, `GET /v1/ready` is 503. Public read discovery and public FragGate call stay open. Identity Aziel Eliab only.
