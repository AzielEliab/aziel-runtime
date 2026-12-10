# AZRT-MCP-PIN-1.0 (RIB-073, idea from @f1tym1)

Status: **the check runs**. It is not an AZBot CLEAR and it is not a LIVE law.

The check is opt-in. A call that names an MCP server is checked. A call that does
not name one is not checked. The observation is this process only. It does not
read a remote server's files. It is not a claim that every MCP server on a network
is blocked.

This extends RIB-039 (`src/server-provenance.js`), which stamps `server_path` and a
server hash and flags drift when receipts are verified. RIB-073 refuses **before**
the named call runs. `runNamedDoor` is the check used by FragGate, `library_lookup`,
`decisiongate_check`, session exec, a named `POST /operator`, and interface
orchestration (`POST /v1/interface`, `POST /v1/interface/orchestrate`, and MCP
`interface/orchestrate`). `POST /v1/interface/orchestrate` is the same planner and
the same `fraggate_call` rate bucket as `POST /v1/interface` (429 from request 241).

| field | meaning |
|---|---|
| `pinned_version` | operator-pinned version for that server id |
| `pinned_hash` | 64-hex pin. Not a bundle digest |
| `pinned_identity` | the server id the pin is bound to. The call's server id must equal the observed identity or the pin does not match |

Hash coverage:

- stdio: sha256 of the startup entry file only (the resolved launcher, `cli/mcp-stdio.mjs` when that is the entry). Imported modules are not in that hash. Version is the package version.
- worker: sha256 of the deploy identity (`version_id` + `git_sha`). Not the Worker bundle bytes. Version is `version_id`.
- upstream or unreached: hash is null. That is unreadable, not a guess.

A pin matches only when the server id equals the observed identity. On stdio that
identity is the startup entry path without the tool suffix (`stdio://cli/mcp-stdio.mjs`).
On the Worker it is `worker://aziel-runtime`. A friendly label such as `nope`, even
when pinned to this process's hash, is `MCP-PIN-MISMATCH`. The pin is not dead by
accident: the name and the observed identity are the same string, or the call does
not run.

Naming: `mcp_server` and `server_id` are read after normalizing case, spaces, dots,
`_`, and `-` (`mcp server`, `mcp.server`, and `mcpServer` are the same key). The id
value stays case-sensitive (`Desk` and `desk` are different). When both keys are
present they must name the same id. A mismatch refuses before dispatch. A short
hash (not 64 hex) is not stored.

On a named call:

- identity, hash, or version mismatch refuses with `MCP-PIN-MISMATCH`
- a missing pin refuses with `MCP-PIN-ABSENT`
- an unreadable hash refuses with `MCP-PIN-UNREADABLE`

The refusal receipt is in-memory and hash-linked. It names `expected_hash` and
`observed_hash`. The call does not run. A matching pin returns the dispatch result
unchanged. Refusal rows and re-pin rows are each capped (`MCP_PIN_RECEIPT_CAP`). An uncapped
list of 50,000 refusals was about 23 MB. Re-pin receipts sit in a separate ring,
so a refusal does not evict a re-pin, and that ring has the same cap.
`verifyMcpPinReceipts` reports `evicted`. A window whose first `prev` is not the
zero hash, and an empty window after any eviction, are `truncated: true` with
`ok: false` and `MCP-PIN-TRUNCATED`. That is not a plain pass.

The registry is process-local. It is not a durable store. A new isolate starts
empty, so a named call with no pin in this process fails closed. `POST /operator`
with `mcp_pin_confirm=true` re-pins this process only after the header-only
operator token matches `RUNTIME_TOKEN` (`Authorization: Bearer` or
`X-Aziel-Runtime-Token`). An anonymous call, a bad token, a token in the query
string, or a missing secret is refused. Nothing is written and no receipt is
added. The runtime does not mint a key. `operator_label` is the public identity
label Aziel Eliab, and it is written only on a re-pin that passed that token
check. It is not a key. A caller-supplied name is ignored. `confirm` on the JS
API must be boolean `true`.

A session exec that refuses copies a compact `mcp_pin_receipt` onto the session
receipt, so that copy is hash-linked on the session chain. The process list itself
is still not durable.

Cap-7 is not ICANN. Paid satellite stays HELD. No key is minted here.

Verify-time `SERVER-DRIFT` from RIB-039 is unchanged.
