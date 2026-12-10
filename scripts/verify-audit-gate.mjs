/**
 * AZRT-AUDIT-GATE-1.0 offline checks. GET /v1/anchor must not report ANCHOR-OK while the newest
 * verified auditor receipt is AUDIT-FAIL (2026-12-07..: AUDIT-TSA-BAD on witness statements 248/250/251
 * left the runtime answering ANCHOR-OK). Pure gate + source wiring; no network.
 * Run: node scripts/verify-audit-gate.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { ANCHOR_CODES, auditGate } from "../src/anchor.js";

const aud = (verdict) => ({ ok: true, n: 9, latest: { statement: { n: 9, verdict, audited_at: "2026-12-09T21:36:34.967Z" } } });
let n = 0;
const t = (f) => { f(); n++; };
t(() => assert.deepEqual(auditGate(aud("AUDIT-FAIL")), { blocks: true, verdict: "AUDIT-FAIL", n: 9, at: "2026-12-09T21:36:34.967Z" }));
t(() => assert.equal(auditGate(aud("AUDIT-PASS")).blocks, false));
t(() => assert.equal(auditGate(aud("AUDIT-EMPTY")).blocks, false));
// an unverified or unreachable audit log is reported by log_verified, it does not block here
t(() => assert.equal(auditGate({ ok: false, code: "ANCHOR-UNREACHABLE" }).blocks, false));
t(() => assert.equal(auditGate(null).blocks, false));
t(() => assert.equal(auditGate({ ok: true, latest: { statement: {} } }).blocks, false));
t(() => assert.equal(ANCHOR_CODES.auditFail, "ANCHOR-AUDIT-FAIL"));

// Wiring: the endpoint must feed the gate into ok and expose the code (guards against dropping it).
const src = fs.readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const at = src.indexOf("const audit_gate = anchor.auditGate(audits)");
assert.ok(at > 0, "gate is wired into GET /v1/anchor");
const block = src.slice(at - 200, at + 4000);
t(() => assert.match(block, /const audit_gate = anchor\.auditGate\(audits\)/));
t(() => assert.match(block, /const ok = primaryOk && !buildBlocks && witness_quorum\.ok && !audit_gate\.blocks/));
t(() => assert.match(block, /anchor\.ANCHOR_CODES\.auditFail/));
t(() => assert.match(block, /^\s+audit_gate,$/m));
console.log(`audit-gate: ${n} passed`);
