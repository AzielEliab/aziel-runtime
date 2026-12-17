/**
 * Crawl HTML shells for public JSON surfaces.
 * Unique titles / descriptions / JSON-LD only. Does not change homepage CSS.
 * Hubs still receive application/json by default (no Accept: text/html).
 * Author: Aziel Eliab only.
 */

import {
  AUTHOR_ALTERNATE_NAME,
  AUTHOR_GITHUB,
  AUTHOR_ID,
  AUTHOR_NAME,
  BRAND_MARK_ALT,
  BRAND_MARK_SRC,
  BRAND_MARK_STAMP,
  AZCOHERENCE_GITHUB,
  AZCOHERENCE_WORKER,
  DONATE_CANONICAL,
  DONATE_FOOTER_RUNTIME,
  ECOSYSTEM_HEADING,
  ECOSYSTEM_LINKS,
  NAMED_COMPONENTS_LINE,
  NAMED_RUNTIME_TOOLS,
  LIBRARY_NAME,
  LIBRARY_ORIGIN,
  PRODUCT_ALTERNATE_NAME,
  PRODUCT_NAME,
  HUMAN_DUAL_SURFACE,
  HUMAN_USE_SENTENCE,
  RUNTIME_ABSTRACT,
  RUNTIME_ONE_LINE,
  RUNTIME_PAGE_TITLE,
  RUNTIME_SOFTWARE_ID,
  ecosystemJsonLd,
  namedToolJsonLd,
  namedToolsJsonLd,
  personJsonLd,
  runtimeAboutField,
  runtimeSoftwareJsonLd,
  softwareHubCrawl,
} from "./seo.js";
import { distributionDoorsHtml } from "./ai-clients.js";
import {
  OG_IMAGE_ALT,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_PATH,
  OG_IMAGE_WIDTH,
  citationMetaTags,
  feedAlternateLinks,
} from "./knowledge-access.js";
import { aboutAzielStripHtml, workerLaunchHtml } from "./about-aziel.js";
import { launchHashtagChipsHtml } from "./launch-parts.js";
import { useInBrowserHref } from "./human-hrefs.js";
import { sisterProductCiteField } from "./sister-products.js";
import { suiteDownloadHtml } from "./suite-pack.js";
import { rewriteLiveCallingDisplay } from "./calling-name.js";
import { platformHeadLinks } from "./platforms.js";

export const SOFTWARE_PAGE_TITLE = `Softwares — ${PRODUCT_NAME}`;
export const SOFTWARE_PAGE_DESCRIPTION =
  "Authoritative Aziel Eliab Softwares catalog (Plain A–Z → Gate A–Z → Lock A–Z). Hubs azieleliab.com, azielcorpuslibrary.net, and godlock.uk refresh from GET /v1/software. Includes AZCoherence (AZC-0.1). Apache-2.0. Identity Aziel Eliab only.";

export const DESCRIBE_INDEX_TITLE = `FragGate describe — ${PRODUCT_NAME}`;
export const DESCRIBE_INDEX_DESCRIPTION =
  "FragGate describe docs for Aziel Eliab software. One door: list → describe → call. Unique per-slug HTML when Accept prefers text/html. GET /v1/mesh never enables.";

export const ABOUT_PAGE_TITLE = `About — ${PRODUCT_NAME}`;
export const ABOUT_PAGE_DESCRIPTION = RUNTIME_ONE_LINE;

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function mediaQ(accept, type) {
  const parts = String(accept || "").split(",");
  for (const part of parts) {
    const [raw, ...params] = part.trim().split(";");
    const name = (raw || "").trim().toLowerCase();
    if (name !== type) continue;
    let q = 1;
    for (const p of params) {
      const [k, v] = p.trim().split("=");
      if ((k || "").trim() === "q") {
        const n = Number(v);
        if (Number.isFinite(n)) q = n;
      }
    }
    return q;
  }
  return null;
}

/** True when the client prefers HTML over JSON. Default (no Accept / * / *) stays JSON for hubs. */
export function prefersHtml(request) {
  if (!request || !request.url) return false;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return false;
  }
  const format = String(url.searchParams.get("format") || url.searchParams.get("view") || "").toLowerCase();
  if (format === "html") return true;
  if (format === "json") return false;
  const accept = String((request.headers && request.headers.get("accept")) || "").toLowerCase();
  if (!accept) return false;
  const html = mediaQ(accept, "text/html") ?? mediaQ(accept, "application/xhtml+xml");
  const json = mediaQ(accept, "application/json");
  if (html == null) return false;
  if (json == null) return html > 0;
  return html > json;
}

export function headMeta(origin, title, description, canonicalPath) {
  const base = String(origin || "").replace(/\/$/, "");
  const path = canonicalPath.startsWith("/") ? canonicalPath : `/${canonicalPath}`;
  const canonical = base + path;
  const image = `${base}${OG_IMAGE_PATH}`;
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="author" content="${escapeHtml(AUTHOR_NAME)}">
<meta name="citation_author" content="${escapeHtml(AUTHOR_NAME)}">
${citationMetaTags(title, canonical)}
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<link rel="canonical" href="${escapeHtml(canonical)}">
<link rel="sitemap" type="application/xml" href="${base}/sitemap.xml">
<link rel="sitemap" type="application/xml" href="${base}/sitemap-index.xml">
<link rel="alternate" type="application/rss+xml" href="${base}/rss.xml" title="Aziel Runtime">
${feedAlternateLinks(base)}
<link rel="alternate" type="text/plain" href="${base}/llms.txt" title="llms.txt">
<link rel="alternate" type="application/json" href="${base}/cite.json" title="cite.json">
<link rel="alternate" type="application/ld+json" href="${base}/person.jsonld" title="person.jsonld">
<link rel="alternate" type="text/plain" href="${base}/who-is" title="who-is">
<link rel="alternate" type="text/plain" href="${base}/who-is-aziel-eliab.txt" title="who-is-aziel-eliab.txt">
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${escapeHtml(canonical)}">
<meta property="og:site_name" content="${escapeHtml(AUTHOR_NAME)}">
<meta property="og:image" content="${escapeHtml(image)}">
<meta property="og:image:width" content="${OG_IMAGE_WIDTH}">
<meta property="og:image:height" content="${OG_IMAGE_HEIGHT}">
<meta property="og:image:alt" content="${escapeHtml(OG_IMAGE_ALT)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
<meta name="twitter:image" content="${escapeHtml(image)}">
${platformHeadLinks(base)}`;
}

function donateFooter() {
  return `<footer class="donate"><p><a href="${DONATE_CANONICAL}">${escapeHtml(DONATE_FOOTER_RUNTIME)}</a></p></footer>`;
}

/** Concise ecosystem chrome. Safe constants only — labels/URLs are not request data. */
export function ecosystemBlockHtml() {
  const items = ECOSYSTEM_LINKS.map(
    (link) => `    <li><a href="${escapeHtml(link.url)}">${escapeHtml(link.label)}</a></li>`,
  ).join("\n");
  return `<nav class="ecosystem" aria-label="${escapeHtml(ECOSYSTEM_HEADING)}">
  <p>${escapeHtml(ECOSYSTEM_HEADING)}</p>
  <ul>
${items}
  </ul>
</nav>`;
}

export function namedComponentsHtml() {
  return `<p class="named-tools">${escapeHtml(NAMED_COMPONENTS_LINE)}</p>`;
}

export function brandRow() {
  return `  <header class="brandrow">
    <img class="brandmark" src="${escapeHtml(BRAND_MARK_SRC)}" width="40" height="40" alt="${escapeHtml(BRAND_MARK_ALT)}" decoding="async">
    <p class="stamp">${escapeHtml(BRAND_MARK_STAMP)}</p>
  </header>`;
}

function hubListHtml() {
  const items = softwareHubCrawl()
    .map(
      (h) =>
        `    <li><a href="${escapeHtml(h.software_tab)}">${escapeHtml(h.name)} Software tab</a> · <a href="${escapeHtml(h.cite)}">cite.json</a> · <a href="${escapeHtml(h.llms)}">llms.txt</a> · <a href="${escapeHtml(h.sitemap)}">sitemap.xml</a></li>`,
    )
    .join("\n");
  return `<ul>\n${items}\n  </ul>`;
}

export function softwareJsonLd(origin, catalog, canonicalPath = "/v1/software") {
  const base = String(origin || "").replace(/\/$/, "");
  const pagePath = String(canonicalPath || "/v1/software").startsWith("/")
    ? String(canonicalPath || "/v1/software")
    : `/${canonicalPath}`;
  const person = personJsonLd();
  const entries = (catalog && catalog.software) || [];
  return {
    "@context": "https://schema.org",
    "@graph": [
      person,
      runtimeSoftwareJsonLd(origin),
      ...namedToolsJsonLd(),
      ecosystemJsonLd(origin),
      {
        "@type": "WebPage",
        "@id": `${base}${pagePath}#page`,
        name: SOFTWARE_PAGE_TITLE,
        url: `${base}${pagePath}`,
        description: SOFTWARE_PAGE_DESCRIPTION,
        isPartOf: { "@id": `${base}/#website` },
        author: { "@id": AUTHOR_ID },
        about: { "@id": RUNTIME_SOFTWARE_ID },
      },
      {
        "@type": "ItemList",
        "@id": `${base}/v1/software#list`,
        name: "Aziel Eliab software (Plain → Gate → Lock)",
        url: `${base}/v1/software`,
        numberOfItems: entries.length,
        itemListElement: entries.map((s, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: s.name,
          url: s.agent && s.agent.fraggate_describe ? s.agent.fraggate_describe : `${base}/v1/fraggate/describe?slug=${encodeURIComponent(s.slug)}`,
          item: {
            "@type": "SoftwareApplication",
            name: s.name,
            description: s.one_line,
            softwareVersion: s.version || undefined,
            url: s.worker_home || `${base}/v1/software`,
            downloadUrl: s.download_url || undefined,
            codeRepository: s.github || undefined,
            author: { "@id": AUTHOR_ID },
            license: "https://www.apache.org/licenses/LICENSE-2.0",
          },
        })),
      },
    ],
  };
}

export function describeJsonLd(origin, body) {
  const base = String(origin || "").replace(/\/$/, "");
  const person = personJsonLd();
  const slug = body && body.slug ? String(body.slug) : "";
  const name = (body && body.name) || slug || "FragGate";
  const url = slug ? `${base}/v1/fraggate/describe?slug=${encodeURIComponent(slug)}` : `${base}/v1/fraggate/describe`;
  const named = NAMED_RUNTIME_TOOLS.find((t) => t.slug === slug);
  const tool = named
    ? {
        ...namedToolJsonLd(named),
        description: (body && (body.description || body.note)) || named.name,
        url,
        codeRepository: body && body.cross_map && body.cross_map.github,
        license: "https://www.apache.org/licenses/LICENSE-2.0",
      }
    : {
        "@type": "SoftwareApplication",
        name,
        description: (body && (body.description || body.note)) || name,
        url,
        codeRepository: body && body.cross_map && body.cross_map.github,
        author: { "@id": AUTHOR_ID },
        license: "https://www.apache.org/licenses/LICENSE-2.0",
      };
  return {
    "@context": "https://schema.org",
    "@graph": [
      person,
      {
        "@type": "WebPage",
        "@id": `${url}#page`,
        name: `${name} — FragGate describe — ${PRODUCT_NAME}`,
        url,
        description: (body && (body.description || body.note)) || DESCRIBE_INDEX_DESCRIPTION,
        author: { "@id": AUTHOR_ID },
      },
      tool,
    ],
  };
}

function documentShell(origin, title, description, canonicalPath, jsonLd, css, inner, launchProduct) {
  const ld = JSON.stringify(jsonLd);
  return `<!doctype html>
<html lang="en">
<head>
${headMeta(origin, title, description, canonicalPath)}
<script type="application/ld+json">${ld}</script>
<style>${css}</style>
</head>
<body>
${brandRow()}
${inner}
${workerLaunchHtml(origin, launchProduct)}
${ecosystemBlockHtml()}
${donateFooter()}
</body>
</html>`;
}

/** Homepage definition block — crawlers see this before version history. No CSS changes. */
export function homepageLeadHtml(calling = null) {
  const product = calling && calling.rotated ? calling.calling_name : PRODUCT_NAME;
  const slug = calling && calling.rotated ? calling.calling_slug : "aziel-runtime";
  const abstract = rewriteLiveCallingDisplay(RUNTIME_ABSTRACT, calling);
  return `  <h1>${escapeHtml(product)}</h1>
  <p class="lead">${escapeHtml(abstract)}</p>
  <p><strong>FragGate</strong> is THE single public executable door (list → describe → call). Softwares are Plain → Gate → Lock catalog products with true in-process engines where live. Hubs (azieleliab.com, azielcorpuslibrary.net, godlock.uk) refresh Softwares tabs from <code>GET /v1/software</code>. ${escapeHtml(HUMAN_DUAL_SURFACE)}</p>
  <p>NodeMesh / QNM read-only suite-presence is ON by default. <code>GET /v1/mesh</code> never enables radios beyond that. Full node process is local <code>qnm-node/</code>. MASTER-33: domains are isolation labels. FragGate is the single door. Lamb Lens is the ethics hop after FragGate.</p>
  <p>Author / public identity: <strong>${escapeHtml(AUTHOR_NAME)}</strong> (also known as ${escapeHtml(AUTHOR_ALTERNATE_NAME)} — alternateName only). Product: ${escapeHtml(product)} (<code>${escapeHtml(slug)}</code>). Also published as ${escapeHtml(PRODUCT_ALTERNATE_NAME)} (alternateName). Person <code>@id</code> ${AUTHOR_ID}.</p>`;
}

export function aboutJsonLd(origin, calling = null) {
  const base = String(origin || "").replace(/\/$/, "");
  const person = personJsonLd();
  const title = rewriteLiveCallingDisplay(ABOUT_PAGE_TITLE, calling);
  return {
    "@context": "https://schema.org",
    "@graph": [
      person,
      {
        "@type": "AboutPage",
        "@id": `${base}/about#page`,
        name: title,
        url: `${base}/about`,
        description: rewriteLiveCallingDisplay(RUNTIME_ABSTRACT, calling),
        isPartOf: { "@id": `${base}/#website` },
        author: { "@id": AUTHOR_ID },
        about: { "@id": RUNTIME_SOFTWARE_ID },
      },
      runtimeSoftwareJsonLd(origin, calling && calling.rotated
        ? { name: calling.calling_name, description: rewriteLiveCallingDisplay(RUNTIME_ABSTRACT, calling) }
        : undefined),
      ...namedToolsJsonLd(),
      ecosystemJsonLd(origin),
    ],
  };
}

export function aboutPageHtml(origin, css, calling = null) {
  const base = String(origin || "").replace(/\/$/, "");
  const about = runtimeAboutField(origin);
  const product = calling && calling.rotated ? calling.calling_name : PRODUCT_NAME;
  const inner = `  <p class="human-cta"><a class="cta" href="${base}/workspace#workspace">Use Softwares</a> <a class="cta" href="${base}/workspace#workspace">Open workspace</a></p>
  <p class="hint">${escapeHtml(HUMAN_USE_SENTENCE)}</p>
  <p><a href="${base}/">← ${escapeHtml(product)}</a> · <a href="${base}/workspace">Use in browser</a> · <a href="${base}/v1/software">Softwares</a></p>
  <h1>About ${escapeHtml(product)}</h1>
  <p class="lead">${escapeHtml(rewriteLiveCallingDisplay(RUNTIME_ABSTRACT, calling))}</p>
${distributionDoorsHtml(base)}
${namedComponentsHtml()}
  <h2>What</h2>
  <p>${escapeHtml(rewriteLiveCallingDisplay(RUNTIME_ONE_LINE, calling))}</p>
  <h2>For whom</h2>
  <p>${escapeHtml(about.for_whom)}</p>
  <h2>How agents call it</h2>
  <p>${escapeHtml(about.how_agents)}</p>
  <h2>How hubs use it</h2>
  <p>${escapeHtml(about.how_hubs)}</p>
  <h2>Architecture (secondary)</h2>
  <ul>
    <li>${escapeHtml(about.architecture.fraggate)}</li>
    <li>${escapeHtml(about.architecture.softwares)}</li>
    <li>${escapeHtml(about.architecture.dual_surface)}</li>
    <li>${escapeHtml(about.architecture.semantic_bridge)}</li>
    <li>${escapeHtml(about.architecture.nodemesh)}</li>
    <li>${escapeHtml(about.architecture.master33)}</li>
  </ul>
  <p class="secondary">Author: <strong>${escapeHtml(AUTHOR_NAME)}</strong> (also known as ${escapeHtml(AUTHOR_ALTERNATE_NAME)}). Person <code>@id</code> ${AUTHOR_ID}. Machine record: <a href="${base}/cite.json">/cite.json</a> · <a href="${base}/llms.txt">/llms.txt</a>. GET /v1/mesh never enables.</p>
  <h2>Softwares hubs</h2>
  ${hubListHtml()}`;
  return documentShell(
    origin,
    rewriteLiveCallingDisplay(ABOUT_PAGE_TITLE, calling),
    rewriteLiveCallingDisplay(ABOUT_PAGE_DESCRIPTION, calling),
    "/about",
    aboutJsonLd(origin, calling),
    css,
    inner,
  );
}

export function softwareCatalogHtml(origin, catalog, css, calling = null, canonicalPath = "/v1/software") {
  const base = String(origin || "").replace(/\/$/, "");
  const pagePath = String(canonicalPath || "/v1/software").startsWith("/")
    ? String(canonicalPath || "/v1/software")
    : `/${canonicalPath}`;
  const entries = (catalog && catalog.software) || [];
  const rows = entries
    .map((s) => {
      const describe = `${base}/v1/fraggate/describe?slug=${encodeURIComponent(s.slug)}`;
      const card = s.worker_only
        ? s.worker_home || s.github || `${base}/v1/software`
        : s.status === "stub"
          ? describe
          : `${base}/p/${s.slug}`;
      const home = s.worker_home
        ? ` · <a href="${escapeHtml(s.worker_home)}">Worker</a>`
        : "";
      const gh = s.github ? ` · <a href="${escapeHtml(s.github)}">GitHub</a>` : "";
      const useHref = s.worker_only ? s.web_app || s.worker_home || card : useInBrowserHref(base, s.slug);
      const use =
        s.status === "local_only"
          ? ` · <a href="${escapeHtml(base)}/workspace#desk-${escapeHtml(s.slug)}">Open local desk</a>`
          : s.status === "stub"
            ? ` · <span class="slug">stub — describe only, no live door</span>`
            : s.worker_only || s.public_door === false
              ? ` · <a href="${escapeHtml(useHref)}">Open Worker app</a>`
              : ` · <a href="${escapeHtml(useHref)}">Use in browser</a>`;
      const download = s.download_url
        ? ` · <a class="secondary" href="${escapeHtml(s.download_url)}">${s.worker_only ? "optional zip" : "Download desktop"}</a>`
        : "";
      const meter =
        s.front_door_meter === false ? ` · <span class="slug">no front-door meter</span>` : "";
      const hay = `${s.name} ${s.slug} ${s.bucket} ${s.status} ${s.door_label || ""} ${s.one_line || ""}`.toLowerCase();
      const describeLink = s.worker_only ? "" : ` · <a href="${escapeHtml(describe)}">describe</a>`;
      const badge = s.door_label || s.status;
      return `    <li data-software-row data-slug="${escapeHtml(s.slug)}" data-bucket="${escapeHtml(s.bucket || "")}" data-public-door="${s.public_door === true ? "true" : "false"}" data-search="${escapeHtml(hay)}"><a href="${escapeHtml(card)}">${escapeHtml(s.name)}</a> <span class="slug">${escapeHtml(s.bucket)} · ${escapeHtml(badge)}</span> — ${escapeHtml(s.one_line || "")}${launchHashtagChipsHtml({ slug: s.slug, name: s.name, oneLine: s.one_line })}${use}${download}${meter} · <a href="${escapeHtml(base)}/mcp">Connect AI</a>${describeLink}${home}${gh}</li>`;
    })
    .join("\n");
  const product = calling && calling.rotated ? calling.calling_name : PRODUCT_NAME;
  const prettyHint =
    pagePath === "/software"
      ? `  <p class="hint">This page is /software. Programs still use JSON at <a href="${base}/v1/software">/v1/software</a>.</p>\n`
      : "";
  const inner = `  <p class="human-cta"><a class="cta" href="${base}/workspace#workspace">Use Softwares</a> <a class="cta" href="${base}/workspace#workspace">Open workspace</a></p>
  <p><a href="${base}/">← ${escapeHtml(product)}</a> · <a href="${base}/workspace">Use in browser</a> · <a href="${base}/aziel">Aziel</a></p>
  <h1>Softwares</h1>
${prettyHint}  <p>Pick a Software and open it in the browser. A stub is not a live door. Programs still receive JSON from /v1/software.</p>
  <p class="hint" id="software-count-definitions">${escapeHtml((catalog && catalog.count_definitions && catalog.count_definitions.summary) || "")}</p>
  ${aboutAzielStripHtml({ id: "about-aziel-strip-software" })}
  <p class="lead">${escapeHtml(SOFTWARE_PAGE_DESCRIPTION)}</p>
  ${catalog && catalog.git_sha_tracks_deployed_tip === true
    ? `<p class="hint" id="deploy-tip">Deployed tip.</p>`
    : `<p class="hint" id="deploy-lag">${escapeHtml((catalog && catalog.deploy_lag) || "deploy lag")}. ${escapeHtml((catalog && catalog.deploy_lag_note) || "This catalog does not claim the Worker is on git HEAD.")}</p>`}
  <p class="hint">${escapeHtml(HUMAN_DUAL_SURFACE)}</p>
  ${suiteDownloadHtml(base, { id: "suite-download-software" })}
${distributionDoorsHtml(base)}
${ecosystemBlockHtml()}
${namedComponentsHtml()}
  <p class="secondary">Author: <strong>${escapeHtml(AUTHOR_NAME)}</strong> (also known as ${escapeHtml(AUTHOR_ALTERNATE_NAME)}). Machine JSON: <a href="${base}/v1/software">GET /v1/software</a> (default). FragGate mirror: <a href="${base}/v1/fraggate/software">/v1/fraggate/software</a>. Cite: <a href="${base}/cite.json">/cite.json</a> · <a href="${base}/llms.txt">/llms.txt</a>. ${escapeHtml(LIBRARY_NAME)}: <a href="${LIBRARY_ORIGIN}/">${LIBRARY_ORIGIN}/</a>. GET /v1/mesh never enables.</p>
  <h2>Softwares hubs</h2>
  ${hubListHtml()}
  <p>AZCoherence (AZC-0.1): <a href="${base}/v1/fraggate/describe?slug=azcoherence">describe</a> · <a href="${AZCOHERENCE_GITHUB}">GitHub</a> · <a href="${AZCOHERENCE_WORKER}/">Worker</a>. Second-pass triad coherence. Peer AZ-CLCE. Neighbor of AKM-TRIAD fabric.</p>
  <p>Whitestone 1.6.0 Case Mode: <a href="https://whitestone.vibelock.workers.dev/">live web app</a> · <a href="https://whitestone-download-tracker.vibelock.workers.dev/download">counted zip</a> · <a href="https://whitestone.vibelock.workers.dev/v1/software">product catalog</a> · <a href="https://github.com/AzielEliab/Whitestone">GitHub</a>. Historical as-of + suppression axes + TrajectoryLock-lite + export; confidence ≤75%. Ephemeral pro se advisor. Session-only. FragGate status none.</p>
  <div class="field">
    <label for="software-filter">Search Softwares (name, slug, or task)</label>
    <input id="software-filter" type="search" placeholder="foldlock, receipt, browser…" autocomplete="off">
  </div>
  <div class="field">
    <label for="software-lane">Lane</label>
    <select id="software-lane">
      <option value="all" selected>All</option>
      <option value="plain">Plain</option>
      <option value="gate">Gate</option>
      <option value="lock">Lock</option>
    </select>
  </div>
  <h2>Catalog</h2>
  <ol>
${rows}
  </ol>
  <h2>Cite only</h2>
  <ul>
${(sisterProductCiteField().products || [])
  .map(
    (p) =>
      `    <li data-cite-only data-slug="${escapeHtml(p.slug)}"><strong>${escapeHtml(p.name)}</strong> <span class="slug">cite only · live_backends ${p.live_backends === true ? "true" : "false"} · not a Softwares card · no FragGate door</span> — ${escapeHtml(p.one_line || "")}</li>`,
  )
  .join("\n")}
  </ul>
  <script>
(function () {
  var input = document.getElementById("software-filter");
  var lane = document.getElementById("software-lane");
  var items = document.querySelectorAll("[data-software-row]");
  function apply() {
    var q = String(input && input.value || "").toLowerCase().trim();
    var want = String(lane && lane.value || "all");
    items.forEach(function (li) {
      var hay = String(li.getAttribute("data-search") || "");
      var bucket = String(li.getAttribute("data-bucket") || "");
      var okQ = !q || hay.indexOf(q) !== -1;
      var okL = want === "all" || bucket === want;
      li.hidden = !(okQ && okL);
    });
  }
  if (input) input.addEventListener("input", apply);
  if (lane) lane.addEventListener("change", apply);
})();
  </script>
  <h2>Mesh-resident website designs</h2>
  <p class="secondary"><strong>azcorpus</strong> + <strong>azlibrary</strong> are website designs on the library hub, downloadable to nodes. Named on <code>GET /v1/software</code> <code>website_designs</code> and <code>runtime_skill</code>. Not extra Softwares. Not FragGate slugs. Download is open for all AI clients. <strong>azlibrary upload</strong> is API token only — never embed the secret.</p>`;
  return documentShell(
    origin,
    rewriteLiveCallingDisplay(SOFTWARE_PAGE_TITLE, calling),
    SOFTWARE_PAGE_DESCRIPTION,
    pagePath,
    softwareJsonLd(origin, catalog, pagePath),
    css,
    inner,
  );
}

export function describeIndexHtml(origin, entries, css) {
  const base = String(origin || "").replace(/\/$/, "");
  const items = (entries || [])
    .map((e) => {
      const href = `${base}/v1/fraggate/describe?slug=${encodeURIComponent(e.slug)}`;
      return `    <li data-slug="${escapeHtml(e.slug)}"><a href="${escapeHtml(href)}">${escapeHtml(e.name || e.slug)}</a> <span class="slug">${escapeHtml(e.slug)}</span></li>`;
    })
    .join("\n");
  const inner = `  <p><a href="${base}/">← ${escapeHtml(PRODUCT_NAME)}</a> · <a href="${base}/v1/software">Softwares</a></p>
  <h1>FragGate describe</h1>
  <p class="lead">${escapeHtml(DESCRIBE_INDEX_DESCRIPTION)}</p>
  <p>Author: <strong>${escapeHtml(AUTHOR_NAME)}</strong>. Kernel: <a href="${AUTHOR_GITHUB}/fraggate">fraggate</a>. Pipeline: fraggate_list → fraggate_describe → fraggate_call. JSON: <code>GET /v1/fraggate/describe?slug=</code>.</p>
  <h2>Softwares hubs</h2>
  ${hubListHtml()}
  <h2>Names</h2>
  <ul>
${items}
  </ul>`;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      personJsonLd(),
      runtimeSoftwareJsonLd(origin),
      ...namedToolsJsonLd(),
      ecosystemJsonLd(origin),
      {
        "@type": "WebPage",
        "@id": `${base}/v1/fraggate/describe#page`,
        name: DESCRIBE_INDEX_TITLE,
        url: `${base}/v1/fraggate/describe`,
        description: DESCRIBE_INDEX_DESCRIPTION,
        author: { "@id": AUTHOR_ID },
      },
    ],
  };
  return documentShell(origin, DESCRIBE_INDEX_TITLE, DESCRIBE_INDEX_DESCRIPTION, "/v1/fraggate/describe", ld, css, inner);
}

export function describeDocsHtml(origin, body, css) {
  const base = String(origin || "").replace(/\/$/, "");
  const slug = body && body.slug ? String(body.slug) : "";
  const name = (body && body.name) || slug || "FragGate";
  const title = `${name} — FragGate describe — ${PRODUCT_NAME}`;
  const description = `${name}: ${(body && (body.description || body.note)) || "FragGate describe."} Author Aziel Eliab. Apache-2.0.`;
  const canonical = `/v1/fraggate/describe?slug=${encodeURIComponent(slug)}`;
  const localOnly = body.local_only === true || body.status === "local_only";
  const stub = body.stub === true || body.status === "stub";
  const productDoor = localOnly || stub ? "none" : "fraggate";
  const ops = Array.isArray(body.ops) && body.ops.length ? body.ops.map((o) => `<code>${escapeHtml(o)}</code>`).join(" ") : "<em>none</em>";
  const stubs =
    Array.isArray(body.stub_ops) && body.stub_ops.length
      ? body.stub_ops.map((o) => `<code>${escapeHtml(o)}</code>`).join(" ")
      : "<em>none listed</em>";
  const callLine = localOnly
    ? `Call refuses <code>FG-LOCAL-ONLY</code>. Public door ops are empty. FragGate stays the registry and does not execute this Software.`
    : stub
      ? `Call refuses <code>FG-STUB</code>. This name is not a live public door.`
      : `Call: <code>POST ${base}/v1/fraggate/call { slug: "${escapeHtml(slug)}", op }</code>.`;
  const peers = Array.isArray(body.peers)
    ? body.peers
        .map((p) => `<li>${escapeHtml(p.name || p.slug)} (${escapeHtml(p.role || p.kind || "peer")})</li>`)
        .join("")
    : "";
  const worker = body.worker_url
    ? `<p>Worker: <a href="${escapeHtml(body.worker_url)}">${escapeHtml(body.worker_url)}</a></p>`
    : "";
  const gh =
    body.cross_map && body.cross_map.github
      ? `<p>GitHub: <a href="${escapeHtml(body.cross_map.github)}">${escapeHtml(body.cross_map.github)}</a></p>`
      : "";
  const inner = `  <p><a href="${base}/">← ${escapeHtml(PRODUCT_NAME)}</a> · <a href="${base}/v1/software">Softwares</a> · <a href="${base}/v1/fraggate/describe">describe index</a></p>
  <h1>${escapeHtml(name)}</h1>
  <p>${
    localOnly
      ? `${escapeHtml(name)} stays on this computer. The public door does not run it. Code: FG-LOCAL-ONLY.`
      : stub
        ? `${escapeHtml(name)} is not a live public door. A call refuses. Code: FG-STUB.`
        : `${escapeHtml(name)} runs through the same FragGate door as the machine call.`
  }</p>
  <p class="slug">${escapeHtml(slug)} · ${escapeHtml(body.status || "")} · product door=${escapeHtml(productDoor)} · registry is FragGate</p>
  <p class="lead">${escapeHtml(body.description || body.note || "")}</p>
  <p>Author: <strong>${escapeHtml(AUTHOR_NAME)}</strong> (also known as ${escapeHtml(AUTHOR_ALTERNATE_NAME)}). JSON: <a href="${base}${canonical}">${canonical}</a>. Catalog card: ${
    body.stub || localOnly
      ? localOnly
        ? `<a href="${base}/workspace#desk-${escapeHtml(slug)}">local desk — no public door</a>`
        : `<a href="${base}${canonical}">stub — describe only</a>`
      : `<a href="${base}/p/${escapeHtml(slug)}">/p/${escapeHtml(slug)}</a>`
  }. ${callLine} GET /v1/mesh never enables.</p>
  ${worker}
  ${gh}
  <h2>LIVE_OPS</h2>
  <p>${ops}</p>
  <h2>Stub ops (refuse)</h2>
  <p>${stubs}</p>
  ${
    Array.isArray(body.stub_ops) && body.stub_ops.length
      ? `<p class="hint">Those stub names refuse FG-STUB. They are not a live public door.</p>`
      : ""
  }
  ${peers ? `<h2>Peers</h2><ul>${peers}</ul>` : ""}
  <h2>Softwares hubs</h2>
  ${hubListHtml()}
  <p>Pipeline: <code>${escapeHtml(body.pipeline_strip || "")}</code></p>`;
  return documentShell(
    origin,
    title,
    description,
    canonical,
    describeJsonLd(origin, body),
    css,
    inner,
    {
      slug,
      name,
      oneLine: body.description || body.note || name,
      banner: body.note || body.description || "",
      ops: Array.isArray(body.ops) ? body.ops.map((op) => ({ op, summary: `${name} ${op}` })) : [],
    },
  );
}

export function describeUnknownHtml(origin, body, css) {
  const title = `Unknown FragGate name — ${PRODUCT_NAME}`;
  const description = "Unknown FragGate name. Not in the registry. Identity Aziel Eliab only. Do not invent tools.";
  const inner = `  <p><a href="${origin}/v1/fraggate/describe">← FragGate describe</a></p>
  <h1>Unknown name</h1>
  <p class="lead">${escapeHtml((body && body.message) || "Not in the FragGate registry.")}</p>
  <p>Author: ${escapeHtml(AUTHOR_NAME)}. GET /v1/fraggate/list for live names. GET /v1/mesh never enables.</p>`;
  return documentShell(origin, title, description, "/v1/fraggate/describe", describeJsonLd(origin, body || {}), css, inner);
}
