# AZRT-MCP-PIN-1.0 (RIB-073, idea from @f1tym1)

Status: **the check runs**. It is not an AZBot CLEAR and it is not a LIVE law.

Every MCP server is untrusted until an operator pins it. This extends RIB-039
(`src/server-provenance.js`), which stamps `server_path` and the binary hash and
flags drift when receipts are verified. RIB-073 refuses **before** the call runs.

| field | meaning |
|---|---|
| `pinned_version` | operator-pinned version for that MCP server |
| `pinned_hash` | operator-pinned binary hash (64 hex) |

The binary hash reuses the RIB-039 observation:

- stdio: `server_basis.module_sha256` (sha256 of the resolved module file). Version is the package version.
- worker: sha256 of the deploy identity (`version_id` + `git_sha`). Version is `version_id`.
- upstream or unreached: hash is null. That is unreadable, not a guess.

On a call that names `mcp_server` (or `server_id`):

- hash or version mismatch refuses with `MCP-PIN-MISMATCH` before dispatch
- a missing pin refuses with `MCP-PIN-ABSENT`
- an unreadable hash refuses with `MCP-PIN-UNREADABLE`

Each refusal is a hash-linked, sealed receipt. It names `expected_hash` and `observed_hash`.
The call does not run. A matching pin returns the dispatch result unchanged (additive).
Calls that do not name an MCP server stay on the existing path.

Re-pin is explicit: `confirm: true` with a server id, `pinned_version`, and `pinned_hash`.
The operator recorded on the receipt is Aziel Eliab. A caller-supplied name is ignored.
Without `confirm: true`, nothing is written.

Receipts are hash-linked and sealed. Tampering with a receipt fails verify.
Cap-7 is not ICANN. Paid satellite stays HELD. No key is minted here.

Verify-time `SERVER-DRIFT` from RIB-039 is unchanged.
