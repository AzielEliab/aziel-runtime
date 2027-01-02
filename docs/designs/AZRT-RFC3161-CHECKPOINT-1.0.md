# AZRT-RFC3161-CHECKPOINT-1.0

Author: Aziel Eliab only. Status: **not LIVE**. Source: RIB-083 (@arshad_mir).

When a session sets `rfc3161: true`, each async Merkle checkpoint may request a free RFC 3161 TimeStampToken over the checkpoint root SHA-256. The default public TSA URL is configurable. Tests inject a mock responder so `npm test` makes no network call.

The DER token is stored beside the checkpoint row and may be included in the RIB-068 offline proof bundle. Offline verification checks leaf → Merkle path → root → RFC 3161 messageImprint == root.

TSA failure or timeout never blocks writes: the checkpoint is written with `tsa_status: "pending"` for later retry. The token is not a runtime signature of our own receipts. Receipts stay hash-linked, sealed, and tamper-evident. Not LIVE.
