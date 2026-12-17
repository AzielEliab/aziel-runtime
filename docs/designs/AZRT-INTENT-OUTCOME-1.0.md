# AZRT-INTENT-OUTCOME-1.0 — idempotency key and intent/outcome receipts

Author: Aziel Eliab only. Status: **not LIVE** (awaits AZBot CLEAR).

Sources: RIB-070 (@vishwanath_tns, 2026-12-10). Code: `src/intent-outcome.js`. Tests: `scripts/verify-intent-outcome.mjs`.

2026-12-10 correction. An earlier draft of this paper said production asked a downstream system before a retry and that the receipts were a seal. Production does not. `src/index.js` `dispatchSideEffect` calls `productionReconcile` (`downstream: "none"`) and does not pass `dispatch_timeout_ms`.

2026-12-17 correction. An earlier sentence in the receipt schema said `verifyChainStrict` walks this log. It does not. A bad key writes no row. Finished pairs, including `sent_no_ack`, roll off the 64-row window. The binding hash covers the argument object, not only `payload`. A passing recompute is not called verified. The hash stays unkeyed.

2026-12-17, second correction. A presented token or session header is not a caller scope. The finished-key index is not capped at 64. Forgetting a key let the same key dispatch again. A finished key stays in this isolate until restart. Restart loses the index.

2026-12-17, third correction. This is not exactly-once. After restart the same key dispatches again. A replay that lands on another isolate dispatches again. The index is not shared. A refusal behind other finished pairs rolls off in the same prefix as its intent. Those rows are not rewritten.

2026-12-17, fourth correction. When that refusal is the newest row, the pairs between it and its intent stay. The refusal leaves from the tail. The chain does not restart at seq 1. Restart and another isolate still dispatch the same key.

2026-12-17, sixth correction. Overlapping calls do not leave the window stuck when an intent's outcome is not the next row. A refusal re-reads its intent in the same chain step that seals the refusal. Restart and another isolate still dispatch the same key.

2026-12-17, fifth correction. A refusal of a later key whose pair sits inside the head prefix leaves in that same prefix, even when the refusal itself sits further on. The later pair is not dropped while its refusal stays. Stored rows are not rewritten. An in-flight intent still stops the prefix. Restart and another isolate still dispatch the same key.

A side-effecting tool call carries one idempotency key. The runtime records an intent receipt before dispatch and an outcome receipt after it. The outcome is `ok`, `failed`, or `sent_no_ack`. The outcome receipt's `intent_hash` is the intent receipt hash, and `prev_hash` links the chain. Both receipts carry the same key and the same `binding_hash` (sha256 of canonical tool, slug, op, and the remaining arguments). When the caller omits the key, the runtime generates an `idem_` key and returns it on the result.

The log is in memory in this isolate. It is lost on restart. It holds 64 rows. Completed pairs leave from the front when a new call needs room. The hash is unkeyed. Rewriting a row and re-hashing it, then rewriting later links to match, still recomputes. That is not a seal. `tamper_evident` is false.

A retry after `sent_no_ack` on the production path is refused `RECONCILE-UNCONFIRMED`. Nothing is dispatched again. A test may pass a reconcile report; success records `ok` and does not dispatch. Any other repeat is refused `DUPLICATE-INTENT`. A different tool, slug, op, or payload under the same key is refused `IDEMPOTENCY-BINDING`. Verify reports `BINDING-MISMATCH` when an outcome's tool, slug, or op does not match its intent.

`INTENT-NO-OUTCOME` is for an intent with no linked outcome that this isolate is not currently dispatching, once 30 seconds have passed since `at`. A call that is still running is not flagged. A `sent_no_ack` row is a linked outcome. There is no hung redispatch, because production does not redispatch.

`POST /v1/memory/observe`, `/resolve`, `/calibrate`, and `/rebuild-index` enter this chain without `confirm`. `POST /v1/memory/recall` does not. It is a read.

Side-effecting tools declare `side_effecting: true`. Read-only tools and dry runs do not enter this chain. This module does not dial out. No bearer token is minted.

Names only. Cap-7 and `.aziel` are not resolved. Cap-7 is not ICANN. Paid satellite stays HELD.

Not a new MCP tool. `tools/list` is 37. Softwares stay 42. Version stays 2.0.0-rc1.

The mark is the existing everblooming sigil, [`public/sigil.png`](../../public/sigil.png). This spec adds no new image.

![Everblooming sigil](../../public/sigil.png)

`public/sigil.png` is the same file the runtime already stamps `X-Aziel-Sigil: Everblooming`.
