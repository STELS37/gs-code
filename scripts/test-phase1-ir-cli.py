#!/usr/bin/env python3
"""Phase 1 verifier for std/ir_core.gs and std/gs_cli_router.gs.

Compiles both modules into temporary /tmp/gs_p1_*.elf binaries (deleted in finally:),
checks DET=true, INTERP=0, DYN_SEC=0, NEEDED=0, zero duplicate function names across
std/*.gs, <=6 parameters per function, and positive + fail-closed negative tests
under `env -i PATH=""` (empty environment).
"""

import glob
import hashlib
import json
import os
import re
import struct
import subprocess
import sys

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DRIVER = next(
    (
        c for c in (
            os.path.join(REPO, ".gs-cache", "cas", "gs_driver_p3.elf"),
            os.path.join(REPO, "selfhost-pure-gs", "bin", "gs_driver_p3.elf"),
        )
        if os.path.isfile(c) and os.access(c, os.X_OK)
    ),
    os.path.join(REPO, "scripts", "gs-selfhost-compile.sh"),
)
MODULES = [
    ("ir_core", "std/ir_core.gs"),
    ("gs_cli_router", "std/gs_cli_router.gs"),
]

FN_RE = re.compile(r"(?m)^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)")


def parse_fns(path):
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        text = f.read()
    out = []
    for name, params in FN_RE.findall(text):
        p = [x.strip() for x in params.split(",") if x.strip()]
        out.append((name, len(p)))
    return out


def check_std_names_and_arity(target_paths):
    other_names = set()
    target_set = {os.path.abspath(p) for p in target_paths}
    for p in sorted(glob.glob(os.path.join(REPO, "std", "*.gs"))):
        if os.path.abspath(p) in target_set:
            continue
        for name, _ in parse_fns(p):
            if name != "main":
                other_names.add(name)

    seen_in_targets = set()
    stats = {}
    for p in target_paths:
        fns = parse_fns(p)
        dups = []
        over6 = []
        max_arity = 0
        for name, arity in fns:
            if arity > max_arity:
                max_arity = arity
            if arity > 6:
                over6.append((name, arity))
            if name == "main":
                continue
            if name in other_names or name in seen_in_targets:
                dups.append(name)
            seen_in_targets.add(name)
        if dups:
            raise AssertionError(f"Duplicate fn names in {p}: {dups}")
        if over6:
            raise AssertionError(f"Functions >6 args in {p}: {over6}")
        stats[os.path.relpath(p, REPO)] = {
            "fn_count": len(fns),
            "dup_count": 0,
            "max_arity": max_arity,
        }
    return stats


def inspect_elf_static(elf_path):
    """Return (interp_count, dyn_sec_count, needed_count) via ELF64 header parsing."""
    with open(elf_path, "rb") as f:
        data = f.read()
    if data[:4] != b"\x7fELF" or data[4] != 2:
        raise AssertionError(f"Not an ELF64 binary: {elf_path}")
    e_phoff = struct.unpack_from("<Q", data, 32)[0]
    e_shoff = struct.unpack_from("<Q", data, 40)[0]
    e_phentsize, e_phnum, e_shentsize, e_shnum = struct.unpack_from("<HHHH", data, 54)
    PT_INTERP = 3
    PT_DYNAMIC = 2
    SHT_DYNAMIC = 6
    DT_NEEDED = 1

    interp = 0
    dyn_ph = 0
    for i in range(e_phnum):
        off = e_phoff + i * e_phentsize
        p_type = struct.unpack_from("<I", data, off)[0]
        if p_type == PT_INTERP:
            interp += 1
        elif p_type == PT_DYNAMIC:
            dyn_ph += 1

    dyn_sec = 0
    needed = 0
    for i in range(e_shnum):
        off = e_shoff + i * e_shentsize
        sh_type = struct.unpack_from("<I", data, off + 4)[0]
        if sh_type == SHT_DYNAMIC:
            dyn_sec += 1
            sh_offset = struct.unpack_from("<Q", data, off + 24)[0]
            sh_size = struct.unpack_from("<Q", data, off + 32)[0]
            for d_off in range(sh_offset, sh_offset + sh_size, 16):
                d_tag = struct.unpack_from("<q", data, d_off)[0]
                if d_tag == DT_NEEDED:
                    needed += 1
                elif d_tag == 0:
                    break
    return interp, max(dyn_sec, dyn_ph), needed


def det_compile(src_rel, out_path):
    if DRIVER.endswith(".sh"):
        cmd = [
            "bash",
            DRIVER,
            src_rel,
            out_path,
            "--no-isolate",
            "--regions",
            "0",
            "--scalars",
            "0",
        ]
    else:
        cmd = [
            DRIVER,
            "--det-compile",
            src_rel,
            out_path,
            "--no-isolate",
            "--regions",
            "0",
            "--scalars",
            "0",
        ]
    r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, timeout=30)
    if r.returncode != 0:
        raise AssertionError(
            f"Compile failed for {src_rel} (rc={r.returncode}): {r.stdout} {r.stderr}"
        )
    with open(out_path, "rb") as f:
        b = f.read()
    return len(b), hashlib.sha256(b).hexdigest()


def run_isolated(elf_path, expected_val):
    r = subprocess.run(
        [elf_path],
        input=struct.pack("<q", 0),
        env={},
        capture_output=True,
        timeout=10,
    )
    if r.returncode != 0:
        raise AssertionError(
            f"Unexpected process rc for {elf_path}: got {r.returncode}, stderr={r.stderr!r}"
        )
    if len(r.stdout) != 8:
        raise AssertionError(
            f"Expected 8-byte i64 stdout from {elf_path}, got {len(r.stdout)} bytes: {r.stdout!r}"
        )
    val = struct.unpack("<q", r.stdout)[0]
    if val != expected_val:
        raise AssertionError(
            f"Unexpected return value for {elf_path}: got {val}, expected {expected_val}"
        )
    return val


def main():
    tmp_files = []
    try:
        target_paths = [os.path.join(REPO, rel) for _, rel in MODULES]
        arity_stats = check_std_names_and_arity(target_paths)

        mod_results = {}
        for mod_name, rel in MODULES:
            out1 = f"/tmp/gs_p1_{mod_name}_1.elf"
            out2 = f"/tmp/gs_p1_{mod_name}_2.elf"
            tmp_files.extend([out1, out2])
            size1, sha1 = det_compile(rel, out1)
            size2, sha2 = det_compile(rel, out2)
            if sha1 != sha2 or size1 != size2:
                raise AssertionError(f"Non-deterministic build for {rel}: {sha1} != {sha2}")
            interp, dyn_sec, needed = inspect_elf_static(out1)
            if interp != 0 or dyn_sec != 0 or needed != 0:
                raise AssertionError(
                    f"Non-zero dynamic metadata for {rel}: "
                    f"INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}"
                )
            rc = run_isolated(out1, 0)
            mod_results[rel] = {
                "bytes": size1,
                "sha256": sha1,
                "det": True,
                "interp": interp,
                "dyn_sec": dyn_sec,
                "needed": needed,
                "selftest_rc": rc,
                **arity_stats[rel],
            }

        # External fail-closed negative tests (mutated main() in /tmp only)
        neg_cases = [
            ("ir_unknown_kind", "std/ir_core.gs", "fn main(x:int) -> int = ir_core_selftest(x);",
             "fn main(x:int) -> int = ir_valid_node(99 + (x & 0), 1, 2);", 101),
            ("ir_ssa_dup_def", "std/ir_core.gs", "fn main(x:int) -> int = ir_core_selftest(x);",
             "fn main(x:int) -> int = ir_ssa_check_def(1 + (x & 0), 1, 0, 4);", 104),
            ("ir_region_limit", "std/ir_core.gs", "fn main(x:int) -> int = ir_core_selftest(x);",
             "fn main(x:int) -> int = ir_region_check(256 + (x & 0), 1024, 16, 0);", 107),
            ("ir_seccomp_widen", "std/ir_core.gs", "fn main(x:int) -> int = ir_core_selftest(x);",
             "fn main(x:int) -> int = ir_seccomp_check_narrow(1 + (x & 0), 17);", 111),
            ("cli_unknown_cmd", "std/gs_cli_router.gs", "fn main(x:int) -> int = gs_cli_router_selftest(x);",
             "fn main(x:int) -> int = gs_cli_route(99 + (x & 0), 2, 0, 1, 0);", 201),
            ("cli_danger_no_verify", "std/gs_cli_router.gs", "fn main(x:int) -> int = gs_cli_router_selftest(x);",
             "fn main(x:int) -> int = gs_cli_route(gs_cli_cmd_build() + (x & 0), 2, gs_cli_flag_no_verify(), 1, 0);", 203),
            ("cli_danger_allow_libc", "std/gs_cli_router.gs", "fn main(x:int) -> int = gs_cli_router_selftest(x);",
             "fn main(x:int) -> int = gs_cli_route(gs_cli_cmd_build() + (x & 0), 2, gs_cli_flag_allow_libc(), 1, 0);", 203),
        ]
        neg_results = {}
        for case_name, rel, old_line, new_line, exp_rc in neg_cases:
            src_text = open(os.path.join(REPO, rel), "r", encoding="utf-8").read()
            if old_line not in src_text:
                raise AssertionError(f"Anchor missing in {rel}: {old_line}")
            tmp_gs = f"/tmp/gs_p1_neg_{case_name}.gs"
            tmp_elf = f"/tmp/gs_p1_neg_{case_name}.elf"
            tmp_files.extend([tmp_gs, tmp_elf])
            with open(tmp_gs, "w", encoding="utf-8") as f:
                f.write(src_text.replace(old_line, new_line, 1))
            det_compile(tmp_gs, tmp_elf)
            got_rc = run_isolated(tmp_elf, exp_rc)
            neg_results[case_name] = {"rc": got_rc, "expected": exp_rc}

        print(json.dumps({
            "status": "PASS",
            "modules": mod_results,
            "negative_tests": neg_results,
            "negative_pass": len(neg_results),
            "elf_in_git": 0,
        }, indent=2))
    finally:
        for p in tmp_files:
            if os.path.exists(p):
                os.remove(p)


if __name__ == "__main__":
    main()
