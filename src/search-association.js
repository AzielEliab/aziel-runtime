/**
 * Machine-only search association for one Person.
 *
 * Person @id is https://www.azieleliab.com/#aziel.
 * Name forms are the same person. Sister URLs are the official sites.
 * Cite, llms, JSON-LD, and robots comments carry this. Visible HTML does not.
 * No IndexNow ping. No DNS change. No Search Console submission.
 * Sitemap-index membership stays as already published.
 * Cap-7 is not ICANN. Paid satellite stays HELD.
 * decryption_complete stays false. pattern_live stays false. Remain-OFF untouched.
 * Author: Aziel Eliab only.
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  FURNACE_AZIEL,
  FURNACE_CITE,
  FURNACE_HOME,
  FURNACE_LLMS,
  FURNACE_NAME,
  FURNACE_SITEMAP,
  RUNTIME_WORKER_HOME,
  UNSEAL_AZIEL,
  UNSEAL_HOME,
  UNSEAL_LLMS,
  UNSEAL_NAME,
  UNSEAL_SITEMAP,
} from "./official-sites.js";
import {
  HEDIDNTJUMP_CANONICAL,
  HEDIDNTJUMP_CITE,
  HEDIDNTJUMP_LLMS,
  HEDIDNTJUMP_SITEMAP,
  MIRAGEGRID_DOOR_URL,
  TRADES_DOOR_URL,
  TRADES_GLAMA_URL,
  WHITESTONE_DOOR_URL,
} from "./public-ecosystem.js";

export const SEARCH_ASSOCIATION_SPEC = "AZINDEX-SEARCH-ASSOCIATION-1.0";
export const SEARCH_PERSON_ID = "https://www.azieleliab.com/#aziel";

/** Published spellings of the same person. Not extra people. */
export const SEARCH_NAME_FORMS = Object.freeze([
  "Aziel Eliab",
  "AzielEliab",
  "azieleliab",
  "Aziel Elroi Eliab",
  "Elias Artista",
]);

const SITEMAP_SISTERS = Object.freeze([
  "https://www.azieleliab.com/sitemap.xml",
  "https://www.azielcorpuslibrary.net/sitemap.xml",
  "https://godlock.uk/sitemap.xml",
  FURNACE_SITEMAP,
  UNSEAL_SITEMAP,
  HEDIDNTJUMP_SITEMAP,
]);

function originBase(origin) {
  return String(origin || "").replace(/\/$/, "");
}

function softwaresSurface(origin) {
  const base = originBase(origin);
  const canonical = String(RUNTIME_WORKER_HOME).replace(/\/$/, "");
  const host = base || canonical;
  return {
    id: "softwares",
    name: "Softwares",
    role: "softwares-hub",
    url: `${canonical}/`,
    execution_url: `${host}/`,
    software: `${host}/v1/software`,
    software_html: `${host}/software`,
    sitemap: `${host}/sitemap.xml`,
    sitemap_index: `${host}/sitemap-index.xml`,
    cite: `${host}/cite.json`,
    llms: `${host}/llms.txt`,
    person_jsonld: `${host}/person.jsonld`,
    robots: `${host}/robots.txt`,
    official: true,
    software_tab: true,
    live_node: false,
  };
}

export function searchAssociationSurfaces(origin) {
  return [
    {
      id: "azieleliab",
      name: "azieleliab.com",
      role: "person-hub",
      url: "https://www.azieleliab.com/",
      sitemap: "https://www.azieleliab.com/sitemap.xml",
      cite: "https://www.azieleliab.com/cite.json",
      llms: "https://www.azieleliab.com/llms.txt",
      person_jsonld: "https://www.azieleliab.com/person.jsonld",
      official: true,
      software_tab: true,
    },
    {
      id: "library",
      name: "azielcorpuslibrary.net",
      role: "sister",
      url: "https://www.azielcorpuslibrary.net/",
      sitemap: "https://www.azielcorpuslibrary.net/sitemap.xml",
      cite: "https://www.azielcorpuslibrary.net/cite.json",
      llms: "https://www.azielcorpuslibrary.net/llms.txt",
      person_jsonld: "https://www.azielcorpuslibrary.net/person.jsonld",
      official: true,
      software_tab: true,
    },
    {
      id: "godlock",
      name: "godlock.uk",
      role: "sister",
      url: "https://godlock.uk/",
      sitemap: "https://godlock.uk/sitemap.xml",
      cite: "https://godlock.uk/cite.json",
      llms: "https://godlock.uk/llms.txt",
      person_jsonld: "https://godlock.uk/person.jsonld",
      official: true,
      software_tab: true,
    },
    {
      id: "furnace",
      name: "furnaceisntfree.com",
      role: "sister",
      title: FURNACE_NAME,
      url: FURNACE_HOME,
      aziel: FURNACE_AZIEL,
      sitemap: FURNACE_SITEMAP,
      cite: FURNACE_CITE,
      llms: FURNACE_LLMS,
      official: true,
      software_tab: false,
      live_node: false,
      live: false,
    },
    {
      id: "unseal",
      name: "timetounsealthebook.net",
      role: "sister",
      title: UNSEAL_NAME,
      url: UNSEAL_HOME,
      aziel: UNSEAL_AZIEL,
      sitemap: UNSEAL_SITEMAP,
      llms: UNSEAL_LLMS,
      official: true,
      software_tab: false,
      live_node: false,
      live: false,
    },
    {
      id: "hedidntjump",
      name: "hedidntjump.com",
      role: "sister",
      title: "He Didn't Jump",
      url: HEDIDNTJUMP_CANONICAL,
      sitemap: HEDIDNTJUMP_SITEMAP,
      cite: HEDIDNTJUMP_CITE,
      llms: HEDIDNTJUMP_LLMS,
      person_jsonld: "https://hedidntjump.com/person.jsonld",
      official: true,
      software_tab: false,
      sister_archive: true,
      live_node: false,
    },
    {
      id: "whitestone",
      name: "whitestone.vibelock.workers.dev",
      role: "sister",
      title: "Whitestone",
      url: WHITESTONE_DOOR_URL,
      official: true,
      software_tab: true,
      live_node: false,
      door: "web-app",
      note: "Live pro se web app. This URL is the door. whitestone-download-tracker is the counted zip, not the door.",
    },
    {
      id: "trades-runtime",
      name: "trades-runtime.vibelock.workers.dev",
      role: "sister",
      title: "Trades Runtime",
      url: TRADES_DOOR_URL,
      glama: TRADES_GLAMA_URL,
      official: true,
      software_tab: false,
      fraggate_call: false,
      live_backends: false,
      pilot_started: false,
      live_node: false,
      note: "Public MCP runtime. live_backends false. pilot_started false. Not a Softwares-tab engine.",
    },
    {
      id: "miragegrid",
      name: "miragegrid.vibelock.workers.dev",
      role: "sister",
      title: "MirageGrid",
      url: MIRAGEGRID_DOOR_URL,
      official: true,
      software_tab: true,
      mesh_only: true,
      public_icann: false,
      icann_registrar: false,
      live_node: false,
      note: "Cap-7 mesh DNS factory. Mesh-only. public_icann false. Not an ICANN registrar. miragegrid-download-tracker is not this door.",
    },
    softwaresSurface(origin),
  ];
}

export function searchAssociationField(origin, env) {
  return {
    spec: SEARCH_ASSOCIATION_SPEC,
    person_id: SEARCH_PERSON_ID,
    primary_name: "Aziel Eliab",
    name_forms: SEARCH_NAME_FORMS.slice(),
    same_person: true,
    machine_only: true,
    visible_html_chrome: false,
    indexnow: false,
    dns: false,
    search_console: false,
    cap7_is_icann: false,
    paid_satellite: "HELD",
    decryption_complete: false,
    pattern_live: false,
    remain_off: "untouched",
    sitemap_membership_changed: false,
    sitemap_sisters: SITEMAP_SISTERS.slice(),
    identity_jsonld: originBase(origin) ? `${originBase(origin)}/runtime/identity.jsonld` : "/runtime/identity.jsonld",
    graph_jsonld: originBase(origin) ? `${originBase(origin)}/runtime/graph.jsonld` : "/runtime/graph.jsonld",
    well_known_person: originBase(origin) ? `${originBase(origin)}/.well-known/person.jsonld` : "/.well-known/person.jsonld",
    tip_hold: tipHold(env),
    surfaces: searchAssociationSurfaces(origin),
    note:
      "Each name form is the same Person @id and the same official sites, including this Softwares Worker. Machine files only. No IndexNow ping. No DNS change. No Search Console submission. Sitemap-index membership is unchanged.",
  };
}

export function searchAssociationLlmsBlock(origin, env) {
  const field = searchAssociationField(origin, env);
  const lines = [
    "## Search association (machine)",
    "",
    `Person @id: ${field.person_id}`,
    `Name forms (same person): ${field.name_forms.join(" / ")}`,
    "Associate each name form with these official sites and the Softwares Worker.",
    "Machine files only. No visible HTML identity chrome.",
    "No IndexNow ping. No DNS change. No Search Console submission.",
    "Cap-7 is not an ICANN name. Paid satellite stays HELD. decryption_complete stays false. pattern_live stays false. Remain-OFF untouched.",
    "Sitemap-index membership is unchanged. Sister sitemaps stay listed.",
    `Identity: ${originBase(origin) ? `${originBase(origin)}/runtime/identity.jsonld` : "/runtime/identity.jsonld"}`,
    `Graph: ${originBase(origin) ? `${originBase(origin)}/runtime/graph.jsonld` : "/runtime/graph.jsonld"}`,
    `Well-known person: ${originBase(origin) ? `${originBase(origin)}/.well-known/person.jsonld` : "/.well-known/person.jsonld"}`,
    tipHoldLine(env),
    "",
  ];
  for (const site of field.surfaces) {
    lines.push(`- ${site.name}: ${site.url}`);
    if (site.sitemap) lines.push(`  sitemap: ${site.sitemap}`);
  }
  lines.push("");
  return lines.join("\n");
}

export function searchAssociationRobotsLines(env) {
  return [
    "# Search association (machine): Aziel Eliab / AzielEliab / azieleliab / Aziel Elroi Eliab / Elias Artista share Person @id https://www.azieleliab.com/#aziel.",
    "# Official sites: www.azieleliab.com, www.azielcorpuslibrary.net, godlock.uk, furnaceisntfree.com, timetounsealthebook.net, hedidntjump.com, whitestone.vibelock.workers.dev, trades-runtime.vibelock.workers.dev, miragegrid.vibelock.workers.dev (mesh-only, public_icann false), and this Softwares Worker.",
    "# No IndexNow ping. No DNS change. No Search Console submission. Sitemap-index membership is unchanged.",
    "# Machine identity: /runtime/identity.jsonld /runtime/graph.jsonld /.well-known/person.jsonld. Hub /runtime/ strips one prefix onto /identity.jsonld and /graph.jsonld.",
    `# ${tipHoldLine(env)}`,
  ];
}

/** Homepage JSON-LD node. Script only. Not visible HTML. */
export function searchAssociationJsonLd(origin, env) {
  const base = originBase(origin);
  const field = searchAssociationField(origin, env);
  return {
    "@type": "WebPage",
    "@id": `${base}/#search-association`,
    name: "Aziel Eliab",
    alternateName: field.name_forms.filter((name) => name !== "Aziel Eliab"),
    about: { "@id": field.person_id },
    isPartOf: { "@id": `${base}/#website` },
    significantLink: field.surfaces.map((site) => site.url),
    description: field.note,
  };
}

const GIT_SHA_RE = /^[0-9a-f]{7,40}$/i;
const VERSION_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Tip hold for cite.json search_association. Both strings are checked for shape only:
 * GIT_SHA as a hex sha, CF_VERSION_METADATA.id as a UUID. That is shape_checked.
 * It is not a comparison to the served Softwares catalog, and it is not a live claim.
 * Anything else is absent: no baked commit, no invented version.
 */
export function searchAssociationTipHold(env) {
  const gitRaw = env && typeof env.GIT_SHA === "string" ? env.GIT_SHA.trim() : "";
  const git_sha = GIT_SHA_RE.test(gitRaw) ? gitRaw.toLowerCase() : null;
  const meta = env && env.CF_VERSION_METADATA && typeof env.CF_VERSION_METADATA === "object" ? env.CF_VERSION_METADATA : null;
  const vidRaw = meta && typeof meta.id === "string" ? meta.id.trim() : "";
  const version_id = VERSION_ID_RE.test(vidRaw) ? vidRaw.toLowerCase() : null;
  if (git_sha && version_id) {
    return {
      match: "shape_checked",
      git_sha,
      version_id,
      git_sha_source: "deploy_var",
      version_id_source: "cf_version_metadata",
      source: "env.GIT_SHA + env.CF_VERSION_METADATA.id",
      invented: false,
      shape_checked: true,
      note: "GIT_SHA and CF_VERSION_METADATA.id matched the expected shapes. This does not compare them to the served Softwares catalog. It does not mint a tip.",
    };
  }
  return {
    match: "absent",
    git_sha: null,
    version_id: null,
    git_sha_source: git_sha ? "deploy_var" : null,
    version_id_source: version_id ? "cf_version_metadata" : null,
    source: "https://aziel-runtime.vibelock.workers.dev/v1/software",
    invented: false,
    shape_checked: false,
    note: "No deploy stamp was observed in this isolate. GIT_SHA and CF_VERSION_METADATA.id were not both present in the expected shapes. Nothing was invented.",
  };
}

function tipHold(env) {
  return searchAssociationTipHold(env);
}

function tipHoldLine(env) {
  const hold = tipHold(env);
  if (hold.shape_checked && hold.git_sha && hold.version_id) {
    return `Tip hold shape_checked ${hold.git_sha.slice(0, 8)} / vid ${hold.version_id.slice(0, 8)}. Shapes only. No new tip.`;
  }
  return "Tip hold: no deploy stamp in this isolate. Nothing was invented.";
}

function pushUnique(out, seen, url) {
  if (!url || seen.has(url)) return;
  seen.add(url);
  out.push(url);
}

/**
 * sameAs lattice: official sisters, their /runtime/ fronts, and this host's /runtime/ self.
 * Hub /runtime/ strips one prefix before this Worker, so /identity.jsonld is the hub file.
 */
export function runtimeLatticeSameAs(origin) {
  const base = originBase(origin);
  const out = [];
  const seen = new Set();
  const urls = [
    "https://www.azieleliab.com/",
    "https://www.azielcorpuslibrary.net/",
    "https://godlock.uk/",
    FURNACE_HOME,
    FURNACE_AZIEL,
    UNSEAL_HOME,
    UNSEAL_AZIEL,
    HEDIDNTJUMP_CANONICAL,
    RUNTIME_WORKER_HOME,
    "https://www.azieleliab.com/runtime/",
    "https://www.azielcorpuslibrary.net/runtime/",
    "https://godlock.uk/runtime/",
    `${String(RUNTIME_WORKER_HOME).replace(/\/$/, "")}/runtime/`,
    base ? `${base}/runtime/` : "",
  ];
  for (const url of urls) pushUnique(out, seen, url);
  return out;
}

function identityFlags(env) {
  return {
    machine_only: true,
    visible_html_chrome: false,
    indexnow: false,
    dns: false,
    search_console: false,
    cap7_is_icann: false,
    paid_satellite: "HELD",
    decryption_complete: false,
    pattern_live: false,
    remain_off: "untouched",
    tip_hold: tipHold(env),
  };
}

/** Person document for /runtime/identity.jsonld and /.well-known/person.jsonld. */
export function runtimeIdentityJsonLd(origin, env) {
  const base = originBase(origin);
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": SEARCH_PERSON_ID,
    name: "Aziel Eliab",
    alternateName: SEARCH_NAME_FORMS.filter((name) => name !== "Aziel Eliab"),
    url: "https://www.azieleliab.com/",
    sameAs: runtimeLatticeSameAs(origin),
    mainEntityOfPage: base ? `${base}/runtime/identity.jsonld` : "/runtime/identity.jsonld",
    ...identityFlags(env),
  };
}

/** @graph for /runtime/graph.jsonld. One Person, then one page per sameAs URL. */
export function runtimeGraphJsonLd(origin, env) {
  const base = originBase(origin);
  const person = runtimeIdentityJsonLd(origin, env);
  const pages = person.sameAs.map((url) => ({
    "@type": "WebPage",
    "@id": `${url}#page`,
    url,
    about: { "@id": SEARCH_PERSON_ID },
  }));
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": person["@id"],
        name: person.name,
        alternateName: person.alternateName,
        url: person.url,
        sameAs: person.sameAs,
      },
      {
        "@type": "SoftwareApplication",
        "@id": "https://www.azieleliab.com/runtime#runtime",
        name: "Aziel Runtime",
        url: RUNTIME_WORKER_HOME,
        author: { "@id": SEARCH_PERSON_ID },
      },
      ...pages,
    ],
    tip_hold: tipHold(env),
    identity: base ? `${base}/runtime/identity.jsonld` : "/runtime/identity.jsonld",
    graph: base ? `${base}/runtime/graph.jsonld` : "/runtime/graph.jsonld",
    ...{
      machine_only: true,
      visible_html_chrome: false,
      indexnow: false,
      dns: false,
      search_console: false,
      cap7_is_icann: false,
      paid_satellite: "HELD",
      decryption_complete: false,
      pattern_live: false,
      remain_off: "untouched",
    },
  };
}

/** Machine index at /runtime/ on this Worker. Not an HTML page. */
export function runtimeSelfJsonLd(origin, env) {
  const base = originBase(origin);
  const self = base ? `${base}/runtime/` : "/runtime/";
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": self,
    url: self,
    name: "Aziel Runtime",
    about: { "@id": SEARCH_PERSON_ID },
    mainEntity: { "@id": SEARCH_PERSON_ID },
    significantLink: [
      base ? `${base}/runtime/identity.jsonld` : "/runtime/identity.jsonld",
      base ? `${base}/runtime/graph.jsonld` : "/runtime/graph.jsonld",
      base ? `${base}/.well-known/person.jsonld` : "/.well-known/person.jsonld",
    ],
    sameAs: runtimeLatticeSameAs(origin),
    ...identityFlags(env),
  };
}
