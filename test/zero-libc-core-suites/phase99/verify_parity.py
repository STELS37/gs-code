#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

BIN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "native_dns_core_harness.elf")


def run_bin(*args):
    return subprocess.run(
        [BIN, *args],
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )


def py_encode_qname(name: str):
    if name in ("", "."):
        return 0, b"\x00"
    if name.startswith("."):
        return 2, b""
    if name.endswith("."):
        name = name[:-1]
        if not name or name.endswith("."):
            return 2, b""
    if len(name) > 253:
        return 2, b""
    labels = name.split(".")
    out = bytearray()
    for lbl in labels:
        if len(lbl) == 0 or len(lbl) > 63:
            return 2, b""
        b = lbl.lower().encode("ascii")
        out.append(len(b))
        out.extend(b)
    out.append(0)
    if len(out) > 255:
        return 2, b""
    return 0, bytes(out)


def py_build_query(name: str, qtype: int, qid: int):
    if qid < 0 or qid > 65535 or qtype < 1 or qtype > 65535:
        return 4, ""
    rc, qn = py_encode_qname(name)
    if rc != 0:
        return rc, ""
    hdr = struct.pack("!HHHHHH", qid, 0x0100, 1, 0, 0, 0)
    tail = struct.pack("!HH", qtype, 1)
    return 0, (hdr + qn + tail).hex()


def py_expand_ptr(pkt_hex: str, offset: int):
    try:
        pkt = bytes.fromhex(pkt_hex)
    except ValueError:
        return 3, ""
    if offset < 0 or offset >= len(pkt):
        return 3, ""
    cur = offset
    visited = set()
    jumps = 0
    out = bytearray()
    while True:
        if cur >= len(pkt) or cur in visited:
            return 3, ""
        visited.add(cur)
        b = pkt[cur]
        if b == 0:
            if len(out) + 1 > 255:
                return 3, ""
            out.append(0)
            return 0, bytes(out).hex()
        tag = b & 0xC0
        if tag == 0xC0:
            if cur + 1 >= len(pkt):
                return 3, ""
            jumps += 1
            if jumps > 32:
                return 3, ""
            ptr = ((b & 0x3F) << 8) | pkt[cur + 1]
            if ptr >= len(pkt):
                return 3, ""
            cur = ptr
            continue
        if tag != 0:
            return 3, ""
        llen = b
        if llen > 63 or cur + 1 + llen > len(pkt) or len(out) + 1 + llen >= 255:
            return 3, ""
        out.append(llen)
        out.extend(pkt[cur + 1 : cur + 1 + llen])
        cur += 1 + llen


def main():
    tests = []

    def check(label, cond):
        tests.append((label, cond))
        if not cond:
            print(f"FAIL: {label}")

    # 1. selftest
    r = run_bin("--selftest")
    check("selftest", r.returncode == 0 and r.stdout.strip() == "SELFTEST_PASS 8/8")

    # 2. exact example.com query vector
    r = run_bin("query", "example.com", "1", str(0x1234))
    check(
        "query_example_vector",
        r.returncode == 0
        and r.stdout.strip() == "123401000001000000000000076578616d706c6503636f6d0000010001",
    )

    # 3. query valid names
    max_253 = ".".join(["x" * 63] * 4)[:253]
    dots_127 = ".".join(["x"] * 127)
    for idx, (name, qtype, qid) in enumerate([
        ("", 1, 0),
        (".", 28, 65535),
        ("example.com.", 1, 42),
        ("EXAMPLE.CoM", 1, 42),
        ("_service._tcp.example.com", 33, 100),
        ("a" * 63 + ".b", 16, 7),
        (max_253, 1, 1),
        (dots_127, 1, 2),
    ]):
        erc, ehex = py_build_query(name, qtype, qid)
        r = run_bin("query", name, str(qtype), str(qid))
        check(f"query_valid_{idx}", r.returncode == erc and r.stdout.strip() == ehex)

    # 4. query invalid names (status=2)
    over_255 = ".".join(["x" * 63] * 4)
    for idx, bad_name in enumerate([
        "..",
        ".a",
        "a..b",
        "a" * 64,
        "a." * 128,
        over_255,
    ]):
        r = run_bin("query", bad_name, "1", "1")
        check(f"query_bad_name_{idx}", r.returncode == 2)

    # 5. query invalid id/qtype (status=4)
    for idx, (qid, qtype) in enumerate([(-1, 1), (65536, 1), (1, 0), (1, 65536)]):
        r = run_bin("query", "example.com", str(qtype), str(qid))
        check(f"query_bad_range_{idx}", r.returncode == 4)

    # 6. qname standalone
    r = run_bin("qname", "EXAMPLE.CoM.")
    check("qname_fold", r.returncode == 0 and r.stdout.strip() == "076578616d706c6503636f6d00")

    # 7. compression pointer expansion
    pkt_bytes = bytearray(12) + bytes.fromhex("076578616d706c6503636f6d00") + b"\xc0\x0c"
    r = run_bin("expand_ptr", pkt_bytes.hex(), "25")
    erc, ehex = py_expand_ptr(pkt_bytes.hex(), 25)
    check("expand_ptr_ok", r.returncode == erc and r.stdout.strip() == ehex == "076578616d706c6503636f6d00")

    # 8. chained pointer loop -> status=3
    loop_hex = "c002c000"
    r = run_bin("expand_ptr", loop_hex, "0")
    check("expand_ptr_loop", r.returncode == 3)

    # 9. truncated pointer -> status=3
    r = run_bin("expand_ptr", "c0", "0")
    check("expand_ptr_trunc", r.returncode == 3)

    # 10. response validation
    for idx, (qid, rid, flags, rcode, expect_rc) in enumerate([
        (4660, 4660, "0x8180", 0, 0),
        (4660, 4660, "0x8183", 3, 0),
        (4660, 4661, "0x8180", 0, 5),
        (4660, 4660, "0x0100", 0, 5),
        (4660, 4660, "0x8180", 4, 5),
    ]):
        r = run_bin("validate_resp", str(qid), str(rid), flags, str(rcode))
        check(f"validate_resp_{idx}", r.returncode == expect_rc)

    # 11. bad command
    r = run_bin("unknown_cmd")
    check("bad_cmd", r.returncode == 1)

    ok = sum(1 for _, c in tests if c)
    total = len(tests)
    print(f"PARITY_RESULT={ok}/{total}")
    sys.exit(0 if ok == total else 1)



def _gs_verify_zero_libc_oracle():
    import os as _os, struct as _st, subprocess as _sp
    _oracle = _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "..", "..", "..", "examples", "zero-libc", "ops_policy_oracle_gs.elf")
    with open(BIN, "rb") as _f:
        _hdr = _f.read(64)
        _phoff = _st.unpack_from("<Q", _hdr, 32)[0]
        _phentsize, _phnum = _st.unpack_from("<HH", _hdr, 54)
        _interp = _dyn = 0
        for _i in range(_phnum):
            _f.seek(_phoff + _i * _phentsize)
            _pt = _st.unpack("<I", _f.read(4))[0]
            if _pt == 3:
                _interp += 1
            elif _pt == 2:
                _dyn += 1
    _inp = _st.pack("<6i", 64, 0, 5, _interp, _dyn, 0) + b"\x00" * 240
    _res = _sp.run([_oracle], input=_inp, env={}, capture_output=True)
    _rc, _ok = _st.unpack("<2i", _res.stdout[:8])
    if _rc != 0 or _ok != 1:
        raise SystemExit(f"ZERO_LIBC_ORACLE=FAIL rc={_rc} ok={_ok}")

if __name__ == "__main__":
    _gs_verify_zero_libc_oracle()
    main()
