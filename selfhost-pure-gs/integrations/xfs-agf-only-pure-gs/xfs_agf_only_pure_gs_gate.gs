// Pure-GS zero-libc validator for SGI XFS AGF header ("XAGF", 0x00..0x3F, 64 bytes).
// Distinct from xfs-sb-pure-gs/ ("XFSB" primary superblock).
// Strict linear s:ints, flat iterate loops, no recursion, no bit-31 signed shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 67=err.
// Buffer base: 256 (raw binary bytes stored 1 byte per int, 0x00..0x3F -> slots 256..319).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn is_neg32(s:ints, off:int) -> int = rb(s, off) >= 128 ? 1 : 0;

// Safe BE32 reader assuming rb(s, off) < 128 (bit 31 clear).
fn rbe32_pos(s:ints, off:int) -> int =
  (rb(s, off) << 24) | (rb(s, off + 1) << 16) | (rb(s, off + 2) << 8) | rb(s, off + 3);

fn wbe32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, (v >> 24) & 127) in
  let s2 = wb(s1, off + 1, (v >> 16) & 255) in
  let s3 = wb(s2, off + 2, (v >> 8) & 255) in
  wb(s3, off + 3, v & 255);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 64, s);

fn build_base(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wb(wb(wb(wb(s0, 0, 88), 1, 65), 2, 71), 3, 70) in // "XAGF" = 0x58414746
  let s2 = wbe32(s1, 4, 1) in        // agf_versionnum = 1
  let s3 = wbe32(s2, 8, 0) in        // agf_seqno = 0
  let s4 = wbe32(s3, 12, 1024) in    // agf_length = 1024
  let s5 = wbe32(s4, 16, 1) in       // agf_roots[0] = 1
  let s6 = wbe32(s5, 20, 2) in       // agf_roots[1] = 2
  let s7 = wbe32(s6, 28, 1) in       // agf_levels[0] = 1
  let s8 = wbe32(s7, 32, 1) in       // agf_levels[1] = 1
  let s9 = wbe32(s8, 40, 0) in       // agf_flfirst = 0
  let s10 = wbe32(s9, 44, 3) in      // agf_fllast = 3
  let s11 = wbe32(s10, 52, 500) in   // agf_freeblks = 500
  let s12 = wbe32(s11, 56, 250) in   // agf_longest = 250
  w(s12, 65, 64);

// Error codes:
// 0 = OK
// 1 = truncation (buf_len < 64)
// 2 = bad magic (!= "XAGF")
// 3 = bad version (!= 1)
// 4 = negative agf_seqno (bit 31 set)
// 5 = bad agf_length (bit 31 set or < 16)
// 6 = agf_roots[0] or agf_roots[1] invalid (bit 31 set or >= agf_length)
// 7 = agf_levels[0] or agf_levels[1] invalid (bit 31 set or not in 1..8)
// 8 = agf_flfirst or agf_fllast invalid (bit 31 set or >= 128)
// 9 = agf_freeblks invalid (bit 31 set or > agf_length)
// 10 = agf_longest invalid (bit 31 set or > agf_freeblks)
fn validate_all(s:ints) -> ints =
  let bl = r(s, 65) in
  let bad_magic = (rb(s, 0) != 88 || rb(s, 1) != 65 || rb(s, 2) != 71 || rb(s, 3) != 70) ? 1 : 0 in
  let bad_ver = (is_neg32(s, 4) != 0 || rbe32_pos(s, 4) != 1) ? 1 : 0 in
  let bad_seq = is_neg32(s, 8) in
  let len_neg = is_neg32(s, 12) in
  let agf_len = len_neg != 0 ? 0 : rbe32_pos(s, 12) in
  let bad_len = (len_neg != 0 || agf_len < 16) ? 1 : 0 in
  let r0_neg = is_neg32(s, 16) in
  let r1_neg = is_neg32(s, 20) in
  let r0 = r0_neg != 0 ? 0 : rbe32_pos(s, 16) in
  let r1 = r1_neg != 0 ? 0 : rbe32_pos(s, 20) in
  let bad_roots = (r0_neg != 0 || r1_neg != 0 || r0 >= agf_len || r1 >= agf_len) ? 1 : 0 in
  let l0_neg = is_neg32(s, 28) in
  let l1_neg = is_neg32(s, 32) in
  let l0 = l0_neg != 0 ? 0 : rbe32_pos(s, 28) in
  let l1 = l1_neg != 0 ? 0 : rbe32_pos(s, 32) in
  let bad_levels = (l0_neg != 0 || l1_neg != 0 || l0 < 1 || l0 > 8 || l1 < 1 || l1 > 8) ? 1 : 0 in
  let flf_neg = is_neg32(s, 40) in
  let fll_neg = is_neg32(s, 44) in
  let flf = flf_neg != 0 ? 0 : rbe32_pos(s, 40) in
  let fll = fll_neg != 0 ? 0 : rbe32_pos(s, 44) in
  let bad_fl = (flf_neg != 0 || fll_neg != 0 || flf >= 128 || fll >= 128) ? 1 : 0 in
  let fb_neg = is_neg32(s, 52) in
  let fb = fb_neg != 0 ? 0 : rbe32_pos(s, 52) in
  let bad_fb = (fb_neg != 0 || fb > agf_len) ? 1 : 0 in
  let lg_neg = is_neg32(s, 56) in
  let lg = lg_neg != 0 ? 0 : rbe32_pos(s, 56) in
  let bad_lg = (lg_neg != 0 || lg > fb) ? 1 : 0 in
  let e =
    bl < 64 ? 1 :
    bad_magic != 0 ? 2 :
    bad_ver != 0 ? 3 :
    bad_seq != 0 ? 4 :
    bad_len != 0 ? 5 :
    bad_roots != 0 ? 6 :
    bad_levels != 0 ? 7 :
    bad_fl != 0 ? 8 :
    bad_fb != 0 ? 9 :
    bad_lg != 0 ? 10 : 0 in
  w(s, 67, e);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// 12 positive vectors (0..11)
fn pos_tests(s:ints) -> ints =
  let s0 = rec_test(build_base(s), 0, 0) in
  let s1 = rec_test(w(build_base(s0), 65, 128), 1, 0) in
  let s2 = rec_test(wbe32(build_base(s1), 8, 7), 2, 0) in
  let s3 = rec_test(wbe32(build_base(s2), 8, 2147483647), 3, 0) in
  let s4 = rec_test(wbe32(wbe32(wbe32(wbe32(wbe32(build_base(s3), 12, 16), 16, 0), 20, 15), 52, 16), 56, 16), 4, 0) in
  let s5 = rec_test(wbe32(build_base(s4), 12, 2147483647), 5, 0) in
  let s6 = rec_test(wbe32(build_base(s5), 16, 1023), 6, 0) in
  let s7 = rec_test(wbe32(build_base(s6), 20, 1023), 7, 0) in
  let s8 = rec_test(wbe32(wbe32(build_base(s7), 28, 8), 32, 8), 8, 0) in
  let s9 = rec_test(wbe32(wbe32(build_base(s8), 40, 127), 44, 127), 9, 0) in
  let s10 = rec_test(wbe32(wbe32(build_base(s9), 52, 0), 56, 0), 10, 0) in
  rec_test(wbe32(wbe32(build_base(s10), 52, 1024), 56, 1024), 11, 0);

// Negative vectors 12..27 (truncation, magic, version, seqno, length, roots)
fn neg_tests_a(s:ints) -> ints =
  let s0 = rec_test(w(build_base(s), 65, 0), 12, 1) in
  let s1 = rec_test(w(build_base(s0), 65, 63), 13, 1) in
  let s2 = rec_test(w(build_base(s1), 65, 4), 14, 1) in
  let s3 = rec_test(wb(build_base(s2), 0, 89), 15, 2) in
  let s4 = rec_test(wb(build_base(s3), 1, 66), 16, 2) in
  let s5 = rec_test(wb(build_base(s4), 2, 72), 17, 2) in
  let s6 = rec_test(wb(build_base(s5), 3, 71), 18, 2) in
  let s7 = rec_test(wbe32(build_base(s6), 4, 0), 19, 3) in
  let s8 = rec_test(wbe32(build_base(s7), 4, 2), 20, 3) in
  let s9 = rec_test(wb(build_base(s8), 4, 128), 21, 3) in
  let s10 = rec_test(wb(build_base(s9), 8, 128), 22, 4) in
  let s11 = rec_test(wb(build_base(s10), 8, 255), 23, 4) in
  let s12 = rec_test(wbe32(build_base(s11), 12, 0), 24, 5) in
  let s13 = rec_test(wbe32(build_base(s12), 12, 15), 25, 5) in
  let s14 = rec_test(wb(build_base(s13), 12, 128), 26, 5) in
  rec_test(wbe32(build_base(s14), 16, 1024), 27, 6);

// Negative vectors 28..43 (roots, levels, flfirst/fllast, freeblks, longest)
fn neg_tests_b(s:ints) -> ints =
  let s0 = rec_test(wbe32(build_base(s), 20, 1024), 28, 6) in
  let s1 = rec_test(wbe32(build_base(s0), 16, 5000), 29, 6) in
  let s2 = rec_test(wb(build_base(s1), 16, 128), 30, 6) in
  let s3 = rec_test(wb(build_base(s2), 20, 128), 31, 6) in
  let s4 = rec_test(wbe32(build_base(s3), 28, 0), 32, 7) in
  let s5 = rec_test(wbe32(build_base(s4), 28, 9), 33, 7) in
  let s6 = rec_test(wbe32(build_base(s5), 32, 0), 34, 7) in
  let s7 = rec_test(wbe32(build_base(s6), 32, 9), 35, 7) in
  let s8 = rec_test(wb(build_base(s7), 28, 128), 36, 7) in
  let s9 = rec_test(wbe32(build_base(s8), 40, 128), 37, 8) in
  let s10 = rec_test(wbe32(build_base(s9), 44, 128), 38, 8) in
  let s11 = rec_test(wb(build_base(s10), 40, 128), 39, 8) in
  let s12 = rec_test(wbe32(build_base(s11), 52, 1025), 40, 9) in
  let s13 = rec_test(wb(build_base(s12), 52, 128), 41, 9) in
  let s14 = rec_test(wbe32(build_base(s13), 56, 501), 42, 10) in
  rec_test(wb(build_base(s14), 56, 128), 43, 10);

fn count_step(s:ints, i:int) -> ints =
  let p = r(s, i) in
  let cur = r(s, 60) in
  w(s, 60, cur + (p == 1 ? 1 : 0));

fn main(s:ints) -> ints =
  let s0 = w(w(s, 60, 0), 61, 44) in
  let s1 = pos_tests(s0) in
  let s2 = neg_tests_a(s1) in
  let s3 = neg_tests_b(s2) in
  iterate(count_step, 44, s3);
