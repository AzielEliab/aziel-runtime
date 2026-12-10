# AZRT-INDEPENDENT-VERIFY-1.0 — independent verifier attestation

Author: Aziel Eliab only. Status: **not live** (awaits AZBot CLEAR). Source: RIB-072 (@SingulantChain).

Correction 2026-12-10: N counts name strings, not authenticated parties. `verifier_identity` is `unauthenticated-name`. `verifier_ids_authenticated` is false. A caller-supplied `writer_id` does not hide a sealed attribution. The runtime recomputes pass or fail.

The worker that seals a receipt cannot certify it under any sealed name it already carries. Another name can recompute the target and append a verification receipt hash-linked to that target.

| field | meaning |
|---|---|
| `target_receipt_hash` | the sealed hash of the receipt being checked |
| `verifier_id` | an unauthenticated name |
| `verifier_tier` | `open` or `permissioned` |
| `result` | `pass` or `fail`, computed by the runtime from the target bytes |
| `checked_at` | the runtime clock. A caller clock is ignored |

The verifier name is compared with every sealed writer identity: `receipt.writer_id`, `receipt.agent_id`, `payload.writer_id`, `payload.agent_id`, `intent.writer_id`, and `attribution.agent_id`. A match on any of them is `SELF-CERTIFY-REFUSED`. The verification is not appended. A refusal receipt is sealed. Its `writer_keys` are the case-folded sealed names. A caller `writer_id` on the verification request is not a writer identity.

Names are folded with Unicode NFKC, the default case fold (sharp s to `ss`, final sigma to sigma, and `toLowerCase` for the simple mappings), whitespace removal, and default-ignorable stripping. That is not a TR39 confusable skeleton. Cyrillic `а` and Latin `a` are different names. One token can present several names and reach `verified-by-4-names`.

Receipt status is `unverified` or `verified-by-N-names`. N counts distinct name strings. A repeat of one name counts once. The writer's own name does not count.

An edited target fails the check (`VERIFY-TARGET-MISMATCH`). A verification that points at a later row does not count. Resealing the outer chain does not repair the link.

`cryptographically_bound` is false. `ed25519_verifier_path` is false. A held receipt key, when one is provisioned, covers the receipt hash only and does not bind `verifier_id`. No key is minted. `signature` is null. `live` is false.

The check is tamper-evident. It is a comparison of name strings.

Not a new MCP tool. `tools/list` stays 37. Softwares stay 42. Version stays 2.0.0-rc1. Cap-7 is not ICANN. Paid satellite stays HELD.

Code: `src/independent-verify.js`. Tests: `scripts/verify-rib-072.mjs`.
