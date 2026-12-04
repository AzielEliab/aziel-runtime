# AZRT-SHARED-MEMORY-1.0 — shared local memory write receipts

Author: Aziel Eliab only. Status stays off (`live: false`). Not a Softwares card. Not a new MCP tool. `tools/list` stays 36. Softwares stay 42. Version stays 2.0.0-rc1.

Source: RIB-067 (@sojoerner, 2026-11-26), https://x.com/sojoerner/status/2126055057422483952. The post describes three agents leaving a cloud memory service for one local-first store. This cut is the write receipt for that shared store.

AZRT-ACK-CLOCK-1.0 also uses the label RIB-067, for ack and resolution clocks (@smperng, 2026-10-30). That clock is a different module. This log does not read it.

Code: `src/shared-memory.js`. Tests: `scripts/verify-rib-067-memory.mjs`.

The receipt is hash-linked and tamper-evident. Cap-7 is not ICANN. Paid satellite stays HELD. No cloud dependency is added.

## What a row records

Each write appends one row to `memory.jsonl` in a directory the caller picks. The row carries:

| field | meaning |
|---|---|
| `writer_agent_id` | the agent that wrote the row |
| `written_at` | UTC time of the write |
| `content_hash` | SHA-256 of the content text |
| `prev_hash` | hash of the previous row in the file, or 64 zeroes for the first row |

The row hash is SHA-256 of the canonical body. The hash field itself is outside that body.

An agent id that matches the machine account name is refused. The refusal does not copy that name. The row does not grow a username field.

## Overwrite

An update appends a new row. It does not edit the earlier row. The new row's `supersedes` is `supersedes:<row hash>`, naming the previous row for that same memory key. `prev_hash` still links the file in append order, which may be a different key's row when other writes landed in between.

The prior row stays in the file. A later read of the key returns every row, including which agent wrote each one.

## Verify

`verify` recomputes `content_hash` and the row hash, then walks `prev_hash` and each `supersedes` link. A changed row fails closed (`MEM-VERIFY-FAIL`). A further write on a broken file is refused (`MEM-CHAIN-BROKEN`) and appends nothing. The broken rows stay readable.

## Local

The store is the local file. This module does not open a network connection and does not add a hosted database. Two handles on the same directory share the file.

A `cap-7` or `.aziel` string on a key is a name (`names_only: true`, `resolved: false`). It is not looked up. Cap-7 is not ICANN. Paid satellite stays HELD.

This file is not a session receipt, not a ForgeReceipts body, not a ChainLock stamp, and not the AKM belief list. Those logs are unchanged.
