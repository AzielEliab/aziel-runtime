# AZRT-RECEIPT-PROOF-1.0 — one receipt, checked on a laptop

Author: Aziel Eliab only. Status: **not LIVE**. Source: RIB-068 (@interchained, 2026-12-02, https://x.com/interchained/status/2128206384462205354).

This RIB-068 is the offline receipt proof. AZRT-MODEL-PROVENANCE-1.0 uses the same label for a different gate (@datachad). The two do not share code.

An auditor has a laptop and one exported record, and no copy of the database. The export is a self-contained bundle:

| piece | what it is |
|---|---|
| record | the receipt after offline usernames and secret fields are removed |
| links | the prev link hash and the next link hash |
| merkle | the inclusion path from that record to the sealed head |
| head | the sealed head (Merkle root, tip hash, link commitment) |
| anchor | where that head was anchored, and the time |

Code: `src/receipt-proof.js`. HTTP: `GET /v1/session/{id}/proof?seq=` or `?hash=`. CLI: `aziel-receipt-proof export` and `aziel-receipt-proof verify`. Tests: `scripts/verify-receipt-proof.mjs`.

## What a pass shows

The verifier checks four steps and reports pass or fail for each one: the record hash, the neighbour links, the Merkle path, and the sealed head against its anchor. A pass shows that this exported record is included in that sealed head and was not edited later.

It does not show that the original entry was honest. A record can be included and still have been wrong when it was written. The check is tamper-evident and hash-linked. It is not a finding about the truth of the entry.

The verifier does not open a network connection. The anchor location and time are the ones carried in the bundle. The laptop does not fetch that location. Cap-7 names in a location stay names. They are not resolved. Cap-7 is not ICANN. Paid satellite stays HELD.

## What the bundle leaves out

Offline usernames (`username`, `submitting_user`, `offline_username`) and secret fields (tokens, seeds, private keys, the receipt seal object) are removed before the exported record is hashed. The bundle has no secret and no offline username. A later reader cannot recover them from the bundle. The hash is of the exported record, so a later edit of that record fails the record step.

## HTTP

`GET /v1/session/{id}/proof` follows the same header rules as a lattice entry pull and a session receipt read. With no operator token, the export is allowed and usernames are still omitted. A token in the query is refused (`TOKEN-QUERY-REFUSED`). A presented token that does not match is refused (`token_mismatch`). `REQUIRE_TOKEN=1` with no secret, when a token is presented, is `token_not_configured`. The session head must already be sealed (`closed`). An open session refuses `PROOF-HEAD-UNSEALED`. This is not a new MCP tool. `tools/list` stays 36. Softwares stay 42. Version stays 2.0.0-rc1.

## Honest limit

Matching the anchor record inside the bundle shows the sealed head in the bundle is the head named there. It does not, by itself, show that a third party published that anchor, and it does not show the original entry was honest.
