#!/usr/bin/env python3
"""Self-contained zero-signature-change driver for the GS self-hosted S1->S5 ELF compiler.

Adds two clean driver-level capabilities without modifying any .gs source signatures
or compiler ELF binaries:
  1. Automatic --geo vector matching the entry function's region count (1..8 regions).
  2. Minimal transitive cross-module callee closure bundling (including iterate callbacks)
     placed with the target function last (ordinal = -1).

Usage:
  gs-selfhost-compile-closure.py <source.gs> <output.elf> [--fn <name>] [--search-dir <dir>]
                                 [--gen-dir <dir>] [--geo-size 32] [--no-isolate] [--timeout 60]
"""

import argparse
import os
import re
import struct
import subprocess
import sys
from pathlib import Path

FN_DEF_RE = re.compile(
    r"^\s*(?:pub\s+)?fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*(?:->\s*([^\n={]+?))?(?=\s*(?:requires|ensures|=|\{))",
    re.MULTILINE,
)
IDENT_RE = re.compile(r"\b([A-Za-z_][A-Za-z0-9_]*)\b")

BUILTINS = {
    "if", "let", "in", "fn", "pub", "requires", "ensures", "true", "false", "result",
    "ints", "ints_len", "ints_get", "ints_set", "ints_new", "ints_zeros", "ints_concat",
    "text", "text_len", "text_at", "text_concat", "text_slice",
    "seq", "seq_len", "seq_get", "int", "bool", "bytes",
    "iterate", "u32_and", "u32_or", "u32_xor", "u32_shl", "u32_shr", "u32_not",
    "i32_and", "i32_or", "i32_xor", "i32_shl", "i32_shr",
}


def read_i32(buf: bytes, idx: int) -> int:
    off = idx * 4
    if off + 4 > len(buf):
        return -999999
    return struct.unpack_from("<i", buf, off)[0]


def index_directory(search_dir: Path):
    fn_to_src = {}
    fn_to_sig = {}
    fn_to_mod = {}
    for p in sorted(search_dir.glob("*.gs")):
        txt = p.read_text(encoding="utf-8", errors="replace")
        matches = list(FN_DEF_RE.finditer(txt))
        for i, m in enumerate(matches):
            name = m.group(1)
            params = m.group(2).strip()
            ret = (m.group(3) or "").strip()
            start = m.start()
            semi = txt.find(";", start)
            if i + 1 < len(matches):
                next_start = matches[i + 1].start()
                end = semi + 1 if (semi != -1 and semi < next_start) else next_start
            else:
                end = semi + 1 if semi != -1 else len(txt)
            snippet = txt[start:end].strip()
            if name not in fn_to_src:
                fn_to_src[name] = snippet
                fn_to_sig[name] = (params, ret)
                fn_to_mod[name] = p.name
    return fn_to_src, fn_to_sig, fn_to_mod


def parse_file_fns(path: Path):
    txt = path.read_text(encoding="utf-8", errors="replace")
    return [
        (m.group(1), m.group(2).strip(), (m.group(3) or "").strip())
        for m in FN_DEF_RE.finditer(txt)
    ]


def infer_abi(params: str, ret: str):
    regions = 0
    scalars = 0
    bool_mask = 0
    if params:
        for p in params.split(","):
            if ":" not in p:
                continue
            ty = p.split(":", 1)[1].strip()
            if ty in ("ints", "bytes", "text") or ty.startswith("seq"):
                regions += 1
            elif ty == "bool":
                bool_mask |= (1 << scalars)
                scalars += 1
            else:
                scalars += 1
    result_scalar = 0 if (ret in ("ints", "bytes", "text") or ret.startswith("seq")) else 1
    return regions, scalars, bool_mask, result_scalar



OWNED_ENSURES_RE = re.compile(r"ensures\s+ints_len\(\s*result\s*\)\s*==\s*ints_len\(\s*([A-Za-z_][A-Za-z0-9_]*)\s*\)")


def maybe_add_owned_slot_shim(root_fn: str, params: str, ret: str, bundle_text: str, fn_to_src: dict):
    """If ensures names an owned `ints` param in slot != 0, append a zero-overhead slot-0 shim."""
    if ret != "ints" or not params:
        return bundle_text, params, None
    snippet = fn_to_src.get(root_fn, "")
    m = OWNED_ENSURES_RE.search(snippet)
    if not m:
        return bundle_text, params, None
    owned_name = m.group(1)
    plist = [p.strip() for p in params.split(",") if p.strip()]
    names = [p.split(":", 1)[0].strip() for p in plist]
    types = [p.split(":", 1)[1].strip() if ":" in p else "" for p in plist]
    if owned_name not in names:
        return bundle_text, params, None
    orig_idx = names.index(owned_name)
    if orig_idx == 0 or types[orig_idx] != "ints":
        return bundle_text, params, None
    # Reorder so owned_name is at slot 0 (regions first to keep S5 region/scalar ordering clean)
    reg_idx = [i for i, t in enumerate(types) if i != orig_idx and (t in ("ints", "bytes", "text") or t.startswith("seq"))]
    sca_idx = [i for i, t in enumerate(types) if i != orig_idx and i not in reg_idx]
    perm = [orig_idx] + reg_idx + sca_idx
    new_params = ",".join(plist[i] for i in perm)
    body = re.split(r"(?<![=!<>])=(?![=])", snippet, maxsplit=1)[1].strip()
    if not body.endswith(";"):
        body += ";"
    shim_name = f"__gs_owned_shim_{root_fn}"
    shim = f"fn {shim_name}({new_params})->ints ensures ints_len(result)==ints_len({owned_name}) = {body}\n"
    return bundle_text + shim, new_params, {"owned_param": owned_name, "orig_slot": orig_idx, "perm": perm}

def build_closure(root_fn: str, fn_to_src: dict, fn_to_mod: dict):
    seen = set()
    order = []

    def visit(fn: str):
        if fn in seen or fn not in fn_to_src:
            return
        seen.add(fn)
        snippet = fn_to_src[fn]
        code = "\n".join(line.split("//", 1)[0] for line in snippet.splitlines())
        after_eq = code.split("=", 1)[1] if "=" in code else code
        for tok in IDENT_RE.findall(after_eq):
            if tok in BUILTINS or tok == fn:
                continue
            if tok in fn_to_src:
                visit(tok)
        order.append(fn)

    visit(root_fn)
    deps_mods = sorted({fn_to_mod[f] for f in order if f != root_fn})
    bundle_text = "\n".join(fn_to_src[f] for f in order) + "\n"
    return bundle_text, len(order), deps_mods


def run_elf(binary: str, inp: bytes, timeout: float):
    p = subprocess.run(
        [binary],
        input=inp,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={},
        timeout=timeout,
    )
    return p.returncode, p.stdout, p.stderr


def compile_s1_to_s5(
    src_bytes: bytes,
    gen_dir: Path,
    regions: int,
    scalars: int,
    bool_mask: int,
    result_scalar: int,
    geo_size: int = 32,
    isolate: bool = True,
    timeout: float = 60.0,
):
    builder = str(gen_dir / "native-source-inventory-builder-linux.elf")
    resolver = str(gen_dir / "native-source-inventory-resolver-linux.elf")
    projector = str(gen_dir / "native-record-projector-linux.elf")
    emitter = str(gen_dir / "native-record-emitter-linux.elf")
    linker = str(gen_dir / "native-record-elf-linker-linux.elf")
    atlas = (gen_dir / "native-record-instruction-atlas.s32").read_bytes()

    # Stage 1: builder (ordinal = -1, root fn is last in closure bundle)
    src_len = len(src_bytes)
    s1_in = bytearray(32 + src_len * 4)
    struct.pack_into("<QQQQ", s1_in, 0, 1048576, src_len, src_len, (-1) & 0xFFFFFFFFFFFFFFFF)
    if src_len:
        s1_in[32:] = struct.pack(f"<{src_len}I", *src_bytes)
    rc, s1_out, _ = run_elf(builder, bytes(s1_in), timeout)
    st, ln = read_i32(s1_out, 0), read_i32(s1_out, 1)
    if rc != 0 or st != 1 or ln <= 0:
        raise RuntimeError(f"Stage 1 (builder) failed: rc={rc} status={st} len={ln}")
    inv = s1_out[2048 * 4 : (2048 + ln) * 4]

    # Stage 2: resolver with region-matched --geo vector (1..8 regions)
    nreg = max(1, min(8, regions))
    geo = [geo_size] * nreg + [0] * (8 - nreg)
    s2_in = struct.pack("<10Q", 1048576, ln, *geo[:8]) + inv
    rc, s2_out, _ = run_elf(resolver, s2_in, timeout)
    st2, ln2 = read_i32(s2_out, 0), read_i32(s2_out, 1)
    if rc != 0 or st2 != 1 or ln2 <= 0 or ln2 > 760000:
        raise RuntimeError(f"Stage 2 (resolver) failed: rc={rc} status={st2} len={ln2}")

    # Stage 3: projector
    s2_body = s2_out[2048 * 4 : (2048 + ln2) * 4]
    s3_in = struct.pack("<QQ", 1048576, 760000) + s2_body + b"\x00" * ((760000 - ln2) * 4)
    rc, s3_out, _ = run_elf(projector, s3_in, timeout)
    magic, n = read_i32(s3_out, 11004), read_i32(s3_out, 11005)
    if rc != 0 or magic != 91001 or n <= 0:
        raise RuntimeError(f"Stage 3 (projector) failed: rc={rc} magic={magic} n={n}")
    ir_words = 4 + 5 * n
    ir = s3_out[11004 * 4 : (11004 + ir_words) * 4]

    # Stage 4: emitter
    loan = ir + atlas
    s4_in = struct.pack("<QQ", 2097152, len(loan) // 4) + loan
    rc, s4_out, _ = run_elf(emitter, s4_in, timeout)
    st4, ln4, off4, ok4 = read_i32(s4_out, 0), read_i32(s4_out, 1), read_i32(s4_out, 2), read_i32(s4_out, 3)
    if rc != 0 or st4 != 1 or ok4 != 1 or ln4 <= 0:
        raise RuntimeError(f"Stage 4 (emitter) failed: rc={rc} status={st4} ok={ok4} len={ln4}")
    machine = s4_out[262144 * 4 : (262144 + ln4) * 4]

    # Stage 5: linker
    flags = (result_scalar * 2) + (4 if isolate else 0)
    s5_in = struct.pack("<QQiiiiiiii", 2097152, 8 + ln4, 92001, ln4, off4, regions, scalars, bool_mask, flags, 0) + machine
    rc, s5_out, _ = run_elf(linker, s5_in, timeout)
    st5, elf_len = read_i32(s5_out, 0), read_i32(s5_out, 1)
    if rc != 0 or st5 != 1 or elf_len <= 176:
        raise RuntimeError(f"Stage 5 (linker) failed: rc={rc} status={st5} elfLen={elf_len}")

    # Extract raw ELF bytes from s32 output words starting at word offset 64 (byte offset 256)
    elf_bytes = bytes(read_i32(s5_out, 64 + i) & 0xFF for i in range(elf_len))
    return elf_bytes, {"ir_ops": n, "elf_bytes": elf_len, "geo": geo[:nreg]}


def main():
    ap = argparse.ArgumentParser(description="GS S1->S5 closure-bundling compiler driver")
    ap.add_argument("source", type=Path, help="Input .gs source file")
    ap.add_argument("output", type=Path, help="Output ELF64 binary path")
    ap.add_argument("--fn", dest="fn_name", default=None, help="Target function name (default: last fn in source)")
    ap.add_argument("--search-dir", type=Path, default=Path("/srv/projects/gs-code/src/selfhost"))
    ap.add_argument("--gen-dir", type=Path, default=Path("/srv/projects/gs-code/src/generated"))
    ap.add_argument("--geo-size", type=int, default=32, help="Per-region size word for S2 --geo (default: 32)")
    ap.add_argument("--no-isolate", action="store_true", help="Disable seccomp-BPF isolation")
    ap.add_argument("--timeout", type=float, default=60.0, help="Per-stage timeout in seconds")
    args = ap.parse_args()

    file_fns = parse_file_fns(args.source)
    if not file_fns:
        print(f"No fn definitions found in {args.source}", file=sys.stderr)
        return 2
    if args.fn_name:
        match = [f for f in file_fns if f[0] == args.fn_name]
        if not match:
            print(f"Function {args.fn_name!r} not found in {args.source}", file=sys.stderr)
            return 2
        fn_name, params, ret = match[0]
    else:
        fn_name, params, ret = file_fns[-1]

    fn_to_src, _, fn_to_mod = index_directory(args.search_dir)
    if fn_name not in fn_to_src:
        # Ensure target file's own functions are indexed even if outside search_dir
        local_src, _, local_mod = index_directory(args.source.parent)
        fn_to_src.update(local_src)
        fn_to_mod.update(local_mod)

    bundle_text, closure_n, dep_mods = build_closure(fn_name, fn_to_src, fn_to_mod)
    bundle_text, eff_params, shim_meta = maybe_add_owned_slot_shim(fn_name, params, ret, bundle_text, fn_to_src)
    regions, scalars, bool_mask, result_scalar = infer_abi(eff_params, ret)

    elf_bytes, meta = compile_s1_to_s5(
        bundle_text.encode("utf-8"),
        gen_dir=args.gen_dir,
        regions=regions,
        scalars=scalars,
        bool_mask=bool_mask,
        result_scalar=result_scalar,
        geo_size=args.geo_size,
        isolate=not args.no_isolate,
        timeout=args.timeout,
    )
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(elf_bytes)
    os.chmod(args.output, 0o700)
    print(
        f"PASS fn={fn_name} sig=({regions}r,{scalars}s)->{ret} "
        f"closure_fns={closure_n} deps={len(dep_mods)} "
        f"geo={meta['geo']} ir={meta['ir_ops']} elf={meta['elf_bytes']}B shim={shim_meta} -> {args.output}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
