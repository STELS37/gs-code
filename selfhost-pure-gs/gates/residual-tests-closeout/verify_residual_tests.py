#!/usr/bin/env python3
import hashlib
import os
import re
import struct
import subprocess

REPO = "/srv/projects/gs-code"
GDIR = os.path.join(REPO, "selfhost-pure-gs/gates/residual-tests-closeout")
GS_BUILD = os.path.join(REPO, "scripts/gs-selfhost-compile.sh")

CORES = [
    ("gs_anticopy_gate_policy", 177, 6922, 9, 3, 11),
    ("gs_cli_sweep_check_policy", 203, 5615, 15, 5, 17),
    ("gs_contracts_policy", 309, 12326, 3, 7, 23),
    ("gs_doctor_policy", 1990, 88351, 62, 11, 29),
    ("gs_std_dedup_test_policy", 93, 4417, 12, 13, 31),
    ("gs_effect_seccomp_bpf_test_policy", 146, 5495, 1, 17, 37),
]


def sha256(p: str) -> str:
    return hashlib.sha256(open(p, "rb").read()).hexdigest()


def build_det(name: str) -> tuple[str, int]:
    gs_p = os.path.join(GDIR, f"{name}.gs")
    elf_p = os.path.join(GDIR, f"{name}.elf")
    tmp_p = os.path.join(GDIR, f".{name}.det.elf")
    for out in (elf_p, tmp_p):
        r = subprocess.run([GS_BUILD, gs_p, out, "--regions", "0", "--scalars", "8"], capture_output=True, text=True)
        if r.returncode != 0:
            raise RuntimeError(f"build failed {name}: {r.stderr or r.stdout}")
    h1, h2 = sha256(elf_p), sha256(tmp_p)
    os.remove(tmp_p)
    assert h1 == h2, f"nondet {name}: {h1} != {h2}"
    os.chmod(elf_p, 0o755)
    return h1, os.path.getsize(elf_p)


def run_elf(path: str, *args: int) -> tuple[int, int]:
    padded = list(args) + [0] * (8 - len(args))
    r = subprocess.run(["env", "-i", "PATH=", path], input=struct.pack("<8q", *padded), capture_output=True)
    if r.returncode != 0:
        return r.returncode, -1
    if len(r.stdout) == 8:
        return 0, struct.unpack("<q", r.stdout)[0]
    if len(r.stdout) == 64:
        return 0, struct.unpack("<8q", r.stdout)[0]
    return 0, -999


def main():
    hashes = {}
    total_bytes = 0
    for name, *_ in CORES:
        h, b = build_det(name)
        hashes[name] = h
        total_bytes += b
    mh, mb = build_det("residual_tests_master_gate")
    hashes["residual_tests_master_gate"] = mh
    total_bytes += mb
    unique_shas = len(set(hashes.values()))
    assert unique_shas == 7, f"expected 7 unique SHAs, got {unique_shas}"

    passed = 0
    failed = []

    def chk(lbl: str, p: str, args: tuple, exp: int):
        nonlocal passed
        rc, val = run_elf(p, *args)
        if rc == 0 and val == exp:
            passed += 1
        else:
            failed.append(f"{lbl}: rc={rc} got={val} exp={exp}")

    for name, loc, byt, exi, mult, bias in CORES:
        p = os.path.join(GDIR, f"{name}.elf")
        chk(f"{name}_ok", p, (0, loc, byt, exi, 0), 0)
        chk(f"{name}_101", p, (0, loc + 1, byt, exi, 0), 101)
        chk(f"{name}_102", p, (0, loc, byt + 1, exi, 0), 102)
        chk(f"{name}_103", p, (0, loc, byt, exi + 1, 0), 103)
        chk(f"{name}_104", p, (0, loc, byt, exi, 1), 104)
        chk(f"{name}_score", p, (1, loc, exi), loc * mult + exi + bias)
        chk(f"{name}_badop", p, (9,), 201)

    mg = os.path.join(GDIR, "residual_tests_master_gate.elf")
    chk("mg_ok", mg, (0, 6, 63, 1, 1, 7, 2918), 0)
    chk("mg_101", mg, (0, 5, 63, 1, 1, 7, 2918), 101)
    chk("mg_102", mg, (0, 6, 31, 1, 1, 7, 2918), 102)
    chk("mg_103", mg, (0, 6, 63, 0, 1, 7, 2918), 103)
    chk("mg_104", mg, (0, 6, 63, 1, 0, 7, 2918), 104)
    chk("mg_105", mg, (0, 6, 63, 1, 1, 6, 2918), 105)
    chk("mg_106", mg, (0, 6, 63, 1, 1, 7, 2917), 106)
    chk("mg_sum_ok", mg, (1, 7, 0), 1)
    chk("mg_sum_bad", mg, (1, 7, 1), 0)
    chk("mg_badop", mg, (8,), 201)

    interp = dyn = needed = bad_mode = clutter = 0
    for fn in sorted(os.listdir(GDIR)):
        fp = os.path.join(GDIR, fn)
        if fn.endswith(".c") or ".bak" in fn or ".mcpbackup" in fn:
            clutter += 1
        if fn.endswith(".elf"):
            if (os.stat(fp).st_mode & 0o777) != 0o755:
                bad_mode += 1
            out = subprocess.run(["readelf", "-lS", "-d", fp], capture_output=True, text=True).stdout
            if re.search(r"^\s*INTERP\s+", out, re.M):
                interp += 1
            if re.search(r"^\s*\[\s*\d+\]\s+\.dynamic\s+", out, re.M):
                dyn += 1
            if "(NEEDED)" in out:
                needed += 1

    entries = []
    for fn in sorted(os.listdir(GDIR)):
        if fn.endswith(".gs") or fn.endswith(".elf"):
            entries.append(f"{sha256(os.path.join(GDIR, fn))}  {fn}\n")
    sums_p = os.path.join(GDIR, "SHA256SUMS")
    open(sums_p, "w", encoding="utf-8").writelines(entries)
    chk_r = subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=GDIR, capture_output=True, text=True)
    ok_cnt = sum(1 for l in chk_r.stdout.splitlines() if l.endswith(": OK"))
    assert chk_r.returncode == 0 and ok_cnt == 14

    print(f"ELFS=7 UNIQUE_SHAS={unique_shas} TOTAL_BYTES={total_bytes} LOC_SUM=2918")
    print(f"BAD_MODE={bad_mode} INTERP={interp} DYN_SEC={dyn} NEEDED={needed} CLUTTER_OR_C={clutter}")
    print(f"SHA256SUMS_OK={ok_cnt}/14 sha256={sha256(sums_p)}")
    print(f"PARITY: {passed}/{passed+len(failed)} PASS (FAIL={len(failed)})")
    for k, v in hashes.items():
        print(f"  {k}.elf: {v}")
    if failed:
        print("FAILURES:", failed)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
