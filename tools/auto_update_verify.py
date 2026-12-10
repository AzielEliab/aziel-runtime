"""AZ-UPDATE-MANIFEST-1.0 Python twin of src/auto-update/manifest.js. Same hash, same codes. Fail closed.
Usage: python3 tools/auto_update_verify.py <case.json>  (prints {"code":..,"manifest_hash":..})
Author: Aziel Eliab. SPDX-License-Identifier: Apache-2.0"""
import base64, hashlib, json, re, sys

SPEC = "AZ-UPDATE-MANIFEST-1.0"
# Pinned release key; private half only in GH Actions secret AUTO_UPDATE_SIGNING_KEY (aziel-runtime). fp = sha256(raw key)
RELEASE_PUBLIC_KEY = "_3mc9CfQWexUWcyqDadNoQLjb6fFFPRv_XfWirwuH9s"
RELEASE_KEY_FINGERPRINT = "822b409723b81a0dc3fe3f132a2cb95b72b1ec2b2b16c055c526b627132a4ce8"
RELEASE_KEY_PRODUCTS = ("aziel-runtime",)  # any other build with the pinned key, or a null key, refuses
ACCEPTED_CHANNELS = ("stable",)  # stable only; rc etc. -> UPDATE-CHANNEL-REFUSED
ARTIFACT_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
WIN_RESERVED = re.compile(r"^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$", re.I)


def artifact_name_ok(n):
    return (isinstance(n, str) and ARTIFACT_NAME.fullmatch(n) is not None and ".." not in n
            and not n.endswith(".") and WIN_RESERVED.fullmatch(n) is None)
HEX64, HEX40 = re.compile(r"^[a-f0-9]{64}$"), re.compile(r"^[a-f0-9]{40}$")
KEYS = sorted(["artifact", "channel", "git_sha", "issued_at", "prev_manifest_hash", "product", "spec", "version", "version_seq"])
MAXI = 2 ** 53 - 1


def canon(v):
    if v is None: return "null"
    if v is True: return "true"
    if v is False: return "false"
    if isinstance(v, int): return str(v)
    if isinstance(v, float):
        if v != v or v in (float("inf"), float("-inf")): raise ValueError("non-finite")
        return str(int(v)) if v.is_integer() and abs(v) < 1e21 else json.dumps(v)
    if isinstance(v, str): return json.dumps(v, ensure_ascii=False)
    if isinstance(v, list): return "[" + ",".join(canon(x) for x in v) + "]"
    if isinstance(v, dict): return "{" + ",".join(json.dumps(k, ensure_ascii=False) + ":" + canon(v[k]) for k in sorted(v)) + "}"
    raise ValueError("cannot canonicalize")


def sint(x): return isinstance(x, int) and not isinstance(x, bool) and abs(x) <= MAXI


def shape_ok(m):
    if not isinstance(m, dict) or sorted(m) != KEYS: return False
    a = m["artifact"]
    return (m["spec"] == SPEC and isinstance(m["product"], str) and re.fullmatch(r"[a-z0-9-]{1,64}", m["product"]) is not None
            and isinstance(m["version"], str) and len(m["version"]) <= 40 and sint(m["version_seq"]) and m["version_seq"] > 0
            and isinstance(m["git_sha"], str) and HEX40.match(m["git_sha"]) is not None and m["channel"] in ("stable", "rc")
            and isinstance(m["issued_at"], str)
            and (m["prev_manifest_hash"] is None or (isinstance(m["prev_manifest_hash"], str) and HEX64.match(m["prev_manifest_hash"]) is not None))
            and isinstance(a, dict) and sorted(a) == ["name", "sha256", "size"] and isinstance(a["name"], str)
            and artifact_name_ok(a["name"])
            and sint(a["size"]) and a["size"] >= 0 and isinstance(a["sha256"], str) and HEX64.match(a["sha256"]) is not None)


def b64u(s): return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def sig_ok(pub, m, sig):
    try:
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
        Ed25519PublicKey.from_public_bytes(b64u(pub)).verify(b64u(sig), canon(m).encode())
        return True
    except Exception:
        return False  # includes missing library: fail closed


def manifest_hash(m): return hashlib.sha256(canon(m).encode()).hexdigest()


def predecessor(m, state, recover=False, public_key=RELEASE_PUBLIC_KEY):
    """Same rule as predecessorContinuity in manifest.js.
    recover is a call argument. A recover_predecessor field on state is ignored.
    An untrusted served manifest must verify under the key in force and sit on the floor seq.
    """
    if recover is True:
        return {"ok": True, "recovery": "explicit"}
    trusted = state.get("manifest_hash")
    if not (isinstance(trusted, str) and HEX64.match(trusted) is not None):
        trusted = None
    served = state.get("served_manifest")
    if isinstance(served, dict) and "manifest" in served:
        sm = served.get("manifest")
        if not shape_ok(sm):
            return {"ok": False, "code": "UPDATE-STATE"}
        recomputed = manifest_hash(sm)
        if trusted and trusted != recomputed:
            return {"ok": False, "code": "UPDATE-STATE"}
        if not trusted:
            floor = max(state.get("installed_seq") or 0, state.get("floor_seq") or 0)
            sig = served.get("signature")
            if not isinstance(sig, str) or not sig or not sig_ok(public_key or RELEASE_PUBLIC_KEY, sm, sig):
                return {"ok": False, "code": "UPDATE-SERVED-UNSIGNED"}
            if sm.get("version_seq") != floor:
                return {"ok": False, "code": "UPDATE-PREDECESSOR"}
            trusted = recomputed
    prev = m.get("prev_manifest_hash")
    if not trusted:
        installed = state.get("installed_seq") or 0
        floor = state.get("floor_seq") or 0
        if installed > 0 or floor > 0:
            return {"ok": False, "code": "UPDATE-PREDECESSOR"}
        return {"ok": True} if prev is None else {"ok": False, "code": "UPDATE-PREDECESSOR"}
    return {"ok": True} if prev == trusted else {"ok": False, "code": "UPDATE-PREDECESSOR"}


def verify_manifest(m, sig, state, public_key=RELEASE_PUBLIC_KEY, recover=False):
    if not public_key: return {"ok": False, "code": "UPDATE-NO-KEY"}
    if not shape_ok(m): return {"ok": False, "code": "UPDATE-MANIFEST-SHAPE"}
    if not state or m["product"] != state.get("product"): return {"ok": False, "code": "UPDATE-PRODUCT"}
    if public_key == RELEASE_PUBLIC_KEY and m["product"] not in RELEASE_KEY_PRODUCTS: return {"ok": False, "code": "UPDATE-NO-KEY"}
    if m["channel"] not in ACCEPTED_CHANNELS: return {"ok": False, "code": "UPDATE-CHANNEL-REFUSED"}
    if not isinstance(sig, str) or not sig_ok(public_key, m, sig): return {"ok": False, "code": "UPDATE-SIG"}
    def seq_ok(x): return x is None or (sint(x) and x >= 0)
    if not seq_ok(state.get("installed_seq")) or not seq_ok(state.get("floor_seq")): return {"ok": False, "code": "UPDATE-STATE"}
    if state.get("installed_seq") is None and state.get("floor_seq") is None: return {"ok": False, "code": "UPDATE-STATE"}
    floor = max(state.get("installed_seq") or 0, state.get("floor_seq") or 0)
    if m["version_seq"] <= floor:
        return {"ok": False, "code": "UPDATE-DOWNGRADE"}
    if floor > 0 and m["version_seq"] != floor + 1:
        return {"ok": False, "code": "UPDATE-PREDECESSOR"}
    pred = predecessor(m, state, recover=recover, public_key=public_key)
    if not pred["ok"]: return {"ok": False, "code": pred["code"]}
    return {"ok": True, "code": "UPDATE-OK", "manifest_hash": manifest_hash(m)}


def _key_and_sign():
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
    from cryptography.hazmat.primitives import serialization
    priv = Ed25519PrivateKey.generate()
    raw = priv.public_key().public_bytes(encoding=serialization.Encoding.Raw, format=serialization.PublicFormat.Raw)
    pub = base64.urlsafe_b64encode(raw).decode().rstrip("=")

    def sign(m):
        return base64.urlsafe_b64encode(priv.sign(canon(m).encode())).decode().rstrip("=")

    return pub, sign


def _man(seq, prev):
    return {
        "artifact": {"name": "aziel-runtime.tgz", "sha256": "b" * 64, "size": 4},
        "channel": "stable", "git_sha": "a" * 40, "issued_at": "2026-10-22T12:00:00Z",
        "prev_manifest_hash": prev, "product": "aziel-runtime", "spec": SPEC,
        "version": "2.0.0-rc2", "version_seq": seq,
    }


def mutant_checks():
    """Each assertion fails if the named guard is removed or inverted."""
    pub, sign = _key_and_sign()
    m1, m2, m3 = _man(1, None), _man(2, None), _man(3, None)
    h1, h2, h3 = manifest_hash(m1), manifest_hash(m2), manifest_hash(m3)
    m4 = _man(4, h3)
    m4_other = _man(4, "c" * 64)
    m4_from2 = _man(4, h2)
    m5 = _man(5, h3)
    m3_from1 = _man(3, h1)
    genesis = _man(1, None)
    genesis_prev = _man(1, "d" * 64)
    bad_shape = dict(m3)
    bad_shape["extra"] = 1
    step_bad = _man(4, manifest_hash(bad_shape))
    floor3 = {"product": "aziel-runtime", "installed_seq": 3, "floor_seq": 3, "manifest_hash": h3}
    fails = []

    def expect(name, got, want):
        if got != want:
            fails.append("%s: %s != %s" % (name, got, want))

    # prev == trusted. Inverting the compare swaps these two.
    expect("prev-eq", verify_manifest(m4, sign(m4), floor3, pub)["code"], "UPDATE-OK")
    expect("prev-ne", verify_manifest(m4_other, sign(m4_other), floor3, pub)["code"], "UPDATE-PREDECESSOR")
    # recover is the argument. Deleting it refuses; reading it off state accepts.
    expect("recover-arg", predecessor(m4_other, floor3, recover=True, public_key=pub).get("recovery"), "explicit")
    planted = dict(floor3)
    planted["recover_predecessor"] = True
    expect("recover-state", predecessor(m4_other, planted, recover=False, public_key=pub)["code"], "UPDATE-PREDECESSOR")
    # floor + 1. Deleting it accepts M5 at floor 3 and M3 at floor 1 when prev matches.
    expect("floor-plus-m5", verify_manifest(m5, sign(m5), floor3, pub)["code"], "UPDATE-PREDECESSOR")
    floor1 = {"product": "aziel-runtime", "installed_seq": 1, "floor_seq": 1, "manifest_hash": h1}
    expect("floor-plus-m3", verify_manifest(m3_from1, sign(m3_from1), floor1, pub)["code"], "UPDATE-PREDECESSOR")
    # served shape. Deleting it accepts a served object with an extra field.
    served_state = {"product": "aziel-runtime", "installed_seq": 3, "floor_seq": 3, "served_manifest": {"manifest": bad_shape, "signature": sign(bad_shape)}}
    expect("served-shape", verify_manifest(step_bad, sign(step_bad), served_state, pub)["code"], "UPDATE-STATE")
    # genesis only when prev is None. Inverting the compare swaps these two.
    expect("genesis-none", verify_manifest(genesis, sign(genesis), {"product": "aziel-runtime", "installed_seq": 0, "floor_seq": 0}, pub)["code"], "UPDATE-OK")
    expect("genesis-prev", verify_manifest(genesis_prev, sign(genesis_prev), {"product": "aziel-runtime", "installed_seq": 0, "floor_seq": 0}, pub)["code"], "UPDATE-PREDECESSOR")
    # J3b / J4 / J6 / J9. Served M2 is below floor 3, then M4. Deleting the served floor check accepts it.
    served_low = {"product": "aziel-runtime", "installed_seq": 3, "floor_seq": 3, "served_manifest": {"manifest": m2, "signature": sign(m2)}}
    expect("j3b-m5", verify_manifest(m5, sign(m5), floor3, pub)["code"], "UPDATE-PREDECESSOR")
    expect("j4-floor1-m3", verify_manifest(m3_from1, sign(m3_from1), floor1, pub)["code"], "UPDATE-PREDECESSOR")
    expect("j6-served-m2-m4", verify_manifest(m4_from2, sign(m4_from2), served_low, pub)["code"], "UPDATE-PREDECESSOR")
    expect("j9-equal", verify_manifest(m3, sign(m3), floor3, pub)["code"], "UPDATE-DOWNGRADE")
    if fails:
        sys.stderr.write("\n".join(fails) + "\n")
        return 1
    print("auto-update mutants: %d killed" % 12)
    return 0


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--mutants":
        sys.exit(mutant_checks())
    c = json.load(open(sys.argv[1]))
    if "raw" in c:  # raw manifest JSON text: parsed by Python's json (5.0 -> float -> refused by shape)
        c["manifest"] = json.loads(c["raw"])
    print(json.dumps(verify_manifest(c["manifest"], c.get("signature"), c.get("state"), c["public_key"] if "public_key" in c else RELEASE_PUBLIC_KEY, recover=c.get("recover_predecessor") is True)))
