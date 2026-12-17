# AZRT-INTENT-OUTCOME-1.0 (RIB-070, idea from @vishwanath_tns)

Status: **not LIVE**. The check runs. It is not an AZBot CLEAR and it is not a LIVE law.

2026-12-10 correction. Production does not ask a downstream system, and these rows are not a seal. The hash is unkeyed. The log is in memory, per isolate, and lost on restart.

2026-12-17 correction. `verifyChainStrict` does not walk this log. A bad key writes no row. Finished pairs roll off the 64-row window. A passing recompute is `recomputed`, and the hash is not tamper-evident.

2026-12-17, second correction. Unverified request headers are not a key scope. The finished-key index is not capped. A finished key does not dispatch again until the isolate restarts.

2026-12-17, third correction. This is not exactly-once. A restart dispatches the same key again. Another isolate dispatches the same key again. The index is not shared across isolates.

2026-12-17, fourth correction. When a refusal that cites an older intent is the newest row, the finished pairs between them stay. The refusal leaves from the tail. The next receipt does not restart at seq 1. Restart and another isolate still dispatch the same key.

2026-12-17, sixth correction. Overlapping calls do not pin the window when an outcome is not next to its intent. A refusal cannot cite an intent that has already left. Restart and another isolate still dispatch the same key.

2026-12-17, fifth correction. A later key's refusal leaves with its pair when that pair sits inside the head prefix. The refusal is not left at the head of the window. Stored rows are not rewritten. An in-flight intent still stops the prefix. Restart and another isolate still dispatch the same key.

Side-effecting tool calls record two hash-linked receipts. The intent receipt is recorded before dispatch. The outcome receipt is recorded after, with `outcome` of `ok`, `failed`, or `sent_no_ack`, and `intent_hash` set to the intent receipt hash. Both receipts carry the same `idempotency_key` and `binding_hash`. A missing key is generated and returned to the caller. It is not a secret.

| field | meaning |
|---|---|
| `idempotency_key` | caller key, or a generated key when the caller omitted one |
| `type` | `intent`, `outcome`, or `refusal` |
| `outcome` | `ok`, `failed`, or `sent_no_ack` on an outcome receipt |
| `intent_hash` | the intent receipt this outcome or refusal is linked to |
| `code` | `DUPLICATE-INTENT` on a repeat that must not dispatch |

Production refuses a retry after `sent_no_ack` with `RECONCILE-UNCONFIRMED` and does not dispatch again. A supplied reconcile report of success records `ok` without dispatch. Any other repeat is refused `DUPLICATE-INTENT`. A different binding is refused `IDEMPOTENCY-BINDING`. The binding covers tool, slug, op, and the rest of the arguments. A recompute reports `BINDING-MISMATCH` when the outcome's tool, slug, or op does not match the intent. `INTENT-NO-OUTCOME` does not fire while this isolate is still dispatching that key. A `sent_no_ack` outcome is already linked. The receipt window is 64 rows. Finished pairs, including `sent_no_ack`, roll off. The finished-key index does not roll off. Every caller shares that one index.

`POST /v1/memory/recall` is not on this chain. `observe`, `resolve`, `calibrate`, and `rebuild-index` are, including when `confirm` is absent.

Calls that are not side-effecting omit the chain. Old session receipts, ledger rows, and ChainLock stamps verify as before.

The runtime does not dial a network from this path. Cap-7 and `.aziel` stay names. Cap-7 is not ICANN. Paid satellite stays HELD.

Rows are hash-linked. The hash is unkeyed. They are not a seal.

The mark stays the everblooming sigil at `public/sigil.png`.
