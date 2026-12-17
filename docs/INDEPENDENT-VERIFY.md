# AZRT-INDEPENDENT-VERIFY-1.0 (RIB-072, idea from @SingulantChain)

Status: **not live**. The check runs. It is not an AZBot CLEAR and it is not a live law.

Correction 2026-12-10: independence here means the name strings differ. N counts names, not parties. `verifier_identity` is `unauthenticated-name`. `verifier_ids_authenticated` is false. The runtime, not the verifier, computes pass or fail.

A verification receipt records `{target_receipt_hash, verifier_id, verifier_tier, result, checked_at}` and is hash-linked to the target.

`verifier_id` is compared with seven sealed id fields: `receipt.writer_id`, `receipt.agent_id`, `payload.writer_id`, `payload.agent_id`, `intent.writer_id`, `attribution.agent_id`, and `intent.attribution.agent_id`. `caller_identity` on the receipt, the payload, and attribution is included, plus `intent.caller_identity` and `intent.attribution.caller_identity`, and the name after the first colon. A caller-supplied `writer_id` cannot hide `attribution.agent_id` or `caller_identity`. A match is `SELF-CERTIFY-REFUSED`. A refusal receipt is sealed. The verification is not.

Status is `unverified` or `verified-by-N-names`. Repeats of one name count once. Cyrillic lookalikes count as their own names. Case fold is NFKC, `toLowerCase`, sharp s, final sigma, and Greek iota subscript (`ᾳ` to `αι`). It is not the entire Unicode case-fold table and not a confusable skeleton. The folded name is sliced to 128 characters, and a folded name longer than 80 characters is refused.

`verifier_id` is an unauthenticated name. It is not bound to an Ed25519 key. No key is minted. The check is tamper-evident.

Not an MCP tool. Cap-7 is not ICANN. Paid satellite stays HELD.
