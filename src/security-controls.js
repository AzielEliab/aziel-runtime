/**
 * Public security-controls document served at GET /security-controls.
 * Same text as docs/SECURITY-CONTROLS.md. Author: Aziel Eliab only.
 * Receipts named here are hash-linked and sealed.
 */

export const SECURITY_CONTROLS_SPEC = "AZRT-SECURITY-CONTROLS-1.0";

export const SECURITY_CONTROLS_MD = `# Security controls

Author: Aziel Eliab only (\`https://www.azieleliab.com/#aziel\`).

Lamb Lens: Peace → Clarity → Service.

This page is the public, code-backed answer to the LeashKit listing for \`io.github.AzielEliab/aziel-runtime\` (score 86/100, recorded 2026-12-07, 37 tools). It classifies every LeashKit issue with Aziel's four-state matrix:

- **Present:** confirmed weakness. Patch it in code and keep a regression test.
- **Absent:** existing server-side protection. Reproducible evidence shows the server enforces it.
- **Partial:** protection exists and has remaining gaps. Strengthen what is feasible and state the remaining architectural limits.
- **Not applicable:** scanner limitation. MCP has no field for that control.

Machine copy: \`GET /security-controls\`. Checker: \`node scripts/verify-security-controls.mjs\`.

## Methodology and score note

LeashKit itself states: "The absence of a declaration is not evidence that a control is absent."

LeashKit scores only \`tools/list\` fields \`name\`, \`description\`, and \`annotations\`. It does not call the server. This page does not try to game that score. It gives external reviewers server-side evidence they can re-run.

\`fraggate_call\` and \`decisiongate_check\` show as "assumed" writes because LeashKit ignores \`readOnlyHint: false\` and infers from the tool name when the annotation is not a declared read. \`fraggate_call\` carries \`openWorldHint: true\` because some target ops can reach outside the isolate. \`decisiongate_check\` is an additive ledger stamp, not a catalog exec.

\`runtime_session_close\` carries \`destructiveHint: true\` because closing irreversibly terminates further exec and policy on that \`session_id\` only. That is a session-sealing control. It does not delete receipts. Annotations on \`fraggate_call\`, \`decisiongate_check\`, and \`runtime_session_close\` stay as published. This page does not strip or rewrite them.

LeashKit recorded 37 tools: 20 read, 12 write, 3 send (\`mesh_enable\`, \`mesh_join\`, \`mesh_heartbeat\`), 2 destructive (\`mesh_leave\`, \`runtime_session_close\`).

## Four-state matrix — LeashKit issue rows

### 1. critical · no-revocation · All 37 tools

**Classification: Partial / Not applicable**

Not applicable as a scanner finding: LeashKit notes MCP has no field in which to declare a revocation mechanism.

Partial as a product control:

- Session revocation is live. \`POST /v1/session/{id}/revoke\` requires the operator token and the session issuer key (\`X-Azrt-Issuer-Key\`). After revoke, later exec refuses \`SPEC-REVOKED\`. The stamp is append-only and permanent for that session spec.
- \`runtime_session_close\` seals a session. It requires the operator token. \`destructiveHint: true\` means closing irreversibly terminates further exec and policy on that \`session_id\` only. A later exec or policy on that id refuses \`409 session_closed\`. Receipts stay. This is not \`chainlock_seal\`.
- \`POST /v1/session/open\`, \`runtime_session_close\`, and \`POST /v1/session/{id}/revoke\` fail closed without a token: HTTP 401 \`token_required\` when \`RUNTIME_TOKEN\` is configured, or HTTP 503 \`token_not_configured\` when it is not.

Gaps stated honestly:

- Public ChainLock, memory, and mesh writes have no customer revocation switch. Those chains are append-only.
- Delegated-session revocation is coded (\`AZRT-DELEGATED-SID-1.0\`, \`DELEGATED_SID_LIVE = false\`) and is not live.
- Agent-grant revocation is coded (\`AGENT-SUBNET-1.0\`, \`live: false\`) and is not live.

### 2. critical · irreversible-uncapped · 5 of 37 tools

Tools: \`mesh_enable\`, \`mesh_join\`, \`mesh_heartbeat\`, \`mesh_leave\`, \`runtime_session_close\`.

**Classification: Partial**

LeashKit's "irreversible" label is a scanner limitation. In MCP, \`destructiveHint\` marks a tool that may make non-additive changes. It does not say the change cannot be undone. \`mesh_leave\` drops one node's presence. \`runtime_session_close\` seals one session id.

Server-side caps that do exist:

- \`POST /mcp\` is limited to 240 requests per minute per client IP.
- Mesh POSTs share \`mesh_mutate\` at 30 per minute per client IP.
- \`runtime_session_close\` requires the operator token and deletes no receipts.
- Mesh send tools register presence. They do not publish payloads. \`mesh_broadcast\` stores a hash receipt only.

Gap: \`mesh_leave\` is a public MCP/HTTP write gated by \`confirm: true\`. Confirmation is consent to run the call. It is not tenant auth.

### 3. high · no-expiry · All 37 tools

**Classification: Partial / Not applicable**

Not applicable as a scanner finding: MCP has no expiry field.

Partial as a product control:

- Sessions expire after 6 hours. Later exec, policy, or close on that id refuses \`410 session_expired\`.
- Human mesh joins stay registered until \`mesh_leave\` or 14 days after the last beat. Miss 3 beats and the class is stale, not deleted. Stale does not count as Live Nodes.
- \`{slug}-worker\` suite-presence drops after a strict 5-minute TTL.

Gap: ChainLock and memory appends have no expiry. That is append-only design, not a missing session TTL.

### 4. high · no-audit-trail · All 37 tools

**Classification: Partial**

Not applicable as a scanner finding: MCP has no field in which to declare an audit requirement.

Partial as a product control. Refused MCP tool calls, FragGate calls, session exec refusals, and resume-anchor refusals seal hash-linked receipts on the internal \`refusals\` chain. Those receipts are hash-linked and sealed. They are readable at \`GET /v1/receipts/refusals\`.

Gaps stated honestly:

- Permitted read-only calls emit no receipt.
- Auth 401/400/503 token errors are counted in a count-only per-minute auth rollup. They are not individual refusal receipts.
- HTTP 429 rate-limit refusals are not recorded as refusal receipts.
- Side-effecting intent/outcome receipts are in-memory only and marked not live (\`AZRT-INTENT-OUTCOME-1.0\`, \`live: false\`).
- Session receipts require the operator token.
- Refusal writes fail-soft and are capped per door per minute. A failed seal leaves the refusal standing. It does not invent a receipt.

### 5. high · uncapped-write · 12 of 37 tools

**Classification: Partial**

Server-side per-minute limits, backed by the \`RATE\` Durable Object when bound:

| Bucket | Limit / min |
| --- | --- |
| MCP \`POST /mcp\` | 240 |
| FragGate call | 240 |
| Memory mutate | 60 |
| Mesh mutate | 30 |
| Session open | 20 |
| Session exec | 60 |
| Anonymous mutate (\`anon_mutate\`) | 10 |

If \`RATE\` is unbound, the isolate limiter is the explicit fallback. If \`RATE\` is bound and unavailable, sensitive write buckets fail closed (\`RATE-DEGRADED\`).

Other caps:

- Request body cap: 256 KiB (\`BODY_TOO_LARGE\`).
- Session payload cap: 65,536 bytes default (\`payload_too_large\`).
- Session caps: 64 ops and 64 receipts (\`receipt_cap\`).
- FragGate fail-closed refusal of unknown, stub, and local-only operations (\`FG-HALLUC-TOOL\`, \`FG-STUB\`, \`FG-UNKNOWN-OP\`, \`FG-LOCAL-ONLY\`).

Mutating MCP tools, HTTP \`POST /v1/fraggate/call\` mutating ops, HTTP memory observe/resolve/calibrate, and HTTP mesh join/enable/heartbeat/leave/broadcast require \`confirm: true\` or \`dry_run: true\`. Confirmation is not tenant auth.

Gap: these are per-IP rate limits, not per-tool caps.

### 6. low · uncapped-read · 20 of 37 tools

**Classification: Absent** as a runtime weakness, with a caveat.

\`POST /mcp\` counts reads in the 240/min MCP bucket. FragGate reads use \`fraggate_read\` at 360/min. Plain GET discovery routes (catalog, health, skill, \`/llms.txt\`, \`/security-controls\`) are not in the mutation rate-limit map. That is intentional public read discovery, not an uncapped write.

## Additional adversarial findings (Present)

These were confirmed against this tree and patched in this change.

1. **HTTP \`POST /v1/memory/observe\` wrote without \`confirm: true\`.** MCP \`memory_observe\` already refused \`MCP-CONFIRM-REQUIRED\`. An unauthenticated empty POST appended to the shared public learn chain. This change applies the same \`confirm: true\` gate to HTTP observe, resolve, and calibrate. \`dry_run: true\` still previews and writes nothing. Unconfirmed calls refuse \`MCP-CONFIRM-REQUIRED\` and write nothing.

2. **HTTP \`POST /v1/fraggate/call\` ran mutating ops without \`confirm: true\`, and \`dry_run: true\` still wrote.** MCP already gated those calls. HTTP now uses the same \`evaluateMutateSafeguard\` path. Read-only ops (health, preview, list) still run on a plain first call. \`dry_run: true\` now previews and writes nothing.

3. **HTTP mesh join/enable/heartbeat/leave/broadcast wrote without \`confirm: true\`.** MCP already required confirm. HTTP now uses the same gate. \`POST /v1/mesh/site-presence\` stays the hub human-page heartbeat and is not an MCP tool.

4. **Public writes gated only by \`confirm: true\`.** Confirmation is consent to run the call. It is not tenant auth and it does not upgrade isolation. A client-supplied owner or workspace id is not authorization.

5. **Shared public-demo workspace.** The public MCP surface is an unauthenticated shared public-demo workspace. Unauthenticated callers share ChainLock and memory chains. There is no per-user tenant isolation. Scope narrowing exists when a scoped token is presented. Unauthenticated callers see the full 37-tool list.

## Execution limits, authorization, isolation, and auditability

Execution limits are the per-minute rate limits, body cap, session payload cap, and session ops/receipts caps in row 5. Authorization doors, isolation, and auditability follow.

## Authorization doors

Operator token required (privileged, fail closed in every configuration):

- Session mutate: open, policy, exec, close, pause, resume, stale, revoke, stop, and the other session POST doors.
- Session private reads: status, receipt, receipts, tip, spec, aer, proof.
- \`POST /v1/tether/push\`, \`POST /v1/lattice/wrap\`.
- Revoke, stop, pause, and resume also require the session issuer key.

Public writes that stay open on the shared public-demo workspace, gated by \`confirm: true\` (consent, not auth):

- MCP mutating tools listed in \`MUTATING_MCP_TOOLS\`.
- HTTP \`POST /v1/fraggate/call\` mutating ops.
- HTTP memory observe, resolve, calibrate.
- HTTP mesh join, enable, heartbeat, leave, broadcast.
- \`POST /v1/interface\` seal.
- \`POST /v1/mesh/sot-sync\` apply.

\`confirm: true\` is boolean true only. The strings \`"true"\` and \`"yes"\`, and the numbers \`1\` and \`"1"\`, do not confirm.

## Isolation

The public MCP surface is an unauthenticated shared public-demo workspace. Shared ChainLock and memory chains. No per-user tenant isolation. Scope narrowing exists when a scoped token is presented (\`RUNTIME_READ_TOKEN\`, \`RUNTIME_WRITE_TOKEN\`). Unauthenticated callers see the full tool list. Private AZHub and AZInterface state is session-scoped or operator-token-scoped.

## How to re-check

\`\`\`
node scripts/verify-security-controls.mjs
node scripts/verify-security-controls.mjs https://aziel-runtime.vibelock.workers.dev
\`\`\`

Local mode runs the full assertions, including session revocation, expiration, rate and size caps, and refusals-chain sealing. Live mode reads \`tools/list\` and \`GET /security-controls\`, checks fail-closed session doors, and checks that unconfirmed \`POST /v1/memory/observe\` is refused. Live mode does not present operator secrets and does not append to public chains.

Identity: Aziel Eliab only.
`;

export function securityControlsTxt(origin = "") {
  const base = String(origin || "").replace(/\/$/, "");
  const hostLine = base ? `Served at ${base}/security-controls\n\n` : "";
  return `${hostLine}${SECURITY_CONTROLS_MD}`;
}
