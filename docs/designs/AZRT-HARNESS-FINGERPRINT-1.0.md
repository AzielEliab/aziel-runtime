# AZRT-HARNESS-FINGERPRINT-1.0 — harness fingerprint on the receipt

Author: Aziel Eliab only. Status: **not LIVE** (awaits AZBot CLEAR). Source: RIB-071 (@AbhirajDamodar1), route 2026-12-10.

A change in the MCP instructions or the tool schema is recorded the same way a model change is recorded. Each new run receipt (FragGate ledger row) and each new session receipt carries `harness_fingerprint` only after this isolate has registered both inputs:

| field | meaning |
|---|---|
| `system_prompt_hash` | sha256 of the MCP initialize instructions (`mcp-initialize-instructions`, `mcpInitializeInstructions`). Not an LLM prompt. |
| `tool_schema_hash` | sha256 of the canonical `tools/list` schema |
| `harness_version` | runtime version string |
| `model_id` | self-reported by the harness registration, or null. Session extras do not set it. |

`harness_label` on the same receipt repeats those two labels. The fingerprint object itself is hashes only. Instructions text is not a field on it.

An isolate that has not called `setHarnessInputs` with non-empty MCP instructions and a non-empty tool schema does not stamp a fingerprint. Empty instructions and an empty tool list are not hashed in as if they were real.

Canonical hashing sorts object keys. The hash cache uses that canonical text, not object identity. Reordering keys does not change `tool_schema_hash`. A tool-text formatting change does.

`POST /v1/harness/diff` compares two fingerprints and names which validated fields changed. A bad shape (array-wrapped hash, padded version, padded or key-shaped model id) is refused and is not echoed. The diff does not write a receipt.

`harness_stored` is optional and only when `retain` is true and the copy is at most 2048 bytes. It must be an object with both `system_prompt` and `tool_schema`. `{}`, `[]`, a string, or one field alone is `HARNESS-FINGERPRINT-STORED-BAD` and is not verified. Production sets `retain` false. The MCP initialize instructions are about 16 KB, over that cap, so production receipts carry no `harness_stored`.

Verify:

| status | when |
|---|---|
| `not_checked` | no fingerprint in the window |
| `not_recomputed` | shape-only. Nothing was recomputed. Not verified. |
| `verified` | every stamped receipt was recomputed from `harness_stored` and matched |
| `mismatch` | a hash does not match, or a later receipt dropped the fingerprint |
| `malformed` | the fingerprint shape is bad, or `harness_stored` is not both fields |

`verified` is not used when `recomputed` is 0. Once any receipt in a chain has a fingerprint, a later receipt without one is `HARNESS-FINGERPRINT-MISSING`.

Not a new MCP tool. `tools/list` is 37. Softwares stay 42. Version stays 2.0.0-rc1.

Cap-7 and `.aziel` strings are names. They are not resolved. Cap-7 is not ICANN. Paid satellite stays HELD.
