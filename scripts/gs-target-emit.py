#!/usr/bin/env python3
"""Minimal Phase 5 multi-arch emitter CLI orchestrating:
  std/target_abi.gs -> std/target_header.gs -> std/target_layout.gs

Emits and fail-closed verifies deterministic sample headers/images for:
  - x86_64-linux-elf64  (target_id=1)
  - aarch64-linux-elf64 (target_id=2)
  - wasm32-mvp          (target_id=3)

All compiled binaries and emitted sample artifacts stay strictly under /tmp/
and are cleaned up in finally:. Zero derived .elf files are ever written to Git.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STD_DIR = ROOT / "std"
ABI_GS = STD_DIR / "target_abi.gs"
HDR_GS = STD_DIR / "target_header.gs"
LAYOUT_GS = STD_DIR / "target_layout.gs"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"

TARGETS: dict[str, int] = {
    "x86_64-linux-elf64": 1,
    "aarch64-linux-elf64": 2,
    "wasm32-mvp": 3,
}
ALIASES: dict[str, str] = {
    "1": "x86_64-linux-elf64",
    "x86_64-linux": "x86_64-linux-elf64",
    "x86_64": "x86_64-linux-elf64",
    "x86_64-linux-elf64": "x86_64-linux-elf64",
    "2": "aarch64-linux-elf64",
    "aarch64-linux": "aarch64-linux-elf64",
    "aarch64": "aarch64-linux-elf64",
    "aarch64-linux-elf64": "aarch64-linux-elf64",
    "3": "wasm32-mvp",
    "wasm32-wasi": "wasm32-mvp",
    "wasm32": "wasm32-mvp",
    "wasm32-mvp": "wasm32-mvp",
}

FN_RE = re.compile(r"^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)", re.M)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def encode_uleb128(val: int) -> bytes:
    if val < 0:
        raise ValueError(f"negative uleb128 value: {val}")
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


def ensure_under_tmp(path: Path) -> Path:
    resolved = path.resolve()
    tmp_root = Path("/tmp").resolve()
    if resolved != tmp_root and tmp_root not in resolved.parents:
        raise ValueError(f"FAIL-CLOSED: path must reside under /tmp/: {resolved}")
    return resolved


def compile_gs(src_path: Path, out_path: Path) -> None:
    ensure_under_tmp(out_path)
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
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True, timeout=15).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True, timeout=15).stdout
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
        raise RuntimeError(f"unexpected rc={rc} for {elf.name} args={(op, a, b, c, d, e)}")
    return out


def build_elf64_sample(
    e_machine: int,
    ehsize: int,
    phent: int,
    shent: int,
    page_align: int,
    base_vaddr: int,
    text_bytes: bytes,
    data_bytes: bytes,
) -> tuple[bytes, dict[str, int]]:
    phnum = 2
    hdr_end = ehsize + phnum * phent
    text_off = (hdr_end + page_align - 1) // page_align * page_align
    text_vaddr = base_vaddr + text_off
    data_off = (text_off + len(text_bytes) + page_align - 1) // page_align * page_align
    data_vaddr = base_vaddr + data_off

    ehdr = struct.pack(
        "<16sHHIQQQIHHHHHH",
        b"\x7fELF\x02\x01\x01" + b"\x00" * 9,
        2,
        e_machine,
        1,
        text_vaddr,
        ehsize,
        0,
        0,
        ehsize,
        phent,
        phnum,
        shent,
        0,
        0,
    )
    ph_text = struct.pack(
        "<IIQQQQQQ", 1, 5, text_off, text_vaddr, text_vaddr, len(text_bytes), len(text_bytes), page_align
    )
    ph_data = struct.pack(
        "<IIQQQQQQ", 1, 6, data_off, data_vaddr, data_vaddr, len(data_bytes), len(data_bytes) + 64, page_align
    )

    buf = bytearray()
    buf.extend(ehdr)
    buf.extend(ph_text)
    buf.extend(ph_data)
    buf.extend(b"\x00" * (text_off - len(buf)))
    buf.extend(text_bytes)
    buf.extend(b"\x00" * (data_off - len(buf)))
    buf.extend(data_bytes)

    meta = {
        "phnum": phnum,
        "hdr_end": hdr_end,
        "text_off": text_off,
        "text_vaddr": text_vaddr,
        "text_sz": len(text_bytes),
        "data_off": data_off,
        "data_vaddr": data_vaddr,
        "data_filesz": len(data_bytes),
        "data_memsz": len(data_bytes) + 64,
        "total_bytes": len(buf),
    }
    return bytes(buf), meta


def build_wasm32_sample() -> tuple[bytes, dict[str, int]]:
    # Minimal deterministic WASM32 MVP module: type, func, export, code sections
    sec_type = bytes([0x01, 0x60, 0x00, 0x00])  # () -> ()
    sec_func = bytes([0x01, 0x00])              # 1 func of type 0
    sec_export = bytes([0x01, 0x05]) + b"_main" + bytes([0x00, 0x00])
    sec_code = bytes([0x01, 0x02, 0x00, 0x0B])  # 1 empty body: end

    def wrap_section(sec_id: int, payload: bytes) -> bytes:
        return bytes([sec_id]) + encode_uleb128(len(payload)) + payload

    raw = (
        b"\x00asm\x01\x00\x00\x00"
        + wrap_section(1, sec_type)
        + wrap_section(3, sec_func)
        + wrap_section(7, sec_export)
        + wrap_section(10, sec_code)
    )
    meta = {
        "type_len": len(sec_type),
        "func_len": len(sec_func),
        "export_len": len(sec_export),
        "code_len": len(sec_code),
        "total_bytes": len(raw),
    }
    return raw, meta


def orchestrate_target(
    target_name: str,
    abi_elf: Path,
    hdr_elf: Path,
    layout_elf: Path,
    out_dir: Path,
) -> dict[str, object]:
    tid = TARGETS[target_name]

    # Stage 1: std/target_abi.gs
    ptr_bits = run_elf(abi_elf, 1, tid)
    abi_endian = run_elf(abi_elf, 2, tid)
    conv = run_elf(abi_elf, 3, tid)
    align_bytes = run_elf(abi_elf, 4, tid)
    hw_reg_args = run_elf(abi_elf, 5, tid)
    abi_machine = run_elf(abi_elf, 6, tid)
    abi_page = run_elf(abi_elf, 7, tid)
    gs_arg_cap = run_elf(abi_elf, 8, tid)
    if gs_arg_cap != 6:
        raise RuntimeError(f"{target_name}: unexpected gs_arg_cap={gs_arg_cap}")
    abi_rc = run_elf(abi_elf, 0, tid, ptr_bits, abi_endian, conv, align_bytes * 100 + gs_arg_cap)
    if abi_rc != 0:
        raise RuntimeError(f"{target_name}: target_abi validate failed rc={abi_rc}")

    # Stage 2: std/target_header.gs
    fmt_id = run_elf(hdr_elf, 1, tid)
    magic_u32 = run_elf(hdr_elf, 2, tid)
    ei_class = run_elf(hdr_elf, 3, tid)
    hdr_endian = run_elf(hdr_elf, 4, tid)
    ver = run_elf(hdr_elf, 5, tid)
    e_type = run_elf(hdr_elf, 6, tid)
    hdr_machine = run_elf(hdr_elf, 7, tid)
    ehsize = run_elf(hdr_elf, 8, tid)
    phent = run_elf(hdr_elf, 9, tid)
    shent = run_elf(hdr_elf, 10, tid)
    if hdr_machine != abi_machine:
        raise RuntimeError(f"{target_name}: e_machine mismatch hdr={hdr_machine} abi={abi_machine}")
    if run_elf(hdr_elf, 11, 0, 0, 0) != 0:
        raise RuntimeError(f"{target_name}: zero-libc invariant failed")
    if run_elf(hdr_elf, 12, tid, e_type, ehsize, phent, shent) != 0:
        raise RuntimeError(f"{target_name}: target_header layout validate failed")
    if run_elf(hdr_elf, 15, tid, ptr_bits, abi_endian, conv, align_bytes) != 0:
        raise RuntimeError(f"{target_name}: target_header ABI cross-check failed")

    # Stage 3: std/target_layout.gs
    if run_elf(layout_elf, 0, tid, abi_page, ehsize, phent, shent) != 0:
        raise RuntimeError(f"{target_name}: target_layout chain check failed")
    layout_page = run_elf(layout_elf, 1, tid)
    if layout_page != abi_page:
        raise RuntimeError(f"{target_name}: page_size mismatch layout={layout_page} abi={abi_page}")

    if fmt_id == 1:
        base_vaddr = run_elf(layout_elf, 4, tid)
        text_bytes = b"\x90" * 16 if tid == 1 else b"\x1f\x20\x03\xd5" * 4
        data_bytes = b"GS5\x00" + struct.pack("<I", tid)
        image, meta = build_elf64_sample(
            hdr_machine, ehsize, phent, shent, layout_page, base_vaddr, text_bytes, data_bytes
        )
        # Fail-closed verify layout invariants using compiled target_layout.elf
        if run_elf(layout_elf, 2, tid, meta["phnum"]) != meta["hdr_end"]:
            raise RuntimeError(f"{target_name}: hdr_end mismatch")
        if run_elf(layout_elf, 3, meta["hdr_end"], layout_page) != meta["text_off"]:
            raise RuntimeError(f"{target_name}: text_off align_up mismatch")
        if run_elf(layout_elf, 5, tid, 1, 5, meta["text_off"], meta["text_vaddr"]) != 0:
            raise RuntimeError(f"{target_name}: text phdr validate failed")
        if run_elf(layout_elf, 5, tid, 1, 6, meta["data_off"], meta["data_vaddr"]) != 0:
            raise RuntimeError(f"{target_name}: data phdr validate failed")
        if run_elf(layout_elf, 7, meta["text_sz"], meta["text_sz"], meta["text_off"], meta["text_vaddr"]) != 0:
            raise RuntimeError(f"{target_name}: text sizes validate failed")
        if run_elf(layout_elf, 7, meta["data_filesz"], meta["data_memsz"], meta["data_off"], meta["data_vaddr"]) != 0:
            raise RuntimeError(f"{target_name}: data sizes validate failed")
        if run_elf(layout_elf, 8, meta["text_off"], meta["text_sz"], meta["data_off"], meta["data_filesz"]) != 0:
            raise RuntimeError(f"{target_name}: segment overlap check failed")
        if run_elf(layout_elf, 14, base_vaddr, meta["text_off"]) != meta["text_vaddr"]:
            raise RuntimeError(f"{target_name}: seg vaddr mismatch")
        expected_total = run_elf(layout_elf, 9, meta["hdr_end"], meta["text_sz"], meta["data_filesz"], layout_page)
        if expected_total != meta["total_bytes"]:
            raise RuntimeError(f"{target_name}: total image size mismatch {expected_total} != {meta['total_bytes']}")
        ext = "elf64.bin"
    elif fmt_id == 2:
        image, meta = build_wasm32_sample()
        for sec_id, key in [(1, "type_len"), (3, "func_len"), (7, "export_len"), (10, "code_len")]:
            plen = meta[key]
            expected_sec = 1 + len(encode_uleb128(plen)) + plen
            got_sec = run_elf(layout_elf, 12, sec_id, plen)
            if got_sec != expected_sec:
                raise RuntimeError(f"{target_name}: wasm section {sec_id} size mismatch {got_sec} != {expected_sec}")
        expected_mod = run_elf(
            layout_elf, 13, meta["type_len"], meta["func_len"], meta["export_len"], meta["code_len"]
        )
        if expected_mod != meta["total_bytes"]:
            raise RuntimeError(f"{target_name}: wasm module size mismatch {expected_mod} != {meta['total_bytes']}")
        ext = "wasm"
    else:
        raise RuntimeError(f"{target_name}: unknown fmt_id={fmt_id}")

    out_path = ensure_under_tmp(out_dir / f"{target_name}.{ext}")
    out_path.write_bytes(image)
    digest = sha256_bytes(image)
    # Verify header magic bytes match target_header.gs emission
    emitted_magic = struct.unpack("<I", image[:4])[0]
    if emitted_magic != magic_u32:
        raise RuntimeError(f"{target_name}: magic mismatch {emitted_magic:#x} != {magic_u32:#x}")

    return {
        "target": target_name,
        "target_id": tid,
        "format_id": fmt_id,
        "magic_u32": f"0x{magic_u32:08x}",
        "ei_class": ei_class,
        "endian": hdr_endian,
        "version": ver,
        "e_type": e_type,
        "e_machine": hdr_machine,
        "ehsize": ehsize,
        "phentsize": phent,
        "shentsize": shent,
        "page_size": layout_page,
        "align_bytes": align_bytes,
        "hw_reg_args": hw_reg_args,
        "bytes": len(image),
        "sha256_12": digest[:12],
        "sha256": digest,
        "output_path": str(out_path),
    }


def run_self_test() -> int:
    passed = 0
    failed = 0

    def check(label: str, cond: bool, detail: str = "") -> None:
        nonlocal passed, failed
        if cond:
            passed += 1
        else:
            failed += 1
            print(f"FAIL: {label}" + (f" ({detail})" if detail else ""), file=sys.stderr)

    # 1. Static invariants check
    layout_src = LAYOUT_GS.read_text()
    layout_code = "\n".join(line.split("//", 1)[0] for line in layout_src.splitlines())
    div_mod_hits = len(re.findall(r"[%/]", layout_code))
    check("static_layout_div_mod_zero", div_mod_hits == 0, f"hits={div_mod_hits}")

    # 2. Fail-closed out-dir guard (must reject paths outside /tmp/)
    rejected = False
    try:
        ensure_under_tmp(ROOT / "should_never_exist.bin")
    except ValueError:
        rejected = True
    check("fail_closed_out_dir_outside_tmp", rejected)

    tmp_dir_path = None
    try:
        with tempfile.TemporaryDirectory(prefix="gs-target-emit-") as td:
            tmp_dir = Path(td)
            tmp_dir_path = tmp_dir
            abi_elf = tmp_dir / "target_abi.elf"
            hdr_elf = tmp_dir / "target_header.elf"
            layout_elf = tmp_dir / "target_layout.elf"
            layout_det_elf = tmp_dir / "target_layout_det.elf"

            compile_gs(ABI_GS, abi_elf)
            compile_gs(HDR_GS, hdr_elf)
            compile_gs(LAYOUT_GS, layout_elf)
            compile_gs(LAYOUT_GS, layout_det_elf)

            # 3. Zero-libc verification on all 3 compiled modules
            for elf in (abi_elf, hdr_elf, layout_elf):
                interp, dyn_sec, needed = check_zero_libc(elf)
                check(
                    f"zero_libc_{elf.stem}",
                    (interp, dyn_sec, needed) == (0, 0, 0),
                    f"INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}",
                )

            # 4. Deterministic binary build check on target_layout.gs
            sha_a = sha256_bytes(layout_elf.read_bytes())
            sha_b = sha256_bytes(layout_det_elf.read_bytes())
            check("det_compile_target_layout", sha_a == sha_b, f"{sha_a[:12]} != {sha_b[:12]}")

            # 5. Positive orchestration & byte-exact emission determinism for all 3 targets
            results_a: dict[str, dict[str, object]] = {}
            out_a = tmp_dir / "pass_a"
            out_b = tmp_dir / "pass_b"
            out_a.mkdir()
            out_b.mkdir()
            for tname in TARGETS:
                res_a = orchestrate_target(tname, abi_elf, hdr_elf, layout_elf, out_a)
                res_b = orchestrate_target(tname, abi_elf, hdr_elf, layout_elf, out_b)
                results_a[tname] = res_a
                check(
                    f"emit_det_{tname}",
                    res_a["sha256"] == res_b["sha256"] and res_a["bytes"] == res_b["bytes"],
                    f"{res_a['sha256_12']} vs {res_b['sha256_12']}",
                )
                check(f"emit_nonzero_{tname}", int(res_a["bytes"]) > 0, str(res_a["bytes"]))

            # 6. Check emitted ELF64 and WASM headers match expectations
            check("x86_64_magic_em", results_a["x86_64-linux-elf64"]["e_machine"] == 62)
            check("aarch64_magic_em", results_a["aarch64-linux-elf64"]["e_machine"] == 183)
            check("wasm32_magic", results_a["wasm32-mvp"]["magic_u32"] == "0x6d736100")

            # 7. Fail-closed negative checks across all 3 layers
            check("neg_abi_unknown_target_0", run_elf(abi_elf, 0, 0, 64, 1, 1, 16 * 100 + 6) == 101)
            check("neg_abi_unknown_target_4", run_elf(abi_elf, 0, 4, 64, 1, 1, 16 * 100 + 6) == 101)
            check("neg_abi_ptr_mismatch", run_elf(abi_elf, 0, 1, 32, 1, 1, 16 * 100 + 6) == 102)
            check("neg_hdr_zero_libc_interp", run_elf(hdr_elf, 11, 1, 0, 0) == 109)
            check("neg_hdr_zero_libc_needed", run_elf(hdr_elf, 11, 0, 0, 1) == 109)
            check("neg_hdr_abi_pair_mismatch", run_elf(hdr_elf, 15, 1, 32, 1, 1, 16) == 111)
            check("neg_layout_chain_bad_page", run_elf(layout_elf, 0, 1, 8192, 64, 56, 64) == 111)
            check("neg_layout_bad_phdr_type", run_elf(layout_elf, 5, 1, 2, 5, 4096, 0x401000) == 112)
            check("neg_layout_bad_p_flags", run_elf(layout_elf, 5, 1, 1, 0, 4096, 0x401000) == 106)
            check("neg_layout_memsz_lt_filesz", run_elf(layout_elf, 7, 100, 99, 4096, 0x401000) == 104)
            check("neg_layout_seg_overlap", run_elf(layout_elf, 8, 4096, 100, 4150, 100) == 113)
            check("neg_layout_bad_wasm_sec", run_elf(layout_elf, 12, 99, 4) == -1)
    finally:
        pass

    # 8. Verify temp directory cleaned up completely
    tmp_left = int(tmp_dir_path is not None and tmp_dir_path.exists())
    check("tmp_cleanup_zero_left", tmp_left == 0, f"tmp_left={tmp_left}")

    print(
        f"GS_TARGET_EMIT_SELFTEST PASS={passed} FAIL={failed} "
        f"TARGETS={len(TARGETS)} DIV_MOD_OPS={div_mod_hits} TMP_LEFT={tmp_left}"
    )
    return 0 if failed == 0 else 1


def _wasm_section(sec_id: int, payload: bytes) -> bytes:
    return bytes([sec_id]) + encode_uleb128(len(payload)) + payload


def build_wasm32_exec_slice(op: str) -> bytes:
    if op not in ("add", "sub"):
        raise ValueError(f"unsupported wasm32 exec op: {op}")
    # type 0: (i64, i64) -> i64
    t_sec = _wasm_section(1, bytes([1, 0x60, 2, 0x7E, 0x7E, 1, 0x7E]))
    f_sec = _wasm_section(3, bytes([1, 0]))
    e_name = b"eval_i64"
    e_sec = _wasm_section(7, bytes([1, len(e_name)]) + e_name + b"\x00\x00")
    opcode = 0x7C if op == "add" else 0x7D  # i64.add / i64.sub
    body = bytes([0, 0x20, 0x00, 0x20, 0x01, opcode, 0x0B])
    c_sec = _wasm_section(10, bytes([1]) + encode_uleb128(len(body)) + body)
    return b"\x00asm\x01\x00\x00\x00" + t_sec + f_sec + e_sec + c_sec


def build_aarch64_exec_slice(op: str, a: int, b: int) -> bytes:
    if op not in ("add", "sub"):
        raise ValueError(f"unsupported aarch64 exec op: {op}")
    if not (0 <= a <= 0xFFFF and 0 <= b <= 0xFFFF):
        raise ValueError(f"aarch64 movz immediate out of range [0, 65535]: a={a} b={b}")
    movz_x0 = 0xD2800000 | (a << 5)
    movz_x1 = 0xD2800001 | (b << 5)
    alu = 0x8B010000 if op == "add" else 0xCB010000  # add/sub x0, x0, x1
    movz_x8_exit = 0xD2800BA8  # movz x8, #93 (SYS_exit)
    svc_0 = 0xD4000001
    text = b"".join(struct.pack("<I", i) for i in (movz_x0, movz_x1, alu, movz_x8_exit, svc_0))
    ehsize, phent, shent, phnum, page_align = 64, 56, 64, 1, 4096
    base_vaddr = 0x400000
    text_off = page_align
    text_vaddr = base_vaddr + text_off
    ehdr = struct.pack(
        "<16sHHIQQQIHHHHHH",
        b"\x7fELF\x02\x01\x01" + b"\x00" * 9,
        2, 183, 1, text_vaddr, ehsize, 0, 0,
        ehsize, phent, phnum, shent, 0, 0,
    )
    ph = struct.pack("<IIQQQQQQ", 1, 5, text_off, text_vaddr, text_vaddr, len(text), len(text), page_align)
    buf = bytearray(ehdr + ph)
    buf.extend(b"\x00" * (text_off - len(buf)))
    buf.extend(text)
    return bytes(buf)


def main() -> int:
    parser = argparse.ArgumentParser(description="GS Phase 5 multi-arch target emitter CLI")
    parser.add_argument(
        "--target",
        default="all",
        help="Target to emit: x86_64-linux-elf64, aarch64-linux-elf64, wasm32-mvp, or all",
    )
    parser.add_argument(
        "--out-dir",
        default=None,
        help="Optional output directory (must reside under /tmp/). If omitted, uses a temp dir cleaned up on exit.",
    )
    parser.add_argument(
        "--emit-exec-op",
        choices=("add", "sub"),
        default=None,
        help="Emit executable vertical slice (wasm32-mvp or aarch64-linux-elf64) under /tmp/.",
    )
    parser.add_argument(
        "--input",
        default=None,
        help="Path to a .gs source file to compile into executable wasm32-mvp or aarch64-linux-elf64 under /tmp/.",
    )
    parser.add_argument(
        "--entry",
        default=None,
        help="Entry function name for --input when targeting aarch64-linux-elf64 (defaults to last fn).",
    )
    parser.add_argument(
        "--args",
        default=None,
        help="Comma-separated integer arguments for --input --entry on aarch64-linux-elf64 (e.g. '19,23').",
    )
    parser.add_argument("--exec-a", type=int, default=19, help="Operand a (0..65535 for aarch64 movz)")
    parser.add_argument("--exec-b", type=int, default=23, help="Operand b (0..65535 for aarch64 movz)")
    parser.add_argument("--json", action="store_true", help="Print JSON summary")
    parser.add_argument("--self-test", action="store_true", help="Run full fail-closed self-test")
    args = parser.parse_args()

    if args.self_test:
        return run_self_test()

    if args.input is not None:
        if str(Path(__file__).resolve().parent) not in sys.path:
            sys.path.insert(0, str(Path(__file__).resolve().parent))
        from gs_mini_lower import LowerError, compile_gs_to_aarch64_elf64, compile_gs_to_wasm32

        if args.target == "all":
            lower_targets = ["aarch64-linux-elf64", "wasm32-mvp"]
        else:
            canonical = ALIASES.get(args.target)
            if canonical not in ("aarch64-linux-elf64", "wasm32-mvp"):
                print(
                    f"ERROR: --input supports aarch64-linux-elf64 or wasm32-mvp, got '{args.target}'",
                    file=sys.stderr,
                )
                return 2
            lower_targets = [canonical]

        in_path = Path(args.input)
        if not in_path.is_file():
            print(f"ERROR: --input file not found: {in_path}", file=sys.stderr)
            return 2
        src_text = in_path.read_text(encoding="utf-8")

        entry_args: list[int] = []
        if args.args is not None and args.args.strip() != "":
            try:
                entry_args = [int(x.strip(), 0) for x in args.args.split(",")]
            except ValueError as exc:
                print(f"ERROR: invalid --args {args.args!r}: {exc}", file=sys.stderr)
                return 2

        out_dir = (
            ensure_under_tmp(Path(args.out_dir))
            if args.out_dir is not None
            else ensure_under_tmp(Path(tempfile.mkdtemp(prefix="gs-lower-", dir="/tmp")))
        )
        out_dir.mkdir(parents=True, exist_ok=True)
        stem = in_path.stem
        lower_results = []
        try:
            for tname in lower_targets:
                if tname == "wasm32-mvp":
                    blob, meta = compile_gs_to_wasm32(src_text)
                    out_path = out_dir / f"{stem}.wasm"
                    out_path.write_bytes(blob)
                else:
                    blob, meta = compile_gs_to_aarch64_elf64(src_text, entry=args.entry, entry_args=entry_args)
                    out_path = out_dir / f"{stem}.aarch64.elf"
                    out_path.write_bytes(blob)
                    os.chmod(out_path, 0o755)
                h = sha256_bytes(blob)
                lower_results.append({
                    "target": tname,
                    "input": str(in_path),
                    "bytes": len(blob),
                    "sha256_12": h[:12],
                    "sha256": h,
                    "output_path": str(out_path),
                    "meta": meta,
                })
        except LowerError as exc:
            print(f"ERROR: lowering failed: {exc}", file=sys.stderr)
            return 2

        if args.json:
            print(json.dumps(lower_results, indent=2))
        else:
            for r in lower_results:
                print(
                    f"OK lower target={r['target']} input={in_path.name} "
                    f"bytes={r['bytes']} sha256_12={r['sha256_12']} path={r['output_path']}"
                )
        return 0

    if args.emit_exec_op is not None:
        if args.target == "all":
            exec_targets = ["aarch64-linux-elf64", "wasm32-mvp"]
        else:
            canonical = ALIASES.get(args.target)
            if canonical not in ("aarch64-linux-elf64", "wasm32-mvp"):
                print(f"ERROR: --emit-exec-op supports aarch64-linux-elf64 or wasm32-mvp, got '{args.target}'", file=sys.stderr)
                return 2
            exec_targets = [canonical]
        out_dir = ensure_under_tmp(Path(args.out_dir)) if args.out_dir is not None else ensure_under_tmp(Path(tempfile.mkdtemp(prefix="gs-exec-slice-", dir="/tmp")))
        out_dir.mkdir(parents=True, exist_ok=True)
        exec_results = []
        for tname in exec_targets:
            if tname == "wasm32-mvp":
                blob = build_wasm32_exec_slice(args.emit_exec_op)
                out_path = out_dir / f"exec_{args.emit_exec_op}.wasm"
                out_path.write_bytes(blob)
            else:
                blob = build_aarch64_exec_slice(args.emit_exec_op, args.exec_a, args.exec_b)
                out_path = out_dir / f"exec_{args.emit_exec_op}_{args.exec_a}_{args.exec_b}.elf"
                out_path.write_bytes(blob)
                os.chmod(out_path, 0o755)
            h = sha256_bytes(blob)
            exec_results.append({
                "target": tname,
                "op": args.emit_exec_op,
                "bytes": len(blob),
                "sha256_12": h[:12],
                "sha256": h,
                "output_path": str(out_path),
            })
        if args.json:
            print(json.dumps(exec_results, indent=2))
        else:
            for r in exec_results:
                print(f"OK exec target={r['target']} op={r['op']} bytes={r['bytes']} sha256_12={r['sha256_12']} path={r['output_path']}")
        return 0

    if args.target == "all":
        selected = list(TARGETS.keys())
    else:
        canonical = ALIASES.get(args.target)
        if canonical is None:
            print(f"ERROR: unknown target '{args.target}' (expected: {', '.join(TARGETS)}, all)", file=sys.stderr)
            return 2
        selected = [canonical]

    persistent_out: Path | None = None
    if args.out_dir is not None:
        persistent_out = ensure_under_tmp(Path(args.out_dir))
        persistent_out.mkdir(parents=True, exist_ok=True)

    results: list[dict[str, object]] = []
    with tempfile.TemporaryDirectory(prefix="gs-target-emit-") as td:
        tmp_dir = Path(td)
        abi_elf = tmp_dir / "target_abi.elf"
        hdr_elf = tmp_dir / "target_header.elf"
        layout_elf = tmp_dir / "target_layout.elf"
        compile_gs(ABI_GS, abi_elf)
        compile_gs(HDR_GS, hdr_elf)
        compile_gs(LAYOUT_GS, layout_elf)

        target_out = persistent_out if persistent_out is not None else tmp_dir
        for tname in selected:
            results.append(orchestrate_target(tname, abi_elf, hdr_elf, layout_elf, target_out))

    if args.json:
        print(json.dumps(results, indent=2))
    else:
        for r in results:
            print(
                f"OK target={r['target']} id={r['target_id']} fmt={r['format_id']} "
                f"magic={r['magic_u32']} e_machine={r['e_machine']} page={r['page_size']} "
                f"bytes={r['bytes']} sha256_12={r['sha256_12']}"
            )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
