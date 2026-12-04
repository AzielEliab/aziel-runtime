/**
 * Key folding for secret and username names.
 *
 * Same fold #395 uses for untrusted tool results (NFKC, format characters,
 * confusable letters), kept here until that branch lands and the two can be one.
 * Separators and camelCase suffixes are matched after the fold.
 * Not LIVE. Cap-7 is not ICANN. Paid satellite stays HELD.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */

/** Lowercase homoglyphs that still look like Latin after NFKC. */
export const CONFUSABLE = Object.freeze({
  "\u0430": "a", "\u0435": "e", "\u0456": "i", "\u0457": "i", "\u0455": "s",
  "\u0442": "t", "\u043e": "o", "\u0440": "p", "\u0441": "c", "\u0443": "y",
  "\u04cf": "l", "\u0131": "i", "\u026a": "i", "\u029f": "l", "\u2113": "l",
  "\u03b1": "a", "\u03b5": "e", "\u03b9": "i", "\u03af": "i", "\u03bf": "o",
  "\u03c1": "p", "\u03c4": "t", "\u043d": "h", "\u04bb": "h",
});

const EXACT = new Set([
  "username",
  "submittinguser",
  "offlineusername",
  "issuerkey",
  "runtimetoken",
  "operatortoken",
  "azielruntimetoken",
  "password",
  "passwd",
  "passphrase",
  "passcode",
  "pwd",
  "pw",
  "secret",
  "secretkey",
  "seed",
  "privatekey",
  "authorization",
  "signature",
  "sig",
  "signingkey",
  "pkcs8",
  "apikey",
  "cookie",
  "setcookie",
  "jwt",
  "email",
  "emailaddress",
  "hmac",
  "mnemonic",
  "accesstoken",
  "refreshtoken",
  "idtoken",
  "token",
  "bearer",
  "credential",
  "credentials",
  "ssn",
  "creditcard",
  "cardnumber",
  "cvv",
  "phone",
  "dob",
  "dateofbirth",
]);

const SUFFIX = [
  "password",
  "passwd",
  "passphrase",
  "secretkey",
  "secret",
  "apikey",
  "privatekey",
  "token",
  "emailaddress",
  "email",
  "hmac",
  "mnemonic",
  "seed",
  "cookie",
  "jwt",
  "bearer",
  "credential",
  "credentials",
];

const TOKEN_TEXT = Object.freeze([
  /Bearer\s+[A-Za-z0-9\-._~+/]{8,}/,
  /\bsk-[A-Za-z0-9]{8,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/,
]);

function folded(key) {
  const raw = String(key == null ? "" : key)
    .normalize("NFKC")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/\p{Cf}/gu, "")
    .replace(/[\u{E0000}-\u{E007F}]/gu, "")
    .replace(/\s/gu, "")
    .toLowerCase();
  let out = "";
  for (const ch of raw) out += CONFUSABLE[ch] || ch;
  return out;
}

/** Fold a key to comparable letters. Separators are removed. */
export function normalizeTaintKey(key) {
  return folded(key).replace(/[._-]+/gu, "");
}

/** True for a secret or username name, including camelCase and snake suffixes. Hash names stay. */
export function isTaintedKey(key) {
  const snake = folded(key).replace(/-/g, "_").replace(/\.+/g, "_");
  if (/(_hash|_sha256|_digest|_present|_len|_bytes|_count|_mode)$/.test(snake)) return false;
  const name = snake.replace(/_+/g, "");
  if (!name) return false;
  if (EXACT.has(name)) return true;
  return SUFFIX.some((suffix) => name.endsWith(suffix));
}

/** True when text still carries a secret-shaped token. */
export function hasTokenText(text) {
  const s = String(text || "");
  return TOKEN_TEXT.some((re) => re.test(s));
}
