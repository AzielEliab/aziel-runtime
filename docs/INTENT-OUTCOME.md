# AZRT-INTENT-OUTCOME-1.0 (RIB-070, idea from @vishwanath_tns)

Status: **not LIVE**. The check runs. It is not an AZBot CLEAR and it is not a LIVE law.

Side-effecting tool calls seal two hash-linked receipts. The intent receipt is sealed before dispatch. The outcome receipt is sealed after, with `outcome` of `ok`, `failed`, or `sent_no_ack`, and `intent_hash` set to the intent receipt hash. Both receipts carry the same `idempotency_key`. A missing key is generated. It is not a secret.

| field | meaning |
|---|---|
| `idempotency_key` | caller key, or a generated key when the caller omitted one |
| `type` | `intent`, `outcome`, or `refusal` |
| `outcome` | `ok`, `failed`, or `sent_no_ack` on an outcome receipt |
| `intent_hash` | the intent receipt this outcome or refusal is linked to |
| `code` | `DUPLICATE-INTENT` on a repeat that must not dispatch |

A retry after `sent_no_ack` reconciles first. Downstream success does not dispatch again. Any other repeat is refused `DUPLICATE-INTENT` and that refusal is sealed. Verify flags `INTENT-NO-OUTCOME` when the timeout window passes with no linked outcome. A tampered receipt does not recompute.

Calls that are not side-effecting omit the chain. Old session receipts, ledger rows, and ChainLock stamps verify as before.

The runtime does not dial a network from this path. Cap-7 and `.aziel` stay names. Cap-7 is not ICANN. Paid satellite stays HELD.

Receipts are hash-linked, sealed, and tamper-evident.

The mark stays the everblooming sigil at `public/sigil.png`.
