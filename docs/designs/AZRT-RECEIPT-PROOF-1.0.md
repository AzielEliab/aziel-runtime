# AZRT-RECEIPT-PROOF-1.0 — one receipt, checked on a laptop

Author: Aziel Eliab only. Status: **not LIVE**. Source: RIB-068 (@interchained, 2026-12-02, https://x.com/interchained/status/2128206384462205354).

This RIB-068 is the offline receipt proof. AZRT-MODEL-PROVENANCE-1.0 uses the same label for a different gate (@datachad). The two do not share code.

An auditor has a laptop and one exported record, and no copy of the database. The export is a self-contained bundle:

| piece | what it is |
|---|---|
| record | the receipt after offline usernames and secret fields are removed |
| links | the prev link hash and the next link hash |
| merkle | the inclusion path from that record's chain hash to the sealed tip |
| head | the sealed tip (`freeze_head`) plus the Merkle root, with the anchor location and time inside the head hash |
| anchor | where that head was anchored, and the time |

Code: `src/receipt-proof.js`. HTTP: `GET /v1/session/{id}/proof?seq=` or `?hash=`. CLI: `aziel-receipt-proof export` and `aziel-receipt-proof verify`. Tests: `scripts/verify-receipt-proof.mjs`.

## What a pass shows

The verifier checks the record hash, the neighbour links, the Merkle path, and the sealed head against the anchor location and time carried in the bundle. That pass proves internal consistency of the bundle.

"No later edit" holds only when `head_hash` matches an independently published or witnessed value the verifier compares against. On the CLI that value is `--expect-head`. Without it, the result is `consistency_only` and `later_edit` is `not_claimed`. A bundle rebuilt around a different anchor still matches itself. It does not, by that match, show that the exported record was not edited later.

It does not show that the original entry was honest. A record can be included and still have been wrong when it was written. The check is tamper-evident and hash-linked. It is not a finding about the truth of the entry.

The verifier does not open a network connection. Cap-7 names in a location stay names. They are not resolved. Cap-7 is not ICANN. Paid satellite stays HELD.

## Export binds the real tip

The head hash is the hash of the sealed tip (`freeze_head`: chain, seq, and the last receipt hash), the Merkle root, the link commitment, and the anchor location and time. Export recomputes the receipt chain and refuses a broken link or a hash that does not recompute. The tip in the bundle must be that chain head.

The witness log URL is cited only when a verified witness entry covers that freeze head: the ChainLock `session` head seq is the freeze stamp seq, and the head hash is that stamp. A later witness head, with no walk of the gap, is not cited. A location that is not that covering entry is not labeled as the witness log.

Anchor time must be a real UTC instant, not a future instant, and not an impossible calendar day such as 2026-02-30. Anchor location must be an absolute `https:` URL. `javascript:`, a protocol-relative URL, and link-local or private addresses (including `169.254.169.254`) are refused.

## What the bundle leaves out

Offline usernames and secret fields are removed before export. The denylist is matched after Unicode normalization, so look-alike and mixed-case key names are removed too. Names covered include username, api key, authorization, cookie, jwt, email, and private key. The proof route never returns those values, even when the operator token matches. That is stricter than `GET /v1/session/{id}/receipt`, which returns the stored receipt. If removing a field would change the chain hash, export refuses `PROOF-REDACT` instead of shipping a record the laptop cannot recompute. A null username slot that is already inside the chain hash stays null. It holds no name.

## HTTP

`GET /v1/session/{id}/proof` uses the same header rules as a lattice entry pull and a session receipt read. With no operator token, the route is allowed. A token in the query is refused (`TOKEN-QUERY-REFUSED`). A presented token that does not match is refused (`token_mismatch`). The answer is `Cache-Control: no-store`.

The session must be sealed. The freeze head must match the last receipt. Without a covering witness entry the route refuses `PROOF-WITNESS-UNCOVERED` and does not invent a witness URL. `seq` is a strict integer (`1`, `2`, …). `2.0`, `2e1`, and a positional fallback are refused. This is not a new MCP tool. `tools/list` stays 36. Softwares stay 42. Version stays 2.0.0-rc1.

## Honest limit

Internal consistency is not publication. A pass without an independent head value does not show that a third party published that anchor, and it does not show the original entry was honest.
