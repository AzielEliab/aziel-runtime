# AZRT-SHARED-MEMORY-1.0 — shared local memory write receipts

Author: Aziel Eliab only. Status stays off (`live: false`). Not a Softwares card. Not a new MCP tool. `tools/list` is 37. Softwares stay 42. Version stays 2.0.0-rc1.

Source: RIB-067 (@sojoerner, 2026-11-26), https://x.com/sojoerner/status/2126055057422483952. The post describes three agents leaving a cloud memory service for one local-first store. This cut is the write receipt for that shared store.

AZRT-ACK-CLOCK-1.0 also uses the label RIB-067, for ack and resolution clocks (@smperng, 2026-10-30). That clock is a different module. This log does not read it.

Code: `src/shared-memory.js`. Tests: `scripts/verify-rib-067-memory.mjs`.

The receipt is hash-linked and tamper-evident. Cap-7 is not ICANN. Paid satellite stays HELD. No cloud dependency is added.

## What a row records

Each write appends one row to `memory.jsonl` in a directory the caller picks. The row carries:

| field | meaning |
|---|---|
| `writer_agent_id` | caller-asserted agent id. Not authenticated. |
| `written_at` | caller-asserted UTC time. Not authenticated. An impossible calendar day, the Unix epoch, or a future instant is refused. |
| `content_hash` | SHA-256 of the content text |
| `prev_hash` | hash of the previous row in the file, or 64 zeroes for the first row |

The row hash is SHA-256 of the canonical body. The hash field itself is outside that body.

At write time, an agent id that matches this machine's account name is refused. The refusal does not copy that name. The row does not grow a username field. `verify` does not apply that refusal.

## Overwrite

An update appends a new row. It does not edit the earlier row. The new row's `supersedes` is `supersedes:<row hash>`, naming the previous row for that same memory key. `prev_hash` still links the file in append order, which may be a different key's row when other writes landed in between.

The prior row stays in the file. A later read of the key returns every row, including the caller-asserted agent id on each one.

## Verify

`verify` recomputes `content_hash` and the row hash, then walks `prev_hash` and each `supersedes` link. A changed row fails closed (`MEM-VERIFY-FAIL`). A further write on a broken file is refused (`MEM-CHAIN-BROKEN`) and appends nothing. The broken rows stay readable.

verify detects a mid-chain edit, delete, or reorder. It does not detect tail truncation, an emptied file, or a full-chain rewrite unless the tip hash is anchored elsewhere.

## Local

The store is the local file. This module does not open a network connection and does not add a hosted database. Two handles on the same directory share the file.

Do not store secrets in shared memory. There is no size cap on the file, and each write rewrites the whole file. One content string is refused past 65536 characters.

## Store lock

`.write.lock` holds `pid`, `nonce`, `started` (the process start time when `/proc` can be read), and `at`. `at` is not used to decide whether the lock is abandoned. `started` is.

A lock is abandoned when its pid is dead, when the pid is defunct (`Z` or `X`), when the record is not a pid, when the start time does not match the live process, or when the owner file is gone. A released marker does not abandon a lock whose pid is still alive and still inside. `at` does not keep a lock. The pid and start time are read again immediately before the rename, and only one stealer holds `.write.steal`. A live holder is not renamed aside. The renamed file must still be the dead token that was judged. If it is not, it is put back only when that owner has not released the nonce and still has its owner file. The ownership check runs again immediately before the link. After the link, the lock bytes are read again. The link is undone when those bytes are still the displaced token and the owner no longer holds it. A different token already at the lock is left in place. A released nonce is never put back.

A seq claim is a temp file linked into `.write.seq.N`, not an empty file left by a crash between create and write. An empty or garbage claim, or a claim whose pid is not the current holder, is removed after one second. If publish throws or rolls back, the claim is dropped before the lock is released.

Takeover then links this writer's token file to `.write.lock`. The lock path is not unlinked and recreated.

Release renames the lock aside only when `pid` and `nonce` still match, checks the renamed bytes, and only then records the nonce. The marker is not visible while the owner is still inside. A former holder does not remove a newer holder's lock. The next acquire removes `.write.lock.release.*` graves once the owner file is gone or the pid is not alive.

Publish checks that this token still owns the lock, claims that seq by an exclusive file, and renames the data file only when the claim is still this writer's and both `prev_hash` and `seq` still match the tip. A mismatch drops the claim and retries. After repeated mismatches the write is refused (`MEM-TIP-CONFLICT`) and nothing is appended.

A trailing partial line is a torn tail. `verify` reports `MEM-TORN-TAIL`. The next write drops that partial line when the prefix still verifies, and appends. A broken line that is not the trailing partial line refuses `MEM-CHAIN-BROKEN` and appends nothing. A writer waits for a live holder, then returns `MEM-STORE-BUSY`. Sixteen concurrent writers of one write each finish inside that wait. A longer queue can still return `MEM-STORE-BUSY`. That is the limit. The wait does not abandon the lock. A symlink at `.write.lock`, including a dangling one, is `MEM-LOCK-SYMLINK` and is not spun on. The next acquire removes owner files, seq claims, and abandoned graves whose pid is an integer that is not alive.

A recycled pid on this machine is not the old holder when the start time differs. The same pid number in another pid namespace, where this process cannot read that start time, can still look alive or dead for the wrong process. This lock does not close that limit.

A `cap-7` or `.aziel` string on a key is a name (`names_only: true`, `resolved: false`). It is not looked up. Cap-7 is not ICANN. Paid satellite stays HELD.

This file is not a session receipt, not a ForgeReceipts body, not a ChainLock stamp, and not the AKM belief list. Those logs are unchanged.
