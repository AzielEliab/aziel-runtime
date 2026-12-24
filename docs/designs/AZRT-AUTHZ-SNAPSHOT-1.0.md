# AZRT-AUTHZ-SNAPSHOT-1.0

Author: Aziel Eliab only.

Status: implemented in this tree. Not LIVE. Not a Softwares card. No new MCP tool.

Source: RIB-059. Each exec or refused receipt carries `skill_revision`, `skill_hash`, `effective_scopes_hash`, and `authz_decision` (`allow` or `deny`), alongside the existing RIB-016 `policy_hash`.

Ids and hashes only. Secret-bearing scope or skill bodies are never stored. A mid-session change of scopes or skill revision shows up as new hashes on later receipts. Receipts that omit these fields still verify.

AZRT-ANCHOR-COVERAGE-1.0 already uses the label RIB-059 for a deadline watchdog. That watchdog is a different module and is unchanged.

Receipts are hash-linked, sealed, and tamper-evident. Cap-7 is not ICANN. Paid satellite stays HELD.

Code: `src/authz-snapshot.js`. Tests: `scripts/verify-rib-059-078.mjs`.
