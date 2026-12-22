# AZRT-HARNESS-CONTROLS-1.0

Author: Aziel Eliab only.

Status: implemented in this tree. Not LIVE. Not a Softwares card. No new MCP tool.

Source: RIB-062. Required pre-exec checks for high-impact writes run in the harness. A skip (`--no-verify`, `no_verify`, env flags) refuses `CONTROL-BYPASSED` and seals a refusal receipt. A secret-bearing write cannot complete because a client hook was bypassed. An honest harness scan pass still succeeds. Ordinary execs behave as today. Existing receipt redaction still strips secrets on the honest path.

AZRT-ANCHOR-COVERAGE-1.0 already uses the label RIB-062 for kill-to-page. That path is a different module and is unchanged.

Receipts are hash-linked, sealed, and tamper-evident. Cap-7 is not ICANN. Paid satellite stays HELD.

Code: `src/harness-controls.js`. Tests: `scripts/verify-rib-061-062.mjs`.
