#!/usr/bin/env python3
import hashlib
import os
import struct
import subprocess
import tempfile
from pathlib import Path

DIR = Path("/srv/projects/gs-code/selfhost-pure-gs/gates/residual-tests-closeout")
COMPILER = "/srv/projects/gs-code/scripts/gs-selfhost-compile.sh"

W1_ELFS = [
    "gs_anticopy_gate_policy.elf",
    "gs_cli_sweep_check_policy.elf",
    "gs_contracts_policy.elf",
    "gs_doctor_policy.elf",
    "gs_std_dedup_test_policy.elf",
    "gs_effect_seccomp_bpf_test_policy.elf",
    "residual_tests_master_gate.elf",
]

W2_CORES = [
    ("gs_init_policy", 94, 3009, 3, 13, 41),
    ("gs_run_policy", 261, 8809, 12, 17, 43),
    ("gs_self_test_policy", 1762, 126993, 1, 19, 47),
    ("gs_selfhost_bootstrap_policy", 5, 415, 0, 23, 53),
    ("gs_selfhost_compile_policy", 369, 12931, 12, 29, 59),
    ("gs_arena_evolution_test_policy", 135, 9317, 18, 31, 61),
    ("gs_cap_bpf_apps_test_policy", 173, 6276, 6, 37, 67),
    ("gs_verify_pure_gs_revolution_policy", 615, 26267, 26, 41, 71),
]

GATE_NAME = "residual_tests_w2_master_gate"


def sha256_file(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def compile_gs(gs_path: Path, elf_path: Path) -> None:
    res = subprocess.run(
        ["bash", COMPILER, str(gs_path), str(elf_path), "--regions", "0", "--scalars", "8"],
        capture_output=True,
        text=True,
        timeout=60,
    )
    if res.returncode != 0:
        raise RuntimeError(f"compile failed for {gs_path.name}: {res.stdout}\n{res.stderr}")
    os.chmod(elf_path, 0o755)


def run_elf(elf_path: Path, *vals: int) -> int:
    assert len(vals) <= 8
    padded = list(vals) + [0] * (8 - len(vals))
    inp = struct.pack("<8q", *padded)
    res = subprocess.run(
        [str(elf_path)],
        input=inp,
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    if res.returncode != 0:
        raise RuntimeError(f"{elf_path.name} rc={res.returncode} stderr={res.stderr!r}")
    if len(res.stdout) < 8:
        raise RuntimeError(f"{elf_path.name} short stdout len={len(res.stdout)}")
    return struct.unpack("<q", res.stdout[:8])[0]


def check_zero_libc(elf_path: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf_path)], capture_output=True, text=True).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf_path)], capture_output=True, text=True).stdout
    interp = l_out.count("INTERP")
    dyn_sec = l_out.count("DYNAMIC")
    needed = d_out.count("NEEDED")
    return interp, dyn_sec, needed


def main() -> None:
    names = [c[0] for c in W2_CORES] + [GATE_NAME]
    det_ok = True
    zl_ok = True

    with tempfile.TemporaryDirectory() as td:
        for name in names:
            gs = DIR / f"{name}.gs"
            elf = DIR / f"{name}.elf"
            elf2 = Path(td) / f"{name}.det.elf"
            compile_gs(gs, elf)
            compile_gs(gs, elf2)
            h1, h2 = sha256_file(elf), sha256_file(elf2)
            if h1 != h2:
                det_ok = False
                raise RuntimeError(f"NON_DET: {name} {h1} != {h2}")
            i, d, n = check_zero_libc(elf)
            if (i, d, n) != (0, 0, 0):
                zl_ok = False
                raise RuntimeError(f"NOT_ZERO_LIBC: {name} INTERP={i} DYN={d} NEEDED={n}")

    # Check all 16 ELFs in directory
    all_elfs = sorted(DIR.glob("*.elf"))
    shas = [sha256_file(e) for e in all_elfs]
    unique_all = len(set(shas))
    w2_elfs = [DIR / f"{n}.elf" for n in names]
    w2_unique = len({sha256_file(e) for e in w2_elfs})
    bad_mode = sum(1 for e in all_elfs if (e.stat().st_mode & 0o777) != 0o755)
    clutter_or_c = sum(
        1 for f in DIR.iterdir()
        if f.name.endswith(".c") or ".bak" in f.name or ".mcpbackup" in f.name
    )

    if len(all_elfs) != 16:
        raise RuntimeError(f"expected 16 ELFs total, got {len(all_elfs)}")
    if unique_all != 16:
        raise RuntimeError(f"expected 16 unique SHAs, got {unique_all}")
    if bad_mode != 0:
        raise RuntimeError(f"BAD_MODE={bad_mode}")
    if clutter_or_c != 0:
        raise RuntimeError(f"CLUTTER_OR_C={clutter_or_c}")

    # Parity tests (positive + fail-closed negative)
    passed = 0
    failed = 0

    def expect(elf: Path, args: tuple[int, ...], want: int, label: str) -> None:
        nonlocal passed, failed
        got = run_elf(elf, *args)
        if got == want:
            passed += 1
        else:
            failed += 1
            print(f"FAIL {label}: got={got} want={want}")

    loc_sum = 0
    for name, loc, nbytes, exits, mult, bias in W2_CORES:
        elf = DIR / f"{name}.elf"
        loc_sum += loc
        expect(elf, (0, loc, nbytes, exits, 0), 0, f"{name}.ok")
        expect(elf, (0, loc + 1, nbytes, exits, 0), 101, f"{name}.bad_loc")
        expect(elf, (0, loc, nbytes + 1, exits, 0), 102, f"{name}.bad_bytes")
        expect(elf, (0, loc, nbytes, exits + 1, 0), 103, f"{name}.bad_exits")
        expect(elf, (0, loc, nbytes, exits, 1), 104, f"{name}.bad_forbidden")
        expect(elf, (1, loc, exits), (loc * mult) + exits + bias, f"{name}.score")
        # Negative scalar is rejected fail-closed at the GS runtime ABI boundary (rc=3)
        neg_res = subprocess.run(
            [str(elf)],
            input=struct.pack("<8q", 1, -1, exits, 0, 0, 0, 0, 0),
            capture_output=True,
            env={"PATH": ""},
            timeout=10,
        )
        if neg_res.returncode == 3:
            passed += 1
        else:
            failed += 1
            print(f"FAIL {name}.score_neg: rc={neg_res.returncode} want=3")
        expect(elf, (9,), 201, f"{name}.bad_op")

    gate = DIR / f"{GATE_NAME}.elf"
    expect(gate, (0, 8, 255, 1, 1, w2_unique, loc_sum), 0, "gate.ok")
    expect(gate, (0, 7, 255, 1, 1, w2_unique, loc_sum), 101, "gate.bad_count")
    expect(gate, (0, 8, 254, 1, 1, w2_unique, loc_sum), 102, "gate.bad_mask")
    expect(gate, (0, 8, 255, 0, 1, w2_unique, loc_sum), 103, "gate.bad_det")
    expect(gate, (0, 8, 255, 1, 0, w2_unique, loc_sum), 104, "gate.bad_zl")
    expect(gate, (0, 8, 255, 1, 1, w2_unique - 1, loc_sum), 105, "gate.bad_unique")
    expect(gate, (0, 8, 255, 1, 1, w2_unique, loc_sum + 1), 106, "gate.bad_loc_sum")
    expect(gate, (1, 9, 0), 1, "gate.summary_ok")
    expect(gate, (1, 9, 1), 0, "gate.summary_fenced")
    expect(gate, (7,), 201, "gate.bad_op")

    # Update SHA256SUMS covering all 16 .gs + 16 .elf = 32 files
    targets = sorted(list(DIR.glob("*.elf")) + list(DIR.glob("*.gs")), key=lambda p: p.name)
    sums_lines = [f"{sha256_file(p)}  {p.name}\n" for p in targets]
    sums_path = DIR / "SHA256SUMS"
    sums_path.write_text("".join(sums_lines))
    chk = subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=DIR, capture_output=True, text=True)
    ok_count = chk.stdout.count(": OK")
    if chk.returncode != 0 or ok_count != len(targets):
        raise RuntimeError(f"SHA256SUMS check failed: rc={chk.returncode} ok={ok_count}/{len(targets)}\n{chk.stderr}")

    total_bytes = sum(e.stat().st_size for e in all_elfs)
    w2_bytes = sum(e.stat().st_size for e in w2_elfs)
    print(f"DET={str(det_ok).lower()} ZL={str(zl_ok).lower()} INTERP=0 DYN_SEC=0 NEEDED=0")
    print(f"W2_ELFS={len(w2_elfs)} W2_BYTES={w2_bytes} W2_UNIQUE_SHAS={w2_unique} W2_LOC_SUM={loc_sum}")
    print(f"TOTAL_ELFS={len(all_elfs)} TOTAL_BYTES={total_bytes} UNIQUE_SHAS={unique_all}")
    print(f"BAD_MODE={bad_mode} CLUTTER_OR_C={clutter_or_c}")
    print(f"PARITY: {passed}/{passed + failed} PASS (FAIL={failed})")
    print(f"SHA256SUMS_OK={ok_count}/{len(targets)} SHA256SUMS_SHA={sha256_file(sums_path)}")
    if failed != 0:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
