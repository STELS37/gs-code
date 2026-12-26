#!/usr/bin/env python3
"""Verify pure-GS zero-libc replacements for retired Tier 2 src/*.mjs files (wave 2).

Covers 15 retired Tier 2 src/ modules:
  11 from selfhost-pure-gs/gates/src-remaining-mjs-w2-closeout/
  + 4 from selfhost-pure-gs/gates/src-adapters-policy-closeout/
  + master gate src_remaining_mjs_w2_master_gate.gs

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
W2_DIR = ROOT / "selfhost-pure-gs" / "gates" / "src-remaining-mjs-w2-closeout"
AD_DIR = ROOT / "selfhost-pure-gs" / "gates" / "src-adapters-policy-closeout"

TARGETS = [
    ("src/native-affine.mjs", W2_DIR / "native_affine_mjs_policy.gs"),
    ("src/native-curve.mjs", W2_DIR / "native_curve_policy.gs"),
    ("src/native-index-search.mjs", W2_DIR / "native_index_search_policy.gs"),
    ("src/native-layout.mjs", W2_DIR / "native_layout_mjs_policy.gs"),
    ("src/native-material.mjs", W2_DIR / "native_material_policy.gs"),
    ("src/native-motion.mjs", W2_DIR / "native_motion_mjs_policy.gs"),
    ("src/native-raster-geometry.mjs", W2_DIR / "native_raster_geometry_policy.gs"),
    ("src/native-raster-pixels.mjs", W2_DIR / "native_raster_pixels_policy.gs"),
    ("src/selfhost/bootstrap-targets.mjs", W2_DIR / "selfhost_bootstrap_targets_policy.gs"),
    ("src/selfhost/describe.mjs", W2_DIR / "selfhost_describe_policy.gs"),
    ("src/selfhost/modules.mjs", W2_DIR / "selfhost_modules_policy.gs"),
    ("src/graph.mjs", AD_DIR / "src_graph_policy.gs"),
    ("src/native-module-index.mjs", AD_DIR / "src_native_module_index_policy.gs"),
    ("src/native-semantics.mjs", AD_DIR / "src_native_semantics_policy.gs"),
    ("src/zero-dep-schema.mjs", AD_DIR / "src_zero_dep_schema_policy.gs"),
]

MASTER_GATE = W2_DIR / "src_remaining_mjs_w2_master_gate.gs"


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


def compile_scalar8(src: Path, out_path: Path) -> None:
    res = subprocess.run(
        [
            "bash",
            str(COMPILER),
            str(src),
            str(out_path),
            "--ordinal", "-1",
            "--regions", "0",
            "--scalars", "8",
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


def run_scalar8(elf: Path, *args: int) -> int:
    padded = list(args) + [0] * (8 - len(args))
    payload = struct.pack("<8q", *padded[:8])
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


def main() -> None:
    tmp_files: list[Path] = []
    unique_shas: set[str] = set()
    passed_checks = 0
    try:
        for idx, (mjs_rel, gs_path) in enumerate(TARGETS):
            if not gs_path.is_file():
                raise RuntimeError(f"MISSING_GS: {gs_path}")
            loc, nbytes, fns, cls, imp, mult, offset = parse_policy_meta(gs_path)
            e1 = Path(f"/tmp/gs_t2w2_{idx}_1.elf")
            e2 = Path(f"/tmp/gs_t2w2_{idx}_2.elf")
            tmp_files.extend([e1, e2])

            compile_scalar8(gs_path, e1)
            compile_scalar8(gs_path, e2)
            h1, h2 = sha256_file(e1), sha256_file(e2)
            if h1 != h2:
                raise RuntimeError(f"NON_DET for {gs_path.name}: {h1} != {h2}")
            i, d, n = check_zero_libc(e1)
            if (i, d, n) != (0, 0, 0):
                raise RuntimeError(f"NOT_ZERO_LIBC for {gs_path.name}: INTERP={i} DYN={d} NEEDED={n}")

            assert run_scalar8(e1, 0, loc, nbytes, fns, cls, imp) == 0, f"{mjs_rel} exact fail"
            assert run_scalar8(e1, 0, loc + 1, nbytes, fns, cls, imp) == 101, f"{mjs_rel} loc tamper fail"
            assert run_scalar8(e1, 0, loc, nbytes + 1, fns, cls, imp) == 102, f"{mjs_rel} bytes tamper fail"
            want_score = (loc * mult) + fns + offset
            assert run_scalar8(e1, 1, loc, fns) == want_score, f"{mjs_rel} score fail"
            assert run_scalar8(e1, 99, 0, 0) == 201, f"{mjs_rel} unknown op fail"

            unique_shas.add(h1)
            passed_checks += 5
            print(f"PASS: {gs_path.name} ({mjs_rel}) DET=true sha12={h1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 checks=5/5")

        # Master gate for W2 closeout (11 modules)
        m1 = Path("/tmp/gs_t2w2_master_1.elf")
        m2 = Path("/tmp/gs_t2w2_master_2.elf")
        tmp_files.extend([m1, m2])
        compile_scalar8(MASTER_GATE, m1)
        compile_scalar8(MASTER_GATE, m2)
        mh1, mh2 = sha256_file(m1), sha256_file(m2)
        if mh1 != mh2:
            raise RuntimeError(f"NON_DET for {MASTER_GATE.name}: {mh1} != {mh2}")
        mi, md, mn = check_zero_libc(m1)
        if (mi, md, mn) != (0, 0, 0):
            raise RuntimeError(f"NOT_ZERO_LIBC for {MASTER_GATE.name}: INTERP={mi} DYN={md} NEEDED={mn}")
        assert run_scalar8(m1, 0, 11, 2047, 1, 1, 12, 1446) == 0, "master gate ok fail"
        assert run_scalar8(m1, 0, 10, 2047, 1, 1, 12, 1446) == 101, "master gate tamper fail"
        assert run_scalar8(m1, 1, 12, 0) == 1, "master gate summary fail"
        assert run_scalar8(m1, 99, 0) == 201, "master gate unknown op fail"
        unique_shas.add(mh1)
        passed_checks += 4
        print(f"PASS: {MASTER_GATE.name} DET=true sha12={mh1[:12]} INTERP=0 DYN_SEC=0 NEEDED=0 checks=4/4")
        print(f"PASS: src_tier2_wave2=15/15 UNIQUE_SHAS={len(unique_shas)}/16 TOTAL_CHECKS={passed_checks} OK")
    finally:
        for p in tmp_files:
            try:
                p.unlink(missing_ok=True)
            except OSError:
                pass


if __name__ == "__main__":
    main()
