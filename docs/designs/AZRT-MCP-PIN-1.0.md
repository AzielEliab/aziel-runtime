# AZRT-MCP-PIN-1.0 — refuse an MCP call when the binary or version drifts

Author: Aziel Eliab only. Status: **the check runs** (not an AZBot CLEAR, not a LIVE law). Source: RIB-073 (@f1tym1).

RIB-039 stamps the server path and binary hash and flags drift at verify time.
This spec fails closed before dispatch.

The process-local registry stores `pinned_version`, `pinned_hash`, and
`pinned_identity` per named server. It is not durable and not LIVE. A call that
names a server is refused before dispatch when the identity, hash, or version
does not match (`MCP-PIN-MISMATCH`), when the pin is missing (`MCP-PIN-ABSENT`),
or when the hash is unreadable (`MCP-PIN-UNREADABLE`). The refusal receipt is
in-memory and hash-linked. It names the expected and observed hash. Dispatch
does not run. The check is opt-in and self-observing: unnamed calls are not
checked, and the hash is this process (stdio startup entry file only, or the
Worker deploy identity). It is not a remote server's bytes.

Re-pin is an explicit operator action (`confirm: true`) and is itself receipted.

A matching pin returns the call unchanged. Calls that do not name an MCP server
are unchanged. Version stays 2.0.0-rc1. This is not a new MCP tool.

Names only. Cap-7 is not ICANN. Paid satellite stays HELD. No key is minted here.
