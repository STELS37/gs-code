#!/usr/bin/env python3
"""Deterministic end-to-end + fuzz verifier for std/service_dispatch.gs (Phase 0 Moratorium compliant)."""
import hashlib
import os
import random
import re
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STD_DIR = ROOT / "std"
SRC = STD_DIR / "service_dispatch.gs"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"

FN_RE = re.compile(r"^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)", re.M)
MAGIC = 1196639826  # "GSFR"


def sha256_file(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def extract_fns(src: str) -> list[tuple[str, int]]:
    out: list[tuple[str, int]] = []
    for name, params in FN_RE.findall(src):
        argc = 0 if not params.strip() else len([p for p in params.split(",") if p.strip()])
        out.append((name, argc))
    return out


def check_no_collisions() -> tuple[int, int]:
    existing: dict[str, str] = {}
    for p in sorted(STD_DIR.glob("*.gs")):
        if p.resolve() == SRC.resolve():
            continue
        for name, _ in extract_fns(p.read_text()):
            if name != "main":
                existing[name] = p.name

    fns = extract_fns(SRC.read_text())
    local_seen: set[str] = set()
    max_args = 0
    for name, argc in fns:
        if argc > 6:
            raise RuntimeError(f"TOO_MANY_ARGS: {name} has {argc} > 6 args")
        max_args = max(max_args, argc)
        if name in local_seen:
            raise RuntimeError(f"LOCAL_DUP_FN: {name}")
        local_seen.add(name)
        if name != "main" and name in existing:
            raise RuntimeError(f"STD_COLLISION: {name} collides with {existing[name]}")
    return len(fns), max_args


def compile_gs(src_path: Path, out_path: Path) -> None:
    res = subprocess.run(
        ["bash", str(COMPILER), str(src_path), str(out_path), "--regions", "0", "--scalars", "6"],
        capture_output=True,
        text=True,
        timeout=60,
    )
    if res.returncode != 0:
        raise RuntimeError(f"compile failed for {src_path.name}: {res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def check_zero_libc(elf: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True).stdout
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def run_elf(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:
    res = subprocess.run(
        [str(elf)],
        input=struct.pack("<6q", op, a, b, c, d, e),
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    if res.returncode != 0:
        raise RuntimeError(f"unexpected rc={res.returncode} for {(op, a, b, c, d, e)}")
    return struct.unpack("<q", res.stdout[:8])[0]


def run_elf_rc(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:
    res = subprocess.run(
        [str(elf)],
        input=struct.pack("<6q", op, a, b, c, d, e),
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    return res.returncode


def unpack_response(w: int) -> tuple[int, int, int, int, int]:
    code = w & 0xFFFF
    disp = (w >> 16) & 0xF
    http_st = (w >> 20) & 0x3FF
    next_st = (w >> 30) & 0xF
    dom = (w >> 34) & 0xF
    return code, disp, http_st, next_st, dom


def py_domain(code: int) -> int:
    if code == 0:
        return 0
    if 1 <= code <= 4:
        return 1
    if (101 <= code <= 107) or code == 201:
        return 2
    if (301 <= code <= 308) or code == 399:
        return 3
    if (401 <= code <= 408) or code == 499:
        return 4
    if (501 <= code <= 508) or code == 599:
        return 5
    if (601 <= code <= 608) or code == 699:
        return 6
    return 99


def py_retryable(code: int) -> int:
    return 1 if code in (1, 3, 306, 307, 606) else 0


def py_http_status(code: int) -> int:
    if code == 0:
        return 200
    if code == 1:
        return 503
    if code == 2:
        return 502
    if code == 3:
        return 504
    if code == 4:
        return 500
    if 101 <= code <= 107:
        return 400
    if code == 201:
        return 501
    if code == 306:
        return 429
    if code == 307:
        return 504
    if 301 <= code <= 308:
        return 400
    if code == 399:
        return 501
    if code == 407:
        return 413
    if 401 <= code <= 408:
        return 400
    if code == 499:
        return 501
    if code in (505, 508):
        return 409
    if code == 507:
        return 500
    if 501 <= code <= 506:
        return 400
    if code == 599:
        return 501
    if code == 606:
        return 429
    if code == 608:
        return 409
    if 601 <= code <= 607:
        return 400
    if code == 699:
        return 501
    return 500


def py_normalize_expected(svc_id: int, raw_code: int, cur_st: int, peer_bp: int, retry_cnt: int, max_retries: int = 3):
    if not (1 <= svc_id <= 4):
        eff = 603
    elif not (0 <= cur_st <= 8):
        eff = 699
    elif peer_bp != 0:
        eff = 606
    else:
        eff = 0 if raw_code == 0 else (raw_code if py_domain(raw_code) != 99 else 999)
    dom = py_domain(eff)
    dom_n = 15 if dom == 99 else (dom & 15)
    http_st = py_http_status(eff)
    can_retry = 1 if (py_retryable(eff) == 1 and 0 <= retry_cnt < max_retries) else 0
    disp = 0 if eff == 0 else (1 if can_retry == 1 else 2)
    next_st = 6 if eff == 0 else (8 if can_retry == 1 else 7)
    return eff, disp, http_st, next_st, dom_n


def run_unit_tests(elf: Path) -> int:
    passed = 0
    # 1. Self-test & unknown op
    assert run_elf(elf, 10, 42) == 0, "selftest failed"
    passed += 1
    assert run_elf(elf, 99, 0) == 699, "unknown op must fail-closed with 699"
    passed += 1
    # 2. Negative arg fail-closed rc=3
    assert run_elf_rc(elf, 1, -1, 1, 64, 96, 0) == 3, "negative sentinel must return rc=3"
    passed += 1

    # 3. Frame ingest (op=1 with injected magic, op=11 with explicit magic)
    frame_cases = [
        (1, 1, 1, 64, 96, 0, 0),
        (1, 1, 4, 0, 32, 15, 0),
        (1, 2, 1, 64, 96, 0, 602),
        (1, 1, 0, 64, 96, 0, 603),
        (1, 1, 5, 64, 96, 0, 603),
        (1, 1, 2, 64, 96, 16, 603),
        (1, 1, 2, 64, 95, 0, 607),
        (1, 1, 2, 20000000, 30000000, 0, 604),
        (11, 12345, 1, 1, 64, 96, 601),
        (11, MAGIC, 1, 1, 64, 96, 0),
    ]
    for op, a, b, c, d, e, exp in frame_cases:
        got = run_elf(elf, op, a, b, c, d, e)
        if got != exp:
            raise RuntimeError(f"FRAME {(op, a, b, c, d, e)}: got={got} exp={exp}")
        passed += 1

    # 4. Backpressure + seq monotonicity (op=2, op=12)
    bp_cases = [
        (2, 10, 100, 0, 0, 1, 0),
        (2, 80, 100, 0, 0, 1, 1),
        (2, 100, 100, 0, 0, 1, 606),
        (2, 10, 100, 1, 0, 1, 606),
        (2, 10, 100, 0, 4, 1, 606),
        (2, 10, 100, 0, 16, 1, 603),
        (12, 10, 100, 5, 5, 0, 608),
        (12, 10, 100, 10, 9, 0, 608),
        (12, 10, 100, 10, 11, 0, 0),
    ]
    for op, a, b, c, d, e, exp in bp_cases:
        got = run_elf(elf, op, a, b, c, d, e)
        if got != exp:
            raise RuntimeError(f"BP {(op, a, b, c, d, e)}: got={got} exp={exp}")
        passed += 1

    # 5. Routing: RPC/net (op=3), HTTP (op=4,13), KV (op=5), IO_CTRL (op=6,14)
    route_cases = [
        # RPC/net
        (3, 2, 8080, 4, 4, 5, 0),
        (3, 3, 443, 16, 1, 2, 0),
        (3, 1, 0, 32, 0, 1, 0),
        (3, 4, 80, 4, 4, 5, 301),
        (3, 2, 8080, 4, 0, 5, 302),
        (3, 2, 0, 4, 4, 5, 303),
        (3, 2, 8080, 16, 4, 5, 305),
        # HTTP
        (4, 1, 11, 16, 256, 0, 0),
        (4, 3, 11, 16, 256, 1024, 0),
        (4, 9, 11, 16, 256, 0, 401),
        (4, 1, 20, 16, 256, 0, 402),
        (4, 1, 11, 0, 256, 0, 403),
        (4, 1, 11, 16, 40000, 0, 404),
        (4, 1, 11, 16, 256, 10, 407),
        (13, 1, 11, 16, 256, 1, 405),
        # KV (from_st fixed to 3=ACTIVE)
        (5, 2, 16, 64, 104, 4, 0),
        (5, 1, 16, 0, 40, 5, 0),
        (5, 9, 16, 0, 40, 5, 503),
        (5, 1, 16, 1, 50, 5, 504),
        (5, 2, 16, 64, 103, 4, 506),
        (5, 2, 16, 64, 104, 2, 507),
        # IO_CTRL
        (6, 4, 64, 128, 500, 1, 0),
        (6, 4, 64, 128, 99999999, 1, 3),
        (6, 4, 128, 64, 500, 1, 4),
        (14, 4, 64, 128, 1, 0, 2),
        (14, 4, 64, 128, 1, -11, 1),
        (14, 4, 64, 128, 1, -110, 3),
        (14, 4, 64, 128, 1, -9, 4),
    ]
    for op, a, b, c, d, e, exp in route_cases:
        got = run_elf(elf, op, a, b, c, d, e)
        if got != exp:
            raise RuntimeError(f"ROUTE {(op, a, b, c, d, e)}: got={got} exp={exp}")
        passed += 1

    # 6. FSM transitions (op=9)
    fsm_cases = [
        (0, 1, 0), (1, 2, 0), (2, 3, 0), (3, 4, 0), (4, 5, 0), (5, 6, 0),
        (6, 0, 0), (7, 0, 0), (8, 1, 0), (8, 7, 0), (2, 8, 0), (5, 7, 0),
        (0, 6, 702), (1, 5, 702), (6, 5, 702), (9, 0, 702),
    ]
    for a, b, exp in fsm_cases:
        got = run_elf(elf, 9, a, b)
        if got != exp:
            raise RuntimeError(f"FSM {(a, b)}: got={got} exp={exp}")
        passed += 1

    return passed


def run_fuzz_tests(elf: Path, n_vectors: int = 220) -> int:
    rng = random.Random(20261226)
    known_codes = [
        0, 1, 2, 3, 4,
        101, 102, 107, 201,
        301, 302, 303, 304, 305, 306, 307, 308, 399,
        401, 402, 403, 404, 405, 406, 407, 408, 499,
        501, 502, 503, 504, 505, 506, 507, 508, 599,
        601, 602, 603, 604, 605, 606, 607, 608, 699,
        777, 888, 999,
    ]
    passed = 0
    for i in range(n_vectors):
        mode = i % 3
        if mode == 0:
            # op=7: sdsp_normalize_response against reference Python oracle
            svc_id = rng.choice([0, 1, 2, 3, 4, 5])
            raw_code = rng.choice(known_codes)
            cur_st = rng.choice([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
            peer_bp = rng.choice([0, 0, 0, 1])
            retry_cnt = rng.choice([0, 1, 2, 3, 4])
            got_w = run_elf(elf, 7, svc_id, raw_code, cur_st, peer_bp, retry_cnt)
            got = unpack_response(got_w)
            exp = py_normalize_expected(svc_id, raw_code, cur_st, peer_bp, retry_cnt, 3)
            if got != exp:
                raise RuntimeError(f"FUZZ_NORM[{i}] {(svc_id, raw_code, cur_st, peer_bp, retry_cnt)}: got={got} exp={exp}")
        elif mode == 1:
            # op=15: end-to-end dispatch pipeline (max_depth=100)
            svc_id = rng.choice([0, 1, 2, 3, 4, 5])
            plen = rng.choice([0, 16, 64, 512, 20000000])
            avail = plen + rng.choice([0, 16, 31, 32, 64])
            depth = rng.choice([0, 10, 79, 80, 99, 100, 120])
            sub_code = rng.choice(known_codes)
            got_w = run_elf(elf, 15, svc_id, plen, avail, depth, sub_code)
            got = unpack_response(got_w)
            if not (1 <= svc_id <= 4):
                fe = 603
            elif plen < 0 or plen > 16777216:
                fe = 604
            elif avail < 32 + plen:
                fe = 607
            else:
                fe = 0
            if fe != 0:
                eff = fe
            elif depth >= 100:
                eff = 606
            else:
                eff = sub_code
            exp = py_normalize_expected(svc_id, eff, 5, 0, 0, 3)
            if got != exp:
                raise RuntimeError(f"FUZZ_PIPE[{i}] {(svc_id, plen, avail, depth, sub_code)}: got={got} exp={exp}")
        else:
            # op=8: full valid/bp dispatch pipeline + determinism repeat check
            svc_id = rng.choice([1, 2, 3, 4])
            plen = rng.randint(0, 1024)
            avail = plen + rng.choice([20, 32, 64])
            max_depth = rng.choice([10, 50, 100])
            depth = rng.randint(0, max_depth + 10)
            w1 = run_elf(elf, 8, svc_id, plen, avail, depth, max_depth)
            w2 = run_elf(elf, 8, svc_id, plen, avail, depth, max_depth)
            if w1 != w2:
                raise RuntimeError(f"FUZZ_NONDET[{i}]: {w1} != {w2}")
            code, disp, http_st, next_st, _ = unpack_response(w1)
            if avail < 32 + plen:
                assert (code, disp, http_st, next_st) == (607, 2, 400, 7)
            elif depth >= max_depth:
                assert (code, disp, http_st, next_st) == (606, 1, 429, 8)
            else:
                assert (code, disp, http_st, next_st) == (0, 0, 200, 6)
        passed += 1
    return passed


def main() -> None:
    tmp_files: list[Path] = []
    try:
        fn_count, max_args = check_no_collisions()
        elf1 = Path("/tmp/gs_svc_dispatch.elf")
        elf2 = Path("/tmp/gs_svc_dispatch_det.elf")
        tmp_files.extend([elf1, elf2])

        compile_gs(SRC, elf1)
        compile_gs(SRC, elf2)
        h1, h2 = sha256_file(elf1), sha256_file(elf2)
        if h1 != h2:
            raise RuntimeError(f"NON_DET: {h1} != {h2}")

        i, d, n = check_zero_libc(elf1)
        if (i, d, n) != (0, 0, 0):
            raise RuntimeError(f"NOT_ZERO_LIBC: INTERP={i} DYN={d} NEEDED={n}")

        unit_pass = run_unit_tests(elf1)
        fuzz_pass = run_fuzz_tests(elf1, 220)
        total = unit_pass + fuzz_pass
        print(
            f"SERVICE_DISPATCH: FN_COUNT={fn_count} MAX_ARGS={max_args} "
            f"ELF_BYTES={elf1.stat().st_size} SHA256={h1[:12]} "
            f"DET=true INTERP={i} DYN_SEC={d} NEEDED={n} "
            f"COLLISIONS=0 UNIT={unit_pass}/{unit_pass} FUZZ={fuzz_pass}/{fuzz_pass} "
            f"TOTAL={total}/{total} PASS"
        )
    finally:
        for p in tmp_files:
            if p.exists():
                p.unlink()


if __name__ == "__main__":
    main()
