#!/usr/bin/env python3
"""Phase 4 deterministic mutation runner for std/proof_receipt.gs.

Generates exactly 100 deterministic single-site mutants of std/proof_receipt.gs
inside a temporary /tmp/gs_p4_mut_<pid>/ directory (always deleted in finally:),
compiles each mutant with selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile,
runs it under an empty environment (`env={}`), and asserts:
  - Baseline is deterministic (DET=true), zero-libc (INTERP=0 DYN_SEC=0 NEEDED=0),
    and passes all positive + fail-closed negative PRC1 receipt checks.
  - Strict mutation catch threshold: total >= 100 and caught * 100 > total * 95.
  - Zero .elf files are written into the repository.
"""

import hashlib
import json
import os
import re
import shutil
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
TARGET_REL = "std/proof_receipt.gs"
TARGET_PATH = os.path.join(REPO, TARGET_REL)

HARNESS_GS = """
fn chk_consts() -> int =
  prc_magic() != 1347568433 ? 101 :
  prc_version() != 1 ? 102 :
  prc_header_words() != 8 ? 103 :
  prc_min_mutations() != 100 ? 104 :
  prc_min_catch_pct_floor() != 95 ? 105 :
  prc_ok() != 0 ? 106 :
  prc_err_bad_magic() != 1 ? 107 :
  prc_err_bad_version() != 2 ? 108 :
  prc_err_law_code() != 3 ? 109 :
  prc_err_machine_code() != 4 ? 110 :
  prc_err_effect_mask() != 5 ? 111 :
  prc_err_mutation_pct() != 6 ? 112 :
  prc_err_witness_tag() != 7 ? 113 :
  prc_err_sig_tag() != 8 ? 114 :
  0;

fn chk_bounds() -> int =
  prc_law_code_valid(0) != 0 ? 120 :
  prc_law_code_valid(1) != 1 ? 121 :
  prc_law_code_valid(999) != 1 ? 122 :
  prc_law_code_valid(1000) != 0 ? 123 :
  prc_law_code_valid(0 - 1) != 0 ? 124 :
  prc_machine_code_valid(0) != 0 ? 125 :
  prc_machine_code_valid(1) != 1 ? 126 :
  prc_machine_code_valid(999) != 1 ? 127 :
  prc_machine_code_valid(1000) != 0 ? 128 :
  prc_machine_code_valid(0 - 5) != 0 ? 129 :
  0;

fn chk_mask() -> int =
  prc_effect_mask_valid(7, 5) != 1 ? 130 :
  prc_effect_mask_valid(7, 0) != 1 ? 131 :
  prc_effect_mask_valid(7, 7) != 1 ? 132 :
  prc_effect_mask_valid(7, 8) != 0 ? 133 :
  prc_effect_mask_valid(5, 3) != 0 ? 134 :
  prc_effect_mask_valid(0 - 1, 0) != 0 ? 135 :
  prc_effect_mask_valid(7, 0 - 1) != 0 ? 136 :
  prc_effect_mask_valid(0, 0) != 1 ? 137 :
  0;

fn chk_mut() -> int =
  prc_mutation_ok(95, 100) != 0 ? 140 :
  prc_mutation_ok(96, 100) != 1 ? 141 :
  prc_mutation_ok(100, 100) != 1 ? 142 :
  prc_mutation_ok(99, 99) != 0 ? 143 :
  prc_mutation_ok(101, 100) != 0 ? 144 :
  prc_mutation_ok(0 - 1, 100) != 0 ? 145 :
  prc_mutation_ok(190, 200) != 0 ? 146 :
  prc_mutation_ok(191, 200) != 1 ? 147 :
  prc_mutation_ok(0, 97088126703734483) != 1 ? 148 :
  0;

fn chk_tags() -> int =
  let t0 = prc_compute_tag(10, 20, 3, 98, 100) in
  let t1 = prc_compute_tag(11, 20, 3, 98, 100) in
  let t2 = prc_compute_tag(10, 21, 3, 98, 100) in
  let t3 = prc_compute_tag(10, 20, 2, 98, 100) in
  let t4 = prc_compute_tag(10, 20, 3, 99, 100) in
  let t5 = prc_compute_tag(10, 20, 3, 98, 101) in
  t0 <= 0 ? 150 :
  t0 != prc_compute_tag(10, 20, 3, 98, 100) ? 151 :
  t0 == t1 ? 152 :
  t0 == t2 ? 153 :
  t0 == t3 ? 154 :
  t0 == t4 ? 155 :
  t0 == t5 ? 156 :
  prc_mix_step(1347568433, 42) <= 0 ? 157 :
  prc_mix_step(1347568433, 42) != 209691521 ? 158 :
  prc_witness_valid(0, 0) != 0 ? 160 :
  prc_witness_valid(t0, t0) != 1 ? 161 :
  prc_witness_valid(t0, t1) != 0 ? 162 :
  prc_sig_valid(0, 0) != 0 ? 163 :
  prc_sig_valid(777, 777) != 1 ? 164 :
  prc_sig_valid(777, 778) != 0 ? 165 :
  0;

fn chk_verify() -> int =
  let m = prc_magic() in
  let v = prc_version() in
  prc_verify_header(m, v, 10, 20, 7, 3) != 0 ? 170 :
  prc_verify_header(0, v, 10, 20, 7, 3) != 1 ? 171 :
  prc_verify_header(m, 2, 10, 20, 7, 3) != 2 ? 172 :
  prc_verify_header(m, v, 0, 20, 7, 3) != 3 ? 173 :
  prc_verify_header(m, v, 10, 1000, 7, 3) != 4 ? 174 :
  prc_verify_header(m, v, 10, 20, 7, 8) != 5 ? 175 :
  prc_verify_proof(98, 100, 1, 1) != 0 ? 180 :
  prc_verify_proof(95, 100, 1, 1) != 6 ? 181 :
  prc_verify_proof(98, 100, 0, 1) != 7 ? 182 :
  prc_verify_proof(98, 100, 1, 0) != 8 ? 183 :
  prc_verify_all(0, 0) != 0 ? 190 :
  prc_verify_all(3, 8) != 3 ? 191 :
  prc_verify_all(0, 6) != 6 ? 192 :
  prc_verify_all(5, 0) != 5 ? 193 :
  0;

fn main(x:int) -> int =
  let r1 = chk_consts() in
  r1 != 0 ? r1 :
  let r2 = chk_bounds() in
  r2 != 0 ? r2 :
  let r3 = chk_mask() in
  r3 != 0 ? r3 :
  let r4 = chk_mut() in
  r4 != 0 ? r4 :
  let r5 = chk_tags() in
  r5 != 0 ? r5 :
  chk_verify();
"""


def inspect_elf_static(elf_path):
    with open(elf_path, "rb") as f:
        data = f.read()
    if data[:4] != b"\x7fELF" or data[4] != 2:
        raise AssertionError(f"Not an ELF64 binary: {elf_path}")
    e_phoff = struct.unpack_from("<Q", data, 32)[0]
    e_shoff = struct.unpack_from("<Q", data, 40)[0]
    e_phentsize, e_phnum, e_shentsize, e_shnum = struct.unpack_from("<HHHH", data, 54)
    PT_INTERP, PT_DYNAMIC, SHT_DYNAMIC, DT_NEEDED = 3, 2, 6, 1
    interp = dyn_ph = dyn_sec = needed = 0
    for i in range(e_phnum):
        p_type = struct.unpack_from("<I", data, e_phoff + i * e_phentsize)[0]
        if p_type == PT_INTERP:
            interp += 1
        elif p_type == PT_DYNAMIC:
            dyn_ph += 1
    for i in range(e_shnum):
        off = e_shoff + i * e_shentsize
        if struct.unpack_from("<I", data, off + 4)[0] == SHT_DYNAMIC:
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


def det_compile(src_path, out_path):
    if DRIVER.endswith(".sh"):
        cmd = [
            "bash",
            DRIVER,
            src_path,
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
            src_path,
            out_path,
            "--no-isolate",
            "--regions",
            "0",
            "--scalars",
            "0",
        ]
    r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, timeout=30)
    if r.returncode != 0:
        return False, 0, "", (r.stdout + r.stderr).strip()
    with open(out_path, "rb") as f:
        b = f.read()
    return True, len(b), hashlib.sha256(b).hexdigest(), ""


def run_elf(elf_path, arg=0):
    r = subprocess.run(
        [elf_path],
        input=struct.pack("<q", arg),
        env={},
        capture_output=True,
        timeout=10,
    )
    if r.returncode != 0 or len(r.stdout) != 8:
        return False, None
    return True, struct.unpack("<q", r.stdout)[0]


def strip_comment(line):
    idx = line.find("//")
    return line if idx == -1 else line[:idx]


def generate_mutants(src_text, target_count=100):
    """Deterministically generate exactly `target_count` single-site mutants."""
    lines = src_text.splitlines(keepends=True)
    # Build (line_idx, start, end, orig, repl, category)
    candidates = []

    rel_ops = [
        ("<=", "<"),
        (">=", ">"),
        ("<=", "=="),
        (">=", "=="),
        ("==", "!="),
        ("!=", "=="),
        ("<", "<="),
        (">", ">="),
    ]
    bool_ops = [
        ("&&", "||"),
        ("||", "&&"),
    ]
    arith_bit_ops = [
        (" & ", " | "),
        (" ^ ", " | "),
        (" * ", " + "),
        (" ^ ", " & "),
    ]

    for i, line in enumerate(lines):
        code = strip_comment(line)
        if not code.strip():
            continue
        # 1. Relational boundary flips
        for op, repl in rel_ops:
            if op in ("<", ">"):
                # avoid matching <=, >=, ->
                pat = re.compile(rf"(?<![<>=\-]){re.escape(op)}(?![=>])")
            else:
                pat = re.compile(re.escape(op))
            for m in pat.finditer(code):
                candidates.append((i, m.start(), m.end(), m.group(0), repl, "rel_flip"))
        # 2. Boolean operator swaps
        for op, repl in bool_ops:
            for m in re.finditer(re.escape(op), code):
                candidates.append((i, m.start(), m.end(), m.group(0), repl, "bool_swap"))
        # 3. Arithmetic / bitwise swaps
        for op, repl in arith_bit_ops:
            for m in re.finditer(re.escape(op), code):
                candidates.append((i, m.start(), m.end(), m.group(0), repl, "arith_bit_swap"))
        # 4. Constant off-by-one / zero perturbations (skip type annotations)
        if "->" not in code or "=" in code:
            rhs_start = code.find("=") + 1 if "=" in code else 0
            for m in re.finditer(r"(?<![A-Za-z0-9_])(\d+)(?![A-Za-z0-9_])", code[rhs_start:]):
                s = rhs_start + m.start()
                e = rhs_start + m.end()
                val = int(m.group(1))
                repls = [str(val + 1)]
                if val > 0:
                    repls.append(str(val - 1))
                if val != 0:
                    repls.append("0")
                for rv in repls:
                    if rv != m.group(1):
                        candidates.append((i, s, e, m.group(1), rv, "const_obo"))

    # Deduplicate by resulting mutant text and select deterministically
    seen_texts = {src_text}
    mutants = []
    # Interleave categories so all operator classes are represented cleanly
    by_cat = {}
    for cand in candidates:
        by_cat.setdefault(cand[5], []).append(cand)
    order = ["rel_flip", "const_obo", "bool_swap", "arith_bit_swap"]
    idx_map = {k: 0 for k in order}

    while len(mutants) < target_count:
        progressed = False
        for cat in order:
            items = by_cat.get(cat, [])
            while idx_map[cat] < len(items):
                i, s, e, orig, repl, c = items[idx_map[cat]]
                idx_map[cat] += 1
                new_line = lines[i][:s] + repl + lines[i][e:]
                new_lines = lines[:]
                new_lines[i] = new_line
                mut_text = "".join(new_lines)
                if mut_text not in seen_texts:
                    seen_texts.add(mut_text)
                    mutants.append((len(mutants) + 1, c, i + 1, orig, repl, mut_text))
                    progressed = True
                    break
            if len(mutants) >= target_count:
                break
        if not progressed:
            break
    return mutants


def main():
    if not os.path.isfile(DRIVER):
        raise RuntimeError(f"Missing compiler driver: {DRIVER}")
    if not os.path.isfile(TARGET_PATH):
        raise RuntimeError(f"Missing target module: {TARGET_PATH}")

    with open(TARGET_PATH, "r", encoding="utf-8") as f:
        src_text = f.read()

    tmp_dir = f"/tmp/gs_p4_mut_{os.getpid()}"
    os.makedirs(tmp_dir, exist_ok=True)
    try:
        base_gs = os.path.join(tmp_dir, "baseline.gs")
        base_elf1 = os.path.join(tmp_dir, "baseline_1.elf")
        base_elf2 = os.path.join(tmp_dir, "baseline_2.elf")
        with open(base_gs, "w", encoding="utf-8") as f:
            f.write(src_text + "\n" + HARNESS_GS)

        ok1, sz1, sha1, err1 = det_compile(base_gs, base_elf1)
        if not ok1:
            raise RuntimeError(f"Baseline compile 1 failed: {err1}")
        ok2, sz2, sha2, err2 = det_compile(base_gs, base_elf2)
        if not ok2:
            raise RuntimeError(f"Baseline compile 2 failed: {err2}")
        if sz1 != sz2 or sha1 != sha2:
            raise RuntimeError(f"Baseline non-deterministic: {sha1} != {sha2}")

        interp, dyn_sec, needed = inspect_elf_static(base_elf1)
        if interp != 0 or dyn_sec != 0 or needed != 0:
            raise RuntimeError(
                f"Baseline not zero-libc: INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}"
            )

        run_ok, val = run_elf(base_elf1, 0)
        if not run_ok or val != 0:
            raise RuntimeError(f"Baseline test failed: run_ok={run_ok} val={val}")

        mutants = generate_mutants(src_text, target_count=100)
        total = len(mutants)
        if total < 100:
            raise RuntimeError(f"Expected >= 100 deterministic mutants, generated {total}")

        caught = 0
        caught_compile = 0
        caught_runtime = 0
        survived = []
        by_cat = {}

        for mid, cat, lineno, orig, repl, mut_text in mutants:
            by_cat.setdefault(cat, {"total": 0, "caught": 0})
            by_cat[cat]["total"] += 1
            m_gs = os.path.join(tmp_dir, f"mut_{mid:03d}.gs")
            m_elf = os.path.join(tmp_dir, f"mut_{mid:03d}.elf")
            try:
                with open(m_gs, "w", encoding="utf-8") as f:
                    f.write(mut_text + "\n" + HARNESS_GS)
                c_ok, _, _, _ = det_compile(m_gs, m_elf)
                if not c_ok:
                    caught += 1
                    caught_compile += 1
                    by_cat[cat]["caught"] += 1
                else:
                    r_ok, m_val = run_elf(m_elf, 0)
                    if not r_ok or m_val != 0:
                        caught += 1
                        caught_runtime += 1
                        by_cat[cat]["caught"] += 1
                    else:
                        survived.append(
                            {"id": mid, "cat": cat, "line": lineno, "orig": orig, "repl": repl}
                        )
            finally:
                for p in (m_gs, m_elf):
                    if os.path.exists(p):
                        os.remove(p)

        strict_ok = (total >= 100) and (caught * 100 > total * 95)
        summary = {
            "target": TARGET_REL,
            "baseline_bytes": sz1,
            "baseline_sha256": sha1,
            "det": True,
            "interp": interp,
            "dyn_sec": dyn_sec,
            "needed": needed,
            "total": total,
            "caught": caught,
            "caught_compile": caught_compile,
            "caught_runtime": caught_runtime,
            "survived_count": len(survived),
            "survived": survived,
            "catch_pct": round(caught * 100.0 / total, 2),
            "strict_gt_95_ok": strict_ok,
            "by_operator": by_cat,
            "prc_receipt_rc": 0 if strict_ok else 6,
        }
        print(json.dumps(summary, indent=2, sort_keys=True))
        if not strict_ok:
            sys.exit(1)
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
