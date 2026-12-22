# AZRT-LOG-CAPS-1.0

Author: Aziel Eliab only.

Status: implemented in this tree. Not LIVE. Not a Softwares card. No new MCP tool.

Source: RIB-061. Cap and cooldown state is rebuilt from sealed session receipts. A restart drops in-memory counters and recomputes remaining quota from the log before the next exec. An unreadable or corrupted log refuses exec. Sessions with no caps configured behave as today.

AZRT-ANCHOR-COVERAGE-1.0 already uses the label RIB-061 for an out-of-band dead-man. That checker is a different module and is unchanged.

Receipts are hash-linked, sealed, and tamper-evident. Cap-7 is not ICANN. Paid satellite stays HELD.

Code: `src/log-caps.js`. Tests: `scripts/verify-rib-061-062.mjs`.
