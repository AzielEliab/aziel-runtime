# AZRT-INDEPENDENT-VERIFY-1.0 (RIB-072, idea from @SingulantChain)

Status: **not live**. The check runs. It is not an AZBot CLEAR and it is not a live law.

A verification receipt records `{target_receipt_hash, verifier_id, verifier_tier, result, checked_at}` and is hash-linked to the target. The runtime sets `result` and `checked_at`. The caller cannot.

`verifier_id` equal to the sealed `writer_id`, after NFKC, case fold, whitespace removal, and default-ignorable stripping, is `SELF-CERTIFY-REFUSED`. A refusal receipt is sealed. The verification is not.

Status is `unverified` or `verified-by-N` distinct independent verifiers. Repeats from one verifier count once. The writer's own say-so does not upgrade a receipt. An edited target fails the check.

`verifier_id` is a name. It is not bound to an Ed25519 key. No key is minted. The check is tamper-evident and independently checked.

Not an MCP tool. Cap-7 is not ICANN. Paid satellite stays HELD.
