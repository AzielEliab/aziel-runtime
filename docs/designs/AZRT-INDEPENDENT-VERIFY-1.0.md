# AZRT-INDEPENDENT-VERIFY-1.0 — named verifier attestation

Author: Aziel Eliab only. Status: **not live** (awaits AZBot CLEAR). Source: RIB-072 (@SingulantChain).

Correction 2026-12-10: N counts name strings, not authenticated parties. `verifier_identity` is `unauthenticated-name`. `verifier_ids_authenticated` is false. A caller-supplied `writer_id` does not hide a sealed attribution. The runtime recomputes pass or fail.

The worker that seals a receipt cannot certify it under any sealed name it already carries. Another name can recompute the target and append a verification receipt hash-linked to that target.

Correction 2026-12-17: the sentence above stays as written. A verifier name does not recompute the target. The runtime recomputes the sealed bytes and sets pass or fail. A comment that calls the fold the default Unicode case fold overstates it. The fold is partial. It is not every row of Unicode CaseFolding.txt.

| field | meaning |
|---|---|
| `target_receipt_hash` | the sealed hash of the receipt being checked |
| `verifier_id` | an unauthenticated name |
| `verifier_tier` | `open` or `permissioned` |
| `result` | `pass` or `fail`, computed by the runtime from the target bytes |
| `checked_at` | the runtime clock. A caller clock is ignored |

The verifier name is compared with seven sealed id fields: `receipt.writer_id`, `receipt.agent_id`, `payload.writer_id`, `payload.agent_id`, `intent.writer_id`, `attribution.agent_id`, and `intent.attribution.agent_id`. `caller_identity` on the receipt, on the payload, and on attribution is included. The two intent caller fields are `intent.caller_identity` and `intent.attribution.caller_identity`. The name after the first colon, not the last, is included, trimmed and folded. Sealed ids are stored in folded form. A match on any of them is `SELF-CERTIFY-REFUSED`. The verification is not appended. A refusal receipt is sealed. Its `writer_keys` are the case-folded sealed names. A caller `writer_id` on the verification request is not a writer identity.

Correction 2026-12-10, caller identity: `agent:agent-x`, `agent: agent-x`, and `AGENT:AGENT-X` are the same sealed name as `caller_identity`, not a separate verifier.

Names are folded with Unicode NFKC, then `toLowerCase`, then the full folds this module actually applies: sharp s to `ss`, final sigma to sigma, and Greek iota subscript (`ᾳ` to `αι`, `ῃ` to `ηι`, `ῳ` to `ωι`, and the accented ypogegrammeni forms). Whitespace and default-ignorable characters are removed. The fold runs before the 128-character slice. This is not every row of Unicode CaseFolding.txt and not a TR39 confusable skeleton. Cyrillic `а` and Latin `a` are different names. One token can present several names and reach `verified-by-4-names`.

Receipt status is `unverified` or `verified-by-N-names`. N counts distinct name strings. A repeat of one name counts once. The writer's own name does not count.

An edited target fails the check (`VERIFY-TARGET-MISMATCH`). A verification that points at a later row does not count. Resealing the outer chain does not repair the link.

`cryptographically_bound` is false. `ed25519_verifier_path` is false. A held receipt key, when one is provisioned, covers the receipt hash only and does not bind `verifier_id`. No key is minted. `signature` is null. `live` is false.

The check is tamper-evident. It is a comparison of name strings.

Not a new MCP tool. `tools/list` stays 37. Softwares stay 42. Version stays 2.0.0-rc1. Cap-7 is not ICANN. Paid satellite stays HELD.

Code: `src/independent-verify.js`. Tests: `scripts/verify-rib-072.mjs`.
