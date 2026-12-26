#!/usr/bin/env python3
import hashlib
import os
import struct
import subprocess
import tempfile
from pathlib import Path

DIR = Path("/srv/projects/gs-code/selfhost-pure-gs/gates/integration-policy-closeout")
COMPILER = "/srv/projects/gs-code/scripts/gs-selfhost-compile.sh"

CORES = [
    ("int_native_desktop_policy", 653, 30574, 8, 43, 73),
    ("int_native_browser_policy", 501, 46951, 0, 47, 79),
    ("int_http_verify_policy", 151, 7576, 0, 53, 83),
    ("int_native_viewport_policy", 121, 10253, 0, 59, 89),
    ("int_native_visual_revision_policy", 121, 8152, 0, 61, 97),
    ("int_native_visual_knowledge_policy", 116, 6836, 0, 67, 101),
    ("int_native_visual_observation_policy", 109, 6059, 0, 71, 103),
    ("int_native_mcp_verify_policy", 105, 5443, 5, 73, 107),
]

GATE_NAME = "integration_policy_master_gate"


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
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def main() -> None:
    names = [c[0] for c in CORES] + [GATE_NAME]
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

    all_elfs = sorted(DIR.glob("*.elf"))
    unique_shas = len({sha256_file(e) for e in all_elfs})
    bad_mode = sum(1 for e in all_elfs if (e.stat().st_mode & 0o777) != 0o755)
    clutter_or_c = sum(
        1 for f in DIR.iterdir()
        if f.name.endswith(".c") or ".bak" in f.name or ".mcpbackup" in f.name
    )
    if len(all_elfs) != 9 or unique_shas != 9 or bad_mode != 0 or clutter_or_c != 0:
        raise RuntimeError(
            f"INVARIANT_FAIL elfs={len(all_elfs)} unique={unique_shas} bad_mode={bad_mode} clutter={clutter_or_c}"
        )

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
    for name, loc, nbytes, exits, mult, bias in CORES:
        elf = DIR / f"{name}.elf"
        loc_sum += loc
        expect(elf, (0, loc, nbytes, exits, 0), 0, f"{name}.ok")
        expect(elf, (0, loc + 1, nbytes, exits, 0), 101, f"{name}.bad_loc")
        expect(elf, (0, loc, nbytes + 1, exits, 0), 102, f"{name}.bad_bytes")
        expect(elf, (0, loc, nbytes, exits + 1, 0), 103, f"{name}.bad_exits")
        expect(elf, (0, loc, nbytes, exits, 1), 104, f"{name}.bad_forbidden")
        expect(elf, (1, loc, exits), (loc * mult) + exits + bias, f"{name}.score")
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
    expect(gate, (0, 8, 255, 1, 1, unique_shas, loc_sum), 0, "gate.ok")
    expect(gate, (0, 7, 255, 1, 1, unique_shas, loc_sum), 101, "gate.bad_count")
    expect(gate, (0, 8, 254, 1, 1, unique_shas, loc_sum), 102, "gate.bad_mask")
    expect(gate, (0, 8, 255, 0, 1, unique_shas, loc_sum), 103, "gate.bad_det")
    expect(gate, (0, 8, 255, 1, 0, unique_shas, loc_sum), 104, "gate.bad_zl")
    expect(gate, (0, 8, 255, 1, 1, unique_shas - 1, loc_sum), 105, "gate.bad_unique")
    expect(gate, (0, 8, 255, 1, 1, unique_shas, loc_sum + 1), 106, "gate.bad_loc_sum")
    expect(gate, (1, 9, 0), 1, "gate.summary_ok")
    expect(gate, (1, 9, 1), 0, "gate.summary_fenced")
    expect(gate, (7,), 201, "gate.bad_op")

    targets = sorted(list(DIR.glob("*.elf")) + list(DIR.glob("*.gs")), key=lambda p: p.name)
    sums_path = DIR / "SHA256SUMS"
    sums_path.write_text("".join(f"{sha256_file(p)}  {p.name}\n" for p in targets))
    chk = subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=DIR, capture_output=True, text=True)
    ok_count = chk.stdout.count(": OK")
    if chk.returncode != 0 or ok_count != len(targets):
        raise RuntimeError(f"SHA256SUMS failed: rc={chk.returncode} ok={ok_count}/{len(targets)}")

    total_bytes = sum(e.stat().st_size for e in all_elfs)
    print(f"DET={str(det_ok).lower()} ZL={str(zl_ok).lower()} INTERP=0 DYN_SEC=0 NEEDED=0")
    print(f"ELFS={len(all_elfs)} BYTES={total_bytes} UNIQUE_SHAS={unique_shas} LOC_SUM={loc_sum}")
    print(f"BAD_MODE={bad_mode} CLUTTER_OR_C={clutter_or_c}")
    print(f"PARITY: {passed}/{passed + failed} PASS (FAIL={failed})")
    print(f"SHA256SUMS_OK={ok_count}/{len(targets)} SHA256SUMS_SHA={sha256_file(sums_path)}")
    if failed != 0:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
