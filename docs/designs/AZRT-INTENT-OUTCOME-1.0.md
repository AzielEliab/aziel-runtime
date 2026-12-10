# AZRT-INTENT-OUTCOME-1.0 — idempotency key and intent/outcome receipts

Author: Aziel Eliab only. Status: **not LIVE** (awaits AZBot CLEAR).

Sources: RIB-070 (@vishwanath_tns, 2026-12-10). Code: `src/intent-outcome.js`. Tests: `scripts/verify-intent-outcome.mjs`.

A side-effecting tool call carries one idempotency key. The runtime seals an intent receipt before dispatch and an outcome receipt after it. The outcome is `ok`, `failed`, or `sent_no_ack`. The outcome receipt's `intent_hash` is the intent receipt hash, and `prev_hash` links the chain. Both receipts carry the same key. When the caller omits the key, the runtime generates one.

A retry with that key after `sent_no_ack` asks the downstream report first. If the report says the call succeeded, nothing is dispatched again and a reconciled `ok` outcome is sealed on the same intent. Any other repeat, including a second dispatch while an intent is still open or after `ok` or `failed`, is refused `DUPLICATE-INTENT`. That refusal is a sealed receipt on the same chain. The call does not run.

Verify recomputes each receipt. A changed intent or a changed outcome breaks verify. An intent with no linked outcome is flagged `INTENT-NO-OUTCOME` once the timeout window (30 seconds) has elapsed. Inside the window, an open intent is not yet a failure.

Side-effecting tools declare `side_effecting: true`. Read-only tools, dry runs, and unconfirmed calls do not enter this chain and do not change behavior. This module does not dial out. A test supplies the dispatch and the reconcile step. No bearer token is minted.

Names only. Cap-7 and `.aziel` are not resolved. Cap-7 is not ICANN. Paid satellite stays HELD.

Not a new MCP tool. `tools/list` is 37. Softwares stay 42. Version stays 2.0.0-rc1.

The mark is the existing everblooming sigil, [`public/sigil.png`](../../public/sigil.png). This spec adds no new image.

![Everblooming sigil](../../public/sigil.png)

`public/sigil.png` is the same file the runtime already stamps `X-Aziel-Sigil: Everblooming`.
