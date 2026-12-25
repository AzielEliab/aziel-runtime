/**
 * Wave 1 knowledge-access surfaces.
 * Citation, preview-card, llms-full, and TDM reservation.
 * Machine metadata only. No page chrome. Published surfaces are copied, not rewritten.
 * Author: Aziel Eliab. Person @id https://www.azieleliab.com/#aziel.
 * No DOI is invented. Cap-7 is not ICANN. Paid satellite stays HELD.
 * Receipts are hash-linked and sealed. This file does not sign them.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { RUNTIME_VERSION } from "./runtime-api.js";
import {
  AUTHOR_ID,
  AUTHOR_NAME,
  PRODUCT_NAME,
  RUNTIME_GITHUB,
  RUNTIME_ONE_LINE,
} from "./seo.js";
import {
  RELEASE_PUBLISHED_AT,
  SITE_ATOM_PATH,
  SITE_FEED_JSON_PATH,
  SITE_RSS_ORIGIN,
} from "./site-rss.js";

export const CITATION_CFF_PATH = "/CITATION.cff";
export const LLMS_FULL_PATH = "/llms-full.txt";
export const TDMREP_PATH = "/.well-known/tdmrep.json";
export const TDMREP_CONTENT_TYPE = "application/tdmrep+json";
export const TDMREP_BODY = '[{"location":"/","tdm-reservation":0}]';

/** Recorded GitHub release day for v2.0.0-rc1. Not the request clock. */
export const CITATION_DATE = RELEASE_PUBLISHED_AT.slice(0, 10);
export const CITATION_RIGHTS = "https://www.apache.org/licenses/LICENSE-2.0";

export const OG_IMAGE_PATH = "/og.png";
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_ALT = "Aziel Runtime. Aziel Eliab.";
export const OG_IMAGE_FILE = "public/og.png";

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Highwire + Dublin Core. Invisible meta only. citation_author stays on the existing tag. */
export function citationMetaTags(title, canonical) {
  const t = escapeHtml(title);
  const c = escapeHtml(canonical);
  return `<meta name="citation_title" content="${t}">
<meta name="citation_public_url" content="${c}">
<meta name="citation_date" content="${escapeHtml(CITATION_DATE)}">
<meta name="DC.title" content="${t}">
<meta name="DC.creator" content="${escapeHtml(AUTHOR_NAME)}">
<meta name="DC.identifier" content="${c}">
<meta name="DC.rights" content="${escapeHtml(CITATION_RIGHTS)}">`;
}

/** Atom, JSON Feed, llms-full, and CITATION.cff. Appended after the RSS alternate link. */
export function feedAlternateLinks(base) {
  const b = String(base || "").replace(/\/$/, "");
  return `<link rel="alternate" type="application/atom+xml" href="${escapeHtml(b + SITE_ATOM_PATH)}" title="Aziel Runtime">
<link rel="alternate" type="application/feed+json" href="${escapeHtml(b + SITE_FEED_JSON_PATH)}" title="Aziel Runtime">
<link rel="alternate" type="text/plain" href="${escapeHtml(b + LLMS_FULL_PATH)}" title="llms-full.txt">
<link rel="alternate" type="text/yaml" href="${escapeHtml(b + CITATION_CFF_PATH)}" title="CITATION.cff">`;
}

/**
 * Citation File Format 1.2.0.
 * Author name and website are the public identity. The abstract is the published one-line.
 */
export function citationCff() {
  const abstract = String(RUNTIME_ONE_LINE).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `cff-version: 1.2.0
message: If you use this software, please cite it using the metadata from this file.
title: ${PRODUCT_NAME}
type: software
authors:
  - name: ${AUTHOR_NAME}
    website: "${AUTHOR_ID}"
version: ${RUNTIME_VERSION}
date-released: ${CITATION_DATE}
url: ${SITE_RSS_ORIGIN}/
repository-code: ${RUNTIME_GITHUB}
license: Apache-2.0
abstract: "${abstract}"
`;
}

/**
 * One file for assistants and archivers.
 * The three sections are the published /llms.txt, /v1/skill, and /v1/runtime.json bodies.
 */
export function llmsFullTxt({ llms, skill, manifest }) {
  const manifestText = typeof manifest === "string" ? manifest.trimEnd() : JSON.stringify(manifest, null, 2);
  return [
    "# llms-full.txt",
    `# ${PRODUCT_NAME}`,
    `# Author: ${AUTHOR_NAME}`,
    `# Person: ${AUTHOR_ID}`,
    "# License: Apache-2.0",
    "# Copies of the published surfaces, in order: /llms.txt, /v1/skill, /v1/runtime.json.",
    "",
    "## /llms.txt",
    "",
    String(llms || "").trimEnd(),
    "",
    "## /v1/skill",
    "",
    String(skill || "").trimEnd(),
    "",
    "## /v1/runtime.json",
    "",
    manifestText,
    "",
  ].join("\n");
}

let ogBytes = null;

/** Bytes of public/og.png. Production prefers the assets binding. This read is the hermetic copy. */
export function ogCardBytes() {
  if (ogBytes) return ogBytes;
  const file = join(dirname(fileURLToPath(import.meta.url)), "..", OG_IMAGE_FILE);
  ogBytes = readFileSync(file);
  return ogBytes;
}
