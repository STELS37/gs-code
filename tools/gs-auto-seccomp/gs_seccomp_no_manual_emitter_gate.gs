// tools/gs-auto-seccomp/gs_seccomp_no_manual_emitter_gate.gs
// Pure-GS Zero-Libc Anti-Regression Gate (Point 3.3: "Code = Spec = Sandbox")
// Reads a line-delimited scan stream from stdin:
//   Line 1: SCAN_OK
//   Lines 2..N: <relpath>:<lineno>:<source_line> (from rg over *.gs)
// Verifies each <relpath> via FNV-1a-32 + exact length against the single
// canonical generator plus the scoped transitional list.
// Fails closed:
//   rc=19: empty stdin or missing "SCAN_OK\n" header
//   rc=42: any non-allowlisted file defines a manual seccomp-BPF emitter
// Prints "SECCOMP_NO_MANUAL_EMITTER_OK\n" and exits 0 on PASS.

import "seccomp_gate_common.gs";

/// Iteration step locating the next colon delimiter in buffer.
effect(mmap) fn find_colon_s(pos:int, i:int, ctx:int) -> int =
  let tot = g32(ctx, 0) in
  pos >= tot ? tot : (
    let ch = ub(ctx + 64, pos) in
    (ch == 58 || ch == 10) ? pos : pos + 1 + (i & 0)
  );

/// Iteration step locating the next newline delimiter in buffer.
effect(mmap) fn find_nl_s(pos:int, i:int, ctx:int) -> int =
  let tot = g32(ctx, 0) in
  pos >= tot ? tot : (
    ub(ctx + 64, pos) == 10 ? pos : pos + 1 + (i & 0)
  );

/// Iteration step updating FNV hash over one path byte.
effect(mmap) fn fnv_s(h:int, i:int, ctx:int) -> int =
  let off = g32(ctx, 4) in
  let ch = ub(ctx + 64, off + i) in
  ((h ^ ch) * 16777619) & 4294967295;

/// Return 1 if file hash and length match the seccomp allowlist.
effect(mmap) fn is_allowed(h:int, plen:int) -> int =
  // canonical: tools/gs-auto-seccomp/gs_auto_seccomp_elf_pipeline.gs
  (h == 330488287 && plen == 53) ? 1 :
  // transitional: integration/multiarch-seccomp-gate/aarch64_kernel_61_runner.gs
  (h == 42666415 && plen == 62) ? 1 :
  0;

/// Iteration step scanning grep-style lines for manual emitters.
effect(mmap) fn scan_s(st:int, i:int, ctx:int) -> int =
  let pos = st >> 1 in
  let bad = st & 1 in
  let tot = g32(ctx, 0) in
  pos >= tot ? st : (
    let llim = (tot - pos) < 1024 ? (tot - pos) : 1024 in
    let col = iterate(find_colon_s, llim, pos, ctx) in
    let nl = iterate(find_nl_s, llim, pos, ctx) in
    let plen = col - pos in
    let t0 = p32(ctx, 4, pos) in
    let h = plen > 0 ? iterate(fnv_s, plen, 2166136261 + (t0 & 0), ctx) : 0 in
    let ok = (col < tot && ub(ctx + 64, col) == 58) ? is_allowed(h, plen) : 0 in
    let nbad = ok == 1 ? bad : 1 in
    let npos = nl < tot ? nl + 1 : tot in
    (npos << 1) | nbad | (i & 0)
  );

/// Entry point enforcing zero unapproved manual seccomp emitters.
effect(read, fs_ro, write, mmap, exit_group) fn main() -> int =
  let ctx = sys_mmap_rw(65600) in
  let b = ctx + 64 in
  let tot = iterate(rd_s, 64, 0, b) in
  let t0 = p32(ctx, 0, tot) in
  tot < 8 ? 19 + (t0 & 0) : (
    hdr_ok(b) == 0 ? 19 : (
      let res = iterate(scan_s, 1024, 8 << 1, ctx) in
      let bad = res & 1 in
      bad == 1 ? (
        let w = sys_write(1, "MANUAL_SECCOMP_EMITTER_FAIL\n", 28) in
        42 + (w & 0)
      ) : (
        let w = sys_write(1, "SECCOMP_NO_MANUAL_EMITTER_OK\n", 29) in
        0 + (w & 0)
      )
    )
  );
