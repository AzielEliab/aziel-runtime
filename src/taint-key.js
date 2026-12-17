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
  "\u03b1": "a", "\u03b2": "b", "\u03b5": "e", "\u03b9": "i", "\u03af": "i", "\u03bf": "o",
  "\u03c1": "p", "\u03c4": "t", "\u0432": "b", "\u043d": "h", "\u04bb": "h",
  "\u0299": "b", "\u0280": "r", "\u1d04": "c", "\u1d07": "e",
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
  "apikeys",
  "privatekey",
  "privatekeys",
  "passphrase",
  "passphrases",
  "seed",
  "seeds",
  "cookie",
  "setcookie",
  "jwt",
  "jwts",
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

const SEGMENT = new Set([
  "username",
  "usernames",
  "login",
  "logins",
  "handle",
  "handles",
  "phone",
  "phones",
  "email",
  "emails",
  "pem",
  "authorization",
  "hmac",
  "mnemonic",
  "passwd",
  "password",
  "passphrase",
  "passcode",
  "pwd",
  "secret",
  "token",
  "tokens",
  "jwt",
  "jwts",
  "apikeys",
  "privatekeys",
  "passphrases",
  "seeds",
  "cookie",
  "seed",
  "bearer",
  "credential",
  "credentials",
  "ssn",
  "cvv",
  "address",
  "addresses",
  "addr",
  "passwords",
  "secrets",
  "cookies",
  "csrf",
  "otp",
  "pin",
  "tel",
  "mobile",
]);

const DIGIT_STEMS = new Set([
  "username",
  "usernames",
  "login",
  "logins",
  "handle",
  "handles",
  "phone",
  "phones",
  "email",
  "emails",
  "password",
  "passwd",
  "passphrase",
  "passcode",
  "pwd",
  "token",
  "tokens",
  "jwt",
  "jwts",
  "apikeys",
  "privatekeys",
  "passphrases",
  "seeds",
  "secret",
  "jwt",
  "pem",
  "hmac",
  "mnemonic",
  "seed",
  "cookie",
  "bearer",
  "credential",
  "credentials",
  "authorization",
  "address",
  "addresses",
  "addr",
  "passwords",
  "secrets",
  "cookies",
  "csrf",
  "otp",
  "pin",
  "tel",
  "mobile",
  "cvv",
  "ssn",
]);

const COMPOUND = new Set([
  "cellphone",
  "homephone",
  "privkey",
  "seedphrase",
  "recoveryphrase",
  "ipaddresses",
  "mobilenumber",
  "mobilephone",
  "telnumber",
  "csrftoken",
  "otpcode",
  "pincode",
]);

const SUFFIX = [
  "username",
  "usernames",
  "login",
  "logins",
  "handle",
  "handles",
  "phonenumber",
  "emailaddress",
  "emailaddr",
  "privatekeypem",
  "privatekey",
  "apikeyid",
  "apikey",
  "authorizationheader",
  "authorization",
  "password",
  "passwd",
  "passphrase",
  "secretkey",
  "secret",
  "token",
  "tokens",
  "email",
  "emails",
  "phones",
  "jwts",
  "apikeys",
  "privatekeys",
  "passphrases",
  "seeds",
  "hmac",
  "mnemonic",
  "seed",
  "cookie",
  "jwt",
  "bearer",
  "credential",
  "credentials",
  "pem",
  "address",
  "addr",
  "addresses",
  "passwords",
  "secrets",
  "cookies",
  "csrf",
  "cellphone",
  "homephone",
  "privkey",
  "seedphrase",
  "recoveryphrase",
];

const TOKEN_TEXT = Object.freeze([
  /\bsk-[a-z0-9]{8,}\b/,
  /\bsk-proj-[a-z0-9_-]{8,}/,
  /\bsk-ant-[a-z0-9_-]{8,}/,
  /\beyj[a-z0-9_-]{8,}\.[a-z0-9_-]{8,}\.[a-z0-9_-]{8,}/,
  /\bghp_[a-z0-9]{8,}\b/,
  /\bghs_[a-z0-9]{8,}\b/,
  /\bghu_[a-z0-9]{8,}\b/,
  /\bghr_[a-z0-9]{8,}\b/,
  /\bgithub_pat_[a-z0-9_]{8,}/,
  /\bgho_[a-z0-9_]{8,}/,
  /\bglpat-[a-z0-9_-]{8,}/,
  /\bsk_live_[a-z0-9]{1,}/,
  /\bsk_test_[a-z0-9]{1,}/,
  /\brk_live_[a-z0-9]{1,}/,
  /\bnpm_[a-z0-9]{8,}\b/,
  /\bhf_[a-z0-9]{8,}\b/,
  /\bshpat_[a-z0-9]{8,}\b/,
  /\baiza[a-z0-9_-]{10,}\b/,
  /\basia[a-z0-9]{16}\b/,
  /\bsg\.[a-z0-9_-]{10,}\.[a-z0-9_-]{10,}/,
  /\bxoxe-[a-z0-9-]{10,}/,
  /\bxapp-[a-z0-9-]{10,}/,
  /-{4,5}begin (?!public key\b)[a-z0-9 ]+-{4,5}/,
  /\bakia[0-9a-z]{16}\b/,
  /\bxox[baprs]-[a-z0-9-]{10,}/,
]);

/** Known ordinary words. A letters-only token is prose only when it is one of these. */
const ORDINARY_WORDS = new Set([
  "a", "about", "accepted", "after", "again", "alice", "all", "already", "also", "always",
  "an", "and", "another", "any", "are", "as", "at", "auth", "be", "because",
  "been", "before", "being", "bond", "but", "by", "can", "change", "changed", "expired", "for",
  "friday", "from", "further", "has", "have", "header", "here", "holder", "if", "in", "into", "is", "ish", "it",
  "its", "just", "keep", "kept", "lab", "later", "like", "local", "made",
  "make", "many", "may", "missing", "more", "most", "must", "need", "needed", "needs", "next",
  "no", "not", "note", "now", "of", "on", "once", "only", "or", "ordinary",
  "other", "our", "out", "over", "password", "planned", "please", "public",
  "rather", "ready", "really", "redeem", "rotate", "rotated", "rotation", "same", "setup", "shares", "should", "so",
  "some", "soon", "still", "such", "than", "that", "the", "their", "them",
  "then", "there", "these", "they", "this", "those", "through", "to", "today", "token", "tokens",
  "under", "until", "up", "used", "using", "wants", "was", "we", "were", "weekly", "what", "when",
  "where", "which", "while", "will", "with", "within", "without", "would",
  "yesterday", "you", "your",
]);

function looksLikeWord(token) {
  return ORDINARY_WORDS.has(token);
}

function unknownLetterToken(token) {
  return /^[a-z]+$/u.test(token) && !looksLikeWord(token);
}

function gluedScheme(text, index) {
  return index > 0 && /[a-z0-9_]/.test(text[index - 1]);
}

function isOpenSep(ch) {
  return /[\s=<>|`]/u.test(ch) || /\p{P}/u.test(ch) || /[\u2190-\u21FF]/u.test(ch);
}

function isCloser(ch) {
  return /["'`)>\]}]/u.test(ch);
}

/** Tokens after a scheme. The first separator may be punctuation, quotes, or brackets. */
function readTokens(text, start, tokenChar) {
  let i = start;
  while (i < text.length && isOpenSep(text[i])) i += 1;
  if (i === start) return [];
  const tokens = [];
  while (i < text.length && tokenChar(text[i])) {
    let j = i + 1;
    while (j < text.length && tokenChar(text[j])) j += 1;
    tokens.push(text.slice(i, j));
    i = j;
    while (i < text.length && isCloser(text[i])) i += 1;
    const before = i;
    while (i < text.length && isOpenSep(text[i])) i += 1;
    if (i === before) break;
  }
  return tokens;
}

function basicTokenChar(ch) {
  return /[a-z0-9+=]/u.test(ch);
}

function bearerTokenChar(ch) {
  return /[a-z0-9\-._~+]/u.test(ch);
}

/** Sentence punctuation and a trailing -ish are not part of the word. */
function canonToken(token) {
  let t = token;
  let prev;
  do {
    prev = t;
    t = t.replace(/\.+$/u, "").replace(/-ish$/u, "");
  } while (t !== prev);
  return t;
}

function hexLike(token) {
  return token.length >= 7 && /^[a-f0-9]+$/u.test(token) && /[a-f]/u.test(token);
}

function digitOrSymbol(token) {
  return /[^a-z]/u.test(token);
}

/** A later token. The length limit is 8: a non-word of that length is a credential. */
function bearerLater(token) {
  const t = canonToken(token);
  if (!t || looksLikeWord(t)) return false;
  if (hexLike(t)) return true;
  if (t.length < 8 && digitOrSymbol(t)) return true;
  return t.length >= 8;
}

/** A Basic credential is base64 or a letters-only token, not a known word after "basic". */
function basicCredential(text) {
  const re = /basic/g;
  let match;
  while ((match = re.exec(text))) {
    const after = match.index + "basic".length;
    if (after < text.length && /[a-z0-9_]/u.test(text[after])) continue;
    const tokens = readTokens(text, after, basicTokenChar);
    if (!tokens.length) continue;
    let token = canonToken(tokens[0]);
    if (!token) continue;
    if (gluedScheme(text, match.index)) {
      if (token.length >= 4) return true;
      continue;
    }
    for (token of tokens) {
      token = canonToken(token);
      if (!token) continue;
      if (looksLikeWord(token)) continue;
      if (unknownLetterToken(token) && token.length >= 8) return true;
      if (hexLike(token)) return true;
      if (token.length === 8 || token.length === 10 || token.length === 14) return true;
      if (token.length < 8 || token.length % 4 !== 0) continue;
      if (!/^(?:[a-z0-9+/]{4}|[a-z0-9+/]{3}=|[a-z0-9+/]{2}==)+$/.test(token)) continue;
      if (/[0-9+/=]/.test(token) || token.length >= 12) return true;
    }
  }
  return false;
}

/** A Bearer credential is a later opaque token, not only the first word after "bearer". */
function bearerCredential(text) {
  const re = /bearer/g;
  let match;
  while ((match = re.exec(text))) {
    const after = match.index + "bearer".length;
    if (after < text.length && /[a-z0-9_]/u.test(text[after])) continue;
    const tokens = readTokens(text, after, bearerTokenChar);
    if (!tokens.length) continue;
    const token = canonToken(tokens[0]);
    if (!token) continue;
    if (token.length < 8) {
      if (hexLike(token) || digitOrSymbol(token)) return true;
    } else if (gluedScheme(text, match.index) || !looksLikeWord(token)) return true;
    let run = unknownLetterToken(token) ? 1 : 0;
    for (let i = 1; i < tokens.length; i += 1) {
      const later = canonToken(tokens[i]);
      if (!later) continue;
      if (bearerLater(tokens[i])) return true;
      if (unknownLetterToken(later)) {
        run += 1;
        if (run >= 4) return true;
      } else run = 0;
    }
  }
  return false;
}

function foldConfusables(text) {
  let folded = "";
  for (const ch of text) folded += CONFUSABLE[ch] || ch;
  return folded;
}

/** Invisible separators after the scheme become spaces. Other format characters drop. */
function foldSchemeSeparators(text) {
  return text
    .replace(/%20/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/(bearer|basic)\p{Cf}+/gu, (m, scheme) => scheme + " ".repeat(m.length - scheme.length))
    .replace(/\p{Cf}/gu, "")
    .replace(/[\u{E0000}-\u{E007F}]/gu, "");
}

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

function segmentsOf(key) {
  const raw = String(key == null ? "" : key)
    .normalize("NFKC")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/\p{Cf}/gu, "")
    .replace(/[\u{E0000}-\u{E007F}]/gu, "");
  const splitCamel = raw
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2");
  let foldedText = "";
  for (const ch of splitCamel.toLowerCase()) foldedText += CONFUSABLE[ch] || ch;
  return foldedText.split(/[^a-z0-9]+/).filter(Boolean);
}

function withoutTrailingDigits(text) {
  return text.replace(/[0-9]+$/u, "");
}

/** True for a secret or identity name. Segments, adjacent pairs, and suffixes all count. Hash names stay. */
export function isTaintedKey(key) {
  const parts = segmentsOf(key);
  if (!parts.length) return false;
  const name = parts.join("");
  if (name === "tokensused" || name === "maxtokens") return false;
  if (parts.length > 1 && ["hash", "sha256", "digest", "present", "len", "bytes", "count", "mode"].includes(parts[parts.length - 1])) return false;
  for (const part of parts) {
    const stem = withoutTrailingDigits(part);
    if (stem !== part && DIGIT_STEMS.has(stem)) return true;
  }
  const stemmed = withoutTrailingDigits(name);
  if (stemmed !== name && DIGIT_STEMS.has(stemmed)) return true;
  if (parts.some((part) => SEGMENT.has(part))) return true;
  if (parts.some((part) => COMPOUND.has(part))) return true;
  if (COMPOUND.has(name)) return true;
  for (let i = 0; i < parts.length - 1; i++) {
    const pair = parts[i] + parts[i + 1];
    if (pair === "username" || pair === "phonenumber" || pair === "emailaddr" || pair === "emailaddress" || pair === "privatekey" || pair === "apikey" || pair === "secretkey" || pair === "recoveryphrase" || pair === "seedphrase" || pair === "ipaddresses" || pair === "mobilenumber" || pair === "mobilephone" || pair === "telnumber" || pair === "csrftoken" || pair === "otpcode" || pair === "pincode") return true;
    if (i + 2 < parts.length && parts[i] === "private" && parts[i + 1] === "key" && parts[i + 2] === "pem") return true;
    if (i + 2 < parts.length && parts[i] === "api" && parts[i + 1] === "key" && parts[i + 2] === "id") return true;
  }
  if (!name) return false;
  if (EXACT.has(name)) return true;
  return SUFFIX.some((suffix) => name.endsWith(suffix));
}

/** True when text still carries a secret-shaped token. */
export function hasTokenText(text) {
  const prepared = String(text || "")
    .normalize("NFKC")
    .normalize("NFKD")
    .replace(/[\u034F\u180B]/g, " ")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
  const s = foldSchemeSeparators(foldConfusables(prepared));
  if (basicCredential(s) || bearerCredential(s)) return true;
  return TOKEN_TEXT.some((re) => re.test(s));
}
