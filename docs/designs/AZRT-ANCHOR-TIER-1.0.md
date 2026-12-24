# AZRT-ANCHOR-TIER-1.0

Author: Aziel Eliab only.

Status: implemented in this tree. Not LIVE. Not a Softwares card. No new MCP tool.

Source: RIB-077. When a session sets `anchor_cadence: true`, each receipt carries `anchor_tier`: `sync_external` for high-risk or refused calls, `async_merkle_checkpoint` for routine steps. A sync call attempts an external head publish and stamps `anchored` or `anchor_pending`. verify flags unanchored `sync_external` receipts. Routine receipts batch into a Merkle-root checkpoint at close. No paid provider or satellite spend.

Sessions that do not set `anchor_cadence` write no new fields and verify as before.

Receipts are hash-linked, sealed, and tamper-evident. Cap-7 is not ICANN. Paid satellite stays HELD.

Code: `src/anchor-tier.js`. Tests: `scripts/verify-rib-063-077.mjs`.
