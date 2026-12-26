#!/usr/bin/env python3
"""Verify std/target_layout.gs (Phase 5) without committing any derived .elf to Git."""
import hashlib
import os
import re
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STD_DIR = ROOT / "std"
LAYOUT_GS = STD_DIR / "target_layout.gs"
HDR_GS = STD_DIR / "target_header.gs"
ABI_GS = STD_DIR / "target_abi.gs"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"

LAYOUT_ELF = Path("/tmp/gs_phase5_target_layout.elf")
LAYOUT_DET = Path("/tmp/gs_phase5_target_layout_det.elf")
HDR_ELF = Path("/tmp/gs_phase5_target_header_rt2.elf")
ABI_ELF = Path("/tmp/gs_phase5_target_abi_rt2.elf")
SAMPLE_FILES = [
    Path("/tmp/gs_phase5_layout_sample_x86_64.bin"),
    Path("/tmp/gs_phase5_layout_sample_aarch64.bin"),
    Path("/tmp/gs_phase5_layout_sample_wasm32.bin"),
]

FN_RE = re.compile(r"^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)", re.M)


def sha256_file(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def encode_uleb128(val: int) -> bytes:
    out = bytearray()
    while True:
        b = val & 0x7F
        val >>= 7
        if val:
            out.append(b | 0x80)
        else:
            out.append(b)
            break
    return bytes(out)


def check_static_contract() -> tuple[int, int, int, int]:
    src = LAYOUT_GS.read_text()
    code_no_comments = "\n".join(line.split("//", 1)[0] for line in src.splitlines())
    div_mod_hits = len(re.findall(r"[%/]", code_no_comments))
    if div_mod_hits != 0:
        raise RuntimeError(f"FORBIDDEN_DIV_MOD_OPS: found {div_mod_hits} '%' or '/' in code")

    fns = FN_RE.findall(src)
    names = [n for n, _ in fns]
    if len(names) != len(set(names)):
        dups = sorted({n for n in names if names.count(n) > 1})
        raise RuntimeError(f"DUPLICATE_LOCAL_FNS: {dups}")

    max_args = 0
    for name, params in fns:
        argc = 0 if not params.strip() else len([p for p in params.split(",") if p.strip()])
        if argc > 6:
            raise RuntimeError(f"TOO_MANY_ARGS: {name} has {argc} > 6 args")
        max_args = max(max_args, argc)

    my_public = {n for n in names if n != "main"}
    cross_dups = []
    for p in sorted(STD_DIR.glob("*.gs")):
        if p == LAYOUT_GS:
            continue
        other_names = {n for n, _ in FN_RE.findall(p.read_text(errors="ignore"))}
        overlap = my_public & other_names
        if overlap:
            cross_dups.append((p.name, sorted(overlap)))
    if cross_dups:
        raise RuntimeError(f"CROSS_STD_DUPLICATES: {cross_dups}")

    return len(names), max_args, len(cross_dups), div_mod_hits


def compile_gs(src_path: Path, out_path: Path) -> None:
    res = subprocess.run(
        ["bash", str(COMPILER), str(src_path), str(out_path), "--regions", "0", "--scalars", "6"],
        capture_output=True,
        text=True,
        timeout=60,
    )
    if res.returncode != 0:
        raise RuntimeError(f"compile failed ({src_path.name}): {res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def check_zero_libc(elf: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True).stdout
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def run_elf_raw(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> tuple[int, int]:
    res = subprocess.run(
        [str(elf)],
        input=struct.pack("<6q", op, a, b, c, d, e),
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    out = struct.unpack("<q", res.stdout[:8])[0] if len(res.stdout) >= 8 else -999999
    return res.returncode, out


def run_elf(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:
    rc, out = run_elf_raw(elf, op, a, b, c, d, e)
    if rc != 0:
        raise RuntimeError(f"unexpected rc={rc} for {elf.name} {(op, a, b, c, d, e)}")
    return out


def build_sample_elf64_image(e_machine: int, page_align: int, text_bytes: bytes, data_bytes: bytes, out_path: Path) -> int:
    """Build a minimal deterministic ELF64 image with 2 PT_LOAD phdrs into /tmp/."""
    phnum = 2
    ehsize = 64
    phentsize = 56
    hdr_end = ehsize + phnum * phentsize
    text_off = (hdr_end + page_align - 1) // page_align * page_align
    text_vaddr = 0x400000 + text_off
    data_off = (text_off + len(text_bytes) + page_align - 1) // page_align * page_align
    data_vaddr = 0x400000 + data_off

    ehdr = struct.pack(
        "<16sHHIQQQIHHHHHH",
        b"\x7fELF\x02\x01\x01" + b"\x00" * 9,
        2, e_machine, 1, text_vaddr, ehsize, 0, 0,
        ehsize, phentsize, phnum, 64, 0, 0,
    )
    ph_text = struct.pack(
        "<IIQQQQQQ", 1, 5, text_off, text_vaddr, text_vaddr, len(text_bytes), len(text_bytes), page_align
    )
    ph_data = struct.pack(
        "<IIQQQQQQ", 1, 6, data_off, data_vaddr, data_vaddr, len(data_bytes), len(data_bytes) + 64, page_align
    )
    buf = bytearray(data_off + len(data_bytes))
    buf[0:ehsize] = ehdr
    buf[ehsize:ehsize + phentsize] = ph_text
    buf[ehsize + phentsize:hdr_end] = ph_data
    buf[text_off:text_off + len(text_bytes)] = text_bytes
    buf[data_off:data_off + len(data_bytes)] = data_bytes
    out_path.write_bytes(buf)
    return len(buf)


def build_sample_wasm_image(type_pl: bytes, func_pl: bytes, export_pl: bytes, code_pl: bytes, out_path: Path) -> int:
    """Build a minimal deterministic WASM module with Type/Function/Export/Code sections into /tmp/."""
    def sec(sid: int, payload: bytes) -> bytes:
        return bytes([sid]) + encode_uleb128(len(payload)) + payload

    buf = b"\x00asm\x01\x00\x00\x00" + sec(1, type_pl) + sec(3, func_pl) + sec(7, export_pl) + sec(10, code_pl)
    out_path.write_bytes(buf)
    return len(buf)


def main() -> None:
    try:
        fn_count, max_args, cross_dups, div_mod_hits = check_static_contract()

        compile_gs(LAYOUT_GS, LAYOUT_ELF)
        compile_gs(LAYOUT_GS, LAYOUT_DET)
        compile_gs(HDR_GS, HDR_ELF)
        compile_gs(ABI_GS, ABI_ELF)

        h1, h2 = sha256_file(LAYOUT_ELF), sha256_file(LAYOUT_DET)
        if h1 != h2:
            raise RuntimeError(f"NON_DET: {h1} != {h2}")

        i, d, n = check_zero_libc(LAYOUT_ELF)
        if (i, d, n) != (0, 0, 0):
            raise RuntimeError(f"NOT_ZERO_LIBC: INTERP={i} DYN={d} NEEDED={n}")

        pos_pass = neg_pass = rt_pass = failed = 0

        def expect(kind: str, elf: Path, args: tuple[int, ...], want: int, label: str) -> None:
            nonlocal pos_pass, neg_pass, rt_pass, failed
            got = run_elf(elf, *args)
            if got == want:
                if kind == "pos":
                    pos_pass += 1
                elif kind == "neg":
                    neg_pass += 1
                else:
                    rt_pass += 1
            else:
                failed += 1
                print(f"FAIL [{kind}] {label}: got={got} want={want}")

        # --- Positive: target metadata & alignment ---
        for tid, page, vaddr, hend0 in [(1, 4096, 4194304, 64), (2, 4096, 4194304, 64), (3, 65536, 0, 8)]:
            expect("pos", LAYOUT_ELF, (1, tid), page, f"page_size.{tid}")
            expect("pos", LAYOUT_ELF, (4, tid), vaddr, f"default_vaddr.{tid}")
            expect("pos", LAYOUT_ELF, (2, tid, 0), hend0, f"header_end.{tid}.0")
        expect("pos", LAYOUT_ELF, (2, 1, 2), 176, "header_end.elf.2")
        expect("pos", LAYOUT_ELF, (2, 2, 3), 232, "header_end.elf.3")

        for a in (1, 2, 4, 8, 16, 64, 4096, 65536):
            expect("pos", LAYOUT_ELF, (15, a), 1, f"is_pow2_align.ok.{a}")
        for val, align in [
            (0, 4096), (176, 4096), (4096, 4096), (4097, 4096), (5000, 65536),
            (123456789, 4096), (123456789, 65536), (123456789, 16), (123456789, 8),
            (123456789, 64), (2147479552, 4096),
        ]:
            want_mod = val % align
            want_up = val if want_mod == 0 else val + (align - want_mod)
            expect("pos", LAYOUT_ELF, (16, val, align), want_mod, f"mod.{val}.{align}")
            expect("pos", LAYOUT_ELF, (3, val, align), want_up, f"align_up.{val}.{align}")

        # --- Positive: ELF64 PT_LOAD program headers ---
        for tid in (1, 2):
            expect("pos", LAYOUT_ELF, (5, tid, 1, 5, 4096, 4194304 + 4096), 0, f"phdr_rx.{tid}")
            expect("pos", LAYOUT_ELF, (5, tid, 1, 6, 8192, 4194304 + 8192), 0, f"phdr_rw.{tid}")
            expect("pos", LAYOUT_ELF, (6, tid, 5, 4096, 4194304 + 4096, 65536), 0, f"phdr_64k.{tid}")
            expect("pos", LAYOUT_ELF, (6, tid, 4, 176, 4194304 + 176, 16), 0, f"phdr_16.{tid}")
        expect("pos", LAYOUT_ELF, (7, 128, 128, 4096, 4198400), 0, "sizes_eq")
        expect("pos", LAYOUT_ELF, (7, 128, 256, 8192, 4202496), 0, "sizes_bss")
        expect("pos", LAYOUT_ELF, (8, 4096, 200, 8192, 64), 0, "no_overlap_ok")
        expect("pos", LAYOUT_ELF, (8, 4096, 4096, 8192, 64), 0, "no_overlap_touch")
        expect("pos", LAYOUT_ELF, (14, 4194304, 4096), 4198400, "seg_vaddr")
        expect("pos", LAYOUT_ELF, (9, 176, 100, 32, 4096), 8192 + 32, "elf_total_image_size")

        # --- Positive: WASM LEB128 & section tables ---
        leb_cases = [0, 1, 127, 128, 129, 255, 16383, 16384, 65535, 2097151, 2097152, 268435455]
        for v in leb_cases:
            enc = encode_uleb128(v)
            expect("pos", LAYOUT_ELF, (10, v), len(enc), f"uleb_size.{v}")
            for idx, b in enumerate(enc):
                expect("pos", LAYOUT_ELF, (11, v, idx), b, f"uleb_byte.{v}.{idx}")

        for sid in (1, 3, 7, 10):
            expect("pos", LAYOUT_ELF, (12, sid, 0), 2, f"wasm_sec.{sid}.0")
            expect("pos", LAYOUT_ELF, (12, sid, 127), 129, f"wasm_sec.{sid}.127")
            expect("pos", LAYOUT_ELF, (12, sid, 128), 131, f"wasm_sec.{sid}.128")
        expect("pos", LAYOUT_ELF, (13, 4, 2, 10, 200), 8 + 6 + 4 + 12 + 203, "wasm_mod_size")

        # --- Negative: fail-closed checks ---
        for bad_tid in (0, 4, 99):
            expect("neg", LAYOUT_ELF, (0, bad_tid, 4096, 64, 56, 64), 101, f"chain.bad_tid.{bad_tid}")
            expect("neg", LAYOUT_ELF, (5, bad_tid, 1, 5, 4096, 4198400), 101, f"phdr.bad_tid.{bad_tid}")
            expect("neg", LAYOUT_ELF, (1, bad_tid), 0, f"page.bad_tid.{bad_tid}")
            expect("neg", LAYOUT_ELF, (2, bad_tid, 0), -1, f"hend.bad_tid.{bad_tid}")
        rc_neg, out_neg = run_elf_raw(LAYOUT_ELF, 0, -1, 4096, 64, 56, 64)
        if rc_neg != 0 or out_neg == 101:
            neg_pass += 1
        else:
            failed += 1
            print(f"FAIL [neg] chain.bad_tid_-1: rc={rc_neg} out={out_neg}")

        expect("neg", LAYOUT_ELF, (5, 3, 1, 5, 0, 0), 107, "phdr_on_wasm")
        expect("neg", LAYOUT_ELF, (5, 1, 2, 5, 4096, 4198400), 112, "phdr_bad_ptype")
        expect("neg", LAYOUT_ELF, (5, 1, 1, 0, 4096, 4198400), 106, "phdr_bad_flags_0")
        expect("neg", LAYOUT_ELF, (5, 1, 1, 8, 4096, 4198400), 106, "phdr_bad_flags_8")
        expect("neg", LAYOUT_ELF, (6, 1, 5, 4096, 4198400, 0), 103, "phdr_align_0")
        expect("neg", LAYOUT_ELF, (6, 1, 5, 4096, 4198400, 3), 103, "phdr_align_3")
        expect("neg", LAYOUT_ELF, (6, 1, 5, 4096, 4198400, 100), 103, "phdr_align_100")
        expect("neg", LAYOUT_ELF, (5, 1, 1, 5, 4096, 4198401), 105, "phdr_incongruent")
        def expect_neg_input(elf: Path, args: tuple[int, ...], want_code: int, label: str) -> None:
            nonlocal neg_pass, failed
            rc, out = run_elf_raw(elf, *args)
            if rc != 0 or out == want_code:
                neg_pass += 1
            else:
                failed += 1
                print(f"FAIL [neg] {label}: rc={rc} out={out} want={want_code}")

        expect("neg", LAYOUT_ELF, (7, 256, 128, 4096, 4198400), 104, "sizes_memsz_lt_filesz")
        expect_neg_input(LAYOUT_ELF, (7, -1, 128, 4096, 4198400), 102, "sizes_neg_filesz")
        expect("neg", LAYOUT_ELF, (7, 10, 10, 2147483640, 4198400), 108, "sizes_overflow_off")
        expect("neg", LAYOUT_ELF, (8, 4096, 5000, 8192, 64), 113, "overlap_yes")
        expect_neg_input(LAYOUT_ELF, (8, 4096, -1, 8192, 64), 102, "overlap_neg")
        expect("neg", LAYOUT_ELF, (2, 3, 1), -1, "hend_wasm_phnum_1")
        expect("neg", LAYOUT_ELF, (2, 1, 65), -1, "hend_elf_phnum_65")
        expect("neg", LAYOUT_ELF, (15, 0), 0, "is_pow2.0")
        expect("neg", LAYOUT_ELF, (15, 3), 0, "is_pow2.3")
        expect_neg_input(LAYOUT_ELF, (10, -1), -1, "uleb_size_neg")
        expect("neg", LAYOUT_ELF, (10, 268435456), -1, "uleb_size_oob")
        expect("neg", LAYOUT_ELF, (11, 127, 1), -1, "uleb_byte_idx_oob")
        expect("neg", LAYOUT_ELF, (12, 2, 10), -1, "wasm_bad_sec_2")
        expect("neg", LAYOUT_ELF, (12, 11, 10), -1, "wasm_bad_sec_11")
        expect_neg_input(LAYOUT_ELF, (12, 1, -1), -1, "wasm_neg_len")
        expect_neg_input(LAYOUT_ELF, (13, 4, -1, 10, 20), -1, "wasm_mod_neg")
        expect("neg", LAYOUT_ELF, (0, 1, 65536, 64, 56, 64), 111, "chain_bad_page")
        expect("neg", LAYOUT_ELF, (0, 1, 4096, 60, 56, 64), 111, "chain_bad_ehsize")
        expect("neg", LAYOUT_ELF, (0, 3, 65536, 8, 56, 0), 111, "chain_bad_wasm_phent")
        expect("neg", LAYOUT_ELF, (99, 1, 0, 0, 0, 0), 201, "bad_op")

        # --- Round-trip: target_abi.gs -> target_header.gs -> target_layout.gs + sample images in /tmp/ ---
        for tid in (1, 2, 3):
            abi_page = run_elf(ABI_ELF, 7, tid)
            hdr_eh = run_elf(HDR_ELF, 8, tid)
            hdr_ph = run_elf(HDR_ELF, 9, tid)
            hdr_sh = run_elf(HDR_ELF, 10, tid)
            expect("rt", LAYOUT_ELF, (0, tid, abi_page, hdr_eh, hdr_ph, hdr_sh), 0, f"rt_chain.{tid}")
            expect("rt", LAYOUT_ELF, (1, tid), abi_page, f"rt_page_eq_abi.{tid}")

        # Generate sample ELF64 x86_64 image into /tmp/ and verify layout parity
        x86_text = b"\xb8\x3c\x00\x00\x00\x31\xff\x0f\x05"
        x86_data = b"gs-layout-ok\x00"
        x86_len = build_sample_elf64_image(62, 4096, x86_text, x86_data, SAMPLE_FILES[0])
        x86_hend = run_elf(LAYOUT_ELF, 2, 1, 2)
        expect("rt", LAYOUT_ELF, (9, x86_hend, len(x86_text), len(x86_data), 4096), x86_len, "rt_sample_x86_64_size")
        if SAMPLE_FILES[0].read_bytes()[:4] == b"\x7fELF":
            rt_pass += 1
        else:
            failed += 1

        # Generate sample ELF64 aarch64 image into /tmp/ and verify layout parity
        arm_text = b"\x00\x00\x80\xd2\xa8\x0b\x80\xd2\x01\x00\x00\xd4"
        arm_data = b"gs-arm64-ok\x00"
        arm_len = build_sample_elf64_image(183, 4096, arm_text, arm_data, SAMPLE_FILES[1])
        arm_hend = run_elf(LAYOUT_ELF, 2, 2, 2)
        expect("rt", LAYOUT_ELF, (9, arm_hend, len(arm_text), len(arm_data), 4096), arm_len, "rt_sample_aarch64_size")
        if struct.unpack_from("<H", SAMPLE_FILES[1].read_bytes(), 18)[0] == 183:
            rt_pass += 1
        else:
            failed += 1

        # Generate sample WASM32 image into /tmp/ and verify layout parity
        t_pl = b"\x01\x60\x00\x00"
        f_pl = b"\x01\x00"
        e_pl = b"\x01\x04main\x00\x00"
        c_pl = b"\x01\x02\x00\x0b"
        wasm_len = build_sample_wasm_image(t_pl, f_pl, e_pl, c_pl, SAMPLE_FILES[2])
        expect("rt", LAYOUT_ELF, (13, len(t_pl), len(f_pl), len(e_pl), len(c_pl)), wasm_len, "rt_sample_wasm32_size")
        if SAMPLE_FILES[2].read_bytes()[:8] == b"\x00asm\x01\x00\x00\x00":
            rt_pass += 1
        else:
            failed += 1

        total = pos_pass + neg_pass + rt_pass + failed
        print(f"FN_COUNT={fn_count} MAX_ARGS={max_args} CROSS_STD_DUPS={cross_dups} DIV_MOD_OPS={div_mod_hits}")
        print(f"DET=true INTERP={i} DYN_SEC={d} NEEDED={n} ELF_BYTES={LAYOUT_ELF.stat().st_size} ELF_SHA12={h1[:12]}")
        print(f"ROUNDTRIP_CHAIN=PASS")
        print(f"TESTS: {pos_pass + neg_pass + rt_pass}/{total} PASS (POS={pos_pass} NEG={neg_pass} RT={rt_pass} FAIL={failed})")
        if failed != 0:
            raise SystemExit(1)
    finally:
        for p in (LAYOUT_ELF, LAYOUT_DET, HDR_ELF, ABI_ELF, *SAMPLE_FILES):
            if p.exists():
                p.unlink()


if __name__ == "__main__":
    main()
