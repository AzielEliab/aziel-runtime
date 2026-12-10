# AZRT-INDEPENDENT-VERIFY-1.0 — independent verifier attestation

Author: Aziel Eliab only. Status: **not live** (awaits AZBot CLEAR). Source: RIB-072 (@SingulantChain).

The worker that seals a receipt cannot certify it. A different named verifier recomputes the target and appends a verification receipt hash-linked to that target.

| field | meaning |
|---|---|
| `target_receipt_hash` | the sealed hash of the receipt being checked |
| `verifier_id` | the name of the verifier |
| `verifier_tier` | `open` or `permissioned` |
| `result` | `pass` only when the target body recomputes to that hash; otherwise `fail` |
| `checked_at` | the runtime clock. A caller clock is ignored |

`verifier_id` and the target's sealed `writer_id` are compared after Unicode NFKC, case fold, whitespace removal, and stripping default-ignorable characters. A match is `SELF-CERTIFY-REFUSED`. The verification is not appended. A refusal receipt is sealed on the session chain. Its inner hash is the sha256 of the canonical refusal body.

Receipt status is `unverified` or `verified-by-N`. `N` counts distinct independent verifiers only. The writer's own say-so does not upgrade it. A repeat from one verifier counts once. A receipt with no sealed writer stays `unverified`; a caller cannot supply the writer.

An edited target fails the check (`VERIFY-TARGET-MISMATCH`). Resealing the outer chain does not repair the link.

`verifier_id` is a name. `cryptographically_bound` is false. `ed25519_verifier_path` is false. A held receipt key, when one is provisioned, covers the receipt hash only and does not bind `verifier_id`. No key is minted. `signature` is null. `live` is false.

The check is tamper-evident and independently checked.

Not a new MCP tool. `tools/list` stays 37. Softwares stay 42. Version stays 2.0.0-rc1. Cap-7 is not ICANN. Paid satellite stays HELD.

Code: `src/independent-verify.js`. Tests: `scripts/verify-rib-072.mjs`.
