/**
 * AZRT-RECEIPT-PROOF-1.0 — one receipt, checked on a laptop.
 * RIB-068 from @interchained. Not the model-provenance gate.
 * A pass without an independent head is internal consistency only.
 * Not LIVE. Cap-7 is not ICANN. Paid satellite stays HELD.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ROW_WALK_MAX, resetAnchorMemo, seedAnchorMemo, WITNESS_LOG_URL } from "../src/anchor.js";
import { append as clAppend, stampSha256 } from "../src/chainlock/ops.js";
import { MemoryStore } from "../src/chainlock/store.js";
import { freezeFact } from "../src/resume-anchor.js";
import { PUBLIC_MCP_TOOLS } from "../src/fraggate/codes.js";
import { CAP7_LOCKS, PAID_SATELLITE_HELD } from "../src/qnm-honesty.js";
import {
  PROOF_DOES_NOT_PROVE,
  PROOF_LIVE,
  PROOF_PROVES,
  PROOF_SPEC,
  anchorForProofExport,
  buildReceiptProof,
  isTaintedKey,
  normalizeTaintKey,
  parseSeq,
  redactRecord,
  validAnchorLocation,
  validAnchorTime,
  verifyReceiptProof,
} from "../src/receipt-proof.js";
import { runtimeStaticPaths } from "../src/runtime-api.js";
import { merkleProof } from "../src/checkpoints/merkle.js";
import { hasTokenText } from "../src/taint-key.js";
import { expectSpecOf } from "../src/receipt-guard.js";
import { newIssuerKey } from "../src/issuer-append.js";
import { applyPause, applyResume } from "../src/resume-anchor.js";
import { RUNTIME_VERSION } from "../src/runtime-api.js";
import {
  appendReceipt,
  applyAer,
  applyArtifactChange,
  applyAuditHealth,
  applyClose,
  applyCounterparty,
  applyOpen,
  applyPolicy,
  applyProbe,
  applyRevoke,
  applyStale,
  applyStop,
  applyVerify,
  canonicalize,
  commitExec,
  digestText,
  newSessionId,
  openSession,
  recordIntent,
  sealCheckpoint,
  sha256Hex,
  verifyChainStrict,
  ZERO_HASH,
} from "../src/session-core.js";
import { memorySessionNamespace } from "../src/session-do.js";
import { handleSessionRequest } from "../src/session-http.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
let n = 0;
const ok = (cond, message) => {
  assert.equal(Boolean(cond), true, message);
  n += 1;
};
const banned = ["sign" + "ed", "immut" + "able"];
const hasBanned = (text) => banned.some((word) => new RegExp("\\b" + word + "\\b", "i").test(text));

const ANCHOR = {
  location: "https://example.com/receipt-proof/anchor",
  time: "2026-12-02T19:15:16.000Z",
  time_role: "caller supplied",
};
const STAMP = "ab".repeat(32);

function stepOf(verdict, name) {
  return verdict.steps.find((row) => row.step === name);
}

async function chainHash(partial) {
  const { hash: _hash, signature: _signature, ...unsigned } = partial;
  return sha256Hex(canonicalize(unsigned));
}

async function sampleChain() {
  let prev = ZERO_HASH;
  const receipts = [];
  for (const note of ["alpha", "beta", "gamma"]) {
    const partial = {
      kind: "aziel-runtime.receipt",
      seq: receipts.length + 1,
      prev_hash: prev,
      event: "note",
      payload: { note },
      lattice: { username: null, primary: "cd".repeat(32) },
    };
    partial.hash = await chainHash(partial);
    receipts.push(partial);
    prev = partial.hash;
  }
  receipts[0].signature = { material: "sekret-material" };
  return receipts;
}

function tipOf(receipts) {
  const last = receipts[receipts.length - 1];
  return { chain: "session:demo", seq: last.seq, hash: last.hash };
}

async function rechain(notes) {
  let prev = ZERO_HASH;
  const receipts = [];
  for (const note of notes) {
    const partial = {
      kind: "aziel-runtime.receipt",
      seq: receipts.length + 1,
      prev_hash: prev,
      event: "note",
      payload: { note },
    };
    partial.hash = await chainHash(partial);
    receipts.push(partial);
    prev = partial.hash;
  }
  return receipts;
}

ok(PROOF_LIVE === false && PROOF_SPEC === "AZRT-RECEIPT-PROOF-1.0", "spec stays not live");
ok(CAP7_LOCKS.public_icann === false && CAP7_LOCKS.cap7_public_icann === false, "Cap-7 is not ICANN");
ok(PAID_SATELLITE_HELD.held === true && PAID_SATELLITE_HELD.enabled === false && PAID_SATELLITE_HELD.live === false, "paid satellite stays HELD");
ok(PUBLIC_MCP_TOOLS.length === 37 && PUBLIC_MCP_TOOLS.includes("fraggate_preview") && !PUBLIC_MCP_TOOLS.some((name) => /proof/i.test(name)), "proof adds no MCP tool; tools/list is 37");
ok(PROOF_PROVES.includes("internal consistency") && PROOF_PROVES.includes("No later edit") && PROOF_DOES_NOT_PROVE === "that the original entry was honest", "honesty limit");

for (const file of [
  "src/receipt-proof.js",
  "cli/aziel-receipt-proof.mjs",
  "scripts/verify-receipt-proof.mjs",
  "docs/designs/AZRT-RECEIPT-PROOF-1.0.md",
]) {
  assert.equal(hasBanned(read(file)), false, file + " keeps the allowed wording");
  n += 1;
}
const changelogLine = read("CHANGELOG.md").split("\n").find((line) => line.startsWith("- Receipt proof claim tightened"));
assert.ok(changelogLine);
assert.equal(hasBanned(changelogLine), false);
n += 2;
const readmeLine = read("docs/designs/README.md").split("\n").find((line) => line.includes("AZRT-RECEIPT-PROOF-1.0"));
assert.ok(readmeLine && /internal consistency/.test(readmeLine) && /operator/.test(readmeLine));
assert.equal(hasBanned(readmeLine), false);
n += 2;

const proofPath = runtimeStaticPaths()["/v1/session/{id}/proof"];
ok(proofPath && proofPath.get && proofPath.get.operationId === "runtime_session_receipt_proof", "openapi export");
assert.match(proofPath.get.summary, /internal consistency/);
assert.match(proofPath.get.summary, /including when the operator token matches/);
assert.match(proofPath.get.summary, /lattice entry-pull operator gate/);
assert.doesNotMatch(proofPath.get.summary, /has no token gate/);
assert.match(proofPath.get.summary, /token_required/);
assert.match(proofPath.get.summary, /no-store/);
n += 4;

ok(parseSeq("2") === 2 && parseSeq(2) === 2, "strict seq accepts 2");
ok(parseSeq("2.0") == null && parseSeq("2e1") == null && parseSeq("02") == null && parseSeq(" 2") == null, "strict seq rejects coercion");
ok(validAnchorTime("2026-02-30T00:00:00.000Z") === false, "impossible day is refused");
ok(validAnchorTime("2099-01-01T00:00:00.000Z") === false, "future time is refused");
ok(validAnchorTime(ANCHOR.time) === true, "past anchor time is usable");
for (const bad of ["javascript:alert(1)", "//evil.example/a", "https://169.254.169.254/latest", "https://127.0.0.1/", "https://10.1.2.3/x", "https://192.168.1.1/", "http://example.com/a", "https://localhost/a"]) {
  ok(validAnchorLocation(bad) === false, "refuses " + bad);
}
ok(validAnchorLocation(ANCHOR.location) === true, "public https location is usable");
for (const bad of [
  "https://[::ffff:169.254.169.254]/",
  "https://[::ffff:7f00:1]/",
  "https://[::7f00:1]/",
  "https://[64:ff9b::a9fe:a9fe]/",
  "https://[64:ff9b:1:a9fe:a9:fe00::]/",
  "https://[fc00::1]/",
  "https://[fd12:3456::1]/",
  "https://localhost./",
  "https://foo.localhost./",
  "https://metadata.google.internal/",
  "https://example.internal/a",
]) {
  ok(validAnchorLocation(bad) === false, "refuses " + bad);
}
for (const good of ["https://fcc.gov/", "https://fcm.googleapis.com/", "https://fdic.gov/", "https://[2001:db8::1]/"]) {
  ok(validAnchorLocation(good) === true, "allows " + good);
}
for (const bad of [
  "https://foo.local/",
  "https://[fe80::1]/",
  "https://172.16.0.1/",
  "https://100.64.1.1/",
  "https://224.0.0.1/",
  "https://198.18.0.1/",
  "https://[2002:abcd::]/",
  "https://[2001:0:1::]/",
  "https://[fec0::1]/",
  "https://[ff02::1]/",
  "https://metadata/",
  "https://instance-data/",
  "https://localhost../",
  "https://example.com/sk-abcdefghij",
  "https://example.com/a#Bearer%20abcdefgh",
]) {
  ok(validAnchorLocation(bad) === false, "refuses " + bad);
}
ok(validAnchorTime("0000-01-01T00:00:00.000Z") === false, "year 0000 is refused");
ok(validAnchorLocation("https://example.com/a?token=abc") === false, "token query is refused");
n += 1;

const dirty = {
  username: "offline-handle",
  UserName: "other",
  "u\u200bsername": "zw",
  apiKey: "k",
  Authorization: "Bearer x",
  cookie: "c",
  jwt: "j",
  email: "a@b.c",
  privateKey: "p",
  "\uff50\uff52\uff49\uff56\uff41\uff54\uff45\uff2b\uff45\uff59": "full",
  "e\u0301mail": "combining",
  note: "keep",
};
const cleaned = redactRecord(dirty);
ok(cleaned.note === "keep" && Object.keys(cleaned).length === 1, "redaction keeps only the untainted field");
ok(normalizeTaintKey("u\u200bsername") === "username" && isTaintedKey("apiKey") && isTaintedKey("Authorization"), "taint normalization");
ok(isTaintedKey("usern\u0430me") && isTaintedKey("secretKey") && isTaintedKey("email_address") && isTaintedKey("hmac") && isTaintedKey("mnemonic") && isTaintedKey("passwd"), "look-alike and suffix names");
ok(isTaintedKey("mysecret") === true, "suffix rule catches a trailing secret");
for (const name of [
  "github_username", "githubUsername", "github-username",
  "submitter_username", "submitterUsername", "submitter-username",
  "user_name", "userName", "user-name",
  "login", "Login",
  "handle", "Handle",
  "phone", "phone_number", "phoneNumber", "phone-number",
  "email", "emailAddr", "email_addr", "email-addr",
  "private_key", "privateKey", "private-key", "private_key_pem", "privateKeyPem", "private-key-pem",
  "api_key", "apiKey", "api-key", "api_key_id", "apiKeyId", "api-key-id",
  "authorization", "authorizationHeader", "authorization_header", "authorization-header",
]) {
  ok(isTaintedKey(name) === true, "taint " + name);
}
for (const name of ["microphone", "document_hash", "token_hash", "secret_digest", "password_sha256"]) {
  ok(isTaintedKey(name) === false, "kept " + name);
}
for (const name of ["password1", "token2", "secret2", "username2", "login2", "phone2", "email2", "jwt2", "xx_password1", "pass_word1", "emails", "emails2", "phones", "phones2", "logins", "logins2", "handles", "handles2", "usernames", "usernames2", "tokens", "tokens2", "cellphone", "homephone", "privkey", "seedphrase", "recovery_phrase", "address", "addresses", "home_address", "billing_address", "ip_address", "ip_addresses", "addr", "passwords", "passwords1", "secrets", "cookies", "csrf", "csrf_token", "otp", "otp_code", "pin", "pin_code", "tel", "tel_number", "mobile", "mobile_phone", "email_domain", "user_name_slot", "userNameSlot", "userN\u200bameSlot", "userN\u{E0001}ameSlot"]) {
  ok(isTaintedKey(name) === true, "caught " + name);
}
const authShape = { writer_epoch: 1, policy_hash: "ab".repeat(32) };
const keptAuth = redactRecord({ build_attest: { authorization_effective: authShape, authorization_epoch: 1 } });
ok(keptAuth.build_attest.authorization_effective.policy_hash === authShape.policy_hash && keptAuth.build_attest.authorization_epoch === 1, "auth fields stay at their path");
const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature";
const droppedJwt = redactRecord({ build_attest: { authorization_effective: jwt } });
ok(droppedJwt.build_attest.authorization_effective == null, "jwt in an allowed key is dropped");
const droppedPath = redactRecord({ payload: { note: { authorization_effective: authShape } } });
ok(droppedPath.payload.note.authorization_effective == null, "allowed key at the wrong path is dropped");
const authLookKey = "authoriz\u0430tion_\u200beffective";
const foldedKey = redactRecord({ build_attest: { [authLookKey]: authShape } });
ok(foldedKey.build_attest[authLookKey].writer_epoch === 1, "folded key name still matches the auth path");
const baseline = { spec: "AZRT-CREDENTIAL-BASELINE-1.0", identity_hash: "cd".repeat(32), classes: ["password", "scope:read"], established: true };
const keptBase = redactRecord({ payload: { intent: { credential_baseline: baseline } } });
ok(keptBase.payload.intent.credential_baseline.classes[0] === "password", "credential baseline stays on the intent");
const droppedBase = redactRecord({ payload: { note: { credential_baseline: baseline } } });
ok(droppedBase.payload.note.credential_baseline == null, "credential baseline off its path is dropped");
const ghp = redactRecord({ payload: { intent: { credential_baseline: { ...baseline, classes: ["ghp_abcdefghijklmnopqrst"] } } } });
ok(ghp.payload.intent.credential_baseline == null, "ghp token inside a baseline is dropped");
const looseIds = redactRecord({ payload: { result: { last_login: "2026-12-02T19:00:00.000Z", handle_id: "h1", file_handle: "f1", request_handle: "r1" } } });
ok(looseIds.payload.result.last_login === "2026-12-02T19:00:00.000Z", "last_login timestamp stays");
ok(looseIds.payload.result.handle_id == null && looseIds.payload.result.file_handle == null && looseIds.payload.result.request_handle == null, "handle ids are not allow-listed");
ok(redactRecord({ payload: { result: { last_login: jwt } } }).payload.result.last_login == null, "free-form secret in last_login is dropped");
ok(redactRecord({ payload: { intent: { credential_baseline: { ...baseline, established: false } } } }).payload.intent.credential_baseline == null, "baseline must be established");
const badAnomaly = {
  spec: "AZRT-CREDENTIAL-BASELINE-1.0",
  identity_hash: "cd".repeat(32),
  baseline: ["password"],
  touched: ["token"],
  out_of_baseline: ["not-a-class"],
  finding_hash: "ab".repeat(32),
};
ok(redactRecord({ payload: { intent: { credential_anomaly: badAnomaly } } }).payload.intent.credential_anomaly == null, "anomaly class list is closed");
ok(redactRecord({ payload: { intent: { credential_baseline: { ...baseline, spec: "other" } } } }).payload.intent.credential_baseline == null, "baseline spec is pinned");
ok(redactRecord({ payload: { intent: { credential_baseline: { ...baseline, identity_hash: "zz" } } } }).payload.intent.credential_baseline == null, "baseline identity hash is 64 hex");
ok(redactRecord({ payload: { intent: { credential_baseline: { ...baseline, extra: "x" } } } }).payload.intent.credential_baseline == null, "baseline rejects an extra key");
ok(redactRecord({ payload: { intent: { credential_baseline: { ...baseline, classes: ["nope"] } } } }).payload.intent.credential_baseline == null, "baseline class list is closed");
ok(redactRecord({ payload: { intent: { credential_anomaly: { ...badAnomaly, baseline: ["nope"], out_of_baseline: ["password"] } } } }).payload.intent.credential_anomaly == null, "anomaly baseline class list is closed");
ok(redactRecord({ payload: { intent: { credential_anomaly: { ...badAnomaly, touched: ["nope"], out_of_baseline: ["password"] } } } }).payload.intent.credential_anomaly == null, "anomaly touched class list is closed");
ok(redactRecord({ payload: { intent: { credential_anomaly: { ...badAnomaly, out_of_baseline: ["password"], finding_hash: "zz" } } } }).payload.intent.credential_anomaly == null, "anomaly finding hash is 64 hex");
ok(redactRecord({ payload: { intent: { credential_anomaly: { ...badAnomaly, identity_hash: "zz", out_of_baseline: ["password"] } } } }).payload.intent.credential_anomaly == null, "anomaly identity hash is 64 hex");
ok(redactRecord({ build_attest: { authorization_effective: { writer_epoch: -1, policy_hash: authShape.policy_hash } } }).build_attest.authorization_effective == null, "auth epoch cannot be negative");
ok(redactRecord({ build_attest: { authorization_effective: { writer_epoch: 1, policy_hash: "zz" } } }).build_attest.authorization_effective == null, "auth policy hash is 64 hex");
const anomalyOk = {
  spec: "AZRT-CREDENTIAL-BASELINE-1.0",
  identity_hash: "cd".repeat(32),
  baseline: ["password"],
  touched: ["token"],
  out_of_baseline: ["secret"],
  finding_hash: "ab".repeat(32),
};
ok(redactRecord({ payload: { intent: { credential_anomaly: { ...anomalyOk, extra: 1 } } } }).payload.intent.credential_anomaly == null, "anomaly exact keys");
ok(redactRecord({ build_attest: { authorization_effective: { ...authShape, extra: 1 } } }).build_attest.authorization_effective == null, "auth exact keys");
ok(redactRecord({ payload: { intent: { credential_baseline: { ...baseline, classes: Array.from({ length: 33 }, () => "password") } } } }).payload.intent.credential_baseline == null, "class list cap is 32");
ok(redactRecord({ build_attest: { authorization_epoch: -1 } }).build_attest.authorization_epoch == null, "epoch cannot be negative");
ok(redactRecord({ build_attest: { authorization_epoch: 1.5 } }).build_attest.authorization_epoch == null, "epoch must be an integer");
ok(redactRecord({ build_attest: { authorization_epoch: "1" } }).build_attest.authorization_epoch == null, "epoch must not be a string");
ok(redactRecord({ build_attest: { authorization_epoch: null } }).build_attest.authorization_epoch === null, "null epoch stays");
const loginTime = "2026-12-02T19:00:00.000Z";
ok(redactRecord({ authorization_effective: authShape }).authorization_effective == null, "authorization_effective is not top-level");
ok(redactRecord({ authorization_epoch: 1 }).authorization_epoch == null, "authorization_epoch is not top-level");
ok(redactRecord({ credential_baseline: baseline }).credential_baseline == null, "credential_baseline is not top-level");
ok(redactRecord({ credential_anomaly: anomalyOk }).credential_anomaly == null, "credential_anomaly is not top-level");
ok(redactRecord({ last_login: loginTime }).last_login == null, "last_login is not top-level");
ok(redactRecord({ login_at: loginTime }).login_at == null, "login_at is not top-level");
ok(redactRecord({ payload: { authorization_effective: authShape } }).payload.authorization_effective == null, "authorization_effective rejects a wrong parent");
ok(redactRecord({ payload: { authorization_epoch: 1 } }).payload.authorization_epoch == null, "authorization_epoch rejects a wrong parent");
ok(redactRecord({ payload: { credential_baseline: baseline } }).payload.credential_baseline == null, "credential_baseline rejects a wrong parent");
ok(redactRecord({ payload: { credential_anomaly: anomalyOk } }).payload.credential_anomaly == null, "credential_anomaly rejects a wrong parent");
ok(redactRecord({ payload: { note: { last_login: loginTime } } }).payload.note.last_login == null, "last_login rejects a wrong parent");
ok(redactRecord({ payload: { note: { login_at: loginTime } } }).payload.note.login_at == null, "login_at rejects a wrong parent");
ok(redactRecord({ build_attest: { last_login: loginTime } }).build_attest.last_login == null, "last_login is not under build_attest");
ok(redactRecord({ payload: { intent: { x: { credential_baseline: baseline } } } }).payload.intent.x.credential_baseline == null, "credential_baseline is not under an extra intent key");
ok(hasTokenText(jwt) && hasTokenText("ghp_abcdefghijklmnopqrst") && hasTokenText("github_pat_11AAAAAAA") && hasTokenText("gho_aaaaaaaa") && hasTokenText("glpat-aaaaaaaa") && hasTokenText("sk_live_ab") && hasTokenText("SK_LIVE_ab") && hasTokenText("-----BEGIN PRIVATE KEY-----") && hasTokenText("----BEGIN RSA PRIVATE KEY----"), "token text covers the extra prefixes");
ok(hasTokenText("bearer aaaaaaaa") && hasTokenText("BEARER aaaaaaaa") && hasTokenText("Basic dG9rZW4=") && hasTokenText("ghp_\u200babcdefghijklmnopqrst") && hasTokenText("\uFF47hp_abcdefghijklmnopqrst"), "token text folds case and format characters");
ok(hasTokenText("-----BEGIN PUBLIC KEY-----") === false && hasTokenText("----BEGIN PUBLIC KEY----") === false, "public key headers stay");
const tokenShapes = [
  "ghs_abcdefgh",
  "ghu_abcdefgh",
  "ghr_abcdefgh",
  "ASIAIOSFODNN7EXAMPLE",
  "xoxe-1234567890",
  "xapp-1234567890",
  "sk-proj-abcdefgh",
  "sk-ant-abcdefgh",
  "sk_test_ab",
  "rk_live_ab",
  "npm_abcdefgh",
  "hf_abcdefgh",
  "AIzaSyA1234567890",
  "shpat_abcdefgh",
  "SG.abcdefghij.klmnopqrst",
];
for (const shape of tokenShapes) ok(hasTokenText(shape) === true, "refused shape " + shape);
ok(hasTokenText("basic setup for the lab") === false && hasTokenText("basic password for the lab") === false && hasTokenText("basic auth used") === false && hasTokenText("basic ab1=") === false, "ordinary basic prose stays");
ok(hasTokenText("Basic dXNlcjpwYXNz") === true, "a basic credential without padding is refused");
ok(hasTokenText("the bearer of this note") === false && hasTokenText("bearer rotation planned") === false && hasTokenText("bearer accepted") === false, "ordinary bearer prose stays");
ok(hasTokenText("a certificate for the lab") === false, "ordinary certificate prose stays");
ok(hasTokenText("basic aaaaaaaa") === true && hasTokenText("basic " + "a".repeat(10)) === true && hasTokenText("basic " + "a".repeat(14)) === true, "opaque letter basic tokens are refused");
const opaquePhrases = [
  "bearer deadbeef",
  "bearer deadbeefcafebabe",
  "bearer cafebabecafebabe",
  "bearer facadefacade",
  "bearer secretpassword",
  "Bearer SuperSecretToken",
  "bearer letmeinplease",
  "bearer qwertyuiop",
  "bearer correcthorsebattery",
  "bearer cafebabe",
  "Bearer huntersecret",
  "bearer correcthorsebatterystaple",
  "basic deadbeefcafe",
];
for (const phrase of opaquePhrases) ok(hasTokenText(phrase) === true, "refuses " + phrase);
const separatorPhrases = [
  ["bearer: deadbeefcafebabe", "deadbeefcafebabe"],
  ["bearer=deadbeefcafebabe", "deadbeefcafebabe"],
  ["bearer, deadbeefcafebabe", "deadbeefcafebabe"],
  ["bearer \"deadbeefcafebabe\"", "deadbeefcafebabe"],
  ["bearer 'deadbeefcafebabe'", "deadbeefcafebabe"],
  ["bearer `deadbeefcafebabe`", "deadbeefcafebabe"],
  ["bearer (deadbeefcafebabe)", "deadbeefcafebabe"],
  ["bearer <deadbeefcafebabe>", "deadbeefcafebabe"],
  ["Basic: dXNlcjpwYXNzd29yZA==", "dXNlcjpwYXNzd29yZA=="],
  ["basic \"dXNlcjpwYXNzd29yZA==\"", "dXNlcjpwYXNzd29yZA=="],
  ["bearer\u200bdeadbeefcafebabe", "deadbeefcafebabe"],
  ["bearer\u2060deadbeefcafebabe", "deadbeefcafebabe"],
  ["bearer\u180edeadbeefcafebabe", "deadbeefcafebabe"],
  ["b\u0435arer deadbeefcafebabe", "deadbeefcafebabe"],
  ["bearer rotation deadbeefcafebabe", "deadbeefcafebabe"],
  ["bearer accepted secretpassword", "secretpassword"],
  ["bearer the deadbeefcafebabe", "deadbeefcafebabe"],
  ["bearer is secretpassword", "secretpassword"],
  ["bearer the deadbee", "bearer the deadbee"],
  ["bearer is deadbee", "bearer is deadbee"],
  ["bearer correct horse battery staple", "correct horse battery staple"],
  ["bearer deadbee", "bearer deadbee"],
  ["bearer token deadbeefcafebabe", "deadbeefcafebabe"],
  ["basic letmeinplease", "letmeinplease"],
  ["basic correcthorsebattery", "correcthorsebattery"],
  ["basic correcthorsebatterystaple", "correcthorsebatterystaple"],
  ["basic auth deadbeefcafe", "deadbeefcafe"],
];
const tokenMark = "deadbeefcafebabe";
const basicMark = "deadbeefcafe";
const sepChars = [
  "\u2192", "\u2014", "\u2013", "\u00b7", "\u2022",
  "\u201c", "\u201d", "\u2018", "\u2019", "\u00ab", "\u00bb",
  "#", "*", "%", "!", "?", ".", "@", "&", "\u2026",
  "\u00ad", "\u200e", "\u200f",
  "\u202a", "\u202b", "\u202c", "\u202d", "\u202e",
  "\u2066", "\u2067", "\u2068", "\u2069", "\u2062",
  "\u034f", "\u180b",
];
for (const sep of sepChars) {
  separatorPhrases.push(["bearer" + sep + tokenMark, tokenMark]);
  separatorPhrases.push(["bearer" + sep + " " + tokenMark, tokenMark]);
  separatorPhrases.push(["basic" + sep + basicMark, basicMark]);
  separatorPhrases.push(["basic" + sep + " " + basicMark, basicMark]);
}
for (const sep of ["%20", "&nbsp;"]) {
  separatorPhrases.push(["bearer" + sep + tokenMark, tokenMark]);
  separatorPhrases.push(["basic" + sep + basicMark, basicMark]);
}
separatorPhrases.push(
  ["bearer! " + tokenMark, tokenMark],
  ["bearer. " + tokenMark, tokenMark],
  ["bearer rotation \u2014 " + tokenMark, tokenMark],
  ["bearer the \u2014 " + tokenMark, tokenMark],
  ["bearer accepted \u2014 secretpassword", "secretpassword"],
  ["\u0412earer " + tokenMark, tokenMark],
  ["\u0432earer " + tokenMark, tokenMark],
  ["\u03b2earer " + tokenMark, tokenMark],
  ["b\u1d07arer " + tokenMark, tokenMark],
  ["\u0299earer " + tokenMark, tokenMark],
  ["bea\u0280er " + tokenMark, tokenMark],
  ["basi\u1d04 " + basicMark, basicMark],
  ["\u03b2asic " + basicMark, basicMark],
  ["bearer abc123", "abc123"],
  ["bearer 12345", "12345"],
  ["bearer a1b2c3", "a1b2c3"],
  ["bearer the abc123", "abc123"],
  ["bearer the 12345", "12345"],
  ["bearer the a1b2c3", "a1b2c3"],
  ["bearer the qwertyui", "qwertyui"],
  ["bearer rotation qwertyui", "qwertyui"],
);
for (const [phrase] of separatorPhrases) ok(hasTokenText(phrase) === true, "refuses " + phrase);
ok(hasTokenText("bearer the qwertyu") === false, "later token of length 7 stays prose");
const ordinaryPhrases = [
  "bearer rotation planned",
  "bearer accepted",
  "the bearer of this note",
  "basic auth used",
  "basic setup for the lab",
  "basic password for the lab",
  "bearer token rotated",
  "bearer tokens rotate weekly",
  "bearer header missing",
  "bearer rotation planned.",
  "bearer token rotated.",
  "bearer accepted.",
  "bearer header missing.",
  "bearer: rotation planned.",
  "bearer token expired yesterday",
  "Bearer rotation planned for Friday",
  "the bearer of this note is Alice",
  "the bearer is the holder of the note",
  "the bearer of this bond may redeem it",
  "bearer shares",
  "basic needs and wants",
  "bearer the qwertyu",
];
const proseStems = [
  "bearer rotation planned",
  "bearer token rotated",
  "bearer accepted",
  "bearer header missing",
  "bearer: rotation planned",
];
for (const stem of proseStems) {
  ordinaryPhrases.push(stem + "...", stem + "\u2026", stem + "-ish", stem + "/");
}
ordinaryPhrases.push(
  "bearer rotation/planned",
  "bearer token/rotated",
  "bearer header/missing",
  "bearer: rotation/planned",
  "bearer%20rotation planned",
  "bearer&nbsp;rotation planned",
);
for (const phrase of ordinaryPhrases) ok(hasTokenText(phrase) === false, "ordinary stays " + phrase);
ok(hasTokenText("bearer: rotation planned") === false && hasTokenText("bearer, accepted") === false && hasTokenText("basic: setup for the lab") === false && hasTokenText("basic: password for the lab") === false && hasTokenText("b\u0435arer rotation planned") === false && hasTokenText("bearer\u200brotation planned") === false, "separators do not refuse ordinary prose");
ok(hasTokenText("xbearer aaaaaaaa") === true && hasTokenText("XBearer aaaaaaaa") === true && hasTokenText("mybearer accepted") === true && hasTokenText("1bearer aaaaaaaa") === true && hasTokenText("_bearer accepted") === true, "glued bearer prefixes are refused");
ok(hasTokenText("xbasic dG9rZW4=") === true && hasTokenText("xbasic auth") === true, "glued basic prefixes are refused");
ok(hasTokenText("-----BEGIN CERTIFICATE-----") === true, "a certificate header is refused");
ok(isTaintedKey("tokens_used") === false && isTaintedKey("max_tokens") === false, "token counters stay");
ok(isTaintedKey("api_keys") && isTaintedKey("private_keys") && isTaintedKey("passphrases") && isTaintedKey("seeds") && isTaintedKey("jwts"), "plural secret stems are tainted");
ok(isTaintedKey("authorization") === true && isTaintedKey("authorizationHeader") === true, "authorization itself stays tainted");
ok(isTaintedKey("tr\u2066ust") === false || isTaintedKey("secret\u2066Key"), "format characters do not hide a secret name");
ok(normalizeTaintKey("secret\u2066Key") === "secretkey" && normalizeTaintKey("a\u061Cc") === "ac" && isTaintedKey("email\u{E0020}address"), "bidi and tag characters fold away");
ok(isTaintedKey("document_hash") === false, "hash names stay");

const receipts = await sampleChain();
const built = await buildReceiptProof({
  receipts,
  seq: "2",
  chain_id: "demo",
  sealed: true,
  tip: tipOf(receipts),
  anchor: ANCHOR,
});
ok(built.ok === true, "export builds " + (built.error || ""));
const bundle = built.bundle;
const packed = JSON.stringify(bundle);
assert.equal(packed.includes("sekret-material"), false, "no secret material");
assert.equal(hasBanned(packed), false);
ok(bundle.links.prev === receipts[1].prev_hash, "prev link is the neighbour hash");
ok(bundle.links.next === receipts[2].hash, "next link is the neighbour hash");
ok(bundle.head.tip_hash === receipts[2].hash, "head is bound to the chain tip");
ok(bundle.head.anchor_location === ANCHOR.location && bundle.head.anchor_time === ANCHOR.time, "location and time are inside the head");
ok(Array.isArray(bundle.merkle.path) && bundle.merkle.path.length >= 1, "merkle path is present");
ok(bundle.merkle.index === bundle.head.index, "merkle index matches the head");

let fetches = 0;
const priorFetch = globalThis.fetch;
globalThis.fetch = (...args) => {
  fetches += 1;
  return priorFetch(...args);
};
const clean = await verifyReceiptProof(bundle);
globalThis.fetch = priorFetch;
ok(fetches === 0 && clean.network === false, "verifier does not use the network");
ok(clean.ok === true && clean.consistency_only === true && clean.later_edit === "not_claimed", "untouched bundle is consistency only");
for (const name of ["record", "links", "merkle", "anchor", "expect"]) ok(stepOf(clean, name).ok === true, name + " passes");
const claim = structuredClone(bundle);
claim.proves = "immut" + "able";
ok((await verifyReceiptProof(claim, { expectHead: bundle.head.head_hash })).ok === false, "edited proves fails");
const denied = structuredClone(bundle);
denied.does_not_prove = "sign" + "ed";
ok((await verifyReceiptProof(denied, { expectHead: bundle.head.head_hash })).ok === false, "edited does_not_prove fails");
const role = structuredClone(bundle);
role.anchor.time_role = "LIVE";
role.head.time_role = "LIVE";
ok((await verifyReceiptProof(role, { expectHead: bundle.head.head_hash })).ok === false, "edited time_role fails");
{
  const liveRole = structuredClone(bundle);
  liveRole.head.time_role = "LIVE";
  liveRole.anchor.time_role = "LIVE";
  const { head_hash: _ignored, ...body } = liveRole.head;
  const hash = await sha256Hex(canonicalize(body));
  liveRole.head.head_hash = hash;
  liveRole.anchor.head_hash = hash;
  ok((await verifyReceiptProof(liveRole, { expectHead: hash })).ok === false, "time_role must be an allowed label");
}
const coversEdit = structuredClone(bundle);
coversEdit.anchor.witness_covers_tip = true;
coversEdit.head.witness_covers_tip = true;
ok((await verifyReceiptProof(coversEdit, { expectHead: bundle.head.head_hash })).ok === false, "edited covers flag fails");
const extra = structuredClone(bundle);
extra.head.extra = true;
ok((await verifyReceiptProof(extra, { expectHead: bundle.head.head_hash })).ok === false, "unknown head key fails");
for (const [label, edit] of [
  ["rib", (copy) => { copy.rib = "RIB-000"; }],
  ["rib_note", (copy) => { copy.rib_note = "rewritten note"; }],
  ["verdict", (copy) => { copy.verdict = "pass"; }],
  ["links.verified_by", (copy) => { copy.links.verified_by = "auditor"; }],
  ["merkle.attested", (copy) => { copy.merkle.attested = true; }],
]) {
  const copy = structuredClone(bundle);
  edit(copy);
  const verdict = await verifyReceiptProof(copy, { expectHead: bundle.head.head_hash });
  ok(verdict.ok === false && verdict.later_edit !== "checked", label + " cannot be asserted");
}
const anchorExtra = structuredClone(bundle);
anchorExtra.anchor.extra = true;
ok((await verifyReceiptProof(anchorExtra, { expectHead: bundle.head.head_hash })).ok === false, "unknown anchor key fails");
const sourceLie = structuredClone(bundle);
sourceLie.head.witness_source = "caller_asserted";
sourceLie.anchor.witness_source = "caller_asserted";
sourceLie.head.witness_covers_tip = true;
sourceLie.anchor.witness_covers_tip = true;
sourceLie.head.witness_n = 4;
sourceLie.anchor.location = WITNESS_LOG_URL + "#n=4";
sourceLie.head.anchor_location = sourceLie.anchor.location;
{
  const { head_hash: _drop, ...body } = sourceLie.head;
  const hash = await sha256Hex(canonicalize(body));
  sourceLie.head.head_hash = hash;
  sourceLie.anchor.head_hash = hash;
  const lied = await verifyReceiptProof(sourceLie, { expectHead: hash });
  ok(lied.ok === false, "witness_source runtime is required when coverage is claimed");
}
{
  const arrayLinks = structuredClone(bundle);
  const asArray = [];
  asArray.prev = arrayLinks.links.prev;
  asArray.next = arrayLinks.links.next;
  arrayLinks.links = asArray;
  ok((await verifyReceiptProof(arrayLinks, { expectHead: bundle.head.head_hash })).ok === false, "knownKeys rejects an array");
}
{
  const stepExtra = structuredClone(bundle);
  stepExtra.merkle.path = stepExtra.merkle.path.map((step, i) => (i === 0 ? { ...step, attested: true } : step));
  ok((await verifyReceiptProof(stepExtra, { expectHead: bundle.head.head_hash })).ok === false, "path step extra key fails");
}
{
  const deep = structuredClone(bundle);
  let node = { leaf: true };
  for (let i = 0; i < 22; i++) node = { n: node };
  deep.record.payload.nest = node;
  const { hash: _hash, signature: _signature, ...rest } = deep.record;
  deep.record.hash = await sha256Hex(canonicalize(rest));
  deep.record_hash = deep.record.hash;
  const leaves = receipts.map((row, i) => (i === bundle.merkle.index ? deep.record.hash : row.hash));
  const tree = await merkleProof(leaves, bundle.merkle.index);
  ok(tree.ok === true, "deep merkle rebuilds");
  deep.merkle = { index: bundle.merkle.index, leaf: deep.record.hash, root: tree.root, path: tree.proof };
  const commitment = await sha256Hex(canonicalize({
    record_hash: deep.record.hash,
    prev: deep.links.prev,
    next: deep.links.next,
    tip_hash: deep.head.tip_hash,
  }));
  deep.head.merkle_root = tree.root;
  deep.head.link_commitment = commitment;
  const { head_hash: _ignored, ...body } = deep.head;
  const headHash = await sha256Hex(canonicalize(body));
  deep.head.head_hash = headHash;
  deep.anchor.head_hash = headHash;
  const overflow = await verifyReceiptProof(deep, { expectHead: headHash });
  ok(overflow.ok === false && /deep or too wide/.test(overflow.steps[0].reason), "collectTaint overflow fails closed");
}

const edited = structuredClone(bundle);
edited.record.payload.note = "tampered";
const editedVerdict = await verifyReceiptProof(edited);
ok(editedVerdict.ok === false && /edited/.test(stepOf(editedVerdict, "record").reason), "edited record fails");

const wrongPath = structuredClone(bundle);
wrongPath.merkle.path = wrongPath.merkle.path.map((row, i) => (i === 0 ? { ...row, hash: "ef".repeat(32) } : row));
const pathVerdict = await verifyReceiptProof(wrongPath);
ok(pathVerdict.ok === false && stepOf(pathVerdict, "record").ok === true && /Merkle path/.test(stepOf(pathVerdict, "merkle").reason), "wrong merkle path fails");

const wrongIndex = structuredClone(bundle);
wrongIndex.merkle.index = wrongIndex.head.index === 0 ? 1 : 0;
const indexVerdict = await verifyReceiptProof(wrongIndex);
ok(indexVerdict.ok === false && stepOf(indexVerdict, "merkle").ok === false, "merkle index must match the head");

const wrongHead = structuredClone(bundle);
wrongHead.anchor.head_hash = "11".repeat(32);
const headVerdict = await verifyReceiptProof(wrongHead);
ok(headVerdict.ok === false && stepOf(headVerdict, "record").ok === true && stepOf(headVerdict, "merkle").ok === true && /does not match its anchor/.test(stepOf(headVerdict, "anchor").reason), "head that does not match its anchor fails");

const movedTime = structuredClone(bundle);
movedTime.anchor.time = "2026-12-01T00:00:00.000Z";
const timeVerdict = await verifyReceiptProof(movedTime);
ok(timeVerdict.ok === false && stepOf(timeVerdict, "anchor").ok === false, "edited anchor time fails");

const forgedReceipts = await rechain(["alpha", "tampered", "gamma"]);
const forged = await buildReceiptProof({
  receipts: forgedReceipts,
  seq: "2",
  chain_id: "demo",
  sealed: true,
  tip: tipOf(forgedReceipts),
  anchor: { location: "https://evil.example/anchor", time: ANCHOR.time },
});
ok(forged.ok === true, "rebuilt bundle exports");
const forgedVerdict = await verifyReceiptProof(forged.bundle);
ok(forgedVerdict.ok === true && forgedVerdict.consistency_only === true && forgedVerdict.later_edit === "not_claimed", "rebuilt bundle without an independent head is consistency only");
const caught = await verifyReceiptProof(forged.bundle, { expectHead: bundle.head.head_hash });
ok(caught.ok === false && caught.later_edit === "mismatch" && /independent value/.test(stepOf(caught, "expect").reason), "independent head catches the rebuild");

const future = await buildReceiptProof({ receipts, seq: "2", sealed: true, tip: tipOf(receipts), anchor: { location: ANCHOR.location, time: "2099-01-01T00:00:00.000Z" } });
ok(future.ok === false && future.code === "PROOF-ANCHOR-ABSENT", "export refuses a future time");
const impossible = await buildReceiptProof({ receipts, seq: "2", sealed: true, tip: tipOf(receipts), anchor: { location: ANCHOR.location, time: "2026-02-30T00:00:00.000Z" } });
ok(impossible.ok === false, "export refuses an impossible day");
const privateUrl = await buildReceiptProof({ receipts, seq: "2", sealed: true, tip: tipOf(receipts), anchor: { location: "https://169.254.169.254/latest", time: ANCHOR.time } });
ok(privateUrl.ok === false, "export refuses a link-local anchor");

const loose = await buildReceiptProof({ receipts, seq: "2.0", sealed: true, tip: tipOf(receipts), anchor: ANCHOR });
ok(loose.ok === false && loose.code === "PROOF-BAD-QUERY", "seq 2.0 is refused");
const missing = await buildReceiptProof({ receipts, seq: "9", sealed: true, tip: tipOf(receipts), anchor: ANCHOR });
ok(missing.ok === false && missing.code === "PROOF-NOT-FOUND", "seq does not fall back to a position");

const broken = structuredClone(receipts);
broken[1] = { ...broken[1], prev_hash: ZERO_HASH };
const brokenExport = await buildReceiptProof({ receipts: broken, seq: "2", sealed: true, tip: tipOf(receipts), anchor: ANCHOR });
ok(brokenExport.ok === false && brokenExport.code === "PROOF-CHAIN-BROKEN", "broken chain is refused");
const tipMismatch = await buildReceiptProof({
  receipts,
  seq: "2",
  sealed: true,
  tip: { ...tipOf(receipts), hash: "ab".repeat(32) },
  anchor: ANCHOR,
});
ok(tipMismatch.ok === false && tipMismatch.code === "PROOF-TIP-ABSENT" && /does not match/.test(tipMismatch.error), "tip hash that is not the chain head is refused");
const seqMismatch = await buildReceiptProof({
  receipts,
  seq: "2",
  sealed: true,
  tip: { ...tipOf(receipts), seq: 1 },
  anchor: ANCHOR,
});
ok(seqMismatch.ok === false && seqMismatch.code === "PROOF-TIP-ABSENT" && /does not match/.test(seqMismatch.error), "tip seq that is not the chain length is refused");
const shaped = tipOf(receipts);
const badChainTip = await buildReceiptProof({ receipts, seq: "2", sealed: true, tip: { ...shaped, chain: 1 }, anchor: ANCHOR });
ok(badChainTip.ok === false && badChainTip.code === "PROOF-TIP-ABSENT" && /required/.test(badChainTip.error), "tip chain must be a string");
const badHexTip = await buildReceiptProof({ receipts, seq: "2", sealed: true, tip: { ...shaped, hash: shaped.hash.toUpperCase() }, anchor: ANCHOR });
ok(badHexTip.ok === false && badHexTip.code === "PROOF-TIP-ABSENT" && /required/.test(badHexTip.error), "tip hash must be lowercase hex");
const badSeqTip = await buildReceiptProof({ receipts, seq: "2", sealed: true, tip: { ...shaped, seq: "2.0" }, anchor: ANCHOR });
ok(badSeqTip.ok === false && badSeqTip.code === "PROOF-TIP-ABSENT" && /required/.test(badSeqTip.error), "tip seq must be a strict integer");
const nullTip = await buildReceiptProof({ receipts, seq: "2", sealed: true, tip: null, anchor: ANCHOR });
ok(nullTip.ok === false && nullTip.code === "PROOF-TIP-ABSENT" && /required/.test(nullTip.error), "a missing tip is refused");
const editedPayload = structuredClone(receipts);
editedPayload[1] = { ...editedPayload[1], payload: { note: "edited-payload" } };
const payloadExport = await buildReceiptProof({ receipts: editedPayload, seq: "2", sealed: true, tip: tipOf(receipts), anchor: ANCHOR });
ok(payloadExport.ok === false && payloadExport.code === "PROOF-CHAIN-BROKEN" && /recompute/.test(payloadExport.error), "payload edit with prev intact is refused");

const leaked = structuredClone(receipts);
leaked[1] = { ...leaked[1], username: "offline-handle" };
leaked[1].hash = await chainHash(leaked[1]);
leaked[2] = { ...leaked[2], prev_hash: leaked[1].hash };
leaked[2].hash = await chainHash(leaked[2]);
const leakedTip = tipOf(leaked);
const leakedExport = await buildReceiptProof({ receipts: leaked, seq: "2", sealed: true, tip: leakedTip, anchor: ANCHOR });
ok(leakedExport.ok === false && leakedExport.code === "PROOF-REDACT" && !JSON.stringify(leakedExport).includes("offline-handle"), "a name inside the chain hash is not exported");
const look = structuredClone(receipts);
const lookKey = "usern\u0430me";
look[1] = { ...look[1], [lookKey]: "hidden-name" };
look[1].hash = await chainHash(look[1]);
look[2] = { ...look[2], prev_hash: look[1].hash };
look[2].hash = await chainHash(look[2]);
const lookExport = await buildReceiptProof({ receipts: look, seq: "2", sealed: true, tip: tipOf(look), anchor: ANCHOR });
ok(lookExport.ok === false && lookExport.code === "PROOF-REDACT" && !JSON.stringify(lookExport).includes("hidden-name"), "look-alike username does not leak on export");
const named = structuredClone(receipts);
named[1] = { ...named[1], github_username: "hidden-login" };
named[1].hash = await chainHash(named[1]);
named[2] = { ...named[2], prev_hash: named[1].hash };
named[2].hash = await chainHash(named[2]);
const namedExport = await buildReceiptProof({ receipts: named, seq: "2", sealed: true, tip: tipOf(named), anchor: ANCHOR });
ok(namedExport.ok === false && !JSON.stringify(namedExport).includes("hidden-login"), "identity suffix does not export");
const tokenNotes = await rechain(["alpha", "Bearer aaaaaaaa", "gamma"]);
const tokenExport = await buildReceiptProof({ receipts: tokenNotes, seq: "2", sealed: true, tip: tipOf(tokenNotes), anchor: ANCHOR });
ok(tokenExport.ok === false && tokenExport.code === "PROOF-REDACT", "token-shaped value is refused");
const prose = await rechain(["alpha", "basic setup for the lab", "gamma"]);
const proseExport = await buildReceiptProof({ receipts: prose, seq: "2", sealed: true, tip: tipOf(prose), anchor: ANCHOR });
ok(proseExport.ok === true && JSON.stringify(proseExport.bundle).includes("basic setup for the lab"), "basic setup for the lab exports");
const rotation = await rechain(["alpha", "bearer rotation planned", "gamma"]);
const rotationExport = await buildReceiptProof({ receipts: rotation, seq: "2", sealed: true, tip: tipOf(rotation), anchor: ANCHOR });
ok(rotationExport.ok === true && JSON.stringify(rotationExport.bundle).includes("bearer rotation planned"), "bearer rotation planned exports");
const accepted = await rechain(["alpha", "bearer accepted", "gamma"]);
const acceptedExport = await buildReceiptProof({ receipts: accepted, seq: "2", sealed: true, tip: tipOf(accepted), anchor: ANCHOR });
ok(acceptedExport.ok === true && JSON.stringify(acceptedExport.bundle).includes("bearer accepted"), "bearer accepted exports");
const authUsed = await rechain(["alpha", "basic auth used", "gamma"]);
const authUsedExport = await buildReceiptProof({ receipts: authUsed, seq: "2", sealed: true, tip: tipOf(authUsed), anchor: ANCHOR });
ok(authUsedExport.ok === true && JSON.stringify(authUsedExport.bundle).includes("basic auth used"), "basic auth used exports");
const passwordProse = await rechain(["alpha", "basic password for the lab", "gamma"]);
const passwordExport = await buildReceiptProof({ receipts: passwordProse, seq: "2", sealed: true, tip: tipOf(passwordProse), anchor: ANCHOR });
ok(passwordExport.ok === true && JSON.stringify(passwordExport.bundle).includes("basic password for the lab"), "basic password for the lab exports");
for (const phrase of opaquePhrases) {
  const noted = await rechain(["alpha", phrase, "gamma"]);
  const notedExport = await buildReceiptProof({ receipts: noted, seq: "2", sealed: true, tip: tipOf(noted), anchor: ANCHOR });
  ok(notedExport.ok === false && notedExport.code === "PROOF-REDACT" && !JSON.stringify(notedExport).includes(phrase), "note refuses " + phrase);
  let prev = ZERO_HASH;
  const held = [];
  for (const payload of [{ note: "alpha" }, { labels: [phrase], auth_note: phrase }, { note: "gamma" }]) {
    const partial = { kind: "aziel-runtime.receipt", seq: held.length + 1, prev_hash: prev, event: "note", payload };
    partial.hash = await chainHash(partial);
    held.push(partial);
    prev = partial.hash;
  }
  const heldExport = await buildReceiptProof({ receipts: held, seq: "2", sealed: true, tip: tipOf(held), anchor: ANCHOR });
  ok(heldExport.ok === false && heldExport.code === "PROOF-REDACT" && !JSON.stringify(heldExport).includes(phrase), "array and auth_note refuse " + phrase);
}
for (const [phrase, marker] of separatorPhrases) {
  const noted = await rechain(["alpha", phrase, "gamma"]);
  const notedExport = await buildReceiptProof({ receipts: noted, seq: "2", sealed: true, tip: tipOf(noted), anchor: ANCHOR });
  const notedPacked = JSON.stringify(notedExport);
  ok(notedExport.ok === false && notedExport.code === "PROOF-REDACT" && !notedPacked.includes(marker) && (!/["'`]/.test(phrase) || !notedPacked.includes(phrase)), "note refuses " + marker);
  let prev = ZERO_HASH;
  const held = [];
  for (const payload of [{ note: "alpha" }, { labels: [phrase], auth_note: phrase }, { note: "gamma" }]) {
    const partial = { kind: "aziel-runtime.receipt", seq: held.length + 1, prev_hash: prev, event: "note", payload };
    partial.hash = await chainHash(partial);
    held.push(partial);
    prev = partial.hash;
  }
  const heldExport = await buildReceiptProof({ receipts: held, seq: "2", sealed: true, tip: tipOf(held), anchor: ANCHOR });
  const heldPacked = JSON.stringify(heldExport);
  ok(heldExport.ok === false && heldExport.code === "PROOF-REDACT" && !heldPacked.includes(marker) && !heldPacked.includes(phrase), "array and auth_note refuse " + marker);
}
for (const phrase of ordinaryPhrases) {
  const rows = await rechain(["alpha", phrase, "gamma"]);
  const exp = await buildReceiptProof({ receipts: rows, seq: "2", sealed: true, tip: tipOf(rows), anchor: ANCHOR });
  ok(exp.ok === true && JSON.stringify(exp.bundle).includes(phrase), "ordinary exports " + phrase);
}
const proseStill = ["bearer: rotation planned", "bearer, accepted", "basic: setup for the lab", "b\u0435arer rotation planned", "bearer\u200brotation planned"];
for (const phrase of proseStill) {
  const rows = await rechain(["alpha", phrase, "gamma"]);
  const exp = await buildReceiptProof({ receipts: rows, seq: "2", sealed: true, tip: tipOf(rows), anchor: ANCHOR });
  ok(exp.ok === true && JSON.stringify(exp.bundle).includes(phrase), "separator prose exports " + phrase);
}
const bearerProse = await rechain(["alpha", "the bearer of this note", "gamma"]);
const bearerProseExport = await buildReceiptProof({ receipts: bearerProse, seq: "2", sealed: true, tip: tipOf(bearerProse), anchor: ANCHOR });
ok(bearerProseExport.ok === true && JSON.stringify(bearerProseExport.bundle).includes("the bearer of this note"), "ordinary bearer prose exports");
const certProse = await rechain(["alpha", "a certificate for the lab", "gamma"]);
const certProseExport = await buildReceiptProof({ receipts: certProse, seq: "2", sealed: true, tip: tipOf(certProse), anchor: ANCHOR });
ok(certProseExport.ok === true && JSON.stringify(certProseExport.bundle).includes("a certificate for the lab"), "ordinary certificate prose exports");
for (const shape of tokenShapes) {
  const rows = await rechain(["alpha", shape, "gamma"]);
  const exp = await buildReceiptProof({ receipts: rows, seq: "2", sealed: true, tip: tipOf(rows), anchor: ANCHOR });
  ok(exp.ok === false && exp.code === "PROOF-REDACT" && !JSON.stringify(exp).includes(shape), "shape refused on export " + shape.slice(0, 16));
}

const witness = {
  chain: "session",
  n: 4,
  receipt_hash: receipts[2].hash,
  freeze_cl_seq: 4,
  stamp_sha256: STAMP,
  head_seq: 4,
  head_hash: STAMP,
  walked: false,
  observed_at: ANCHOR.time,
};
const cited = await buildReceiptProof({
  receipts,
  seq: "2",
  sealed: true,
  tip: tipOf(receipts),
  witness,
  witnessAuthority: "runtime",
  anchor: { location: WITNESS_LOG_URL + "#n=4", time: ANCHOR.time, time_role: "witness observed_at" },
});
ok(cited.ok === true && cited.bundle.anchor.witness_covers_tip === true && cited.bundle.anchor.witness_source === "runtime", "runtime witness may be cited");
const callerWitness = await buildReceiptProof({
  receipts,
  seq: "2",
  sealed: true,
  tip: tipOf(receipts),
  witness,
  anchor: { location: WITNESS_LOG_URL + "#n=4", time: ANCHOR.time },
});
ok(callerWitness.ok === false && callerWitness.code === "PROOF-WITNESS-UNCOVERED", "caller witness cannot cite the witness log");
const callerPlain = await buildReceiptProof({
  receipts,
  seq: "2",
  sealed: true,
  tip: tipOf(receipts),
  witness,
  anchor: ANCHOR,
});
ok(callerPlain.ok === true && callerPlain.bundle.anchor.witness_covers_tip === "not_claimed" && callerPlain.bundle.anchor.witness_source === "caller_asserted" && !JSON.stringify(callerPlain.bundle).includes("raw.githubusercontent.com"), "caller witness is not a covering citation");
const fakeLog = await buildReceiptProof({
  receipts,
  seq: "2",
  sealed: true,
  tip: tipOf(receipts),
  anchor: { location: WITNESS_LOG_URL + "#n=4", time: ANCHOR.time },
});
ok(fakeLog.ok === false && fakeLog.code === "PROOF-WITNESS-UNCOVERED", "witness URL without coverage is refused");

let deep = { a: 1 };
for (let i = 0; i < 40; i++) deep = { nest: deep };
const deepVerdict = await verifyReceiptProof(deep);
ok(deepVerdict.ok === false && deepVerdict.code === "PROOF-BUNDLE", "deep bundle fails closed");

const dir = mkdtempSync(join(tmpdir(), "receipt-proof-"));
const chainFile = join(dir, "chain.json");
const bundleFile = join(dir, "bundle.json");
writeFileSync(chainFile, JSON.stringify({ chain_id: "demo", sealed: true, receipts, tip: tipOf(receipts) }));
const exported = spawnSync(process.execPath, [
  "cli/aziel-receipt-proof.mjs", "export",
  "--receipts", chainFile, "--seq", "2",
  "--location", ANCHOR.location, "--time", ANCHOR.time, "--out", bundleFile,
], { cwd: root, encoding: "utf8" });
ok(exported.status === 0, "cli export " + exported.stderr + exported.stdout);
const verified = spawnSync(process.execPath, ["cli/aziel-receipt-proof.mjs", "verify", bundleFile], { cwd: root, encoding: "utf8" });
ok(verified.status === 0, "cli verify " + verified.stderr);
const cliVerdict = JSON.parse(verified.stdout);
ok(cliVerdict.ok === true && cliVerdict.consistency_only === true, "cli pass is consistency only");
const cliHead = JSON.parse(readFileSync(bundleFile, "utf8")).head.head_hash;
const expected = spawnSync(process.execPath, ["cli/aziel-receipt-proof.mjs", "verify", bundleFile, "--expect-head", cliHead], { cwd: root, encoding: "utf8" });
ok(expected.status === 0 && JSON.parse(expected.stdout).later_edit === "checked", "cli expect-head checks the independent value");
for (const body of ["null", "0", "false", '""', "[]"]) {
  const file = join(dir, "bad-" + body.length + ".json");
  writeFileSync(file, body);
  const bad = spawnSync(process.execPath, ["cli/aziel-receipt-proof.mjs", "verify", file], { cwd: root, encoding: "utf8" });
  const parsed = JSON.parse(bad.stdout);
  ok(bad.status !== 0 && parsed.ok === false, "cli refuses " + body);
}

function respond(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extra },
  });
}
const httpEnv = { REQUIRE_TOKEN: "1", RUNTIME_TOKEN: "proof-operator-token" };
httpEnv.SESSION = memorySessionNamespace(httpEnv);
async function http(path, init = {}) {
  const res = await handleSessionRequest(new Request("https://example.test" + path, {
    method: init.method || "GET",
    headers: init.headers,
    body: init.body,
  }), httpEnv, { json: respond, PRODUCTS: [], BY_SLUG: {}, upstreamFetch: null, extra: () => ({}) });
  return { status: res.status, data: await res.json(), cache: res.headers.get("cache-control") };
}
const operator = { authorization: "Bearer proof-operator-token" };
const opened = await http("/v1/session/open", { method: "POST", body: "{\"confirm\":true}", headers: operator });
ok(opened.status === 200 && opened.data.session && opened.data.session.id, "session opens");
const sid = opened.data.session.id;
const tokenless = await http(`/v1/session/${sid}/proof?seq=1`);
ok(tokenless.status === 401 && tokenless.data.code === "token_required", "tokenless proof is refused when REQUIRE_TOKEN=1");
const openEnv = { RUNTIME_TOKEN: "proof-operator-token", SESSION: httpEnv.SESSION };
const tokenlessOpen = await handleSessionRequest(new Request("https://example.test/v1/session/" + sid + "/proof?seq=1"), openEnv, { json: respond, PRODUCTS: [], BY_SLUG: {}, upstreamFetch: null, extra: () => ({}) });
const tokenlessOpenData = await tokenlessOpen.json();
ok(tokenlessOpen.status === 401 && tokenlessOpenData.code === "token_required", "tokenless proof is refused when REQUIRE_TOKEN is unset");
const unsealed = await http(`/v1/session/${sid}/proof?seq=1`, { headers: operator });
ok(unsealed.status === 409 && unsealed.data.code === "PROOF-HEAD-UNSEALED" && unsealed.cache === "no-store", "http refuses an unsealed head");
const closed = await http(`/v1/session/${sid}/close`, { method: "POST", body: "{\"confirm\":true}", headers: operator });
ok(closed.status === 200, "session seals");
const uncovered = await http(`/v1/session/${sid}/proof?seq=1`, { headers: operator });
ok(uncovered.status === 409 && uncovered.data.code === "PROOF-WITNESS-UNCOVERED" && uncovered.cache === "no-store", "http does not cite an uncovered witness");
const queryToken = await http(`/v1/session/${sid}/proof?seq=1&token=leak`);
ok(queryToken.status === 400 && queryToken.data.code === "TOKEN-QUERY-REFUSED", "query token is refused");
const badToken = await http(`/v1/session/${sid}/proof?seq=1`, { headers: { authorization: "Bearer wrong-token" } });
ok(badToken.status === 401 && badToken.data.code === "token_mismatch", "bad presented token is refused");
const looseHttp = await http(`/v1/session/${sid}/proof?seq=1.0`, { headers: operator });
ok(looseHttp.status === 400 && looseHttp.data.code === "PROOF-BAD-QUERY", "http seq is strict");

const store = new MemoryStore();
httpEnv.__aziel_chainlock = store;
const obj = httpEnv.SESSION.getByName(sid);
const stored = await obj.load();
const first = await clAppend(store, { c: "session", f: freezeFact(stored.freeze.freeze_head) });
const second = await clAppend(store, { c: "session", f: "later witness row" });
ok(first.ok === true && second.ok === true, "freeze stamp and a later row recompute");
stored.freeze.queue = { queued: true, cl_seq: 1, stamp_sha256: "00".repeat(32) };
await obj.save(stored);
seedAnchorMemo("anchors", {
  ok: true,
  n: 1,
  entries: [{
    statement: {
      n: 4,
      observed_at: ANCHOR.time,
      heads: { chains: [{ c: "session", seq: 2, h: second.stamp.stamp_sha256 }] },
    },
    statement_hash: "cd".repeat(32),
  }],
});
try {
  const covered = await http(`/v1/session/${sid}/proof?seq=1`, { headers: { "x-aziel-runtime-token": "proof-operator-token" } });
  ok(covered.status === 200 && covered.cache === "no-store" && covered.data.bundle, "covered witness exports " + JSON.stringify(covered.data && (covered.data.code || covered.data.error)));
  openEnv.__aziel_chainlock = httpEnv.__aziel_chainlock;
  const coveredOpen = await handleSessionRequest(new Request("https://example.test/v1/session/" + sid + "/proof?seq=1", { headers: { authorization: "Bearer proof-operator-token" } }), openEnv, { json: respond, PRODUCTS: [], BY_SLUG: {}, upstreamFetch: null, extra: () => ({}) });
  const coveredOpenData = await coveredOpen.json();
  ok(coveredOpen.status === 200 && coveredOpenData.bundle, "authorized proof exports when REQUIRE_TOKEN is unset");
  const httpPacked = JSON.stringify(covered.data.bundle);
  ok(!httpPacked.includes("proof-operator-token") && hasBanned(httpPacked) === false, "http bundle has no operator token");
  ok(covered.data.bundle.anchor.location === WITNESS_LOG_URL + "#n=4", "http cites the covering witness entry");
  ok(covered.data.bundle.head.tip_hash === stored.freeze.freeze_head.hash, "http head is the freeze tip");
  ok(covered.data.bundle.head.witness_stamp === first.stamp.stamp_sha256 && covered.data.bundle.head.witness_stamp !== stored.freeze.queue.stamp_sha256, "stamp was recomputed, not trusted");
  const httpVerdict = await verifyReceiptProof(covered.data.bundle);
  ok(httpVerdict.ok === true && httpVerdict.consistency_only === true, "http bundle is consistency until an independent head is supplied");
} finally {
  resetAnchorMemo();
}

{
  const live = openSession({ id: newSessionId(), now: "2026-12-02T19:00:00.000Z", version: RUNTIME_VERSION, source: "proof" });
  await applyOpen(live, "2026-12-02T19:00:00.000Z");
  await applyPolicy(live, { allow_slugs: ["azclce"], allow_ops: ["score"], max_payload_bytes: 4096 }, "2026-12-02T19:00:01.000Z");
  const payload = { r: "login button blue", d: "login form submits", p: "login button submits" };
  const payloadText = JSON.stringify(payload);
  const intent = await recordIntent(live, { slug: "azclce", op: "score", payload, payloadText, knownSlugs: new Set(["azclce", "foldlock"]) }, "2026-12-02T19:00:02.000Z");
  const reqDig = await digestText(payloadText);
  const resDig = await digestText('{"ok":true}');
  await commitExec(live, {
    intent: intent.intent,
    status: 200,
    latencyMs: 3,
    requestDigest: reqDig.sha256,
    responseDigest: resDig.sha256,
    error: null,
    upstream: "mock",
    responseBytes: resDig.bytes,
    contentType: "application/json",
  }, "2026-12-02T19:00:03.000Z");
  let refused = false;
  try {
    await recordIntent(live, { slug: "foldlock", op: "health", payload: {}, payloadText: "{}", knownSlugs: new Set(["azclce", "foldlock"]) }, "2026-12-02T19:00:04.000Z");
  } catch (err) {
    refused = err && err.code === "slug_not_allowed";
  }
  ok(refused === true, "disallowed exec seals a refused receipt");
  await applyClose(live, "2026-12-02T19:00:05.000Z");
  const chainOk = await verifyChainStrict(live.receipts);
  ok(chainOk.ok === true, "real session chain verifies");
  const events = live.receipts.map((row) => row.event);
  ok(events.join(",") === "open,policy,exec,refused,close", "real session has every event: " + events.join(","));
  const tip = { chain: "session:" + live.id, seq: live.receipts.length, hash: live.receipts[live.receipts.length - 1].hash };
  for (const row of live.receipts) {
    const exported = await buildReceiptProof({ receipts: live.receipts, seq: String(row.seq), sealed: true, tip, anchor: ANCHOR });
    ok(exported.ok === true, "export " + row.event + " " + (exported.code || exported.error || ""));
    if (exported.ok) {
      ok(exported.bundle.record.hash === row.hash, row.event + " chain hash stays intact");
      if (row.event === "exec") ok(exported.bundle.record.build_attest && Object.prototype.hasOwnProperty.call(exported.bundle.record.build_attest, "authorization_effective"), "exec keeps authorization_effective");
    }
  }
}

async function exportChain(rows, label) {
  const tip = { chain: "session:writers", seq: rows.length, hash: rows[rows.length - 1].hash };
  const seen = [];
  for (const row of rows) {
    const exported = await buildReceiptProof({ receipts: rows, seq: String(row.seq), sealed: true, tip, anchor: ANCHOR });
    ok(exported.ok === true, label + " " + row.event + " " + (exported.code || exported.error || ""));
    if (exported.ok) ok(exported.bundle.record.hash === row.hash, label + " " + row.event + " hash intact");
    seen.push(row.event);
  }
  return seen;
}

async function commitPlain(session, when, payload) {
  const text = JSON.stringify(payload);
  const opened = await recordIntent(session, { slug: "azclce", op: "score", payload, payloadText: text, knownSlugs: new Set(["azclce", "foldlock"]) }, when);
  const reqDig = await digestText(text);
  const resDig = await digestText('{"ok":true}');
  return commitExec(session, {
    intent: opened.intent,
    status: 200,
    latencyMs: 1,
    requestDigest: reqDig.sha256,
    responseDigest: resDig.sha256,
    error: null,
    upstream: "mock",
    responseBytes: resDig.bytes,
    contentType: "application/json",
  }, when);
}

{
  const seen = new Set();
  const note = (rows) => { for (const row of rows) seen.add(row.event); };
  const cred = openSession({ id: newSessionId(), now: "2026-12-02T20:00:00.000Z", version: RUNTIME_VERSION, source: "proof" });
  await applyOpen(cred, "2026-12-02T20:00:00.000Z");
  await applyPolicy(cred, { allow_slugs: ["azclce"], allow_ops: ["score"], max_payload_bytes: 4096 }, "2026-12-02T20:00:01.000Z");
  await commitPlain(cred, "2026-12-02T20:00:02.000Z", { credential_mode: "hosted", credential_scopes: ["read"] });
  await commitPlain(cred, "2026-12-02T20:00:03.000Z", { authorization: "desk", password: "desk", token: "desk" });
  try {
    await recordIntent(cred, { slug: "foldlock", op: "health", payload: {}, payloadText: "{}", knownSlugs: new Set(["azclce", "foldlock"]) }, "2026-12-02T20:00:04.000Z");
  } catch (err) {
    ok(err && err.code === "slug_not_allowed", "credential session seals a refusal");
  }
  await applyClose(cred, "2026-12-02T20:00:05.000Z");
  ok(cred.receipts.some((row) => row.payload && row.payload.intent && row.payload.intent.credential_baseline), "baseline was sealed");
  ok(cred.receipts.some((row) => row.payload && row.payload.intent && row.payload.intent.credential_anomaly), "anomaly was sealed");
  note(cred.receipts);
  await exportChain(cred.receipts, "credential");
  const issuer = await newIssuerKey();
  const spec = await expectSpecOf({ spec: { state: "ok" }, verdict_criteria: "200", world_version: "w-1" });
  const stamped = openSession({ id: newSessionId(), now: "2026-12-02T21:00:00.000Z", version: RUNTIME_VERSION, source: "proof" });
  await applyOpen(stamped, "2026-12-02T21:00:00.000Z", { expect: spec.expect, expect_hash: spec.expect_hash, issuer_key_hash: issuer.key_hash });
  await applyStale(stamped, "2026-12-02T21:00:01.000Z", { new_world_version: "w-2", reason: "moved" }, { issuerKey: issuer.key });
  await applyRevoke(stamped, "2026-12-02T21:00:02.000Z", { reason: "withdrawn" }, { issuerKey: issuer.key });
  note(stamped.receipts);
  await exportChain(stamped.receipts, "issuer");
  const stopped = openSession({ id: newSessionId(), now: "2026-12-02T21:10:00.000Z", version: RUNTIME_VERSION, source: "proof" });
  await applyOpen(stopped, "2026-12-02T21:10:00.000Z", { issuer_key_hash: issuer.key_hash });
  await applyStop(stopped, "2026-12-02T21:10:01.000Z", { reason: "hold" }, { issuerKey: issuer.key });
  note(stopped.receipts);
  await exportChain(stopped.receipts, "stop");
  const frozen = openSession({ id: newSessionId(), now: "2026-12-02T21:20:00.000Z", version: RUNTIME_VERSION, source: "proof" });
  await applyOpen(frozen, "2026-12-02T21:20:00.000Z", { frozen_artifacts: [{ id: "bin", sha256: "ab".repeat(32) }] });
  await applyArtifactChange(frozen, "2026-12-02T21:20:01.000Z", { artifact: "bin", new_sha256: "cd".repeat(32), reason: "rebuild" });
  await applyClose(frozen, "2026-12-02T21:20:02.000Z");
  note(frozen.receipts);
  await exportChain(frozen.receipts, "frozen");
  const watched = openSession({ id: newSessionId(), now: "2026-12-02T21:30:00.000Z", version: RUNTIME_VERSION, source: "proof" });
  await applyOpen(watched, "2026-12-02T21:30:00.000Z", { recorder: { observer_id: "lab1", records_at: "notebook" } });
  await applyAuditHealth(watched, "2026-12-02T21:30:01.000Z", { status: "down", reason: "link lost" });
  await applyClose(watched, "2026-12-02T21:30:02.000Z");
  note(watched.receipts);
  await exportChain(watched.receipts, "audit");
  const paused = openSession({ id: newSessionId(), now: "2026-12-02T21:40:00.000Z", version: RUNTIME_VERSION, source: "proof" });
  await applyOpen(paused, "2026-12-02T21:40:00.000Z");
  await applyPause(paused, "2026-12-02T21:40:01.000Z");
  await applyResume(paused, {}, { nowIso: "2026-12-02T21:40:02.000Z" });
  note(paused.receipts);
  await exportChain(paused.receipts, "resume");
  const acted = openSession({ id: newSessionId(), now: "2026-12-02T21:50:00.000Z", version: RUNTIME_VERSION, source: "proof" });
  await applyOpen(acted, "2026-12-02T21:50:00.000Z");
  await applyPolicy(acted, { allow_slugs: ["azclce"], allow_ops: ["score"], max_payload_bytes: 4096 }, "2026-12-02T21:50:01.000Z");
  const act = await commitPlain(acted, "2026-12-02T21:50:02.000Z", { r: "a", d: "b", p: "c" });
  await applyCounterparty(acted, "2026-12-02T21:50:03.000Z", { issuer: "other-lab", statement: "the deploy landed", act_receipt_hash: act.hash });
  await applyProbe(acted, "2026-12-02T21:50:04.000Z", { deliberately_wrong: true, premise: "the button is the form" });
  await applyAer(acted, "2026-12-02T21:50:05.000Z", { act_receipt_hash: act.hash }, "https://rt.example");
  const named = await recordIntent(acted, {
    slug: "azclce",
    op: "score",
    payload: { note: "named" },
    payloadText: "{\"note\":\"named\"}",
    knownSlugs: new Set(["azclce"]),
    writerId: "desk-writer",
  }, "2026-12-02T21:50:05.500Z");
  const namedExec = await commitExec(acted, {
    intent: named.intent,
    status: 200,
    latencyMs: 1,
    requestDigest: "a",
    responseDigest: "b",
    engine: { mode: "local", true_engine_runtime: true, engine_digest: "ab".repeat(32), engine_slug: "azclce", engine_op: "score", ran_in: "aziel-runtime" },
  }, "2026-12-02T21:50:05.500Z");
  await applyVerify(acted, "2026-12-02T21:50:06.000Z", { target_receipt_hash: namedExec.hash, verifier_id: "lab-b", verifier_tier: "open" });
  await applyPolicy(acted, { write_ahead_limit: { key: "proof", limit: 8, windowMs: 60000, cooldownMs: 0 } }, "2026-12-02T21:50:06.500Z");
  await recordIntent(acted, { slug: "azclce", op: "score", payload: { note: "cap" }, payloadText: "{\"note\":\"cap\"}", knownSlugs: new Set(["azclce"]) }, "2026-12-02T21:50:06.700Z");
  await sealCheckpoint(acted, "policy_limit", "2026-12-02T21:50:07.000Z");
  await applyPolicy(acted, { anchor_cadence: true }, "2026-12-02T21:50:08.000Z");
  const syncIntent = await recordIntent(acted, { slug: "azclce", op: "score", payload: { note: "sync" }, payloadText: "{\"note\":\"sync\"}", knownSlugs: new Set(["azclce"]) }, "2026-12-02T21:50:09.000Z");
  await commitExec(acted, { intent: syncIntent.intent, status: 200, latencyMs: 1, requestDigest: "a", responseDigest: "b" }, "2026-12-02T21:50:09.000Z");
  note(acted.receipts);
  await exportChain(acted.receipts, "acts");
  const writers = [...new Set([...read("src/session-core.js").matchAll(/appendReceipt\(\s*session,\s*"([a-z_]+)"/g), ...read("src/resume-anchor.js").matchAll(/appendReceipt\(\s*session,\s*"([a-z_]+)"/g)].map((m) => m[1]))].sort();
  const missing = writers.filter((event) => !seen.has(event));
  ok(missing.length === 0, "every writer exported: " + missing.join(","));
}

{
  const token = "ghp_abcdefghijklmnopqrst";
  const labeled = openSession({ id: newSessionId(), now: "2026-12-02T22:00:00.000Z", version: RUNTIME_VERSION, source: "proof" });
  await applyOpen(labeled, "2026-12-02T22:00:00.000Z");
  await appendReceipt(labeled, "policy", { before: null, after: labeled.policy, labels: [token] }, "2026-12-02T22:00:01.000Z");
  await applyClose(labeled, "2026-12-02T22:00:02.000Z");
  const labeledTip = { chain: "session:" + labeled.id, seq: labeled.receipts.length, hash: labeled.receipts.at(-1).hash };
  const labeledExport = await buildReceiptProof({ receipts: labeled.receipts, seq: "2", sealed: true, tip: labeledTip, anchor: ANCHOR });
  ok(labeledExport.ok === false && labeledExport.code === "PROOF-REDACT", "array token refuses export " + (labeledExport.code || ""));
  ok(!JSON.stringify(labeledExport).includes(token), "array token is not in the export response");
  const keyed = openSession({ id: newSessionId(), now: "2026-12-02T22:10:00.000Z", version: RUNTIME_VERSION, source: "proof" });
  await applyOpen(keyed, "2026-12-02T22:10:00.000Z");
  await appendReceipt(keyed, "policy", { before: null, after: keyed.policy, [token]: "desk" }, "2026-12-02T22:10:01.000Z");
  await applyClose(keyed, "2026-12-02T22:10:02.000Z");
  const keyedTip = { chain: "session:" + keyed.id, seq: keyed.receipts.length, hash: keyed.receipts.at(-1).hash };
  const keyedExport = await buildReceiptProof({ receipts: keyed.receipts, seq: "2", sealed: true, tip: keyedTip, anchor: ANCHOR });
  ok(keyedExport.ok === false && keyedExport.code === "PROOF-REDACT", "token key name refuses export");
  ok(!JSON.stringify(keyedExport).includes(token), "token key name is not in the export response");
}

async function stampFacts(facts) {
  const store = new MemoryStore();
  const stamps = [];
  for (const fact of facts) {
    const row = await clAppend(store, { c: "session", f: fact });
    if (!row.ok) throw new Error("stamp failed " + JSON.stringify(row));
    stamps.push(row);
  }
  return { store, stamps };
}

function proofBody(id, hash, clSeq) {
  const chain = "session:" + id;
  return {
    session: { closed: true, id, head_hash: hash },
    receipts: [{ seq: 1, hash, prev_hash: ZERO_HASH }],
    freeze: {
      freeze_head: { chain, seq: 1, hash },
      queue: { queued: true, cl_seq: clSeq, stamp_sha256: "00".repeat(32) },
    },
  };
}

function seedWitness(seq, hash) {
  seedAnchorMemo("anchors", {
    ok: true,
    n: 1,
    entries: [{
      statement: { n: 4, observed_at: ANCHOR.time, heads: { chains: [{ c: "session", seq, h: hash }] } },
      statement_hash: "cd".repeat(32),
    }],
  });
}

{
  const id = "sess_" + "a1".repeat(16);
  const hash = "aa".repeat(32);
  const facts = [freezeFact({ chain: "session:" + id, seq: 1, hash })];
  for (let i = 0; i < ROW_WALK_MAX + 1; i++) facts.push("pad " + i);
  const built = await stampFacts(facts);
  const last = built.stamps[built.stamps.length - 1];
  seedWitness(built.stamps.length, last.stamp.stamp_sha256);
  const far = await anchorForProofExport(proofBody(id, hash, 1), { store: built.store });
  ok(far.ok === false && /too far/.test(far.error || ""), "walk bound refuses a long gap");
  resetAnchorMemo();
}
{
  const id = "sess_" + "b2".repeat(16);
  const hash = "bb".repeat(32);
  const built = await stampFacts([
    freezeFact({ chain: "session:" + id, seq: 1, hash }),
    "second row",
  ]);
  const rows = await built.store.loadRecords("session");
  rows[1].prev = "11".repeat(32);
  rows[1].stamp_sha256 = await stampSha256(rows[1]);
  await built.store.replaceRecords("session", rows);
  seedWitness(2, rows[1].stamp_sha256);
  const broken = await anchorForProofExport(proofBody(id, hash, 1), { store: built.store });
  ok(broken.ok === false && /link/.test(broken.error || ""), "walk link check refuses a broken prev");
  resetAnchorMemo();
}
{
  const id = "sess_" + "c3".repeat(16);
  const hash = "cc".repeat(32);
  const built = await stampFacts([
    freezeFact({ chain: "session:" + id, seq: 1, hash }),
    "second row",
  ]);
  const rows = await built.store.loadRecords("session");
  rows[1].stamp_sha256 = "22".repeat(32);
  await built.store.replaceRecords("session", rows);
  seedWitness(2, rows[1].stamp_sha256);
  const badRow = await anchorForProofExport(proofBody(id, hash, 1), { store: built.store });
  ok(badRow.ok === false && /recompute/.test(badRow.error || ""), "walk recomputes each stamp");
  resetAnchorMemo();
}
{
  const id = "sess_" + "d4".repeat(16);
  const hash = "dd".repeat(32);
  const built = await stampFacts([
    freezeFact({ chain: "session:" + id, seq: 1, hash }),
    "second row",
  ]);
  seedWitness(2, "33".repeat(32));
  const mismatch = await anchorForProofExport(proofBody(id, hash, 1), { store: built.store });
  ok(mismatch.ok === false && /walked head/.test(mismatch.error || ""), "walk compares the final head");
  resetAnchorMemo();
}
{
  const id = "sess_" + "e5".repeat(16);
  const hash = "ee".repeat(32);
  const built = await stampFacts([freezeFact({ chain: "session:" + id, seq: 1, hash })]);
  seedAnchorMemo("anchors", {
    ok: true,
    n: 1,
    entries: [{
      statement: { n: 4, observed_at: "not-a-time", heads: { chains: [{ c: "session", seq: 1, h: built.stamps[0].stamp.stamp_sha256 }] } },
      statement_hash: "cd".repeat(32),
    }],
  });
  const badTime = await anchorForProofExport(proofBody(id, hash, 1), { store: built.store });
  ok(badTime.ok === false && /time/.test(badTime.error || ""), "observed_at must be a usable time");
  resetAnchorMemo();
}

console.log(`verify-receipt-proof: ${n} checks ok (AZRT-RECEIPT-PROOF-1.0; internal consistency unless an independent head is supplied; not LIVE)`);
