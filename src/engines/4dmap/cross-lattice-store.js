/**
 * Persist 4DM-CROSS-LATTICE-V1 points on the 4dmap-v1 dual-lattice ledger.
 * Additive row kind "cross_lattice". Existing map_pin hashes stay unchanged.
 * Author: Aziel Eliab.
 */
import { hashCrossLattice, recordedAtNow, CROSS_GENESIS } from "./cross-lattice.js";

export async function appendCrossLatticeRow(repo, batch, fields) {
  const prevMeta = batch.meta.cross_tip || (await repo.metaGet("cross_tip")) || null;
  const prev_cross = (prevMeta && prevMeta.h) || CROSS_GENESIS;
  const recorded_at = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(fields.recorded_at || "")
    ? fields.recorded_at
    : recordedAtNow();
  const minted = await hashCrossLattice({
    ...fields,
    prev_cross,
    recorded_at,
    source_seq: String(fields.source_seq || "1"),
  });
  const row = await batch.add("cross_lattice", {
    kind: "4dm-cross-lattice",
    spec: minted.spec,
    core: minted.core,
    h: minted.h,
  });
  batch.meta.cross_tip = { h: minted.h, seq: row.seq };
  return { seq: row.seq, h: minted.h, core: minted.core, spec: minted.spec };
}
