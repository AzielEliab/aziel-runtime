/**
 * MCP tools/list metadata helpers (Glama TDQS schema-and-metadata pass).
 *
 * Descriptions, parameter text, truthful annotations, and output schemas only.
 * Does not change FragGate routing, permissions, refusal semantics, or execution.
 * Author: Aziel Eliab only.
 * SPDX-License-Identifier: Apache-2.0
 */

export const HINT_READ = Object.freeze({
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
});

export const HINT_ADDITIVE = Object.freeze({
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
});

export const HINT_ADDITIVE_IDEMPOTENT = Object.freeze({
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
});

export const HINT_DESTRUCTIVE = Object.freeze({
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: false,
});

export const HINT_DESTRUCTIVE_IDEMPOTENT = Object.freeze({
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
});

/** Exec doors whose target op may reach outside the isolate (for example AZBrowser). */
export const HINT_EXEC = Object.freeze({
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
});

export const CHAIN_ROSTER = Object.freeze([
  "genesis",
  "identity",
  "ssh",
  "session",
  "acts",
  "evidence",
  "recall",
  "mesh",
  "library",
  "learn",
]);

/**
 * Compact product-verify tokens required by azhub / azinterface / azbrowser scripts.
 * Not the full FragGate door. Discovery is empty fraggate_list (hashed LIVE_OPS).
 */
export const FRAGGATE_CATALOG_VERIFY_HINTS =
  "allowlist.azhub LIVE_OPS: health, skill, region_list, place_module, remove_module, tether_declare, tether_cut, tether_list, blank_key_status, list_modules, place. " +
  "allowlist.azinterface LIVE_OPS: health, skill, genesis_status, site_state_get, site_state_set, integrity_check, witness_list, page_cycle_status, mesh_radios, genesis_boot, hold. " +
  "allowlist.azbrowser LIVE_OPS: ethical_search, lamb_lens_search, navigate, airlock_ingest, airlock, home, tab_open, tab_list, receipt_list, verify, receipt_verify, sandbox_status, sandbox_render, health, skill, vpn. " +
  "allowlist.azvpn LIVE_OPS: health, skill, doctor, limitation, describe, open, status, list, close, send, recv, pull, peers, attach. " +
  "allowlist.aznet LIVE_OPS: health, doctor, pair_status, pair, garden_list, stamp, verify_hash, memorial_list, memorial_append, receipt_verify, name_claim, name_read, name_resolve, slot_read, witness, witness_read, skill. " +
  "UI aliases forward to catalog ops. EmbryoLock LIVE_OPS health/skill/doctor/verify-hash/policy/limitation; wipe/scorch/unlock stay FG-STUB on the public mesh.";

/** Build after LIVE_OPS is initialized (avoid mcp-schema ↔ registry cycle). */
export function fraggateCatalogAllowlistText(liveOps) {
  const slugs = Object.keys(liveOps || {})
    .filter((s) => s !== "mesh" && s !== "memory")
    .sort();
  return (
    "Not the full FragGate door. Empty fraggate_list is discovery (hashed LIVE_OPS). " +
    `Catalog LIVE_OPS slugs (${slugs.length}): ${slugs.join(", ")}. ` +
    "Compact product-verify tokens (not a second allowlist): " +
    FRAGGATE_CATALOG_VERIFY_HINTS
  );
}

/** Fallback suffix if a caller has no LIVE_OPS yet. Verify tokens still present. */
export const FRAGGATE_CATALOG_ALLOWLIST =
  "Not the full FragGate door. Empty fraggate_list is discovery (hashed LIVE_OPS). Compact product-verify tokens (not a second allowlist): " +
  FRAGGATE_CATALOG_VERIFY_HINTS;

export function mcpAnnotations(title, hints) {
  return { title, ...hints };
}

export function tdqsDescription({ action, when, notFor, instead, effects, returns, params }) {
  const act = endSentence(action);
  const cond = endSentence(when);
  const fx = endSentence(effects);
  const ret = String(returns || "").trim();
  const retLine = /^returns\b/i.test(ret) ? ret : `Returns ${ret}`;
  const extra = params ? ` ${endSentence(params)}` : "";
  return `${act} Use this when ${cond} Do not use it for ${notFor}; use ${instead} instead. ${fx}${extra} ${endSentence(retLine)}`;
}

function endSentence(text) {
  const s = String(text || "").trim();
  if (!s) return "";
  return /[.!?]$/.test(s) ? s : `${s}.`;
}

export function emptyArgsSchema(description) {
  return {
    type: "object",
    additionalProperties: false,
    properties: {},
    description: description || "No arguments. Send an empty object {}.",
  };
}

/**
 * StructuredContent envelope from wrapToolOutput / wrapFraggateEnvelope.
 * additionalProperties stays true — engines add fields; this documents the stable ones.
 */
export function toolEnvelopeOutputSchema(resultDescription) {
  return {
    type: "object",
    additionalProperties: true,
    description:
      "Display envelope shown to the user (display.action / display.title / display.summary) plus the machine result. Extra engine fields may appear. Do not echo raw tool names.",
    properties: {
      display: {
        type: "object",
        additionalProperties: true,
        description:
          "Human-facing envelope. Show display.action, title, and summary, then take the next input. Never echo raw tool names.",
        properties: {
          action: {
            type: "string",
            description:
              'Human-visible run frame. Always "Run aziel runtime". Product verb titles stay on title. Not a tool name.',
          },
          title: { type: "string", description: "Product verb title for the AI client. Not a raw tool name." },
          summary: { type: "string", description: "One-line outcome or refuse reason." },
          image: {
            type: "object",
            additionalProperties: true,
            description:
              "Present only when a real production included png_b64, jpeg_b64 (or the same byte family), or a cited http(s) image URL. No invented thumbs. Omitted on dry_run. reviewed is true only when executed production bytes are attached; a dry_run never mints reviewed.",
            properties: {
              mimeType: {
                type: "string",
                description: "Sniffed image media type (image/png, image/jpeg, image/webp, or image/gif).",
              },
              data: {
                type: "string",
                description:
                  "Base64 image bytes copied from the production. Omitted for a URL-only cite. Never present on dry_run.",
              },
              url: {
                type: "string",
                description: "Cited http(s) image URL when the production named one. Not invented.",
              },
              source: {
                type: "string",
                description: "Production field the image was taken from (for example png_b64, jpeg_b64, or image_url).",
              },
              reviewed: {
                type: "boolean",
                description:
                  "True only when data came from an executed production. False for a URL cite without bytes. Never true on dry_run.",
              },
            },
          },
          fields: {
            type: "array",
            description: "Optional labeled scalars copied from the result for display.",
            items: {
              type: "object",
              additionalProperties: true,
              properties: {
                label: { type: "string", description: "Field label." },
                value: { type: "string", description: "Field value as text." },
              },
            },
          },
          next: { type: "string", description: "What the agent should do after showing this output." },
        },
      },
      result: {
        description:
          resultDescription ||
          "Machine payload. FragGate-style results commonly include ok, code, slug, op, status, engine_slug, engine_op, engine_digest, ran_in, provenance, refusal, limitations, and ledger_tip.",
      },
      receipt: {
        description: "Optional receipt, ledger tip, or TemporalLock/ForgeReceipts exit when the door stamped one.",
      },
      session_id: {
        type: "string",
        description: "Raw session id when session plumbing was used. Hidden unless the user asked for the chain.",
      },
      status: {
        type: "integer",
        description: "HTTP-like status when present on wrappers (200 ok; 400+ error / refuse).",
      },
      code: {
        type: "string",
        description:
          "FragGate or fabric code when present: FG-OK, FG-HALLUC-TOOL, FG-STUB, FG-LOCAL-ONLY, FG-UNKNOWN-OP, FG-GATE-REFUSE, FG-LAMB-REFUSE, or a module refuse such as MESH-* / AKM-*.",
      },
      door: { type: "string", description: "Door name. The public door is fraggate." },
      ledger_tip: { description: "Ask/refuse ledger tip when the door stamped one." },
      engine_slug: { type: "string", description: "Resolved engine slug when present (often inside result)." },
      engine_op: { type: "string", description: "Resolved engine op when present (often inside result)." },
      engine_digest: {
        type: "string",
        description: "64-hex engine_digest when a true in-process engine ran (often inside result).",
      },
      ran_in: { type: "string", description: "Execution locale (for example aziel-runtime) when present." },
      provenance: { description: "Provenance / input packet when the pipeline attached one." },
      refusal: { description: "Explicit refuse object, code, or message when the door or engine refused." },
      limitations: { description: "Capability limitations or Remain-OFF notes when present." },
    },
  };
}

export const MCP_OUTPUT_SCHEMA = toolEnvelopeOutputSchema();

export const FRAGGATE_OUTPUT_SCHEMA = toolEnvelopeOutputSchema(
  "FragGate body: ok, code, door, slug, op, engine_digest, ran_in, provenance, refusal, limitations, receipt, plus the engine result. Unknown names refuse FG-HALLUC-TOOL; stubs refuse FG-STUB.",
);

/** Sentinel confirm / dry_run on mutating MCP tools. Not a second door. */
export const CONFIRM_PROPS = Object.freeze({
  confirm: {
    type: "boolean",
    description:
      "Documented confirmation flag. Optional in inputSchema.required (connector refresh must not break). tools/call still refuses MCP-CONFIRM-REQUIRED when confirm is missing or false unless dry_run=true. confirm is consent to run the call. It is not tenant auth and it does not upgrade shared public-demo isolation.",
  },
  dry_run: {
    type: "boolean",
    description:
      "Optional preview flag. When true, do not write and do not stamp a ledger tip. Allowlist, hallucination, stub, and local-only checks still run and return the same FragGate refuse code a confirm call would get. MCP-DRY-RUN is returned only when that call would have been allowed to proceed. confirm is consent, not tenant auth, and it does not upgrade shared public-demo isolation.",
  },
  idempotency_key: {
    type: "string",
    description:
      "Optional key for a side-effecting call. The runtime generates one when it is absent and stamps that same key on the intent receipt and the outcome receipt. A repeat of the same key is refused DUPLICATE-INTENT. After sent_no_ack the runtime reconciles before any new dispatch. Not a secret and not a bearer token.",
  },
});

export const CONFIRM_PARAM_NOTE =
  "Mutation requires confirm=true (runtime gate) or dry_run=true (preview only, no write). confirm and dry_run stay optional on inputSchema.required. dry_run still returns FG-HALLUC-TOOL, FG-STUB, FG-UNKNOWN-OP, or FG-LOCAL-ONLY when a confirm call would refuse. confirm is consent, not tenant auth, and it does not upgrade shared public-demo isolation.";

/**
 * Document confirm / dry_run on mutating tools. Do not add them to required[] —
 * connectors replay the listed required args after refresh. Runtime still gates
 * via evaluateMutateSafeguard (mcp-safeguard.js).
 */
export function withConfirmProperties(schema) {
  const properties = { ...(schema.properties || {}), ...CONFIRM_PROPS };
  const required = (schema.required || []).filter((key) => key !== "confirm" && key !== "dry_run" && key !== "idempotency_key");
  if (required.length) return { ...schema, properties, required };
  const next = { ...schema, properties };
  delete next.required;
  return next;
}

export function nameOrSlugProps() {
  return {
    name: {
      type: "string",
      description:
        "Optional registry display name (for example FoldLock, EmbryoLock, AZHub). Use name or slug — one is enough. Combined name/op forms such as foldlock/fold-preview are accepted by the door parser. Unknown names refuse FG-HALLUC-TOOL.",
    },
    slug: {
      type: "string",
      description:
        "Optional catalog slug (lowercase a-z0-9-, for example foldlock, embryolock, azhub). Alternative to name. Prefer the slug returned by fraggate_list or GET /v1/software.",
    },
  };
}

/** Raw-session id + door alias. Handlers read session_id || id. */
export function sessionIdProps(requiredNote) {
  const need = requiredNote || "Required unless noted.";
  return {
    session_id: {
      type: "string",
      description:
        `${need} Raw session id from runtime_session_open (sess_ + 32 lowercase hex). Alias: id. Missing both fails with session_id required; unknown id returns session_not_found.`,
      pattern: "^sess_[a-f0-9]{32}$",
    },
    id: {
      type: "string",
      description: "Alias of session_id. The door accepts either key; do not send two different values.",
      pattern: "^sess_[a-f0-9]{32}$",
    },
  };
}

/**
 * ChainLock roster selector. Handlers read c || chain.
 * defaultNote must be truthful for that op (tip/append ≠ recall).
 */
export function chainSelectProps(defaultNote) {
  const fallback = defaultNote || "Omit both to use the op default.";
  return {
    c: {
      type: "string",
      enum: [...CHAIN_ROSTER],
      description: `Optional chain name. One of genesis, identity, ssh, session, acts, evidence, recall, mesh, library, learn. Alias: chain. ${fallback}`,
    },
    chain: {
      type: "string",
      enum: [...CHAIN_ROSTER],
      description: `Alias of c. ${fallback}`,
    },
  };
}
