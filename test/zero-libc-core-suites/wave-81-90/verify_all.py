#!/usr/bin/env python3
"""Differential parity & fail-closed verification for wave-81-90 zero-libc ELF64 harnesses."""
import os
import subprocess
import sys
import zlib

ROOT = os.path.dirname(os.path.abspath(__file__))

def run_elf(suite, *args):
    elf = os.path.join(ROOT, suite, f"{suite}_core_harness.elf")
    p = subprocess.run([elf, *map(str, args)], env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

def check(suite, args, exp_rc, exp_out):
    rc, out, err = run_elf(suite, *args)
    if rc != exp_rc or out != exp_out:
        print(f"FAIL {suite} {args}: got rc={rc} out={out!r} err={err!r}, expected rc={exp_rc} out={exp_out!r}", file=sys.stderr)
        sys.exit(1)

def main():
    passed = 0

    def ok(suite, args, exp_rc, exp_out):
        nonlocal passed
        check(suite, args, exp_rc, exp_out)
        passed += 1

    # 1. native_context_membership
    ok("native_context_membership", ["--selftest"], 0, "SELFTEST_PASS native_context_membership=8/8")
    for count, fanout, depth in [(1, 32, 0), (32, 32, 1), (33, 32, 2), (1024, 32, 2), (1057, 32, 3)]:
        ok("native_context_membership", ["index_depth", count, fanout], 0, f"OK index_depth depth={depth}")
    ok("native_context_membership", ["index_depth", 0, 32], 1, "ERR=invalid_arg")
    ok("native_context_membership", ["index_depth", 10, 1], 1, "ERR=invalid_arg")
    ok("native_context_membership", ["verify_witness", 123, 123, 1, 1], 0, "OK verify_witness status=authenticated")
    ok("native_context_membership", ["verify_witness", 123, 124, 1, 1], 1, "ERR=root_mismatch")
    ok("native_context_membership", ["verify_witness", 123, 123, 0, 1], 1, "ERR=index_hash_mismatch")
    ok("native_context_membership", ["verify_witness", 123, 123, 1, 0], 1, "ERR=ordinal_mismatch")

    # 2. native_resources
    ok("native_resources", ["--selftest"], 0, "SELFTEST_PASS native_resources=8/8")
    for clients, each, budget, kept, evict in [
        (2, 60000, 64096, 1, 1),
        (3, 1000, 3500, 3, 0),
        (4, 1000, 2500, 2, 2),
        (5, 2000, 1000, 0, 5),
        (0, 100, 500, 0, 0),
    ]:
        ok("native_resources", ["pool_reclaim", clients, each, budget], 0,
           f"OK pool_reclaim kept={kept} evicted={evict} est_bytes={kept * each}")
    ok("native_resources", ["check_staged", 0], 0, "OK check_staged evictable=1")
    ok("native_resources", ["check_staged", 1], 1, "ERR=staged_pinned")

    # 3. native_language_model
    ok("native_language_model", ["--selftest"], 0, "SELFTEST_PASS native_language_model=8/8")
    for h, v, tied in [(4, 265, 1), (4, 265, 0), (8, 512, 1), (16, 128, 0)]:
        emb = v * h * 4
        cls = 0 if tied else emb
        ok("native_language_model", ["ckpt_header", h, v, tied], 0, f"OK ckpt_header hdr=28 emb={emb} cls={cls}")
    for vals, exp in [
        ((10, 20, 5, 15), 1),
        ((100, 20, 5, 15), 0),
        ((10, 20, 50, 15), 2),
        ((10, 20, 5, 99), 3),
        ((7, 7, 7, 7), 0),
    ]:
        ok("native_language_model", ["argmax4", *vals], 0, f"OK argmax4 idx={exp}")

    # 4. native_scram
    ok("native_scram", ["--selftest"], 0, "SELFTEST_PASS native_scram=8/8")
    for n in [0, 1, 3, 4, 5, 15, 16, 17, 64]:
        words = (n + 3) // 4
        ok("native_scram", ["pack_align", n], 0, f"OK pack_align words={words} bytes={words * 4}")
    ok("native_scram", ["check_failure", 7, 4, 0], 0, "OK check_failure clean=1 code=7")
    ok("native_scram", ["check_failure", 7, 3, 0], 1, "ERR=bad_failure_meta")
    ok("native_scram", ["check_failure", 7, 4, 1], 1, "ERR=dirty_failure_buffer")

    # 5. native_websocket_socket
    ok("native_websocket_socket", ["--selftest"], 0, "SELFTEST_PASS native_websocket_socket=8/8")
    for n, masked in [(0, 0), (125, 0), (125, 1), (126, 0), (126, 1), (65535, 0), (65536, 1)]:
        ext = 0 if n <= 125 else (2 if n <= 65535 else 8)
        head = 2 + ext + (4 if masked else 0)
        ok("native_websocket_socket", ["frame_hdr", n, masked], 0, f"OK frame_hdr ext={ext} head={head} total={head + n}")
    ok("native_websocket_socket", ["check_upgrade", "GET", 13, 0], 0, "OK check_upgrade status=101")
    ok("native_websocket_socket", ["check_upgrade", "POST", 13, 0], 1, "ERR=bad_method")
    ok("native_websocket_socket", ["check_upgrade", "GET", 12, 0], 1, "ERR=bad_ws_version")
    ok("native_websocket_socket", ["check_upgrade", "GET", 13, 1], 1, "ERR=server_frame_masked")

    # 6. native_parser_graph
    ok("native_parser_graph", ["--selftest"], 0, "SELFTEST_PASS native_parser_graph=8/8")
    for arrays, elems in [(0, 0), (3, 10), (12, 250), (100, 1000)]:
        ok("native_parser_graph", ["packed_size", arrays, elems], 0, f"OK packed_size bytes={8 * arrays + 4 * elems}")
    ok("native_parser_graph", ["check_node", 0, 5], 0, "OK check_node valid=1")
    ok("native_parser_graph", ["check_node", 4, 5], 0, "OK check_node valid=1")
    ok("native_parser_graph", ["check_node", 5, 5], 1, "ERR=node_oob")

    # 7. native_diagnostics
    ok("native_diagnostics", ["--selftest"], 0, "SELFTEST_PASS native_diagnostics=8/8")
    sample = "abc\ndefg\nhi"
    for off, line, col in [(0, 1, 1), (2, 1, 3), (4, 2, 1), (9, 3, 1), (11, 3, 3)]:
        ok("native_diagnostics", ["offset_loc", sample, off], 0, f"OK offset_loc line={line} col={col}")
    ok("native_diagnostics", ["offset_loc", sample, 12], 1, "ERR=offset_oob")
    ok("native_diagnostics", ["suggest", "string"], 0, "OK suggest code=unknown_type fix=text")
    ok("native_diagnostics", ["suggest", "len"], 0, "OK suggest code=unknown_symbol fix=text_len")
    ok("native_diagnostics", ["suggest", "return"], 0, "OK suggest code=dialect_syntax fix=omit_return")
    ok("native_diagnostics", ["suggest", "bogus"], 1, "ERR=no_suggestion")

    # 8. native_tensor_wasm_residency
    ok("native_tensor_wasm_residency", ["--selftest"], 0, "SELFTEST_PASS native_tensor_wasm_residency=8/8")
    for unique, each in [(0, 64), (4, 1024), (16, 4096)]:
        ok("native_tensor_wasm_residency", ["pool_bytes", unique, each], 0,
           f"OK pool_bytes unique={unique} bytes={unique * each} copy_bytes=0")
    ok("native_tensor_wasm_residency", ["check_residency", "wasm-simd", 1], 0, "OK check_residency resident=1")
    ok("native_tensor_wasm_residency", ["check_residency", "js-fallback", 1], 1, "ERR=requires_wasm_simd")
    ok("native_tensor_wasm_residency", ["check_residency", "wasm-simd", 0], 1, "ERR=absent_from_residency")

    # 9. native_greenchat_slices
    ok("native_greenchat_slices", ["--selftest"], 0, "SELFTEST_PASS native_greenchat_slices=8/8")
    for val, lo, hi, exp in [(5, 1, 10, 5), (0, 1, 10, 1), (99, 1, 10, 10), (1, 1, 1, 1)]:
        ok("native_greenchat_slices", ["clamp_page", val, lo, hi], 0, f"OK clamp_page val={exp}")
    ok("native_greenchat_slices", ["check_scope", 7, 5], 0, "OK check_scope allowed=1")
    ok("native_greenchat_slices", ["check_scope", 6, 5], 1, "ERR=scope_denied")
    ok("native_greenchat_slices", ["check_scope", 15, 8], 0, "OK check_scope allowed=1")

    # 10. native_compression
    ok("native_compression", ["--selftest"], 0, "SELFTEST_PASS native_compression=8/8")
    for s in ["", "a", "123456789", "Wikipedia", "hello world"]:
        c = zlib.crc32(s.encode(), 0) & 0xffffffff
        ok("native_compression", ["crc32", s, 0], 0, f"OK crc32 val={c}")
        a = zlib.adler32(s.encode(), 1) & 0xffffffff
        ok("native_compression", ["adler32", s, 1], 0, f"OK adler32 val={a}")
    for fmt in [0, 1, 2]:
        ok("native_compression", ["check_format", fmt], 0, f"OK check_format fmt={fmt}")
    ok("native_compression", ["check_format", 3], 1, "ERR=invalid_format")

    print(f"WAVE_81_90_PARITY_PASS {passed}/{passed}")

if __name__ == "__main__":
    main()
