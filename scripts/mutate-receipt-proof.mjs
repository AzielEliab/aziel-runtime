/**
 * Local mutation check for AZRT-RECEIPT-PROOF-1.0.
 * Not part of test:suite. One replacement per run, then the proof tests.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const targets = {
  proof: new URL("../src/receipt-proof.js", import.meta.url),
  taint: new URL("../src/taint-key.js", import.meta.url),
};

const mutants = [
  ["proof", "to - from + 1 > ROW_WALK_MAX", "to - from + 1 > 1000000"],
  ["proof", "rowPrev(item.row) !== prev", "false"],
  ["proof", "!h || again !== h", "false"],
  ["proof", "if (prev !== lastHash)", "if (false)"],
  ["proof", "if (!validAnchorTime(observed))", "if (false)"],
  ["proof", 'body.witness_source !== "runtime"', "false"],
  ["proof", "!knownKeys(anchor, ANCHOR_KEYS)", "false"],
  ["proof", 'host.endsWith(".local")', "false"],
  ["proof", "(hextets[0] & 0xffc0) === 0xfe80", "false"],
  ["proof", "a === 100 && b >= 64 && b <= 127", "false"],
  ["taint", "return SUFFIX.some((suffix) => name.endsWith(suffix));", "return false;"],
  ["proof", "a === 0 || a === 10 || a === 127", "false"],
  ["proof", "a === 169 && b === 254", "false"],
  ["proof", "a === 172 && b >= 16 && b <= 31", "false"],
  ["proof", "a === 192 && b === 168", "false"],
  ["proof", "a >= 224 && a <= 239", "false"],
  ["proof", "a === 198 && b >= 18 && b <= 19", "false"],
  ["proof", "hextets[0] === 0x2002", "false"],
  ["proof", "hextets[0] === 0x2001 && hextets[1] === 0", "false"],
  ["proof", "(hextets[0] & 0xffc0) === 0xfec0", "false"],
  ["proof", "hextets[0] >= 0xff00", "false"],
  ["proof", 'host === "metadata"', "false"],
  ["proof", 'host === "instance-data"', "false"],
  ["proof", 'host.endsWith(".internal")', "false"],
  ["proof", 'host === "localhost"', "false"],
  ["proof", "year < 1 ||", ""],
  ["proof", "bundle.proves !== PROOF_PROVES", "false"],
  ["proof", "bundle.rib !== PROOF_RIB", "false"],
  ["proof", "!knownKeys(bundle, BUNDLE_KEYS)", "false"],
  ["proof", "!knownKeys(bundle.links, LINKS_KEYS)", "false"],
  ["proof", "!knownKeys(bundle.merkle, MERKLE_KEYS)", "false"],
  ["proof", "!TIME_ROLES.includes(body.time_role)", "false"],
  ["proof", "hasTokenText(pathText) || hasTokenText(fragText)", "false"],
  ["proof", 'while (host.endsWith("."))', 'if (host.endsWith("."))'],
  ["proof", "(hextets[0] & 0xfe00) === 0xfc00", "false"],
  ["taint", "if (parts.some((part) => SEGMENT.has(part))) return true;", "if (false) return true;"],
  ["taint", '["hash", "sha256", "digest", "present", "len", "bytes", "count", "mode"]', "[]"],
  ["taint", 'pair === "username" || ', ""],
  ["taint", '.replace(/([a-z0-9])([A-Z])/g, "$1_$2")\n    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2");', ";"],
  ["taint", '.replace(/\\p{Cf}/gu, "")\n    .replace(/[\\u{E0000}-\\u{E007F}]/gu, "");\n  const splitCamel = raw', ';\n  const splitCamel = raw'],
  ["proof", "|| Array.isArray(obj)", ""],
  ["proof", "bundle.merkle.path.some((step) => !knownKeys(step, PATH_STEP_KEYS))", "false"],
  ["proof", "if (result.overflow) bag.overflow = true;", "if (false) bag.overflow = true;"],
  ["taint", "if (stem !== part && DIGIT_STEMS.has(stem)) return true;", "if (false) return true;"],
  ["taint", "if (stemmed !== name && DIGIT_STEMS.has(stemmed)) return true;", "if (false) return true;"],
  ["proof", "row.paths.includes(full)", "full.endsWith(row.name)"],
  ["proof", "&& value.established === true", ""],
  ["proof", "&& classList(value.out_of_baseline)", ""],
  ["taint", "/\\beyj[a-z0-9_-]{8,}\\.[a-z0-9_-]{8,}\\.[a-z0-9_-]{8,}/,", "/(?!)/,"],
  ["taint", "/\\bghp_[a-z0-9]{8,}\\b/,", "/(?!)/,"],
  ["taint", ".replace(/\\p{M}/gu, \"\")\n    .toLowerCase();", ".replace(/\\p{M}/gu, \"\");"],
  ["taint", "return /^[a-z]+$/u.test(token) && !looksLikeWord(token);", "return false;"],
  ["taint", ".replace(/(bearer|basic)[\\u200b\\u200c\\u200d\\u2060\\u180e\\ufeff]+/g, (m, scheme) => scheme + \" \".repeat(m.length - scheme.length))\n", ""],
  ["taint", "if (basicCredential(s) || bearerCredential(s)) return true;\n  return TOKEN_TEXT", "return TOKEN_TEXT"],
  ["taint", "if (token.length < 8 || token.length % 4 !== 0) continue;", "if (false) continue;"],
  ["taint", "if (looksLikeWord(token)) continue;", ""],
  ["taint", "return ORDINARY_WORDS.has(token);", "return true;"],
  ["taint", "if (gluedScheme(text, match.index) || !looksLikeWord(token)) return true;", "if (!looksLikeWord(token)) return true;"],
  ["taint", "if (gluedScheme(text, match.index)) {\n      if (token.length >= 4) return true;", "if (false) {\n      if (token.length >= 4) return true;"],
  ["taint", "/\\bghs_[a-z0-9]{8,}\\b/,", "/(?!)/,"],
  ["taint", "/\\bghu_[a-z0-9]{8,}\\b/,", "/(?!)/,"],
  ["taint", "/\\bghr_[a-z0-9]{8,}\\b/,", "/(?!)/,"],
  ["taint", "/\\bsk-proj-[a-z0-9_-]{8,}/,", "/(?!)/,"],
  ["taint", "/\\bsk-ant-[a-z0-9_-]{8,}/,", "/(?!)/,"],
  ["taint", "/\\bsk_test_[a-z0-9]{1,}/,", "/(?!)/,"],
  ["taint", "/\\brk_live_[a-z0-9]{1,}/,", "/(?!)/,"],
  ["taint", "/\\bnpm_[a-z0-9]{8,}\\b/,", "/(?!)/,"],
  ["taint", "/\\bhf_[a-z0-9]{8,}\\b/,", "/(?!)/,"],
  ["taint", "/\\bshpat_[a-z0-9]{8,}\\b/,", "/(?!)/,"],
  ["taint", "/\\baiza[a-z0-9_-]{10,}\\b/,", "/(?!)/,"],
  ["taint", "/\\basia[a-z0-9]{16}\\b/,", "/(?!)/,"],
  ["taint", "/\\bsg\\.[a-z0-9_-]{10,}\\.[a-z0-9_-]{10,}/,", "/(?!)/,"],
  ["taint", "/\\bxoxe-[a-z0-9-]{10,}/,", "/(?!)/,"],
  ["taint", "/\\bxapp-[a-z0-9-]{10,}/,", "/(?!)/,"],
  ["proof", "if (hasTokenText(node)) bag.secret = \"value\";", ""],
  ["proof", "if (hasTokenText(key)) bag.secret = key;", ""],
  ["taint", '"email",\n  "emails",\n  "password",', '"email",\n  "password",'],
  ["proof", "tipSeq == null || !HEX64.test(String(tip.hash || \"\")) || typeof tip.chain !== \"string\"", "!HEX64.test(String(tip.hash || \"\")) || typeof tip.chain !== \"string\""],
  ["proof", "!HEX64.test(String(tip.hash || \"\")) || typeof tip.chain !== \"string\"", "typeof tip.chain !== \"string\""],
  ["proof", "|| typeof tip.chain !== \"string\") {", ") {"],
  ["proof", "tip.hash !== chain.tip_hash || ", ""],
  ["proof", "|| tipSeq !== receipts.length", ""],
  ["proof", "again !== rec.hash", "false"],
  ["proof", "&& classList(value.baseline)\n", ""],
  ["proof", "&& classList(value.touched)\n", ""],
  ["proof", "&& classList(value.classes)\n", ""],
  ["proof", "&& typeof value.finding_hash === \"string\" && HEX64_SHAPE.test(value.finding_hash)\n", ""],
  ["proof", "&& (value.writer_epoch === null || (Number.isInteger(value.writer_epoch) && value.writer_epoch >= 0))\n", ""],
  ["proof", "exactKeys(value, [\"spec\", \"identity_hash\", \"classes\", \"established\"])\n    && value.spec === \"AZRT-CREDENTIAL-BASELINE-1.0\"\n", "exactKeys(value, [\"spec\", \"identity_hash\", \"classes\", \"established\"])\n"],
  ["proof", "&& typeof value.identity_hash === \"string\" && HEX64_SHAPE.test(value.identity_hash)\n    && value.established === true", "&& value.established === true"],
  ["proof", "&& typeof value.identity_hash === \"string\" && HEX64_SHAPE.test(value.identity_hash)\n    && typeof value.finding_hash", "&& typeof value.finding_hash"],
  ["proof", "return exactKeys(value, [\"spec\", \"identity_hash\", \"baseline\", \"touched\", \"out_of_baseline\", \"finding_hash\"])\n    && ", "return "],
  ["proof", "return exactKeys(value, [\"writer_epoch\", \"policy_hash\"])\n    && ", "return "],
  ["proof", "&& value.length <= 32", ""],
  ["proof", "return value === null || (Number.isInteger(value) && value >= 0);", "return true;"],
  ["proof", 'paths: ["buildattest.authorizationeffective"]', 'paths: ["buildattest.authorizationeffective", "authorizationeffective"]'],
  ["proof", 'paths: ["buildattest.authorizationepoch"]', 'paths: ["buildattest.authorizationepoch", "authorizationepoch"]'],
  ["proof", 'paths: ["payload.intent.credentialbaseline"]', 'paths: ["payload.intent.credentialbaseline", "credentialbaseline"]'],
  ["proof", 'paths: ["payload.intent.credentialbaseline"]', 'paths: ["payload.intent.credentialbaseline", "payload.intent.x.credentialbaseline"]'],
  ["proof", 'paths: ["payload.intent.credentialanomaly"]', 'paths: ["payload.intent.credentialanomaly", "credentialanomaly"]'],
  ["proof", 'paths: ["payload.lastlogin", "payload.result.lastlogin"]', 'paths: ["payload.lastlogin", "payload.result.lastlogin", "lastlogin"]'],
  ["proof", 'paths: ["payload.lastlogin", "payload.result.lastlogin"]', 'paths: ["payload.lastlogin", "payload.result.lastlogin", "buildattest.lastlogin"]'],
  ["proof", 'paths: ["payload.loginat", "payload.result.loginat"]', 'paths: ["payload.loginat", "payload.result.loginat", "loginat"]'],
];

const original = Object.fromEntries(Object.entries(targets).map(([name, url]) => [name, readFileSync(url, "utf8")]));
let killed = 0;
const survivors = [];

for (const [file, from, to] of mutants) {
  const source = original[file];
  const hits = source.split(from).length - 1;
  if (hits !== 1) {
    survivors.push(file + " :: " + from + " (hits " + hits + ")");
    continue;
  }
  writeFileSync(targets[file], source.replace(from, to));
  const run = spawnSync(process.execPath, ["scripts/verify-receipt-proof.mjs"], { encoding: "utf8" });
  writeFileSync(targets[file], source);
  if (run.status === 0) survivors.push(file + " :: " + from);
  else killed += 1;
}

for (const [name, url] of Object.entries(targets)) writeFileSync(url, original[name]);
console.log("mutants " + killed + "/" + mutants.length + " killed");
if (survivors.length) {
  console.log(survivors.join("\n"));
  process.exit(1);
}
