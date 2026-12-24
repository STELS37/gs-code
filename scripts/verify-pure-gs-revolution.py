#!/usr/bin/env python3
"""
Canonical in-repo verifier for the 100% zero-dependency pure-GS revolution stack:
1. Zero .js/.mjs in selfhost-pure-gs/ and apps/pure-gs/greenchat/
2. Zero-libc static ELF64 verification for launcher + S1-S5 (313,510 B)
3. Pure-GS self-compilation fixed-point check (gen -> gen_next, 5/5 SHA-256 identical) under `env -i PATH=""`
4. Pure-GS GreenChat unified core v49 compilation (2x deterministic, zero-libc ELF64) + standalone ABI verification
"""
import hashlib
import os
import shutil
import struct
import subprocess
import tempfile
import time
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
SELFHOST = REPO / "selfhost-pure-gs"
LAUNCHER = SELFHOST / "bin/gs_launcher_p2.elf"
GEN_DIR = SELFHOST / "gen"
SRC_DIR = SELFHOST / "src"
GC_DIR = REPO / "apps/pure-gs/greenchat"

STAGES = [
    ("source-inventory-builder.gs", "native-source-inventory-builder-linux.elf", ["--ordinal", "-1", "--regions", "2", "--scalars", "2", "--geo", "1048576,262144,0", "--region-result", "--zero-owned"]),
    ("source-inventory-resolver.gs", "native-source-inventory-resolver-linux.elf", ["--ordinal", "-1", "--regions", "2", "--scalars", "8", "--geo", "1048576,393216,0", "--region-result", "--zero-owned"]),
    ("record-projector.gs", "native-record-projector-linux.elf", ["--ordinal", "-1", "--regions", "2", "--scalars", "0", "--geo", "1048576,760000,0", "--region-result", "--zero-owned"]),
    ("record-emitter.gs", "native-record-emitter-linux.elf", ["--ordinal", "-1", "--regions", "2", "--scalars", "0", "--geo", "2097152,1048576,0", "--region-result", "--zero-owned"]),
    ("record-elf-linker.gs", "native-record-elf-linker-linux.elf", ["--ordinal", "-1", "--regions", "2", "--scalars", "0", "--geo", "2097152,1835016,0", "--region-result", "--zero-owned"]),
]


def sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def check_zero_libc_elf64(p: Path) -> int:
    b = p.read_bytes()
    assert b[:4] == b"\x7fELF" and b[4] == 2 and b[5] == 1, f"{p} is not ELF64-LE"
    e_phoff = struct.unpack_from("<Q", b, 32)[0]
    e_phentsize, e_phnum = struct.unpack_from("<HH", b, 54)
    ph_types = [struct.unpack_from("<I", b, e_phoff + i * e_phentsize)[0] for i in range(e_phnum)]
    assert 2 not in ph_types, f"{p} has PT_DYNAMIC"
    assert 3 not in ph_types, f"{p} has PT_INTERP"
    return len(b)


def main() -> None:
    # 1. Zero .js/.mjs in pure-GS trees
    js_files = list(SELFHOST.rglob("*.js")) + list(SELFHOST.rglob("*.mjs")) + list(GC_DIR.rglob("*.js")) + list(GC_DIR.rglob("*.mjs"))
    assert not js_files, f"Unexpected JS files: {js_files}"
    print("JS_MJS_COUNT=0", flush=True)

    # 2. Zero-libc ELF64 check on launcher + S1-S5
    launcher_sz = check_zero_libc_elf64(LAUNCHER)
    s1_s5_total = sum(check_zero_libc_elf64(GEN_DIR / b) for _, b, _ in STAGES)
    print(f"ZERO_LIBC_ELF64=PASS launcher={launcher_sz}B s1_s5_total={s1_s5_total}B", flush=True)

    with tempfile.TemporaryDirectory(prefix="gs-pure-verify-") as tmp:
        tmp_path = Path(tmp)
        gen_next = tmp_path / "gen_next"
        gen_next.mkdir()
        shutil.copy2(GEN_DIR / "native-record-instruction-atlas.s32", gen_next / "native-record-instruction-atlas.s32")

        # 3. Pure-GS self-compilation fixed-point check under `env -i PATH=""`
        t0 = time.perf_counter()
        for src_name, bin_name, flags in STAGES:
            r = subprocess.run(
                [str(LAUNCHER), str(SRC_DIR / src_name), str(gen_next / bin_name), *flags],
                env={"PATH": "", "GS_SELFHOST_GEN_DIR": str(GEN_DIR)},
                capture_output=True,
            )
            assert r.returncode == 0, f"Selfhost compile failed for {src_name}: rc={r.returncode} err={r.stderr!r}"
            h_old = sha256(GEN_DIR / bin_name)
            h_new = sha256(gen_next / bin_name)
            assert h_old == h_new, f"Fixed-point mismatch for {bin_name}: {h_old} != {h_new}"
        dt_self = (time.perf_counter() - t0) * 1000.0
        print(f"SELFHOST_FIXED_POINT=5/5_PASS ms={dt_self:.1f} total_s1_s5={s1_s5_total}B", flush=True)

        # 4. Compile pure-GS GreenChat core v49 twice with freshly self-compiled gen_next (zero Node/JS)
        gc_src = GC_DIR / "greenchat_unified_core_v49.gs"
        gc_elf_a = tmp_path / "greenchat_unified_core_v49.elf"
        gc_elf_b = tmp_path / "greenchat_unified_core_v49_det.elf"
        gc_flags = ["--ordinal", "-1", "--regions", "0", "--scalars", "9"]
        t1 = time.perf_counter()
        for out_elf in (gc_elf_a, gc_elf_b):
            r = subprocess.run(
                [str(LAUNCHER), str(gc_src), str(out_elf), *gc_flags],
                env={"PATH": "", "GS_SELFHOST_GEN_DIR": str(gen_next)},
                capture_output=True,
            )
            assert r.returncode == 0, f"GreenChat compile failed: rc={r.returncode} err={r.stderr!r}"
        dt_gc = (time.perf_counter() - t1) * 1000.0
        h_a, h_b = sha256(gc_elf_a), sha256(gc_elf_b)
        assert h_a == h_b, f"GreenChat non-deterministic: {h_a} != {h_b}"
        gc_sz = check_zero_libc_elf64(gc_elf_a)
        print(f"GREENCHAT_V49_PURE_GS_BUILD=PASS size={gc_sz}B det=true ms={dt_gc:.1f} sha256={h_a}", flush=True)

        # 5. Run 100% self-contained standalone GreenChat v49 verifier against freshly built ELF64
        env = dict(os.environ)
        env["GC_CORE_ELF"] = str(gc_elf_a)
        r = subprocess.run(["python3", str(GC_DIR / "test_greenchat_standalone.py"), str(gc_elf_a)], env=env, capture_output=True, text=True)
        assert r.returncode == 0, f"test_greenchat_standalone.py failed:\n{r.stdout}\n{r.stderr}"
        print(r.stdout.strip(), flush=True)

    print("PURE_GS_REVOLUTION_IN_REPO_VERIFY=PASS", flush=True)


if __name__ == "__main__":
    main()
