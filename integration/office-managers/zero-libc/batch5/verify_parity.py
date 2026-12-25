#!/usr/bin/env python3
import errno
import hashlib
import json
import os
import socket
import sqlite3
import ssl
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "om_batch5_policy_gate.elf")

PIN_PY_DIR = "/opt/office-internal-managers/current/Office Managers/Tender Specialist/src"
LC_PY_DIR = "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src"
os.environ.setdefault("LOGISTICS_MANAGER_ROOT", "/a0/usr/projects/Office Managers/Logistics Managers/alexandra")


def pack_s32(vals):
    return struct.pack("<q", len(vals)) + struct.pack(f"<{len(vals)}i", *vals)


def run_elf(cmd, vals):
    r = subprocess.run([ELF, cmd], input=pack_s32(vals), capture_output=True, env={"PATH": ""})
    assert r.returncode == 0, f"{cmd} rc={r.returncode} stderr={r.stderr}"
    assert len(r.stdout) == 8, f"{cmd} stdout len={len(r.stdout)}"
    return struct.unpack("<q", r.stdout)[0]


def run_elf_raw(cmd, raw):
    r = subprocess.run([ELF, cmd], input=raw, capture_output=True, env={"PATH": ""})
    assert r.returncode == 0, f"{cmd} rc={r.returncode}"
    assert len(r.stdout) == 8, f"{cmd} stdout len={len(r.stdout)}"
    return struct.unpack("<q", r.stdout)[0]


def main():
    passed = 0

    # 0. --list & unknown CLI checks
    r_list = subprocess.run([ELF, "--list"], capture_output=True, env={"PATH": ""})
    assert r_list.returncode == 0
    cmds = [line.strip() for line in r_list.stdout.decode().splitlines() if line.strip()]
    assert len(cmds) == 11, f"expected 11 cmds, got {len(cmds)}"
    r_bad = subprocess.run([ELF, "no_such_cmd"], capture_output=True, env={"PATH": ""})
    assert r_bad.returncode == 2
    passed += 2

    # 1. tender-etp-pin-audit live Python parity
    sys.path.insert(0, PIN_PY_DIR)
    import tender_etp_source_pin_audit as pinmod

    STATUS_CODE = {"unchanged": 0, "in_place_changed": 1, "in_place_changed_markers_lost": 2, "missing": 3}
    RES_CODE = {
        "keep": 0,
        "re-pin same id (semantics preserved)": 1,
        "renumbered (unique semantic successor)": 2,
        "unresolved": 3,
        "in-place id lost its semantic markers": 4,
    }
    sha_a, sha_b = "a" * 64, "b" * 64
    for cid, present, sha_ok, markers_ok, succ, args in [
        ("69101", 1, 1, 1, 0, [1, 1, 1, 1, 0]),
        ("69101", 1, 1, 0, 0, [1, 1, 1, 0, 0]),
        ("10001", 1, 1, 1, 0, [0, 1, 1, 1, 0]),
        ("69101", 1, 0, 1, 0, [1, 1, 0, 1, 0]),
        ("69101", 1, 0, 0, 0, [1, 1, 0, 0, 0]),
        ("69101", 1, 0, 0, 1, [1, 1, 0, 0, 1]),
        ("69101", 1, 0, 0, 2, [1, 1, 0, 0, 2]),
        ("69101", 0, 0, 0, 0, [1, 0, 0, 0, 0]),
        ("69101", 0, 0, 0, 1, [1, 0, 0, 0, 1]),
        ("69101", 0, 0, 0, 3, [1, 0, 0, 0, 3]),
    ]:
        markers = list(pinmod.PINNED_MARKERS.get(cid, ()))
        pin = {cid: sha_a}
        obs = {}
        if present:
            obs[cid] = {"sha": sha_a if sha_ok else sha_b, "len": 100, "markers": markers if markers_ok else []}
        for s in range(succ):
            obs[str(90000 + s)] = {"sha": "c" * 64, "len": 100, "markers": markers}
        res = pinmod.classify(pin, obs)["per_module"][cid]
        assert run_elf("etp_pin_status", args) == STATUS_CODE[res["status"]]
        assert run_elf("etp_pin_resolution", args) == RES_CODE[res["resolution"]]
        passed += 2

    for core_ok, unresolved in [(1, 0), (0, 0), (1, 1), (0, 4)]:
        markers = list(pinmod.PINNED_MARKERS.get("69101", ()))
        pin = {"69101": sha_a}
        obs = {"69101": {"sha": sha_a if core_ok else sha_b, "len": 100, "markers": markers}}
        for u in range(unresolved):
            pin[str(80000 + u)] = sha_a
        exp = 1 if pinmod.classify(pin, obs)["safe_to_rebaseline"] else 0
        assert run_elf("etp_pin_safe_to_rebaseline", [core_ok, unresolved]) == exp
        passed += 1

    for cmd, args in [
        ("etp_pin_status", []),
        ("etp_pin_status", [1, 1, 1, 1]),
        ("etp_pin_resolution", []),
        ("etp_pin_resolution", [1, 0, 0]),
        ("etp_pin_safe_to_rebaseline", []),
        ("etp_pin_safe_to_rebaseline", [1]),
        ("etp_pin_status", [-1, 1, 1, 1, 0]),
        ("etp_pin_status", [2, 1, 1, 1, 0]),
        ("etp_pin_status", [1, -1, 1, 1, 0]),
        ("etp_pin_status", [1, 2, 1, 1, 0]),
        ("etp_pin_status", [1, 1, 2, 1, 0]),
        ("etp_pin_status", [1, 1, 1, 2, 0]),
        ("etp_pin_status", [1, 1, 1, 1, -1]),
        ("etp_pin_status", [1, 1, 1, 1, 1001]),
        ("etp_pin_resolution", [1, 1, 1, 1, 1005]),
        ("etp_pin_safe_to_rebaseline", [-1, 0]),
        ("etp_pin_safe_to_rebaseline", [2, 0]),
        ("etp_pin_safe_to_rebaseline", [1, -1]),
        ("etp_pin_safe_to_rebaseline", [1, 1001]),
    ]:
        assert run_elf(cmd, args) == -1
        passed += 1

    # 2. logistics-dialogue-state live Python parity
    sys.path.insert(0, LC_PY_DIR)
    import logistics_core as lc

    col_names = sorted(lc.CANDIDATE_ADDITIVE_COLUMNS.keys())
    for uver, sver, pmask, rmask in [
        (10, 10, 0b1111, 0b1111),
        (12, 10, 0b11111, 0b01011),
        (9, 10, 0b1111, 0b1111),
        (10, 10, 0b1110, 0b1111),
        (10, 10, 0, 0),
        (10, 10, 0, 1),
    ]:
        if pmask == 0b1111 and rmask == 0b1111:
            con = sqlite3.connect(":memory:")
            con.execute(f"CREATE TABLE candidates (candidate_id INTEGER PRIMARY KEY, {', '.join(f'\"{c}\" TEXT' for c in col_names)})")
            assert lc._candidate_schema_is_current(con) is True
            con.close()
        elif pmask == 0b1110 and rmask == 0b1111:
            con = sqlite3.connect(":memory:")
            con.execute(f"CREATE TABLE candidates (candidate_id INTEGER PRIMARY KEY, {', '.join(f'\"{c}\" TEXT' for c in col_names[1:])})")
            assert lc._candidate_schema_is_current(con) is False
            con.close()
        exp = 1 if (uver >= sver and (pmask & rmask) == rmask) else 0
        assert run_elf("lc_schema_current", [uver, sver, pmask, rmask]) == exp
        passed += 1

    for ra, rb in [(0, 0), (0, 4), (4, 0), (2, 3), (3, 2), (1, 1), (4, 4)]:
        assert run_elf("lc_negotiation_merge", [ra, rb]) == max(ra, rb)
        passed += 1

    for raw_in, oq, dq, pc, nr in [
        (1, 2, 3, 1, 4), (0, 2, 3, 1, 4), (0, 0, 3, 1, 4), (0, 0, 0, 1, 4),
        (0, 0, 0, 0, 4), (0, 0, 0, 0, 3), (0, 0, 0, 0, 2), (0, 0, 0, 0, 1), (0, 0, 0, 0, 0),
    ]:
        exp = 1 if raw_in > 0 else (2 if oq > 0 else (3 if dq > 0 else (4 if pc else (5 if nr == 4 else (6 if nr == 3 else 0)))))
        assert run_elf("lc_dialogue_strategy", [raw_in, oq, dq, pc, nr]) == exp
        passed += 1

    for oq, dq in [(0, 0), (1, 0), (0, 2), (3, 5), (100, 250)]:
        assert run_elf("lc_pending_question_count", [oq, dq]) == oq + dq
        passed += 1

    for cid, rcid, is_m, st, ov in [
        (10, 20, 1, 1, 1), (10, 20, 1, 2, 1), (10, 20, 1, 3, 1), (10, 10, 1, 1, 1),
        (0, 20, 1, 1, 1), (10, 20, 0, 1, 1), (10, 20, 1, 0, 1), (10, 20, 1, 1, 0),
    ]:
        exp = 1 if (cid > 0 and rcid > 0 and rcid != cid and is_m and 1 <= st <= 3 and ov) else 0
        assert run_elf("lc_cold_messenger_gate", [cid, rcid, is_m, st, ov]) == exp
        passed += 1

    for cmd, args in [
        ("lc_schema_current", []),
        ("lc_schema_current", [10, 10, 1]),
        ("lc_schema_current", [-1, 10, 1, 1]),
        ("lc_negotiation_merge", []),
        ("lc_negotiation_merge", [2]),
        ("lc_negotiation_merge", [5, 1]),
        ("lc_dialogue_strategy", []),
        ("lc_dialogue_strategy", [0, 0, 0, 0]),
        ("lc_dialogue_strategy", [0, 0, 0, 2, 0]),
        ("lc_pending_question_count", []),
        ("lc_pending_question_count", [1]),
        ("lc_pending_question_count", [-1, 1]),
        ("lc_cold_messenger_gate", []),
        ("lc_cold_messenger_gate", [1, 2, 1, 1]),
        ("lc_cold_messenger_gate", [1, 2, 1, 4, 1]),
    ]:
        assert run_elf(cmd, args) == -1
        passed += 1

    # 3. tender-provider-reachability live Python parity
    import tender_provider_reachability as tpr

    for reachable, reason, args in [
        (1, "OPEN", [1, 0]),
        (1, "CONNECT_TIMEOUT", [1, 1]),
        (0, "CONNECT_TIMEOUT", [0, 1]),
        (0, "CONNECT_ERROR:network is unreachable", [0, 2]),
        (0, "TLS_ALERT:handshake failure", [0, 3]),
        (0, "CONNECT_REFUSED", [0, 4]),
        (0, "UNKNOWN_PLATFORM", [0, 5]),
    ]:
        exp = 1 if tpr.is_silent_failure({"reachable": bool(reachable), "reason": reason}) else 0
        assert run_elf("reachability_is_silent", args) == exp
        passed += 1

    def make_connect(seq):
        idx = [0]
        def _conn(host, port, timeout):
            code = seq[min(idx[0], len(seq) - 1)]
            idx[0] += 1
            if code == 0:
                return
            if code == 1:
                raise socket.timeout("timed out")
            if code == 2:
                raise OSError(errno.ENETUNREACH, "Network is unreachable")
            if code == 3:
                raise ssl.SSLError("handshake failure")
            if code == 4:
                raise ConnectionRefusedError("refused")
            raise ValueError("unexpected code")
        return _conn

    for known, req, probes in [
        (0, 3, [1, 1, 1]), (1, 1, [0, 1, 1]), (1, 1, [1, 0, 0]),
        (1, 2, [1, 2, 0]), (1, 2, [1, 0, 1]), (1, 2, [2, 3, 1]),
        (1, 3, [1, 1, 1]), (1, 3, [1, 2, 1]), (1, 3, [0, 1, 1]),
        (1, 3, [3, 1, 1]), (1, 3, [4, 1, 1]), (1, 3, [1, 0, 1]),
        (1, 3, [1, 2, 0]), (1, 3, [1, 1, 4]),
    ]:
        plat = "B2B_CENTER" if known else "NO_SUCH_PLATFORM"
        res = tpr.confirm_provider_outage(plat, required_failures=req, connect=make_connect(probes), clock=lambda: 1.0, sleeper=lambda _: None)
        args = [known, req, probes[0], probes[1], probes[2]]
        assert run_elf("reachability_outage_verdict", args) == (1 if res["outage"] else 0)
        assert run_elf("reachability_outage_attempts", args) == res["attempts"]
        passed += 2

    for cmd, args in [
        ("reachability_is_silent", []),
        ("reachability_is_silent", [0]),
        ("reachability_is_silent", [-1, 0]),
        ("reachability_is_silent", [2, 0]),
        ("reachability_is_silent", [0, -1]),
        ("reachability_is_silent", [0, 6]),
        ("reachability_outage_verdict", []),
        ("reachability_outage_verdict", [1, 3, 1, 1]),
        ("reachability_outage_attempts", []),
        ("reachability_outage_attempts", [1, 3]),
        ("reachability_outage_verdict", [-1, 3, 1, 1, 1]),
        ("reachability_outage_verdict", [2, 3, 1, 1, 1]),
        ("reachability_outage_verdict", [1, 0, 1, 1, 1]),
        ("reachability_outage_verdict", [1, 4, 1, 1, 1]),
        ("reachability_outage_verdict", [1, 3, -1, 1, 1]),
        ("reachability_outage_verdict", [1, 3, 1, 6, 1]),
        ("reachability_outage_verdict", [1, 3, 1, 1, 9]),
        ("reachability_outage_attempts", [1, 0, 1, 1, 1]),
        ("reachability_outage_attempts", [1, 3, 6, 1, 1]),
    ]:
        assert run_elf(cmd, args) == -1
        passed += 1

    # 4. Raw malformed / truncated stdin buffers fail closed
    assert run_elf_raw("etp_pin_status", b"") == -1
    assert run_elf_raw("etp_pin_status", b"\x01\x02\x03") == -1
    assert run_elf_raw("lc_schema_current", struct.pack("<q", 4) + b"\x00\x01") == -1
    assert run_elf_raw("reachability_outage_verdict", struct.pack("<q", -1)) == -1
    assert run_elf_raw("reachability_outage_verdict", struct.pack("<q", 999)) == -1
    passed += 5

    # 5. Determinism output check
    h1 = hashlib.sha256(open(ELF, "rb").read()).hexdigest()
    r1 = subprocess.run([ELF, "reachability_outage_verdict"], input=pack_s32([1, 3, 1, 2, 1]), capture_output=True, env={"PATH": ""})
    r2 = subprocess.run([ELF, "reachability_outage_verdict"], input=pack_s32([1, 3, 1, 2, 1]), capture_output=True, env={"PATH": ""})
    assert r1.stdout == r2.stdout == struct.pack("<q", 1)
    passed += 1

    print(json.dumps({
        "ok": True,
        "binary": "om_batch5_policy_gate.elf",
        "bytes": os.path.getsize(ELF),
        "sha256": h1,
        "checks_passed": passed,
        "det": True,
    }, indent=2))


if __name__ == "__main__":
    main()
