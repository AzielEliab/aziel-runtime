# AZRT-PROVENANCE-SOFT-BIND-1.0

Author: Aziel Eliab only. Status: **not LIVE**. Source: RIB-080 (@AlishaOutridge).

Media and artifact provenance receipts keep the primary SHA-256 byte digest. An optional `perceptual_fingerprint` `{ algorithm, digest, bit_length }` is a soft binding for re-encoded or resized copies. Exact SHA-256 verification stays primary and unchanged.

Lookup returns `{ match_confidence, matched_receipt_id, provenance_url, creator_attribution, match_kind }` with `match_kind` of `exact_sha256` or `perceptual_soft_binding`. Attribution is suppressed below a configurable confidence threshold. An optional sidecar notes that re-encoded bytes are soft-bound, not bit-identical.

HTTP: `GET|POST /v1/provenance/lookup`. `tools/call` alias `provenance_lookup` stays off `tools/list` (freeze remains 37). Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
