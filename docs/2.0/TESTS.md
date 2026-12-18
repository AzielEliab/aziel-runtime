# Tests — how to run, what they cover

**Author / identity:** **Aziel Eliab** only  
**Not a third-party lab.** `npm test` is the in-repo self-check. CI: [`.github/workflows/test.yml`](../../.github/workflows/test.yml) (Node 22).

## Command

```bash
git clone https://github.com/AzielEliab/aziel-runtime.git
cd aziel-runtime
npm install
npm test
```

`npm test` is the hermetic entry (`scripts/run-hermetic.mjs`). It runs the same `scripts/verify-*.mjs` chain as `npm run test:suite`, with an absolute network fence so a child that changes directory still loads the fence. Outbound calls that are not this machine fail the run. A test that means to prove a refusal records that host first. No Cloudflare credentials. No `wrangler deploy`. Optional live probe: `npm run probe:live` (hits production; not part of `npm test`).

Local mesh handle (same Ed25519 identity as [`docs/designs/FED-MESH-1.0.md`](../designs/FED-MESH-1.0.md) section 2):

```bash
node cli/aziel-runtime.mjs handle generate
node scripts/verify-local-handle.mjs
```

The command signs and verifies a short statement on this machine. The private seed stays here. Every run prints that this is not a government ID, not Sign in with Google or Apple, not an OAuth network, not an ICANN registrar, that Cap-7 names-only is not ICANN, and that this handle is not a mesh-internet door. `mesh_node_live`, `alt_internet_live`, and `packet_path_live` are true as Softwares membership, not the QNS cite plane. `GET /v1/mesh` never enables. The mark is [`public/sigil.png`](../../public/sigil.png), the same file as <https://godlock.uk/sigil.png> and <https://www.azieleliab.com/sigil.png>.

Clean-room wrapper (clone → test → MCP → receipt): `bash scripts/clean-room-2.0.sh` — see [CLEAN-ROOM.md](CLEAN-ROOM.md).

## Suites that cover FragGate / MCP / receipts / catalog

| Script | Behavior asserted |
|--------|-------------------|
| [`scripts/verify-fraggate.mjs`](../../scripts/verify-fraggate.mjs) | Registry counts; HTTP list/describe/call; live `FG-OK` + `engine_digest`; stub `FG-STUB`; unknown `FG-HALLUC-TOOL`; MCP `tools/list` names; MCP `fraggate_call` happy-path and refuse |
| [`scripts/verify-mcp-tdqs.mjs`](../../scripts/verify-mcp-tdqs.mjs) | Every public tool has `inputSchema` object, descriptions, annotations; names frozen to `PUBLIC_MCP_TOOLS` |
| [`scripts/verify-mcp-discovery.mjs`](../../scripts/verify-mcp-discovery.mjs) | Well-known MCP server card + OAuth-protected-resource honesty |
| [`scripts/verify-mcp-stdio.mjs`](../../scripts/verify-mcp-stdio.mjs) | Stdio CLI + `glama.json` listing fields; mocked DNS miss is `FG-DNS` / no local fallback |
| [`scripts/verify-remote-transport.mjs`](../../scripts/verify-remote-transport.mjs) | Mocked DNS/network refuse (`remote:false`); SpectralLock describe/call in-process; no fake FragGate receipt |
| [`scripts/verify-mcp-transport.mjs`](../../scripts/verify-mcp-transport.mjs) | HTTP JSON-RPC transport |
| [`scripts/verify-session.mjs`](../../scripts/verify-session.mjs) | `open → policy → exec → receipt → close`; chain verify; tamper `hash_mismatch`; HTTP 409 after close |
| [`scripts/verify-rib-072.mjs`](../../scripts/verify-rib-072.mjs) | Name-string verification (not live): self-verify and caller_identity refused, seven sealed id fields plus `intent.caller_identity` and `intent.attribution.caller_identity`, N counts names, source-edit mutants |
| [`scripts/verify-receipt-fixture.mjs`](../../scripts/verify-receipt-fixture.mjs) | Offline SHA-256 recompute of a committed fixture (session chain + ACT-RECEIPT) |
| [`scripts/verify-ack-clocks.mjs`](../../scripts/verify-ack-clocks.mjs) | Ack and resolution clocks (not live): delivery vs named ack, miss and escalation, handoff resume, reopen age and intake window; old seals unchanged |
| [`scripts/verify-intent-outcome.mjs`](../../scripts/verify-intent-outcome.mjs) | RIB-070 (not live): idempotency key bound to the call, sent_no_ack retry refused, duplicate refusal, rolling 64-row window. Bad keys write no row. The hash is unkeyed. A passing recompute is not tamper-evident. The log is per isolate and lost on restart |
| [`scripts/verify-decision-budget.mjs`](../../scripts/verify-decision-budget.mjs) | Decision-level error budget (not live): per-version window counts from the sealed chain, refusal and checkpoint-miss caps, fail-closed canary (future window, empty budget, forged report, tip, caps, id collision, invalid caller budget), sealed report, old session seals unchanged |
| [`scripts/verify-act-receipt.mjs`](../../scripts/verify-act-receipt.mjs) | Four-field mint, hash round-trip, fail-open skip, no token leak |
| [`scripts/verify-human-ui.mjs`](../../scripts/verify-human-ui.mjs) | Workspace domain tabs cover every catalog Software once (AZnet, Forensics, Games, Social, and the rest) |
| [`scripts/verify-interface-orchestrator.mjs`](../../scripts/verify-interface-orchestrator.mjs) | Human-side planner on the workspace tiles: VeilLock plans do not launch or append; seal uses ACT-RECEIPT fields; live dispatch is FragGate only; tools/list is 37 |
| [`scripts/verify-software.mjs`](../../scripts/verify-software.mjs) | Catalog shape, Plain→Gate→Lock sort, purpose copy, Glama `primary_host` |
| [`scripts/verify-sot-sync.mjs`](../../scripts/verify-sot-sync.mjs) | SOT-SYNC-1.0 dry_run plan, confirm ACT receipt, unreachable last-known, Softwares 42, version_id null when the Worker version binding is unbound |
| [`scripts/verify-open-post-limits.mjs`](../../scripts/verify-open-post-limits.mjs) | F03 mesh_mutate and memory_mutate on the remaining open POSTs, including sot-sync. Bypass, window reset, burst, invalid payload, and unchanged state. HTML and GET stay unlimited |
| [`scripts/verify-lan-peer-delivery.mjs`](../../scripts/verify-lan-peer-delivery.mjs) | Two local processes deliver a sealed share over TLS on the LAN address. The peer returns a hash receipt, replay is refused, and second_device stays false |
| [`scripts/verify-peer-transport.mjs`](../../scripts/verify-peer-transport.mjs) | Certificate pin is checked before any HTTP request bytes. Canonical address literals only. A thrown RATE stub falls back to the isolate counter and is not a global quota |
| [`scripts/verify-spore.mjs`](../../scripts/verify-spore.mjs) | SPORE-1.0 last-resort failsafe; dormant vs live honesty; no invented heartbeats; shelves not replaced; RE-COLD-STORE empty destinations; Plane B/C SLOT |
| [`scripts/verify-stewardship.mjs`](../../scripts/verify-stewardship.mjs) | Steward constitution, local steward and interop receipts, stub ensemble compare with no majority vote. Real GPT, Grok, and Ollama adapters stay unwired |

Hash / fork / export neighbors (extend these rather than adding marketing-string tests): `verify-act-receipt.mjs`, `verify-session.mjs`, `verify-4dmap.mjs` (`card_export` / `card_import`), `verify-no-lie.mjs` (hash break), `verify-cite.mjs`.

## Offline receipt hash

Re-check the committed fixture without the Worker:

```bash
node scripts/verify-receipt-fixture.mjs
```

Fixture: [`fixtures/session-receipt-chain.json`](../../fixtures/session-receipt-chain.json). Algorithm: SHA-256 of `canonicalize(receipt without hash)` — same as `signReceipt` in [`src/session-core.js`](../../src/session-core.js). ACT-RECEIPT rows use `hashActReceipt` in [`src/library-receipts.js`](../../src/library-receipts.js).

## Inspectability of source

[`scripts/verify-inspect.mjs`](../../scripts/verify-inspect.mjs) asserts:

- `LICENSE` is Apache-2.0
- `src/index.js`, `src/fraggate/door.js`, `src/mcp-surface.js`, `src/session-core.js`, `src/software-catalog.js` are multi-line unminified JS
- `wrangler.toml` points `main` at `src/index.js` (no minify flag)
- INSPECT.md links those paths
- advertised `install_sh` is not `curl … | bash`

## AZP-NS-1.0 gates

`scripts/verify-keystore.mjs` (A), `scripts/verify-envelope-v2.mjs` and `scripts/verify-replay.mjs` (B), `scripts/verify-relay.mjs` (C), `scripts/verify-checkpoint.mjs` and `scripts/verify-checkpoint-quorum.mjs` (D), `scripts/verify-replication.mjs`, `scripts/verify-provider-loss.mjs`, and `scripts/verify-disaster-recovery.mjs` (E, fixture, SKIP, or SLOT), `scripts/verify-transport-adversarial.mjs` (B and C, live destroy SKIP), `scripts/verify-key-compromise.mjs` (A), `scripts/verify-privacy-metadata.mjs` (F and G). Paper: [`docs/designs/AZP-NS-1.0.md`](../designs/AZP-NS-1.0.md). Reproduction: [`docs/designs/AZP-NS-REPRO-1.0.md`](../designs/AZP-NS-REPRO-1.0.md) and `npm run test:azp-ns`. These scripts do not destroy a live provider. They do not change DNS. `live-vps`, `plane-b-framagit`, `live-multi-provider`, and `destroy-live-provider` stay SKIP or SLOT. The wrapper also prints mesh-internet WARN rows: WARN-1 through WARN-4 stay STANDS, and WARN-5 stays STANDS-until-demonstrated. `FIXTURE-MEASURE` in the privacy script is not an anonymity PASS. Map: [`docs/designs/MESH-INTERNET-WARNS-1.0.md`](../designs/MESH-INTERNET-WARNS-1.0.md).

## Other suites

The rest of `scripts/verify-*.mjs` cover mesh laws, Remain-OFF, engines, SEO MIME, and 2.0 pack gates. They are listed in `package.json` `scripts.test`. Do not treat a green run as an external lab letter.
