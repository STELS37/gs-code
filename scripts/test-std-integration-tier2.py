#!/usr/bin/env python3
"""Verify pure-GS zero-libc replacements for retired Tier 2 integration/*.mjs files.

Covers the 9 retired Tier 2 modules (wave 1):
  - integration/http/frontend.mjs           -> gs_http_frontend_observer.gs (SHA256SUMS + static contract)
  - integration/http/verify.mjs             -> gs_http_wallet_client.gs (SHA256SUMS + static contract)
  - integration/native-app/chromium.mjs     -> native_app_runtime_logic_gs.gs (mode=3,4,8)
  - integration/native-app/desktop.mjs      -> native_app_model_invariants_gs.gs (mode=0..5,8)
  - integration/native-app/keyed.mjs        -> native_app_keyed_order.gs (mode=0,1) + model_invariants (mode=6,7)
  - integration/native-app/viewport.mjs     -> native_app_runtime_logic_gs.gs (mode=0..2,8)
  - integration/native-app/visual-knowledge.mjs -> native_app_runtime_logic_gs.gs (mode=7,8)
  - integration/native-app/visual-review.mjs    -> native_app_visual_assess.gs (mode=0..3)
  - integration/native-app/visual-revision.mjs  -> native_app_runtime_logic_gs.gs (mode=7,8)

Builds temporary zero-libc ELF64 binaries strictly into /tmp/ and removes them in finally:.
"""
import hashlib
import os
import re
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"

NATIVE_CORES = [
    (
        "native_app_runtime_logic_gs",
        ROOT / "integration" / "native-app" / "zero-libc" / "native_app_runtime_logic_gs.gs",
        8,
        10,
    ),
    (
        "native_app_model_invariants_gs",
        ROOT / "integration" / "native-app" / "zero-libc" / "native_app_model_invariants_gs.gs",
        8,
        10,
    ),
    (
        "native_app_visual_assess",
        ROOT / "integration" / "native-app" / "zero-libc" / "native_app_visual_assess.gs",
        3,
        5,
    ),
]

KEYED_ORDER_GS = ROOT / "integration" / "native-app" / "zero-libc" / "native_app_keyed_order.gs"

HTTP_GS_FILES = [
    ROOT / "integration" / "http" / "zero-libc" / "gs_http_frontend_observer.gs",
    ROOT / "integration" / "http" / "zero-libc" / "gs_http_wallet_client.gs",
]


def sha256_file(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def check_static_contract(path: Path) -> tuple[int, int]:
    src = path.read_text(encoding="utf-8")
    fns = re.findall(r"^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)", src, re.M)
    names = [n for n, _ in fns]
    if len(names) != len(set(names)):
        dups = sorted({n for n in names if names.count(n) > 1})
        raise RuntimeError(f"DUPLICATE_FN_NAMES in {path.name}: {dups}")
    max_args = 0
    for name, params in fns:
        argc = 0 if not params.strip() else len([p for p in params.split(",") if p.strip()])
        max_args = max(max_args, argc)
    return len(names), max_args


def compile_frame_abi(src: Path, out_path: Path) -> None:
    res = subprocess.run(
        [
            "bash",
            str(COMPILER),
            str(src),
            str(out_path),
            "--ordinal", "-1",
            "--regions", "1",
            "--scalars", "0",
            "--geo", "64,0,0,0,0,0,0,0",
            "--region-result",
        ],
        capture_output=True,
        text=True,
        timeout=90,
    )
    if res.returncode != 0:
        raise RuntimeError(f"compile failed for {src.name}: {res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def check_zero_libc(elf: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True, check=True).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True, check=True).stdout
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def run_region_elf(elf: Path, words: list[int]) -> list[int]:
    padded = words + [0] * (64 - len(words))
    payload = struct.pack("<Q", len(padded)) + struct.pack("<" + "i" * len(padded), *padded)
    res = subprocess.run(
        [str(elf)],
        input=payload,
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    if res.returncode != 0:
        raise RuntimeError(f"unexpected rc={res.returncode} for {elf.name} words={words[:8]}")
    if len(res.stdout) < 16:
        raise RuntimeError(f"short stdout ({len(res.stdout)} B) for {elf.name}")
    nwords = min(8, len(res.stdout) // 4)
    return list(struct.unpack("<" + "i" * nwords, res.stdout[: nwords * 4]))


def check_http_sha_manifests() -> int:
    sums_path = ROOT / "integration" / "http" / "zero-libc" / "SHA256SUMS"
    expected: dict[str, str] = {}
    for line in sums_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        digest, fname = line.split(None, 1)
        expected[fname.strip()] = digest.strip()
    checked = 0
    for gs_path in HTTP_GS_FILES:
        check_static_contract(gs_path)
        want = expected.get(gs_path.name)
        if not want:
            raise RuntimeError(f"MISSING_SHA_ENTRY: {gs_path.name}")
        got = sha256_file(gs_path)
        if got != want:
            raise RuntimeError(f"SHA_MISMATCH for {gs_path.name}: {got} != {want}")
        checked += 1
    return checked


def main() -> None:
    tmp_files: list[Path] = []
    try:
        http_checked = check_http_sha_manifests()
        total_selftest = 0

        for name, gs_path, selftest_mode, want_passed in NATIVE_CORES:
            check_static_contract(gs_path)
            e1 = Path(f"/tmp/gs_t2_{name}_1.elf")
            e2 = Path(f"/tmp/gs_t2_{name}_2.elf")
            tmp_files.extend([e1, e2])

            compile_frame_abi(gs_path, e1)
            compile_frame_abi(gs_path, e2)
            h1, h2 = sha256_file(e1), sha256_file(e2)
            if h1 != h2:
                raise RuntimeError(f"NON_DET for {name}: {h1} != {h2}")
            i, d, n = check_zero_libc(e1)
            if (i, d, n) != (0, 0, 0):
                raise RuntimeError(f"NOT_ZERO_LIBC for {name}: INTERP={i} DYN={d} NEEDED={n}")

            out = run_region_elf(e1, [selftest_mode])
            if out[0] != 0 or out[1] != want_passed:
                raise RuntimeError(f"SELFTEST_FAIL for {name}: out={out[:4]} want=(0, {want_passed})")
            total_selftest += want_passed
            print(f"PASS: {name} DET=true sha12={h1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 selftest={out[1]}/{want_passed}")

        # keyed_order core (mode=0 dedup, mode=1 diff)
        check_static_contract(KEYED_ORDER_GS)
        k1 = Path("/tmp/gs_t2_keyed_order_1.elf")
        k2 = Path("/tmp/gs_t2_keyed_order_2.elf")
        tmp_files.extend([k1, k2])
        compile_frame_abi(KEYED_ORDER_GS, k1)
        compile_frame_abi(KEYED_ORDER_GS, k2)
        kh1, kh2 = sha256_file(k1), sha256_file(k2)
        if kh1 != kh2:
            raise RuntimeError(f"NON_DET for keyed_order: {kh1} != {kh2}")
        ki, kd, kn = check_zero_libc(k1)
        if (ki, kd, kn) != (0, 0, 0):
            raise RuntimeError(f"NOT_ZERO_LIBC for keyed_order: INTERP={ki} DYN={kd} NEEDED={kn}")

        dedup_out = run_region_elf(k1, [0, 5, 10, 20, 10, 30, 20])
        if dedup_out[0] != 0 or dedup_out[1] != 3:
            raise RuntimeError(f"KEYED_DEDUP_FAIL: {dedup_out[:4]}")
        diff_out = run_region_elf(k1, [1, 3, 3, 1, 2, 3, 2, 3, 4])
        if diff_out[0] != 0 or diff_out[1:4] != [2, 1, 1]:
            raise RuntimeError(f"KEYED_DIFF_FAIL: {diff_out[:4]}")
        total_selftest += 2
        print(f"PASS: native_app_keyed_order DET=true sha12={kh1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 cases=2/2")
        print(f"PASS: integration_http_gs_manifests={http_checked}/2 TOTAL_CASES={total_selftest} OK")
    finally:
        for p in tmp_files:
            try:
                p.unlink(missing_ok=True)
            except OSError:
                pass


if __name__ == "__main__":
    main()
