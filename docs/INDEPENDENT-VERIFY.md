# AZRT-INDEPENDENT-VERIFY-1.0 (RIB-072, idea from @SingulantChain)

Status: **not live**. The check runs. It is not an AZBot CLEAR and it is not a live law.

Correction 2026-12-10: independence here means the name strings differ. N counts names, not parties. `verifier_identity` is `unauthenticated-name`. `verifier_ids_authenticated` is false. The runtime, not the verifier, computes pass or fail.

A verification receipt records `{target_receipt_hash, verifier_id, verifier_tier, result, checked_at}` and is hash-linked to the target.

`verifier_id` is compared with every sealed writer identity. A caller-supplied `writer_id` cannot hide `attribution.agent_id`. A match is `SELF-CERTIFY-REFUSED`. A refusal receipt is sealed. The verification is not.

Status is `unverified` or `verified-by-N-names`. Repeats of one name count once. Cyrillic lookalikes count as their own names. Case fold is the Unicode default fold, not a confusable skeleton.

`verifier_id` is an unauthenticated name. It is not bound to an Ed25519 key. No key is minted. The check is tamper-evident.

Not an MCP tool. Cap-7 is not ICANN. Paid satellite stays HELD.
