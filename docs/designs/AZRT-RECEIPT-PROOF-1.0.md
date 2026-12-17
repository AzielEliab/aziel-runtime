# AZRT-RECEIPT-PROOF-1.0 — one receipt, checked on a laptop

Author: Aziel Eliab only. Status: **not LIVE**. Source: RIB-068 (@interchained, 2026-12-02, https://x.com/interchained/status/2128206384462205354).

This RIB-068 is the offline receipt proof. AZRT-MODEL-PROVENANCE-1.0 uses the same label for a different gate (@datachad). The two do not share code.

An auditor has a laptop and one exported record, and no copy of the database. The export is a self-contained bundle:

| piece | what it is |
|---|---|
| record | the receipt after offline usernames and secret fields are removed |
| links | the prev link hash and the next link hash |
| merkle | the inclusion path from that record's chain hash to the sealed tip |
| head | the sealed tip (`freeze_head`) plus the Merkle root, with the anchor location and time inside the head hash |
| anchor | where that head was anchored, and the time |

Code: `src/receipt-proof.js`. HTTP: `GET /v1/session/{id}/proof?seq=` or `?hash=`. CLI: `aziel-receipt-proof export` and `aziel-receipt-proof verify`. Tests: `scripts/verify-receipt-proof.mjs`.

## What a pass shows

The verifier checks the record hash, the neighbour links, the Merkle path, and the sealed head against the anchor location and time carried in the bundle. That pass proves internal consistency of the bundle.

"No later edit" holds only when `head_hash` matches an independently published or witnessed value the verifier compares against. On the CLI that value is `--expect-head`. Without it, the result is `consistency_only` and `later_edit` is `not_claimed`. A bundle rebuilt around a different anchor still matches itself. It does not, by that match, show that the exported record was not edited later.

It does not show that the original entry was honest. A record can be included and still have been wrong when it was written. The check is tamper-evident and hash-linked. It is not a finding about the truth of the entry.

The verifier does not open a network connection. Cap-7 names in a location stay names. They are not resolved. Cap-7 is not ICANN. Paid satellite stays HELD.

## Export binds the real tip

The head hash is the hash of the sealed tip (`freeze_head`: chain, seq, and the last receipt hash), the Merkle root, the link commitment, and the anchor location and time. Export recomputes the receipt chain and refuses a broken link or a hash that does not recompute. The tip in the bundle must be that chain head.

The witness log URL is cited only by the HTTP export, and only after the freeze stamp is recomputed from the ChainLock row (a stored stamp hash is not trusted) and a bounded walk links that stamp to the newest verified witness head that covers it. A caller-supplied witness object is `caller_asserted`. It does not cite that log, and `witness_covers_tip` is `not_claimed`.

Anchor time must be a real UTC instant, not year 0000, not a future instant, and not an impossible calendar day such as 2026-02-30. Anchor location must be an absolute `https:` URL with no token in the query, path, or fragment. `javascript:`, a protocol-relative URL, a localhost name with any number of trailing dots, `*.internal`, `*.local`, bare `metadata` and `instance-data`, and link-local or private addresses are refused. That includes IPv4 inside IPv6 mapped, compatible, and NAT64 forms, plus CGNAT `100.64/10`, multicast `224/4`, benchmark `198.18/15`, 6to4, Teredo, `fec0`, and `ff00`. Unique-local `fc`/`fd` is refused only on an IPv6 literal, not on a hostname such as `fcc.gov`.

## What the bundle leaves out

Offline usernames and secret fields are removed before export. Names are folded with NFKC, format and tag characters removed, and a small Latin look-alike map (including Cyrillic а). A segment or a suffix matches `username`, `user_name`, `login`, `handle`, `phone`, `phone_number`, `email`, `emailAddr`, `private_key`, `pem`, `api_key`, `api-key-id`, and `authorization`, in camel, snake, and kebab spellings, plus `secretKey`, `hmac`, `mnemonic`, and `passwd`. A trailing digit still matches (`password1`, `username2`). `cellphone`, `homephone`, `privkey`, `seedphrase`, and `recovery_phrase` match. Address keys (`address`, `home_address`, `billing_address`, `ip_address`, `addr`) match. A runtime field stays only at its own path and only in its own shape: `build_attest.authorization_effective` (epoch and policy hash), `build_attest.authorization_epoch`, `payload.intent.credential_baseline`, and `payload.intent.credential_anomaly` (spec, identity hash, class names, and for an anomaly the finding hash). `last_login` and `login_at` stay only as UTC timestamps. `handle_id`, `file_handle`, and `request_handle` are removed. `tokens_used` and `max_tokens` stay. Plural stems `api_keys`, `private_keys`, `passphrases`, `seeds`, and `jwts` are removed. A string value, including a string inside an array, or a key name is scanned after NFKC and after format characters are removed, and the match ignores case. The scan catches `bearer`, `Basic`, a JWT-like string, `ghp_`, `github_pat_`, `gho_`, `glpat-`, `sk_live_` of any length, and a PEM header with 4 or 5 dashes. A `PUBLIC KEY` header is not a secret. When that scan hits, export refuses and the response does not include the value. The same refusal applies to a token in the anchor query, path, or fragment. The proof route does not return those values, even when the operator token matches. That is stricter than `GET /v1/session/{id}/receipt`, which returns the stored receipt. If removing a field would change the chain hash, export refuses `PROOF-REDACT` instead of shipping a record the laptop cannot recompute. A null username slot that is already inside the chain hash stays null. It holds no name.

## HTTP

`GET /v1/session/{id}/proof` uses the lattice entry-pull operator gate. A missing token is allowed. A token in the query is refused (`TOKEN-QUERY-REFUSED`). A presented token must match (`token_mismatch`). `GET /v1/session/{id}/receipt` has no token gate. The proof answer is `Cache-Control: no-store`. Claim text (`proves`, `does_not_prove`, `rib`, `rib_note`) is pinned. `time_role` is one of ``, `caller supplied`, or `witness observed_at`, and it sits inside the head hash with `witness_covers_tip`. An unknown field on the bundle, the links, the Merkle path, the head, or the anchor fails the check. The bundle cannot assert `verdict`, `verified_by`, or `attested`.

The session must be sealed. The freeze head must match the last receipt. Without a covering witness entry the route refuses `PROOF-WITNESS-UNCOVERED` and does not invent a witness URL. `seq` is a strict integer (`1`, `2`, …). `2.0`, `2e1`, and a positional fallback are refused. This is not a new MCP tool. `tools/list` is 37 because `fraggate_preview` is already public; this proof adds none. Softwares stay 42. Version stays 2.0.0-rc1.

## 2026-12-17 pattern list

Redaction of secret-shaped text is a pattern list, not a guarantee that every secret form is caught. The list also matches `ghs_`, `ghu_`, `ghr_`, `ASIA` plus 16 characters, `xoxe-`, `xapp-`, `sk-proj-`, `sk-ant-`, `sk_test_`, `rk_live_`, `npm_`, `hf_`, `AIza`, `shpat_`, and an `SG.` key with two parts. A real Basic credential is base64, not a short word after basic. A real Bearer credential is that word plus a token of 8 or more characters. Ordinary prose that only contains the word basic, bearer, or certificate does not match, including a policy note that says basic setup for the lab. A PEM header other than a public key header still matches, including a certificate header.

## 2026-12-17 prose

A whole word basic or bearer followed by an ordinary word still exports. That includes "bearer rotation planned", "bearer accepted", "basic auth used", "basic setup for the lab", and "basic password for the lab". An opaque token, a glued prefix such as xbearer or xbasic, and a certificate PEM header still refuse the export. An allowed receipt field stays only at its own path.

## 2026-12-17 known words

An ordinary word after basic or bearer is one from a fixed list, including rotation, accepted, password, setup, and auth. A letters-only token that is not on that list still refuses, including hex-like and passphrase-like tokens, and including when that text is in an array or under `auth_note`.

## 2026-12-17 separators

The pattern-list sentence that says a real Bearer credential is that word plus a token of 8 or more characters stays as written. A letters-only token that is not a known ordinary word still refuses when it is shorter than 8 characters, and a letters-only Basic token still refuses at lengths 13, 19, and 25. Optional punctuation, quotes, and brackets may sit between the scheme and the token (`bearer:`, `bearer=`, `bearer,`, quotes, and `()<>`). A zero-width space (U+200B), word joiner (U+2060), or Mongolian vowel separator (U+180E) in that place still refuses. Confusable letters in the scheme fold the same way as a key, including Cyrillic е. An ordinary word does not end the scan: a later credential-shaped token on that scheme still refuses, including `bearer the <token>`, `bearer is <token>`, and a spaced passphrase such as "bearer correct horse battery staple", in an array or under `auth_note`. Known ordinary prose still exports, including "bearer token rotated", "bearer tokens rotate weekly", and "bearer header missing". Cap-7 is not ICANN. Paid satellite stays HELD.

## 2026-12-17 separator and prose correction

The punctuation, quotes, and brackets sentence stays as written. That separator is Unicode punctuation, so an em dash, en dash, middle dot, bullet, curly quotes, guillemets, ellipsis, and `# * % ! ? . @ &` still refuse, including `bearer! deadbeefcafebabe`, `bearer. deadbeefcafebabe`, and a later token after an em dash, in an array or under `auth_note`. An arrow, the text `%20`, the text `&nbsp;`, a soft hyphen (U+00AD), LRM, RLM, a directional mark, U+2062, U+034F, or U+180B in that place also refuses. Greek beta, Cyrillic ve (В and в), and the small capitals ᴇ, ʙ, ʀ, and ᴄ fold with the same map as a key. A trailing period, ellipsis, `-ish`, or `/` is not part of the word. The sentence that says a letters-only token shorter than 8 characters still refuses stays as written for a hex-like token such as deadbee. A short letters-only word that is not hex-like still exports. A later token of 8 or more characters that is not a known ordinary word still refuses. A spaced passphrase of four non-ordinary words still refuses. A short bearer token that contains a digit or a symbol still refuses, including abc123, 12345, and a1b2c3.

## 2026-12-17 operator token

The HTTP sentences above stay as written. `#409` put `receipt` and `receipts` behind the operator token, and `#400` puts `proof` behind that same token. A missing token on `GET /v1/session/{id}/proof` is `token_required` whether or not `REQUIRE_TOKEN` is set. A presented token must still match. A token in the query is still refused.

## Honest limit

Internal consistency is not publication. A pass without an independent head value does not show that a third party published that anchor, and it does not show the original entry was honest.
