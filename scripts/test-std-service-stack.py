#!/usr/bin/env python3
"""Verify std/service_error.gs and std/service_frame.gs without committing any .elf to Git."""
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
    ("service_error", STD_DIR / "service_error.gs"),
    ("service_frame", STD_DIR / "service_frame.gs"),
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


def run_elf_rc(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:
    res = subprocess.run(
        [str(elf)],
        input=struct.pack("<6q", op, a, b, c, d, e),
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    return res.returncode


def run_error_tests(elf: Path) -> int:
    cases = [
        # op 1: serr_domain
        (1, 0, 0, 0, 0, 0, 0),
        (1, 1, 0, 0, 0, 0, 1),
        (1, 4, 0, 0, 0, 0, 1),
        (1, 101, 0, 0, 0, 0, 2),
        (1, 107, 0, 0, 0, 0, 2),
        (1, 201, 0, 0, 0, 0, 2),
        (1, 301, 0, 0, 0, 0, 3),
        (1, 308, 0, 0, 0, 0, 3),
        (1, 399, 0, 0, 0, 0, 3),
        (1, 401, 0, 0, 0, 0, 4),
        (1, 408, 0, 0, 0, 0, 4),
        (1, 499, 0, 0, 0, 0, 4),
        (1, 501, 0, 0, 0, 0, 5),
        (1, 508, 0, 0, 0, 0, 5),
        (1, 599, 0, 0, 0, 0, 5),
        (1, 601, 0, 0, 0, 0, 6),
        (1, 608, 0, 0, 0, 0, 6),
        (1, 699, 0, 0, 0, 0, 6),
        (1, 777, 0, 0, 0, 0, 99),
        (1, 99999, 0, 0, 0, 0, 99),
        # op 2: serr_is_known
        (2, 0, 0, 0, 0, 0, 1),
        (2, 306, 0, 0, 0, 0, 1),
        (2, 406, 0, 0, 0, 0, 1),
        (2, 608, 0, 0, 0, 0, 1),
        (2, 999, 0, 0, 0, 0, 0),
        (2, 200, 0, 0, 0, 0, 0),
        # op 3: serr_retryable
        (3, 0, 0, 0, 0, 0, 0),
        (3, 1, 0, 0, 0, 0, 1),
        (3, 3, 0, 0, 0, 0, 1),
        (3, 306, 0, 0, 0, 0, 1),
        (3, 307, 0, 0, 0, 0, 1),
        (3, 606, 0, 0, 0, 0, 1),
        (3, 405, 0, 0, 0, 0, 0),
        (3, 505, 0, 0, 0, 0, 0),
        (3, 777, 0, 0, 0, 0, 0),
        # op 4: serr_severity
        (4, 0, 0, 0, 0, 0, 0),
        (4, 1, 0, 0, 0, 0, 1),
        (4, 306, 0, 0, 0, 0, 1),
        (4, 401, 0, 0, 0, 0, 2),
        (4, 405, 0, 0, 0, 0, 3),
        (4, 406, 0, 0, 0, 0, 3),
        (4, 501, 0, 0, 0, 0, 3),
        (4, 505, 0, 0, 0, 0, 3),
        (4, 508, 0, 0, 0, 0, 3),
        (4, 601, 0, 0, 0, 0, 3),
        (4, 605, 0, 0, 0, 0, 3),
        (4, 608, 0, 0, 0, 0, 3),
        (4, 4, 0, 0, 0, 0, 4),
        (4, 302, 0, 0, 0, 0, 4),
        (4, 507, 0, 0, 0, 0, 4),
        (4, 399, 0, 0, 0, 0, 4),
        (4, 777, 0, 0, 0, 0, 4),
        # op 5: serr_fail_closed
        (5, 0, 0, 0, 0, 0, 0),
        (5, 306, 0, 0, 0, 0, 1),
        (5, 606, 0, 0, 0, 0, 1),
        (5, 405, 0, 0, 0, 0, 2),
        (5, 505, 0, 0, 0, 0, 2),
        (5, 777, 0, 0, 0, 0, 2),
        # op 6: serr_http_status
        (6, 0, 0, 0, 0, 0, 200),
        (6, 1, 0, 0, 0, 0, 503),
        (6, 3, 0, 0, 0, 0, 504),
        (6, 102, 0, 0, 0, 0, 400),
        (6, 306, 0, 0, 0, 0, 429),
        (6, 407, 0, 0, 0, 0, 413),
        (6, 505, 0, 0, 0, 0, 409),
        (6, 599, 0, 0, 0, 0, 501),
        (6, 606, 0, 0, 0, 0, 429),
        (6, 608, 0, 0, 0, 0, 409),
        (6, 777, 0, 0, 0, 0, 500),
        # op 7: serr_normalize
        (7, 4, 406, 0, 0, 0, 406),
        (7, 3, 406, 0, 0, 0, 999),
        (7, 5, 0, 0, 0, 0, 0),
        (7, 9, 301, 0, 0, 0, 999),
        # op 8: selftest + unknown op
        (8, 42, 0, 0, 0, 0, 0),
        (99, 0, 0, 0, 0, 0, 999),
    ]
    for op, a, b, c, d, e, exp in cases:
        got = run_elf(elf, op, a, b, c, d, e)
        if got != exp:
            raise RuntimeError(f"SERR FAIL {(op, a, b, c, d, e)}: got={got} exp={exp}")
    neg_rc = run_elf_rc(elf, 1, -5, 0, 0, 0, 0)
    if neg_rc != 3:
        raise RuntimeError(f"SERR NEG FAIL: expected rc=3, got={neg_rc}")
    return len(cases) + 1


def run_frame_tests(elf: Path) -> int:
    MAGIC = 1196639826  # "GSFR" 0x47534652
    ck1 = run_elf(elf, 3, 1, 1, 10, 64, 0)
    ck2 = run_elf(elf, 3, 1, 1, 11, 64, 0)
    if ck1 <= 0 or ck2 <= 0 or ck1 == ck2:
        raise RuntimeError(f"SFRM bad checksum outputs: ck1={ck1} ck2={ck2}")
    # Determinism check on checksum
    ck1_again = run_elf(elf, 3, 1, 1, 10, 64, 0)
    if ck1 != ck1_again:
        raise RuntimeError(f"SFRM non-det checksum: {ck1} != {ck1_again}")

    cases = [
        # op 1: sfrm_check_envelope
        (1, MAGIC, 1, 1, 0, 0, 0),
        (1, MAGIC, 1, 2, 1, 0, 0),
        (1, MAGIC, 1, 3, 2, 0, 0),
        (1, MAGIC, 1, 4, 15, 0, 0),
        (1, 12345, 1, 1, 0, 0, 601),
        (1, MAGIC, 2, 1, 0, 0, 602),
        (1, MAGIC, 1, 0, 0, 0, 603),
        (1, MAGIC, 1, 5, 0, 0, 603),
        (1, MAGIC, 1, 1, 16, 0, 603),
        (1, MAGIC, 1, 1, -1, 0, 603),
        # op 2: sfrm_check_bounds
        (2, 1, 0, 32, 0, 0, 0),
        (2, 2, 64, 96, 0, 0, 0),
        (2, 2, 64, 95, 0, 0, 607),
        (2, 2, -1, 96, 0, 0, 604),
        (2, 2, 20000000, 30000000, 0, 0, 604),
        (2, 9, 64, 96, 0, 0, 603),
        (2, 1, 64, 96, 32, 0, 603),
        # op 4: sfrm_check_integrity
        (4, ck1, ck1, 9, 10, 0, 0),
        (4, ck1, ck1 + 1, 9, 10, 0, 605),
        (4, 0, 0, 9, 10, 0, 605),
        (4, ck1, ck1, 10, 10, 0, 608),
        (4, ck1, ck1, 10, 9, 0, 608),
        (4, ck1, ck1, -1, 5, 0, 608),
        # op 5: sfrm_check_backpressure
        (5, 10, 100, 0, 0, 0, 0),
        (5, 79, 100, 0, 0, 0, 0),
        (5, 80, 100, 0, 0, 0, 1),
        (5, 99, 100, 0, 0, 0, 1),
        (5, 100, 100, 0, 0, 0, 606),
        (5, 10, 100, 1, 0, 0, 606),
        (5, 10, 100, 0, 4, 0, 606),
        (5, 10, 0, 0, 0, 0, 606),
        (5, 10, 100, 0, 16, 0, 603),
        # op 6: sfrm_check_full_header (magic injected)
        (6, 1, 3, 16, 48, 2, 0),
        (6, 1, 3, 16, 47, 2, 607),
        (6, 2, 3, 16, 48, 2, 602),
        (6, 1, 9, 16, 48, 2, 603),
        # op 7: selftest + unknown op
        (7, 42, 0, 0, 0, 0, 0),
        (99, 0, 0, 0, 0, 0, 699),
    ]
    for op, a, b, c, d, e, exp in cases:
        got = run_elf(elf, op, a, b, c, d, e)
        if got != exp:
            raise RuntimeError(f"SFRM FAIL {(op, a, b, c, d, e)}: got={got} exp={exp}")
    neg_rc = run_elf_rc(elf, 5, -1, 100, 0, 0, 0)
    if neg_rc != 3:
        raise RuntimeError(f"SFRM NEG FAIL: expected rc=3, got={neg_rc}")
    return len(cases) + 3  # +2 checksum sanity/det + 1 neg rc=3 fail-closed


def main() -> None:
    tmp_files: list[Path] = []
    try:
        stats = check_no_collisions()
        runners = {
            "service_error": run_error_tests,
            "service_frame": run_frame_tests,
        }
        total_tests = 0
        for key, src_path in MODULES:
            elf1 = Path(f"/tmp/gs_stk_{key}.elf")
            elf2 = Path(f"/tmp/gs_stk_{key}_det.elf")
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

        print(f"SUMMARY: MODULES=2/2 COLLISIONS=0 TOTAL_TESTS={total_tests}/{total_tests} PASS")
    finally:
        for p in tmp_files:
            if p.exists():
                p.unlink()


if __name__ == "__main__":
    main()
