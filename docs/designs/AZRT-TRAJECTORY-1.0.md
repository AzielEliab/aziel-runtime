# AZRT-TRAJECTORY-1.0

Author: Aziel Eliab only.

Status: implemented in this tree. Not LIVE. Not a Softwares card. No new MCP tool.

Source: RIB-063. An expected-state spec may declare required policy checkpoints. verify reports a run as clean only when the terminal state matches and every required checkpoint has a sealed pass. A missing checkpoint is a fail. Outcome-only success with skipped checks seals as `trajectory_fail`. Specs without checkpoints still verify.

AZRT-ANCHOR-COVERAGE-1.0 already uses the label RIB-063 for kill-to-page. That path is a different module and is unchanged.

Receipts are hash-linked, sealed, and tamper-evident. Cap-7 is not ICANN. Paid satellite stays HELD.

Code: `src/trajectory.js`. Tests: `scripts/verify-rib-063-077.mjs`.
