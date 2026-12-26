#!/usr/bin/env python3
"""Verify std/{net,http,kv}_contract.gs without committing any derived .elf to Git."""
import hashlib
import os
import re
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STD_DIR = ROOT / "std"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"

MODULES = [
    ("net", STD_DIR / "net_contract.gs"),
    ("http", STD_DIR / "http_contract.gs"),
    ("kv", STD_DIR / "kv_contract.gs"),
]

FN_RE = re.compile(r"^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)", re.M)


def sha256_file(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def extract_fns(src: str) -> list[tuple[str, int]]:
    out: list[tuple[str, int]] = []
    for name, params in FN_RE.findall(src):
        argc = 0 if not params.strip() else len([p for p in params.split(",") if p.strip()])
        out.append((name, argc))
    return out


def check_no_collisions() -> dict[str, tuple[int, int]]:
    existing: dict[str, str] = {}
    new_paths = {p.resolve() for _, p in MODULES}
    for p in sorted(STD_DIR.glob("*.gs")):
        if p.resolve() in new_paths:
            continue
        for name, _ in extract_fns(p.read_text()):
            if name != "main":
                existing[name] = p.name

    seen_new: dict[str, str] = {}
    stats: dict[str, tuple[int, int]] = {}
    for key, path in MODULES:
        fns = extract_fns(path.read_text())
        local_seen: set[str] = set()
        max_args = 0
        for name, argc in fns:
            if argc > 6:
                raise RuntimeError(f"TOO_MANY_ARGS: {path.name}:{name} has {argc} > 6 args")
            max_args = max(max_args, argc)
            if name in local_seen:
                raise RuntimeError(f"LOCAL_DUP_FN: {path.name}:{name}")
            local_seen.add(name)
            if name != "main":
                if name in existing:
                    raise RuntimeError(f"STD_COLLISION: {path.name}:{name} collides with {existing[name]}")
                if name in seen_new:
                    raise RuntimeError(f"CROSS_MODULE_COLLISION: {path.name}:{name} collides with {seen_new[name]}")
                seen_new[name] = path.name
        stats[key] = (len(fns), max_args)
    return stats



def resolve_gen_dir() -> Path:
    for cand in (
        ROOT / ".gs-cache" / "cas",
        ROOT / "bootstrap" / "stages",
        ROOT / "selfhost-pure-gs" / "gen",
    ):
        if (cand / "native-source-inventory-builder-linux.elf").is_file():
            return cand
    return ROOT / "bootstrap" / "stages"


def compile_gs(src_path: Path, out_path: Path) -> None:
    res = subprocess.run(
        ["bash", str(COMPILER), str(src_path), str(out_path), "--regions", "0", "--scalars", "6"],
        capture_output=True,
        text=True,
        env={**os.environ, "GS_SELFHOST_GEN_DIR": str(resolve_gen_dir())},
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
        raise RuntimeError(f"unexpected rc={res.returncode} for {elf.name} {(op, a, b, c, d, e)}")
    return struct.unpack("<q", res.stdout[:8])[0]


def run_net_tests(elf: Path) -> int:
    cases = [
        # (op, a, b, c, d, e, expected)
        (1, 0, 1, 0, 0, 0, 0),    # CLOSED -> INIT
        (1, 1, 2, 0, 0, 0, 0),    # INIT -> BOUND
        (1, 2, 3, 0, 0, 0, 0),    # BOUND -> LISTENING
        (1, 4, 5, 0, 0, 0, 0),    # CONNECTING -> ESTABLISHED
        (1, 5, 6, 0, 0, 0, 0),    # ESTABLISHED -> DRAINING
        (1, 6, 0, 0, 0, 0, 0),    # DRAINING -> CLOSED
        (1, 7, 0, 0, 0, 0, 0),    # ERROR -> CLOSED
        (1, 0, 5, 0, 0, 0, 302),  # illegal CLOSED -> ESTABLISHED
        (1, 7, 3, 0, 0, 0, 302),  # illegal ERROR -> LISTENING
        (1, 9, 0, 0, 0, 0, 302),  # invalid state
        (2, 1, 0, 64, 0, 0, 0),   # Unix valid
        (2, 2, 8080, 4, 0, 0, 0), # IPv4 valid
        (2, 3, 443, 16, 0, 0, 0), # IPv6 valid
        (2, 4, 80, 4, 0, 0, 301), # invalid family
        (2, 1, 80, 16, 0, 0, 303),# Unix non-zero port
        (2, 2, 0, 4, 0, 0, 303),  # TCP port 0
        (2, 2, 70000, 4, 0, 0, 303),
        (2, 2, 80, 16, 0, 0, 305),# IPv4 wrong len
        (2, 3, 80, 4, 0, 0, 305), # IPv6 wrong len
        (2, 1, 0, 200, 0, 0, 305),# Unix path too long
        (2, 2, 80, 4, 1, 0, 308), # forbidden flag
        (3, 1, 0, 0, 0, 0, 0),    # Unix MTU 0
        (3, 2, 1500, 0, 0, 0, 0), # IPv4 MTU
        (3, 2, 575, 0, 0, 0, 304),# IPv4 MTU too small
        (3, 3, 1280, 0, 0, 0, 0), # IPv6 min MTU
        (3, 3, 1200, 0, 0, 0, 304),
        (4, 10, 100, 1000, 0, 0, 0),   # OK
        (4, 80, 100, 1000, 0, 0, 1),   # SHED_SOFT
        (4, 100, 100, 1000, 0, 0, 2),  # REJECT_HARD
        (4, 10, 0, 1000, 0, 0, 306),   # bad queue_max
        (4, 10, 5000, 1000, 0, 0, 306),
        (4, 10, 100, -1, 0, 0, 0),     # infinite timeout OK
        (4, 10, 100, -2, 0, 0, 307),   # bad timeout
        (4, 10, 100, 100, 1, 0, 308),  # bad flag
        (5, 127, 0, 0, 1, 8080, 0),    # valid IPv4+port
        (5, 256, 0, 0, 1, 8080, 308),  # invalid octet
        (5, 127, 0, 0, 1, 0, 303),     # invalid port
        (6, 42, 0, 0, 0, 0, 0),        # selftest
        (99, 0, 0, 0, 0, 0, 399),      # unknown op
    ]
    for op, a, b, c, d, e, exp in cases:
        got = run_elf(elf, op, a, b, c, d, e)
        if got != exp:
            raise RuntimeError(f"NET FAIL {(op, a, b, c, d, e)}: got={got} exp={exp}")
    return len(cases)


def run_http_tests(elf: Path) -> int:
    cases = [
        (1, 1, 11, 16, 0, 0, 0),      # GET HTTP/1.1
        (1, 3, 10, 32, 0, 0, 0),      # POST HTTP/1.0
        (1, 0, 11, 16, 0, 0, 401),    # bad method
        (1, 8, 11, 16, 0, 0, 401),
        (1, 1, 20, 16, 0, 0, 402),    # bad version
        (1, 1, 11, 0, 0, 0, 403),     # empty target
        (1, 1, 11, 9000, 0, 0, 403),  # oversized target
        (1, 1, 11, 16, 1, 0, 403),    # bad target flags
        (2, 12, 1024, 0, 0, 0, 0),    # valid headers
        (2, 12, 1024, 1, 0, 0, 405),  # header injection flag
        (2, 101, 1024, 0, 0, 0, 404), # too many headers
        (2, 10, 40000, 0, 0, 0, 404), # header bytes exceeded
        (3, 0, 0, 0, 0, 0, 0),        # no body framing
        (3, 1, 1, 128, 0, 0, 0),      # valid CL
        (3, 0, 0, 0, 1, 1, 0),        # valid TE: chunked
        (3, 1, 1, 128, 1, 1, 406),    # smuggling: CL+TE
        (3, 1, 2, 128, 0, 0, 406),    # smuggling: duplicate CL
        (3, 1, 1, -5, 0, 0, 406),     # negative CL
        (3, 0, 0, 0, 1, 2, 406),      # invalid TE mode
        (3, 0, 1, 0, 0, 0, 406),      # inconsistent cl_count
        (4, 3, 2048, 8192, 0, 0, 0),  # POST body OK
        (4, 1, 0, 8192, 0, 0, 0),     # GET empty body OK
        (4, 1, 16, 8192, 0, 0, 407),  # GET non-empty body
        (4, 3, 9000, 8192, 0, 0, 407),# body > max
        (4, 3, 10, 8192, 1, 0, 405),  # forbidden flag
        (5, 200, 1, 0, 0, 0, 0),      # 200 with body
        (5, 204, 0, 0, 0, 0, 0),      # 204 no body
        (5, 204, 1, 0, 0, 0, 408),    # 204 with body
        (5, 304, 1, 0, 0, 0, 408),    # 304 with body
        (5, 101, 1, 0, 0, 0, 408),    # 1xx with body
        (5, 200, 1, 1, 0, 0, 408),    # HEAD with body
        (5, 99, 0, 0, 0, 0, 408),     # invalid status
        (5, 600, 0, 0, 0, 0, 408),
        (6, 42, 0, 0, 0, 0, 0),       # selftest
        (99, 0, 0, 0, 0, 0, 499),     # unknown op
    ]
    for op, a, b, c, d, e, exp in cases:
        got = run_elf(elf, op, a, b, c, d, e)
        if got != exp:
            raise RuntimeError(f"HTTP FAIL {(op, a, b, c, d, e)}: got={got} exp={exp}")
    return len(cases)


def run_kv_tests(elf: Path) -> int:
    MAGIC = 1196641110  # 0x47534B56 "GSKV"
    cases = [
        (1, MAGIC, 1, 1, 0, 0, 0),      # GET header
        (1, MAGIC, 1, 2, 0, 0, 0),      # PUT header
        (1, MAGIC, 1, 3, 0, 0, 0),      # DEL header
        (1, MAGIC, 1, 4, 0, 0, 0),      # SCAN header
        (1, 12345, 1, 2, 0, 0, 501),    # bad magic
        (1, MAGIC, 2, 2, 0, 0, 502),    # bad version
        (1, MAGIC, 1, 5, 0, 0, 503),    # bad op
        (1, MAGIC, 1, 2, 1, 0, 503),    # bad flags
        (2, 2, 16, 64, 104, 0, 0),      # PUT exact fit (24+16+64)
        (2, 1, 16, 0, 40, 0, 0),        # GET exact fit
        (2, 3, 16, 0, 40, 0, 0),        # DEL exact fit
        (2, 1, 16, 1, 60, 0, 504),      # GET non-zero val
        (2, 3, 16, 1, 60, 0, 504),      # DEL non-zero val
        (2, 2, 0, 64, 100, 0, 504),     # empty key
        (2, 2, 5000, 64, 8000, 0, 504), # key too long
        (2, 2, 16, 64, 103, 0, 506),    # truncated frame
        (3, 9999, 9999, 10, 11, 0, 0),  # valid CRC & seq
        (3, 9999, 8888, 10, 11, 0, 505),# CRC mismatch
        (3, 0, 0, 10, 11, 0, 505),      # zero CRC
        (3, 9999, 9999, 10, 10, 0, 508),# non-monotonic seq
        (3, 9999, 9999, 10, 9, 0, 508), # regressed seq
        (4, 0, 100, 65536, 0, 0, 0),    # valid SCAN
        (4, 0, 0, 65536, 0, 0, 504),    # limit 0
        (4, 0, 20000, 65536, 0, 0, 504),# limit > max
        (4, 0, 100, 0, 0, 0, 504),      # max_bytes 0
        (4, 0, 100, 65536, 1, 0, 503),  # bad flags
        (5, 0, 1, 0, 0, 0, 0),          # IDLE -> RECOVERING
        (5, 1, 2, 0, 0, 0, 0),          # RECOVERING -> REPLAYING
        (5, 2, 3, 0, 0, 0, 0),          # REPLAYING -> ACTIVE
        (5, 3, 4, 0, 0, 0, 0),          # ACTIVE -> COMPACTING
        (5, 4, 5, 0, 0, 0, 0),          # COMPACTING -> FLUSHING
        (5, 5, 3, 0, 0, 0, 0),          # FLUSHING -> ACTIVE
        (5, 6, 1, 0, 0, 0, 0),          # CORRUPT -> RECOVERING
        (5, 0, 3, 0, 0, 0, 507),        # illegal IDLE -> ACTIVE
        (5, 6, 3, 0, 0, 0, 507),        # illegal CORRUPT -> ACTIVE
        (5, 9, 0, 0, 0, 0, 507),        # invalid state
        (6, 42, 0, 0, 0, 0, 0),         # selftest
        (99, 0, 0, 0, 0, 0, 599),       # unknown op
    ]
    for op, a, b, c, d, e, exp in cases:
        got = run_elf(elf, op, a, b, c, d, e)
        if got != exp:
            raise RuntimeError(f"KV FAIL {(op, a, b, c, d, e)}: got={got} exp={exp}")
    return len(cases)


def main() -> None:
    tmp_files: list[Path] = []
    try:
        stats = check_no_collisions()
        runners = {
            "net": run_net_tests,
            "http": run_http_tests,
            "kv": run_kv_tests,
        }
        total_tests = 0
        for key, src_path in MODULES:
            elf1 = Path(f"/tmp/gs_svc_{key}.elf")
            elf2 = Path(f"/tmp/gs_svc_{key}_det.elf")
            tmp_files.extend([elf1, elf2])

            compile_gs(src_path, elf1)
            compile_gs(src_path, elf2)
            h1, h2 = sha256_file(elf1), sha256_file(elf2)
            if h1 != h2:
                raise RuntimeError(f"NON_DET for {key}: {h1} != {h2}")
            i, d, n = check_zero_libc(elf1)
            if (i, d, n) != (0, 0, 0):
                raise RuntimeError(f"NOT_ZERO_LIBC for {key}: INTERP={i} DYN={d} NEEDED={n}")

            passed = runners[key](elf1)
            total_tests += passed
            fn_count, max_args = stats[key]
            print(
                f"{key.upper()}: FN_COUNT={fn_count} MAX_ARGS={max_args} "
                f"ELF_BYTES={elf1.stat().st_size} SHA256={h1[:12]} "
                f"DET=true INTERP={i} DYN_SEC={d} NEEDED={n} TESTS={passed}/{passed} PASS"
            )

        print(f"SUMMARY: MODULES=3/3 COLLISIONS=0 TOTAL_TESTS={total_tests}/{total_tests} PASS")
    finally:
        for p in tmp_files:
            if p.exists():
                p.unlink()


if __name__ == "__main__":
    main()
