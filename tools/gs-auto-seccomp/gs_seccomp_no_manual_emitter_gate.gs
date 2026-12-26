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

effect(mmap) fn ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap) fn p32(b:int, o:int, v:int) -> int =
  let t0 = sb(b, o, v & 255) in
  let t1 = sb(b, o + 1, (v >> 8) & 255) in
  let t2 = sb(b, o + 2, (v >> 16) & 255) in
  let t3 = sb(b, o + 3, (v >> 24) & 255) in
  (t0 + t1 + t2 + t3) & 0;

effect(mmap) fn g32(b:int, o:int) -> int =
  ub(b, o) | (ub(b, o + 1) << 8) | (ub(b, o + 2) << 16) | (ub(b, o + 3) << 24);

effect(fs_ro, mmap) fn rd_s(off:int, i:int, b:int) -> int =
  let rem = 65536 - off in
  rem <= 0 ? off : (
    let n = sys_read(0, b + off, rem) in
    n <= 0 ? off : off + n + (i & 0)
  );

effect(mmap) fn hdr_ok(b:int) -> int =
  (ub(b, 0) == 83 && ub(b, 1) == 67 && ub(b, 2) == 65 && ub(b, 3) == 78 &&
   ub(b, 4) == 95 && ub(b, 5) == 79 && ub(b, 6) == 75 && ub(b, 7) == 10) ? 1 : 0;

effect(mmap) fn find_colon_s(pos:int, i:int, ctx:int) -> int =
  let tot = g32(ctx, 0) in
  pos >= tot ? tot : (
    let ch = ub(ctx + 64, pos) in
    (ch == 58 || ch == 10) ? pos : pos + 1 + (i & 0)
  );

effect(mmap) fn find_nl_s(pos:int, i:int, ctx:int) -> int =
  let tot = g32(ctx, 0) in
  pos >= tot ? tot : (
    ub(ctx + 64, pos) == 10 ? pos : pos + 1 + (i & 0)
  );

effect(mmap) fn fnv_s(h:int, i:int, ctx:int) -> int =
  let off = g32(ctx, 4) in
  let ch = ub(ctx + 64, off + i) in
  ((h ^ ch) * 16777619) & 4294967295;

effect(mmap) fn is_allowed(h:int, plen:int) -> int =
  // canonical: tools/gs-auto-seccomp/gs_auto_seccomp_elf_pipeline.gs
  (h == 330488287 && plen == 53) ? 1 :
  // transitional: integration/multiarch-seccomp-gate/aarch64_kernel_61_runner.gs
  (h == 42666415 && plen == 62) ? 1 :
  // transitional: tools/gs-canon/gs_multiarch_batch_seccomp.gs
  (h == 1423999336 && plen == 44) ? 1 :
  // transitional: tools/gs-canon/gs_multiarch_sym_ir.gs
  (h == 2498233404 && plen == 37) ? 1 :
  // transitional: tools/gs-canon/gs_multiarch_user_chain.gs
  (h == 1811233706 && plen == 41) ? 1 :
  // transitional: tools/gs-canon/gs_multiarch_user_fn_lower.gs
  (h == 1692175817 && plen == 44) ? 1 :
  0;

effect(mmap) fn scan_s(st:int, i:int, ctx:int) -> int =
  let pos = st >> 1 in
  let bad = st & 1 in
  let tot = g32(ctx, 0) in
  pos >= tot ? st : (
    let col = iterate(find_colon_s, tot - pos, pos, ctx) in
    let nl = iterate(find_nl_s, tot - pos, pos, ctx) in
    let plen = col - pos in
    let t0 = p32(ctx, 4, pos) in
    let h = plen > 0 ? iterate(fnv_s, plen, 2166136261 + (t0 & 0), ctx) : 0 in
    let ok = (col < tot && ub(ctx + 64, col) == 58) ? is_allowed(h, plen) : 0 in
    let nbad = ok == 1 ? bad : 1 in
    let npos = nl < tot ? nl + 1 : tot in
    (npos << 1) | nbad | (i & 0)
  );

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
