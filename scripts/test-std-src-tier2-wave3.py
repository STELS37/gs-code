#!/usr/bin/env python3
"""Verify pure-GS zero-libc replacements for retired Tier 2 src/*.mjs files (wave 3 final).

Covers the remaining 18 Tier 2 src/ modules to bring ORIGIN_MAIN_MJS_COUNT 23 -> 5 (Tier 3 only):
  - 12 policy cores from selfhost-pure-gs/gates/src-remaining-mjs-closeout/
  - 2 policy cores from selfhost-pure-gs/gates/src-adapters-policy-closeout/ (typescript, native-parser)
  - 3 core modules from selfhost-pure-gs/gates/src-residual-closeout/ (native-path, native-ordered-page, native-vector)
  - 1 core engine from selfhost-pure-gs/gates/evolution-engine-gs/ (evolution)
  + master gate src_remaining_mjs_master_gate.gs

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
REM_DIR = ROOT / "selfhost-pure-gs" / "gates" / "src-remaining-mjs-closeout"
AD_DIR = ROOT / "selfhost-pure-gs" / "gates" / "src-adapters-policy-closeout"
RES_DIR = ROOT / "selfhost-pure-gs" / "gates" / "src-residual-closeout"
EVO_DIR = ROOT / "selfhost-pure-gs" / "gates" / "evolution-engine-gs"

POLICY_TARGETS = [
    ("src/native-codegen.mjs", REM_DIR / "native_codegen_policy.gs"),
    ("src/native-language.mjs", REM_DIR / "native_language_policy.gs"),
    ("src/native-linear.mjs", REM_DIR / "native_linear_policy.gs"),
    ("src/native-machine-linux-frontend.mjs", REM_DIR / "native_machine_linux_frontend_policy.gs"),
    ("src/native-machine-linux.mjs", REM_DIR / "native_machine_linux_policy.gs"),
    ("src/native-parser-graph.mjs", REM_DIR / "native_parser_graph_policy.gs"),
    ("src/native-primary-directory.mjs", REM_DIR / "native_primary_directory_policy.gs"),
    ("src/native-proof.mjs", REM_DIR / "native_proof_policy.gs"),
    ("src/native-raster.mjs", REM_DIR / "native_raster_policy.gs"),
    ("src/native-record-buffer.mjs", REM_DIR / "native_record_buffer_policy.gs"),
    ("src/native-source-view.mjs", REM_DIR / "native_source_view_policy.gs"),
    ("src/snapshot.mjs", REM_DIR / "snapshot_policy.gs"),
    ("src/adapters/typescript.mjs", AD_DIR / "adapter_typescript_policy.gs"),
    ("src/native-parser.mjs", AD_DIR / "src_native_parser_policy.gs"),
]

MASTER_GATE = REM_DIR / "src_remaining_mjs_master_gate.gs"


def sha256_file(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def parse_policy_meta(gs_path: Path) -> tuple[int, int, int, int, int, int, int]:
    src = gs_path.read_text(encoding="utf-8")
    m_inv = re.search(
        r"Invariant:\s*loc=(\d+),\s*bytes=(\d+),\s*fns=(\d+),\s*classes=(\d+),\s*imports=(\d+)",
        src,
    )
    if not m_inv:
        raise RuntimeError(f"MISSING_INVARIANT in {gs_path}")
    loc, nbytes, fns, cls, imp = (int(x) for x in m_inv.groups())
    m_score = re.search(r"\(\(loc \* (\d+)\) \+ fns \+ (\d+)\)", src)
    if not m_score:
        raise RuntimeError(f"MISSING_SCORE_FORMULA in {gs_path}")
    mult, offset = int(m_score.group(1)), int(m_score.group(2))
    return loc, nbytes, fns, cls, imp, mult, offset


def compile_scalar(src: Path, out_path: Path, scalars: int = 8) -> None:
    res = subprocess.run(
        [
            "bash",
            str(COMPILER),
            str(src),
            str(out_path),
            "--ordinal", "-1",
            "--regions", "0",
            "--scalars", str(scalars),
            "--scalar-result",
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


def run_scalar(elf: Path, scalars: int, *args: int) -> int:
    padded = list(args) + [0] * (scalars - len(args))
    payload = struct.pack(f"<{scalars}q", *padded[:scalars])
    res = subprocess.run(
        [str(elf)],
        input=payload,
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    if res.returncode != 0:
        raise RuntimeError(f"unexpected rc={res.returncode} for {elf.name} args={args}")
    if len(res.stdout) != 8:
        raise RuntimeError(f"unexpected stdout len={len(res.stdout)} for {elf.name}")
    return struct.unpack("<q", res.stdout)[0]


def verify_det_zero_libc(gs_path: Path, tag: str, scalars: int, tmp_files: list[Path]) -> tuple[Path, str]:
    if not gs_path.is_file():
        raise RuntimeError(f"MISSING_GS: {gs_path}")
    e1 = Path(f"/tmp/gs_t2w3_{tag}_1.elf")
    e2 = Path(f"/tmp/gs_t2w3_{tag}_2.elf")
    tmp_files.extend([e1, e2])
    compile_scalar(gs_path, e1, scalars=scalars)
    compile_scalar(gs_path, e2, scalars=scalars)
    h1, h2 = sha256_file(e1), sha256_file(e2)
    if h1 != h2:
        raise RuntimeError(f"NON_DET for {gs_path.name}: {h1} != {h2}")
    i, d, n = check_zero_libc(e1)
    if (i, d, n) != (0, 0, 0):
        raise RuntimeError(f"NOT_ZERO_LIBC for {gs_path.name}: INTERP={i} DYN={d} NEEDED={n}")
    return e1, h1


def main() -> None:
    tmp_files: list[Path] = []
    unique_shas: set[str] = set()
    passed_checks = 0
    try:
        # 1. 14 policy-invariant cores
        for idx, (mjs_rel, gs_path) in enumerate(POLICY_TARGETS):
            loc, nbytes, fns, cls, imp, mult, offset = parse_policy_meta(gs_path)
            e1, h1 = verify_det_zero_libc(gs_path, f"pol_{idx}", 8, tmp_files)
            assert run_scalar(e1, 8, 0, loc, nbytes, fns, cls, imp) == 0, f"{mjs_rel} exact fail"
            assert run_scalar(e1, 8, 0, loc + 1, nbytes, fns, cls, imp) == 101, f"{mjs_rel} loc tamper fail"
            assert run_scalar(e1, 8, 0, loc, nbytes + 1, fns, cls, imp) == 102, f"{mjs_rel} bytes tamper fail"
            want_score = (loc * mult) + fns + offset
            assert run_scalar(e1, 8, 1, loc, fns) == want_score, f"{mjs_rel} score fail"
            assert run_scalar(e1, 8, 99, 0, 0) == 201, f"{mjs_rel} unknown op fail"
            unique_shas.add(h1)
            passed_checks += 5
            print(f"PASS: {gs_path.name} ({mjs_rel}) DET=true sha12={h1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 checks=5/5")

        # 2. src/native-path.mjs -> native_path_core.gs (3 scalars)
        gs_path = RES_DIR / "native_path_core.gs"
        e1, h1 = verify_det_zero_libc(gs_path, "path", 3, tmp_files)
        assert run_scalar(e1, 3, 0, 0, 0) == 0, "native-path selftest fail"
        assert run_scalar(e1, 3, 1, 2, 0) == 6, "native-path cubic arity fail"
        assert run_scalar(e1, 3, 2, 0, 0) == 1, "native-path move transition fail"
        assert run_scalar(e1, 3, 3, 0, 0) == 9302, "native-path core_id fail"
        assert run_scalar(e1, 3, 99, 0, 0) == 11, "native-path unknown mode fail"
        unique_shas.add(h1)
        passed_checks += 5
        print(f"PASS: {gs_path.name} (src/native-path.mjs) DET=true sha12={h1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 checks=5/5")

        # 3. src/native-ordered-page.mjs -> native_ordered_page_core.gs (5 scalars)
        gs_path = RES_DIR / "native_ordered_page_core.gs"
        e1, h1 = verify_det_zero_libc(gs_path, "opage", 5, tmp_files)
        assert run_scalar(e1, 5, 0, 0, 0, 0, 0) == 0, "native-ordered-page selftest fail"
        assert run_scalar(e1, 5, 1, 16, 1, 2, 8) == 0, "native-ordered-page valid guard fail"
        assert run_scalar(e1, 5, 1, 16, 1, 2, 9) == 25, "native-ordered-page oob tamper fail"
        assert run_scalar(e1, 5, 3, 0, 0, 0, 0) == 9303, "native-ordered-page core_id fail"
        assert run_scalar(e1, 5, 99, 0, 0, 0, 0) == 11, "native-ordered-page unknown mode fail"
        unique_shas.add(h1)
        passed_checks += 5
        print(f"PASS: {gs_path.name} (src/native-ordered-page.mjs) DET=true sha12={h1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 checks=5/5")

        # 4. src/native-vector.mjs -> native_vector_core.gs (6 scalars)
        gs_path = RES_DIR / "native_vector_core.gs"
        e1, h1 = verify_det_zero_libc(gs_path, "vec", 6, tmp_files)
        assert run_scalar(e1, 6, 0, 0, 0, 0, 0, 0) == 0, "native-vector selftest fail"
        assert run_scalar(e1, 6, 1, 150, 100, 0, 0, 0) == 100, "native-vector clamp fail"
        assert run_scalar(e1, 6, 2, 0, 1, 2, 3, 5) == 1, "native-vector vis fail"
        assert run_scalar(e1, 6, 3, 0, 0, 0, 0, 0) == 9301, "native-vector core_id fail"
        assert run_scalar(e1, 6, 99, 0, 0, 0, 0, 0) == 11, "native-vector unknown mode fail"
        unique_shas.add(h1)
        passed_checks += 5
        print(f"PASS: {gs_path.name} (src/native-vector.mjs) DET=true sha12={h1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 checks=5/5")

        # 5. src/evolution.mjs -> gs_evo_core_engine.gs (8 scalars)
        gs_path = EVO_DIR / "gs_evo_core_engine.gs"
        e1, h1 = verify_det_zero_libc(gs_path, "evo", 8, tmp_files)
        assert run_scalar(e1, 8, 1, 1, 0, 0, 1, 1, 1, 100) == 0, "evolution exact fail"
        assert run_scalar(e1, 8, 0, 1, 0, 0, 1, 1, 1, 100) == 11, "evolution schema tamper fail"
        assert run_scalar(e1, 8, 1, 1, 0, 0, 1, 1, 0, 100) == 19, "evolution store_path tamper fail"
        assert run_scalar(e1, 8, 1, 1, 0, 0, 1, 1, 1, 0) == 12, "evolution budget tamper fail"
        unique_shas.add(h1)
        passed_checks += 4
        print(f"PASS: {gs_path.name} (src/evolution.mjs) DET=true sha12={h1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 checks=4/4")

        # 6. Master gate for src-remaining-mjs-closeout (12 modules)
        m1, mh1 = verify_det_zero_libc(MASTER_GATE, "master", 8, tmp_files)
        assert run_scalar(m1, 8, 0, 12, 4095, 1, 1, 13, 23248) == 0, "master gate ok fail"
        assert run_scalar(m1, 8, 0, 11, 4095, 1, 1, 13, 23248) == 101, "master gate count tamper fail"
        assert run_scalar(m1, 8, 0, 12, 4094, 1, 1, 13, 23248) == 102, "master gate mask tamper fail"
        assert run_scalar(m1, 8, 1, 13, 0) == 1, "master gate summary fail"
        assert run_scalar(m1, 8, 99, 0) == 201, "master gate unknown op fail"
        unique_shas.add(mh1)
        passed_checks += 5
        print(f"PASS: {MASTER_GATE.name} DET=true sha12={mh1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 checks=5/5")

        print(f"PASS: src_tier2_wave3=18/18 UNIQUE_SHAS={len(unique_shas)}/19 TOTAL_CHECKS={passed_checks} OK")
    finally:
        for p in tmp_files:
            try:
                p.unlink(missing_ok=True)
            except OSError:
                pass


if __name__ == "__main__":
    main()
