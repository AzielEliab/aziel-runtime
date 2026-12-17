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
| `recomputed_match` | every receipt in the window was recomputed from `harness_stored` and matched. Self-consistent with that copy only. Not an outside check. |
| `mismatch` | a stamp that is present does not match `harness_stored` |
| `malformed` | the fingerprint shape is bad, or `harness_stored` is not both fields |

`recomputed_match` is not used when `recomputed` is 0. A later receipt with no fingerprint is `HARNESS-FINGERPRINT-ABSENT` in `advisory`. Verify stays ok. A cold isolate, including `session-do.js` (it does not register inputs) and `POST /v1/memory/observe` before `tools/list`, does not stamp. Arming is per isolate, not a chain rule.

`schema_hash` (AZRT-SCHEMA-PIN-1.0) is sha256 of `{ spec: "AZRT-SCHEMA-PIN-1.0", tools }`. Callers pin it. `tool_schema_hash` is sha256 of the tools array alone. The pin wraps a spec name around the same tools, so the two digests differ. A tool-text change moves both. Key order moves neither.

Production `model_id` on the fingerprint is null. The harness registration does not name a model. A full provider triple (`requested_alias`, `model_id`, `model_version`) may still sit on the receipt for RIB-068. A partial triple is stored and verify reports `MODEL-PROVENANCE-PARTIAL`. Case-variant extras (`Model_Id`, `modelId`) are dropped. The fingerprint `model_id` is not copied from those extras.

Verify walks `harness_stored` only to depth 32. Deeper input is `HARNESS-FINGERPRINT-TOO-DEEP` and is not hashed. A whitespace-only prompt, `[null]`, or `[[]]` does not arm a stamp.

Not a new MCP tool. `tools/list` is 37. Softwares stay 42. Version stays 2.0.0-rc1.

Cap-7 and `.aziel` strings are names. They are not resolved. Cap-7 is not ICANN. Paid satellite stays HELD.

2026-12-10: `session-do.js` does not register harness inputs, so production Durable Object session receipts are unstamped. `recomputed_match` requires every receipt in the window to have been recomputed. A later receipt with no stamp is `partial` when any receipt was recomputed, and `not_recomputed` when none were. Verify does not report ok true together with `recomputed_match` while an advisory is present. A mismatched stamp fails only when `harness_stored` is present. With no `harness_stored` the status stays `not_recomputed`.

2026-12-17: `partial` also covers a leading row with no stamp, and a stamp that has no `harness_stored`. Those two are not advisories, and `ok` is null. `recomputed_match` is `recomputed === total` over every receipt in the window, not only the stamped rows. The nested advisory list is capped. `POST /v1/harness/diff` uses the `harness_diff` rate bucket.
