#!/usr/bin/env node
/**
 * Offline receipt proof.
 *   aziel-receipt-proof export --receipts chain.json --seq N --location https://... --time ISO --out bundle.json
 *   aziel-receipt-proof verify bundle.json [--expect-head HEX]
 *
 * verify does not use the network. It reports pass or fail for each step.
 * A pass proves internal consistency of the bundle. No later edit holds only
 * when --expect-head matches head_hash to an independently published or
 * witnessed value. It does not show that the original entry was honest.
 * Not LIVE. Cap-7 is not ICANN. Paid satellite stays HELD.
 * Author: Aziel Eliab.
 */
import { readFile, writeFile } from "node:fs/promises";

const [cmd, ...rest] = process.argv.slice(2);
const flag = (name) => {
  const i = rest.indexOf(name);
  return i >= 0 ? rest[i + 1] : null;
};

function emit(payload, code) {
  process.stdout.write(JSON.stringify(payload, null, 2) + "\n");
  process.exitCode = code;
}

if (cmd === "verify") {
  globalThis.fetch = function proofFetchRefused() {
    const err = new Error("PROOF-NETWORK-REFUSED");
    err.code = "PROOF-NETWORK-REFUSED";
    throw err;
  };
  const file = rest.find((arg) => arg && !arg.startsWith("--"));
  const expectAt = rest.indexOf("--expect-head");
  const expectHead = expectAt >= 0 ? rest[expectAt + 1] : undefined;
  if (!file) {
    emit({ ok: false, code: "PROOF-USAGE", error: "verify <bundle.json> [--expect-head HEX]" }, 64);
  } else if (expectAt >= 0 && (!expectHead || String(expectHead).startsWith("--"))) {
    emit({ ok: false, code: "PROOF-USAGE", error: "--expect-head needs a 64 hex head hash" }, 64);
  } else {
    const { verifyReceiptProof } = await import("../src/receipt-proof.js");
    let bundle;
    let readFailed = false;
    try {
      bundle = JSON.parse(await readFile(file, "utf8"));
    } catch (err) {
      emit({ ok: false, code: "PROOF-READ", error: String((err && err.message) || err) }, 1);
      readFailed = true;
    }
    if (!readFailed) {
      const verdict = await verifyReceiptProof(bundle, expectAt >= 0 ? { expectHead } : {});
      emit(verdict, verdict && verdict.ok === true ? 0 : 2);
    }
  }
} else if (cmd === "export") {
  const { buildReceiptProof } = await import("../src/receipt-proof.js");
  const src = flag("--receipts");
  const out = flag("--out");
  const seq = flag("--seq");
  const hash = flag("--hash");
  const location = flag("--location");
  const time = flag("--time");
  if (!src || !out || !location || !time || (seq == null && hash == null)) {
    emit({
      ok: false,
      code: "PROOF-USAGE",
      error: "export --receipts chain.json --seq N|--hash HEX --location https://... --time ISO --out bundle.json",
    }, 64);
  } else {
    let chain;
    try {
      chain = JSON.parse(await readFile(src, "utf8"));
    } catch (err) {
      emit({ ok: false, code: "PROOF-READ", error: String((err && err.message) || err) }, 1);
      chain = null;
    }
    if (chain) {
      const built = await buildReceiptProof({
        receipts: chain.receipts,
        seq,
        hash,
        chain_id: chain.chain_id || "session",
        sealed: chain.sealed === true,
        tip: chain.tip,
        witness: chain.witness || null,
        anchor: { location, time, time_role: chain.time_role || "caller supplied" },
      });
      if (!built.ok) emit(built, built.status === 404 ? 2 : 1);
      else {
        await writeFile(out, JSON.stringify(built.bundle, null, 2) + "\n");
        emit({
          ok: true,
          live: false,
          consistency_only: built.bundle.anchor.witness_covers_tip !== true,
          file: out,
          record_hash: built.bundle.record_hash,
          head_hash: built.bundle.head.head_hash,
          anchor: { location: built.bundle.anchor.location, time: built.bundle.anchor.time },
        }, 0);
      }
    }
  }
} else {
  emit({
    ok: false,
    code: "PROOF-USAGE",
    error: "export | verify",
    live: false,
    network_on_verify: false,
  }, 64);
}
