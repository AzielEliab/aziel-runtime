# STEWARDSHIP-1.0 — stewardship and succession

Author: Aziel Eliab only.

Status: **mixed**. The protocol is spec. The checks and local receipts below are implemented in this tree. This paper is not LIVE fabric. It is not a Softwares card. It is not an MCP tool. Softwares stay 42. 2026-12-17: `tools/list` is 37 after main added `fraggate_preview`. The 2026-12-04 draft of this paper said 36. This paper still adds no MCP tool.

Public identity: **Aziel Eliab**. The aka Aziel Elroi Eliab appears in `docs/steward-constitution.json` and `src/steward-constitution.js`. A legal name and a home address stay off public surfaces.

Machine copy: [`steward-constitution.json`](steward-constitution.json). Checker and receipts: `src/steward-constitution.js`. Close test: `node scripts/verify-stewardship.mjs` (wired into `npm test`).

Cap-7 is not ICANN. Paid satellite stays HELD. Remain-OFF stays refused. This slice mints no key and opens no socket.

In the JSON file, `live: true` means this repository runs that check. It does not mark stewardship, succession, a remote runtime, or a vendor model as LIVE.

---

Aziel Eliab · people held to the same lattice as the records


    STEWARDSHIP-1.0
    The ecosystem survives the author and stays honest

    Surfaces named here: aziel-runtime, AZOS, godlock.uk,
    azielcorpuslibrary.net, the primary/secondary lattice
    Identity: Aziel Eliab only
    Close tests: scripts/verify-stewardship.mjs


0. Sentence
The records already refuse to trust an operator who can rewrite them. The same rule applies to the people and the bots who can deploy, sign, and change the rules. The work stands without the author's name as a password, and without his face or presence as a step in verify.

1. Status

| Piece | Where it stands |
| --- | --- |
| Constitution file plus the CI check (`npm test` runs `scripts/verify-stewardship.mjs`) | Implemented |
| Nothing in that file marked `live: true` unless the named code file contains the named marker and the test file exists | Implemented |
| Digital Guardian stays on and audits this machine (`GUARDIAN-ALWAYS-ON`, `GUARDIAN-NOT-SURVEILLANCE`) | Implemented. Binds `guardianAudit` in `src/operator-surfaces.js` |
| Systemic Auditor as a separate own-machine product | Spec. AZRT-AUDITOR-1.0 stays the public-head checker in aziel-anchors. This paper adds no off switch and does not redescribe that job as a scan of one person's machine |
| Lamb Lens order Service → Clarity → Peace | Implemented. Binds the string in `src/engines/azai/engine.js` |
| Public identity Aziel Eliab; SweepGate still blocks the keys `legal_name` and `home_address` | Implemented for this constitution and that block list. This check does not rescan every historical file |
| Paid satellite HELD; `spend` false; no owner-OK spend path in this tree | Implemented. Binds `PAID_SATELLITE_HELD` in `src/qnm-honesty.js` |
| Cap-7 is not ICANN (`public_icann` false, `public_icann_registrar` false) | Implemented. Binds `CAP7_LOCKS`. Factory name-plane use stays as that module already states |
| Local steward-action receipt on the dual lattice (primary and secondary) | Implemented. Spec `STEWARD-ACTION-1.0`. In memory only |
| Public corpus append of steward receipts (`/receipts`) | Spec |
| Deploy, key rotation, and rule-change hooks that call the sealer | Spec |
| Threshold custody: 2-of-3, human slot and bot slot, no slot holds every authority | Spec. The JSON shape is checked. No key is minted. Every slot is unfilled. A filled slot fails the checker until a later change of that check |
| Dead-man lapse arithmetic, 90 days, authority stays put | Implemented as arithmetic only |
| Succession activation, public lattice witness of a lapse, reversal of a transfer that actually moved authority | Spec. `authority_moved` stays false |
| Fork deposits (GitHub Releases, Software Heritage) | Spec. This paper deposits nothing |
| Cross-runtime exchange receipt and refusal of an external constitution write or LIVE mark | Implemented. Local receipt `STEWARD-INTEROP-1.0`. No socket |
| A live MCP session with another runtime | Spec |
| Ensemble stub run: one receipt per model, then one outcome receipt, disagreement flagged for a person, no majority vote | Implemented on stub adapters |
| Real GPT, Grok, and Ollama adapters | Not wired. `live: false`. `version: "unwired"`. No paid call. No secret |

2. Threshold custody

Deploy authority, domain authority, and signing authority are specified as one 2-of-3 split. The three slots are a creator, a human steward, and a bot steward. M is 2. N is 3. No slot has `holds_all`. The checker refuses M below 2, a missing human slot, a missing bot slot, and any filled slot.

No heir and no bot holds the whole set. This file appoints nobody. It stores no key, no seed, and no signature. Appointing a person is a change to the checker, reviewed in a later diff, not a silent edit of the JSON.

AZOS, godlock.uk, and azielcorpuslibrary.net are in the protocol as surfaces that would sit under that split. This repository does not move their DNS, their accounts, or their keys.

3. Steward actions as lattice receipts

A privileged action is one of: `deploy`, `key_rotation`, `rule_change`, `steward_add`, `steward_remove`, `liveness_checkin`, `succession_witness`.

`sealStewardAction` hashes the body and plans one dual-lattice block with the existing rules in `src/dual-lattice.js`:

- primary = H({ document, prev: primary_prev })
- secondary (online) = H({ offline: false, prev: secondary_prev, primary })

The body carries the action, a short actor handle (`human` or `bot`), the detail sentence, the time the caller supplies, and `prev_hash`. `authority_moved` is false. `signatures_checked` is false. `quorum` is `spec-only`. A caller who sends a signature, a private key, or `authority_moved: true` does not get those fields sealed. A signature or a private key refuses the seal (`STEWARD-NO-KEY-CUSTODY`).

The receipt is online. The username is empty. A legal name is not a handle.

This seal does not append https://www.azielcorpuslibrary.net/receipts . ACT-RECEIPT-1.0 remains the public four-field chain. Writing steward rows there is the spec for a later slice. Fail-open append stays as that paper already states. This slice does not set `RECEIPT_APPEND_TOKEN`.

The deploy pipeline does not call the sealer yet. A deploy that happens today does not, by itself, grow this receipt chain.

4. Constitution as code

`docs/steward-constitution.json` is the standing rule file. `reviewConstitution` walks it.

- An entry with `status: "implemented"` has `live: true`, a repo-relative `code` path, a `test` path, and a marker from the allowlist. The code file contains that marker. The test file exists.
- An entry with `status: "spec"` has `live: false` and names no code file.
- `public_append: true` fails. This slice does not append the public chain.
- The Guardian object has `can_disable: false`, `off_switch: false`, `audits_others: false`, and `scope: "this-machine"`.
- Lamb Lens order is Service, then Clarity, then Peace. The constitution string matches `lambCheck` in the AZAI engine.
- `spend` is false, `paid_satellite` is `HELD`, and `owner_ok_path` is false. There is no button in this tree that spends because the owner said yes. The hold is the existing `PAID_SATELLITE_HELD` object.
- Cap-7 `is_icann`, `public_icann`, and `public_icann_registrar` are false.
- Public identity is Aziel Eliab. The keys `legal_name` and `home_address` stay on the SweepGate block list. The constitution refuses those keys with a value.

`checkBinds` compares the file with the running Guardian, the Lamb string, `CAP7_LOCKS`, `PAID_SATELLITE_HELD`, and the SweepGate block list. A drift fails the test.

The checker covers this file. It does not grade every markdown edit in the repository.

5. Dead-man and succession

The written lapse is 90 days from the last `liveness_checkin`. `evaluateLapse` computes whether that span has elapsed. The caller supplies both times. The function does not read a background clock and does not write a row.

When the span has elapsed, the result is `lapsed: true`, `activation: "spec-only"`, and `authority_moved: false`. Elapsed time is not a transfer.

The specified protocol, when a later slice implements it:

1. The creator seals a `liveness_checkin` at least every 90 days.
2. After the lapse, stewards seal a `succession_witness` on the primary and secondary lattice. Witnesses are handles. Signatures are still spec.
3. 2 of 3 would have to sign before a successor deploy, key rotation, or rule change. That signing is spec.
4. A later `liveness_checkin` from the creator ends the lapse. Reversal is a new receipt. It is not a rewrite of the witness row. Because this slice never moves authority, the clock returning to present is the whole reversal. A future slice that did move authority would reverse that move on the same check-in.

`sealStewardAction` of `succession_witness` stores `activation: "spec-only"` and `authority_moved: false` even if the caller claims otherwise.

6. Fork as last resort

The public git tree at https://github.com/AzielEliab/aziel-runtime is already cloneable. That fact is older than this paper. This paper does not create a mirror.

Named for a later deposit, and not deposited here:

- GitHub Releases, as a rebuild artifact
- Software Heritage, as an independent archive
- The MCP registry listing `io.github.AzielEliab/aziel-runtime` and the Glama listing, which are discovery records already cited by the README and are not full source mirrors

A stranger rebuilds from a public clone. Stewards who defect do not own the only copy once an independent clone exists. This slice does not push that clone.

7. Runtime interop

aziel-runtime may speak MCP, and protocols like it, with other runtimes. The trust boundary is one sentence: bytes from an external runtime are untrusted data.

`inspectExternal` treats an envelope as untrusted. `constitution_write` stays false. `live_mark` stays false. `applied` stays false. An envelope that carries `constitution`, `rules`, `invariants`, `mark_live`, `live: true`, or `status` of `implemented` or `live` is refused with `STEWARD-INTEROP-UNTRUSTED`. A plain data envelope is `STEWARD-INTEROP-DATA` and is still untrusted.

`sealInteropExchange` writes one local lattice receipt (`STEWARD-INTEROP-1.0`) for direction `in` or `out`. The receipt stores the peer handle and the SHA-256 of the canonical envelope. It does not store the envelope body. A caller-supplied hash that disagrees with the envelope refuses the seal. The constitution object the caller holds is not edited. The function does not open a socket.

A live session with another runtime, a remote tool call, and a public append of the exchange are spec.

An external runtime cannot mark a catalog row LIVE by sending that flag. The refusal receipt is the record.

8. Multi-model ensemble

Several models run the same task. Each model seals its own receipt. One outcome receipt then names every model receipt. Disagreement is handed to a person. The outcome does not adopt a larger group.

Per-model receipt `STEWARD-MODEL-RUN-1.0` carries:

- model id, version, maker, and `local`
- `input_hash` = SHA-256 of the task string
- `output_hash` = SHA-256 of that model's output string
- the caller-supplied timestamp (one stamp for the whole unison run)
- `adapter: "stub"`

Outcome receipt `STEWARD-ENSEMBLE-OUTCOME-1.0` carries:

- `run_hashes`, every per-model receipt hash, in run order
- `agreement` of `agree` or `disagree`
- `disagreement` and `human_review` (true together when any output hash differs)
- `decision` of `unanimous` or `human-review`
- `majority_vote: false` always
- `outcome_hash` set to the shared output hash only when every hash matches, otherwise null

A 2-of-3 split is disagreement. The outcome hash stays null. The hash of the larger group is not chosen.

Correlated-error rule, checked before any receipt is sealed: the run has two to eight models, at least one with `local: true`, and at least two makers. A set that fails the rule throws `STEWARD-ENSEMBLE-CORRELATED` and seals nothing.

This slice runs stub adapters inside one function. Every stub returns before the first receipt is sealed. A stub that throws seals nothing. The runnable kind is `stub`.

Real adapters in the constitution, all `live: false`, `wired: false`, `version: "unwired"`, `calls_network: false`:

| id | maker | local |
| --- | --- | --- |
| gpt | openai | false |
| grok | xai | false |
| ollama | ollama | true |

`runEnsemble` refuses those ids with `STEWARD-ADAPTER-NOT-LIVE` and does not call them. Wiring a vendor adapter is a later change that flips that row only when the code actually calls it. Paid calls stay off. No secret is added.

9. Threat model

| Threat | What the protocol requires | What this tree does |
| --- | --- | --- |
| Captured steward | One holder cannot deploy, rotate, or change rules alone. The act is a lattice receipt | The 2-of-3 split is spec, so a captured person is not yet blocked by a key quorum. A constitution edit that breaks an implemented invariant fails CI. Guardian disable fails closed |
| Coerced steward | The act is visible on the lattice and reversible when the creator returns | The receipt schema can record the act locally. The deploy path does not yet call it. Authority does not move, so there is no transfer to reverse |
| Quiet mission drift | Standing rules fail a change that breaks them, whoever pushes | CI fails a constitution that marks a spec entry live, enables spend, disables the Guardian, or publishes a legal name key. It does not score every prose edit |
| Bot steward misbehavior | A bot is one slot. It does not hold every authority. Its acts are receipts | The bot slot is unfilled and holds no key. A bot cannot pass the signature quorum because signatures are not checked and `quorum` stays `spec-only`. A bot cannot turn the Guardian off through `guardianAudit` |
| Creator absence | After 90 days the succession protocol is witnessed on the lattice. The creator's return reverses it | `evaluateLapse` reports the span and leaves authority where it was. Witness publication is spec |
| External runtime | Foreign bytes are untrusted. They cannot edit the constitution or mark LIVE. The exchange is a receipt | `inspectExternal` and `sealInteropExchange` do that in memory. They do not open a session |
| Correlated model error | One local model and a second maker. Disagreement waits for a person | Stub runs enforce that split and refuse a majority winner. Real adapters are not called |

10. Boundaries

FragGate stays the single door. Remain-OFF stays refused. No new public MCP tool. No new route. `src/index.js` does not import this module. The Worker bundle does not gain a stewardship endpoint from this paper.

Receipts are hash-linked through the dual lattice. They are not signed. No Ed25519 key is generated here.

The author's presence is not an input to `verifyStewardChain` or `verifyEnsembleBundle`.

11. Close tests

`scripts/verify-stewardship.mjs` covers:

- the shipped constitution loads
- a `live: true` entry without code, a spec entry marked live, a missing marker, M below 2, a filled slot, and `public_append: true` each fail
- Guardian disable and other-machine requests bind to the existing codes
- Lamb, Cap-7, paid-satellite, and SweepGate block keys bind to the existing modules
- a steward receipt recomputes, chains primary and secondary, and ignores an authority claim
- a key or a signature refuses the seal
- lapse at 90 days reports lapsed and moves nothing; a return clears the lapse flag and still moves nothing
- an external envelope that carries a constitution or `live: true` is refused, recorded, and leaves the constitution bytes unchanged
- a plain exchange is still `trust: "untrusted"`
- stub ensembles agree only when every output hash matches
- a two-against-one split flags `human-review` and does not store the majority hash
- a same-maker set and a set with no local model seal nothing
- GPT, Grok, and Ollama ids are refused before `run` is called

12. Identity

Author / identity: Aziel Eliab only. Apache-2.0.

Addendum (2026-12-17): Actor ids are short handles. A handle is not a scan for personal names. Free-text scanning is best-effort. It looks for an email, a phone number, a PO Box line, a street line that ends on the street word, and some name shapes (title case, all capitals, a dotted pair, a name after "name is"). An allowlist keeps suite terms such as Digital Guardian and Lamb Lens. Lowercase names with no cue still pass. Do not rely on this scan before any public append. Public append of these receipts stays spec. A heuristic hit refuses with `STEWARD-HEURISTIC`. An email, a phone number, or a key block refuses with `STEWARD-IDENTITY`.

Addendum (2026-12-17): `verifyStewardReceipt` refuses a disagreement that still carries an outcome hash. `verifyStewardChain` does the same. A rehashed steward receipt with `witnesses` missing or null, and a rehashed split outcome missing `outcome_hash`, fail with `STEWARD-SHAPE` on both checks. `verifyEnsembleBundle` recomputes agreement, that hash, and the input hash from the per-model receipts before it trusts the chain. A unanimous label on a split fails. A thrown diversity miss returns `{ ok: false }`. `verifyStewardReceipt` repeats the sealer checks on a rehashed body, so a matching hash still fails for a bad actor, a garbage time, `activation: "live"`, a forbidden or unknown key, or a name, address, or email in the detail. A comment-only marker fails, and an unknown constitution key (`steward_may_disable`, `legalName`, `heir`) fails.

Addendum (2026-12-17): The same scan also looks for an email at any length, in a bounded window around each `@`, and for a numbered street including an abbreviation or a hyphen even when another word follows. A house number followed by an ordinal or by the word way, then a street word, is a heuristic hit. `verifyStewardReceipt` accepts one typed set. Agree is `agreement: "agree"`, `disagreement: false`, `human_review: false`, `decision: "unanimous"`, and a 64-hex `outcome_hash`. Disagree is `agreement: "disagree"`, `disagreement: true`, `human_review: true`, `decision: "human-review"`, and a present `outcome_hash: null`. A string or a number does not stand in for those booleans. `run_hashes` names two to eight runs. An interop `refused` value is a boolean, and `code` is a non-empty string.
