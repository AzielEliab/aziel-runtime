# AZRT-MCP-PIN-1.0 — refuse an MCP call when the binary or version drifts

Author: Aziel Eliab only. Status: **the check runs** (not an AZBot CLEAR, not a LIVE law). Source: RIB-073 (@f1tym1).

RIB-039 stamps the server path and binary hash and flags drift at verify time.
This spec fails closed before dispatch.

The server registry stores `pinned_version` and `pinned_hash` per MCP server.
A call whose observed hash or version does not match the pin is refused with
`MCP-PIN-MISMATCH`. A missing pin (`MCP-PIN-ABSENT`) or an unreadable hash
(`MCP-PIN-UNREADABLE`) also refuses. The refusal receipt is hash-linked and sealed
and names the expected and observed hash. Dispatch does not run.

Re-pin is an explicit operator action (`confirm: true`) and is itself receipted.

A matching pin returns the call unchanged. Calls that do not name an MCP server
are unchanged. Version stays 2.0.0-rc1. This is not a new MCP tool.

Names only. Cap-7 is not ICANN. Paid satellite stays HELD. No key is minted here.
