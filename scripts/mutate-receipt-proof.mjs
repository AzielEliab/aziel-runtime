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
  ["taint", ".toLowerCase();\n  return TOKEN_TEXT", ";\n  return TOKEN_TEXT"],
  ["proof", "if (hasTokenText(node)) bag.secret = \"value\";", ""],
  ["proof", "if (hasTokenText(key)) bag.secret = key;", ""],
  ["taint", '"email",\n  "emails",\n  "password",', '"email",\n  "password",'],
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
