/// Standalone strict W^X zero-libc verification gate for std/semver_range_wire.gs.
import "std/semver_range_wire.gs"

/// Write a single byte into buf at off and return off + 1.
effect(mmap) fn svw1g_put(buf:int, off:int, b:int) -> int =
  let z = buf_set_byte(buf, off, b & 255) in off + 1 + (z & 0);

/// Write ASCII literal "1.2.3" at buf[0..5) and return length 5.
effect(mmap) fn svw1g_1_2_3(buf:int) -> int =
  let p0 = svw1g_put(buf, 0, 49) in
  let p1 = svw1g_put(buf, p0, 46) in
  let p2 = svw1g_put(buf, p1, 50) in
  let p3 = svw1g_put(buf, p2, 46) in
  svw1g_put(buf, p3, 51);

/// Write ASCII literal "1.2.3-alpha.1+b001" at buf and return length 18.
effect(mmap) fn svw1g_pre_build(buf:int) -> int =
  let p0 = svw1g_1_2_3(buf) in
  let p1 = svw1g_put(buf, p0, 45) in
  let p2 = svw1g_put(buf, p1, 97) in
  let p3 = svw1g_put(buf, p2, 108) in
  let p4 = svw1g_put(buf, p3, 112) in
  let p5 = svw1g_put(buf, p4, 104) in
  let p6 = svw1g_put(buf, p5, 97) in
  let p7 = svw1g_put(buf, p6, 46) in
  let p8 = svw1g_put(buf, p7, 49) in
  let p9 = svw1g_put(buf, p8, 43) in
  let p10 = svw1g_put(buf, p9, 98) in
  let p11 = svw1g_put(buf, p10, 48) in
  let p12 = svw1g_put(buf, p11, 48) in
  svw1g_put(buf, p12, 49);

/// Write ASCII literal "1.2.3-alpha.2" at buf and return length 13.
effect(mmap) fn svw1g_alpha2(buf:int) -> int =
  let p0 = svw1g_1_2_3(buf) in
  let p1 = svw1g_put(buf, p0, 45) in
  let p2 = svw1g_put(buf, p1, 97) in
  let p3 = svw1g_put(buf, p2, 108) in
  let p4 = svw1g_put(buf, p3, 112) in
  let p5 = svw1g_put(buf, p4, 104) in
  let p6 = svw1g_put(buf, p5, 97) in
  let p7 = svw1g_put(buf, p6, 46) in
  svw1g_put(buf, p7, 50);

/// Write ASCII literal "1.2.3-alpha.10" at buf and return length 14.
effect(mmap) fn svw1g_alpha10(buf:int) -> int =
  let p0 = svw1g_1_2_3(buf) in
  let p1 = svw1g_put(buf, p0, 45) in
  let p2 = svw1g_put(buf, p1, 97) in
  let p3 = svw1g_put(buf, p2, 108) in
  let p4 = svw1g_put(buf, p3, 112) in
  let p5 = svw1g_put(buf, p4, 104) in
  let p6 = svw1g_put(buf, p5, 97) in
  let p7 = svw1g_put(buf, p6, 46) in
  let p8 = svw1g_put(buf, p7, 49) in
  svw1g_put(buf, p8, 48);

/// Write ASCII literal "01.2.3" at buf and return length 6.
effect(mmap) fn svw1g_lead0(buf:int) -> int =
  let p0 = svw1g_put(buf, 0, 48) in
  let p1 = svw1g_put(buf, p0, 49) in
  let p2 = svw1g_put(buf, p1, 46) in
  let p3 = svw1g_put(buf, p2, 50) in
  let p4 = svw1g_put(buf, p3, 46) in
  svw1g_put(buf, p4, 51);

/// Write ASCII literal "1.2.3-01" at buf and return length 8.
effect(mmap) fn svw1g_pre_lead0(buf:int) -> int =
  let p0 = svw1g_1_2_3(buf) in
  let p1 = svw1g_put(buf, p0, 45) in
  let p2 = svw1g_put(buf, p1, 48) in
  svw1g_put(buf, p2, 49);

/// Write ASCII triplet "a.b.c" (single digits) at buf and return length 5.
effect(mmap) fn svw1g_triplet(buf:int, a:int, b:int, c:int) -> int =
  let p0 = svw1g_put(buf, 0, a) in
  let p1 = svw1g_put(buf, p0, 46) in
  let p2 = svw1g_put(buf, p1, b) in
  let p3 = svw1g_put(buf, p2, 46) in
  svw1g_put(buf, p3, c);

/// Run negative error-path and 0.x caret checks using scratch buffers in mem.
effect(mmap) fn svw1g_phase2(ctx:int, b0:int, b4:int, r0:int, r4:int) -> int =
  let l130 = svw1g_triplet(b4, 49, 51, 48) in
  svw1_parse(b4, 0, l130, r4) != 0 ? 18 :
  svw1_match_op(svw1_op_tilde(), b4, r4, b0, r0, ctx) != 0 ? 19 :
  svw1_match_op(svw1_op_caret(), b4, r4, b0, r0, ctx) != 1 ? 20 :
  let l_ld0 = svw1g_lead0(b4) in
  svw1_parse(b4, 0, l_ld0, r4) != svw1_err_leading_zero() ? 21 :
  let l_pl0 = svw1g_pre_lead0(b4) in
  svw1_parse(b4, 0, l_pl0, r4) != svw1_err_leading_zero() ? 22 :
  svw1_parse(b4, 0, 0, r4) != svw1_err_empty() ? 23 :
  let l023 = svw1g_triplet(b0, 48, 50, 51) in
  let l030 = svw1g_triplet(b4, 48, 51, 48) in
  svw1_parse(b0, 0, l023, r0) != 0 ? 24 :
  svw1_parse(b4, 0, l030, r4) != 0 ? 25 :
  svw1_match_op(svw1_op_caret(), b4, r4, b0, r0, ctx) != 0 ? 26 :
  svw1_match_op(svw1_op_eq(), b0, r0, b0, r0, ctx) != 1 ? 27 :
  svw1_match_op(svw1_op_ne(), b0, r0, b4, r4, ctx) != 1 ? 28 :
  svw1_match_op(99, b0, r0, b4, r4, ctx) != svw1_err_range() ? 29 : 0;

/// Run all SemVer 2.0.0 parsing, precedence, and range checks; return 0 on pass.
effect(mmap) fn svw1g_run(mem:int) -> int =
  let b0 = mem + 0 in
  let b1 = mem + 64 in
  let b2 = mem + 128 in
  let b3 = mem + 192 in
  let b4 = mem + 256 in
  let b5 = mem + 320 in
  let r0 = mem + 512 in
  let r1 = mem + 640 in
  let r2 = mem + 768 in
  let r3 = mem + 896 in
  let r4 = mem + 1024 in
  let r5 = mem + 1280 in
  let ctx = mem + 1536 in
  let l0 = svw1g_1_2_3(b0) in
  let l1 = svw1g_pre_build(b1) in
  let l2 = svw1g_alpha2(b2) in
  let l3 = svw1g_alpha10(b3) in
  let l4 = svw1g_triplet(b4, 49, 50, 57) in
  let l5 = svw1g_triplet(b5, 50, 48, 48) in
  svw1_parse(b0, 0, l0, r0) != 0 ? 1 :
  (svw1_major(r0) != 1 || svw1_minor(r0) != 2 || svw1_patch(r0) != 3) ? 2 :
  svw1_pre_len(r0) != 0 ? 3 :
  svw1_parse(b1, 0, l1, r1) != 0 ? 4 :
  (svw1_pre_len(r1) != 7 || svw1_build_len(r1) != 4) ? 5 :
  svw1_parse(b2, 0, l2, r2) != 0 ? 6 :
  svw1_parse(b3, 0, l3, r3) != 0 ? 7 :
  svw1_parse(b4, 0, l4, r4) != 0 ? 8 :
  svw1_parse(b5, 0, l5, r5) != 0 ? 9 :
  svw1_cmp(b1, r1, b0, r0, ctx) != (0 - 1) ? 10 :
  svw1_cmp(b2, r2, b1, r1, ctx) != 1 ? 11 :
  svw1_cmp(b2, r2, b3, r3, ctx) != (0 - 1) ? 12 :
  svw1_match_op(svw1_op_caret(), b4, r4, b0, r0, ctx) != 1 ? 13 :
  svw1_match_op(svw1_op_caret(), b5, r5, b0, r0, ctx) != 0 ? 14 :
  svw1_match_op(svw1_op_tilde(), b4, r4, b0, r0, ctx) != 1 ? 15 :
  svw1_match_bounded(b4, r4, b0, r0, b5, r5) != 1 ? 16 :
  svw1_match_bounded(b5, r5, b0, r0, b5, r5) != 0 ? 17 :
  svw1g_phase2(ctx, b0, b4, r0, r4);

/// Entry point allocating one private anonymous 4 KiB page via sys_mmap_rw and exiting with test status.
effect(exit, mmap) fn main() -> int =
  let mem = sys_mmap_rw(4096) in
  sys_exit(mem <= 0 ? 99 : svw1g_run(mem));
