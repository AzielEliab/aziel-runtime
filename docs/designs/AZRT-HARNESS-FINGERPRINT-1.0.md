# AZRT-HARNESS-FINGERPRINT-1.0 — harness fingerprint on the receipt

Author: Aziel Eliab only. Status: **not LIVE** (awaits AZBot CLEAR). Source: RIB-071 (@AbhirajDamodar1), route 2026-12-10.

A harness change is recorded the same way a model change is recorded. Each new run receipt (FragGate ledger row) and each new session receipt carries:

| field | meaning |
|---|---|
| `system_prompt_hash` | sha256 of the canonical system prompt |
| `tool_schema_hash` | sha256 of the canonical tool schema |
| `harness_version` | harness version string |
| `model_id` | model id, or null when the run did not name one |

The object is `harness_fingerprint`. It holds hashes only. Prompt text is not a field on it.

Canonical hashing sorts object keys. Reordering keys does not change `tool_schema_hash` and does not show up as a diff. A tool-text formatting change (for example a different description string) changes `tool_schema_hash` and the diff names that field.

`POST /v1/harness/diff` compares two receipts and reports which of the four fields changed. It does not write a receipt. It does not return prompt text.

When a receipt also carries `harness_stored` (the prompt and schema, kept only when that copy fits), verify recomputes the two hashes and flags `HARNESS-FINGERPRINT-MISMATCH` when they disagree with the fingerprint. Receipts sealed before this spec have no fingerprint and verify as before.

Not a new MCP tool. `tools/list` is 37. Softwares stay 42. Version stays 2.0.0-rc1.

Hash-linked, sealed, and tamper-evident. Cap-7 and `.aziel` strings are names. They are not resolved. Cap-7 is not ICANN. Paid satellite stays HELD.
