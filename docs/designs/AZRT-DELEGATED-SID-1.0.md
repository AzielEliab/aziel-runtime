# AZRT-DELEGATED-SID-1.0

Author: Aziel Eliab only.

Status: implemented in this tree. Not LIVE. Not a Softwares card. No new MCP tool.

Source: RIB-078. Delegated caller tokens carry `session_id` (`sid`). The MCP door extracts `sid` and stamps a non-secret `session_binding_digest` on call receipts, with optional `agent_id`, `grantor_id`, and `grant_snapshot_hash`. Raw tokens and secrets are never logged.

A revoked-session registry records back-channel logout by `session_id`, with timestamp and reason, on a hash-linked log. Every MCP tool call that carries a delegated token checks `sid` before execution. A revoked `sid` refuses fail-closed with `SESSION_REVOKED` and a sealed refusal receipt.

Optional strict mode (`DELEGATED_TOKEN_REQUIRE_SID=1`) refuses a delegated token that lacks `sid` (`DELEGATED_TOKEN_MISSING_SID`). Default stays backward-compatible for non-delegated callers.

Intake: `backchannelLogout` and `POST /v1/delegated/backchannel-logout` (operator token).

AZRT-ANCHOR-COVERAGE-1.0 records RIB-060 as a superseded same-chain heartbeat. This paper stamps grant ids when a delegated token carries them. It does not implement that heartbeat.

Receipts are hash-linked, sealed, and tamper-evident. Cap-7 is not ICANN. Paid satellite stays HELD.

Code: `src/delegated-sid.js`. Tests: `scripts/verify-rib-059-078.mjs`.
