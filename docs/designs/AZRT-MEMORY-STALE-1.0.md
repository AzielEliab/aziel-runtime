# AZRT-MEMORY-STALE-1.0

Author: Aziel Eliab only. Status: **not LIVE**. Source: RIB-082 (@Vignesh7123).

Additive on AKM-TRIAD-1.0 / ChainLock learn. History is never auto-deleted or silently mutated.

- `memory_observe` accepts optional `artifact_refs[]` (`path_or_uri`, `hash_alg` `sha256` or `git_blob_sha1`, `digest`).
- `memory_recall` accepts optional `current_artifact_hashes` and attaches an advisory `stale_warning` on drifted rows.
- `supersede_memory` / `memory_supersede` append a hash-linked tombstone edge. The original entry stays. Recall/get flag `superseded: true`.
- `consolidate_memory` / `memory_consolidate` report stale and contradicted/superseded candidates for review.

`tools/list` stays 37. The new names are `tools/call` aliases and HTTP routes. Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
