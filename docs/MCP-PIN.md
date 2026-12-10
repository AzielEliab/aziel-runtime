# AZRT-MCP-PIN-1.0 (RIB-073, idea from @f1tym1)

Status: **the check runs**. It is not an AZBot CLEAR and it is not a LIVE law.

The check is opt-in. A call that names an MCP server is checked. A call that does
not name one is not checked. The observation is this process only. It does not
read a remote server's files. It is not a claim that every MCP server on a network
is blocked.

This extends RIB-039 (`src/server-provenance.js`), which stamps `server_path` and a
server hash and flags drift when receipts are verified. RIB-073 refuses **before**
the named call runs. `library_lookup`, `decisiongate_check`, FragGate, session exec,
and `POST /operator` share one choke point (`runNamedDoor`).

| field | meaning |
|---|---|
| `pinned_version` | operator-pinned version for that server id |
| `pinned_hash` | 64-hex pin. Not a bundle digest |
| `pinned_identity` | the server id the pin is bound to. A label that is not the observed identity does not pass |

Hash coverage:

- stdio: sha256 of the startup entry file only (the resolved launcher, `cli/mcp-stdio.mjs` when that is the entry). Imported modules are not in that hash. Version is the package version.
- worker: sha256 of the deploy identity (`version_id` + `git_sha`). Not the Worker bundle bytes. Version is `version_id`.
- upstream or unreached: hash is null. That is unreadable, not a guess.

Naming: `mcp_server` and `server_id` are read after normalizing case and `_` / `-`.
The id value stays case-sensitive (`Desk` and `desk` are different). When both keys
are present they must name the same id. A mismatch refuses before dispatch.
A short hash (not 64 hex) is not stored.

On a named call:

- identity, hash, or version mismatch refuses with `MCP-PIN-MISMATCH`
- a missing pin refuses with `MCP-PIN-ABSENT`
- an unreadable hash refuses with `MCP-PIN-UNREADABLE`

The refusal receipt is in-memory and hash-linked. It names `expected_hash` and
`observed_hash`. The call does not run. A matching pin returns the dispatch result
unchanged. The in-memory list is capped (`MCP_PIN_RECEIPT_CAP`). An uncapped list
of 50,000 refusals was about 23 MB. Dropped rows are not kept.

The registry is process-local. It is not a durable store. A new isolate starts
empty, so a named call with no pin in this process fails closed. `POST /operator`
with `mcp_pin_confirm=true`, a server id, `pinned_version`, and a 64-hex
`pinned_hash` re-pins this process only. `confirm` on the JS API must be boolean
`true`. A caller-supplied operator name is ignored. The receipt label
`operator_label` is the public identity label Aziel Eliab. It is not a key.

A session exec that refuses copies a compact `mcp_pin_receipt` onto the session
receipt, so that copy is hash-linked on the session chain. The process list itself
is still not durable.

Cap-7 is not ICANN. Paid satellite stays HELD. No key is minted here.

Verify-time `SERVER-DRIFT` from RIB-039 is unchanged.
