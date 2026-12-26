// Pure-GS zero-libc validator for SunOS / Solaris SPARC 512-byte disklabel (0xDABE).
// Strict linear s:ints, flat iterate loops, no recursion, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=bad_label, 67=err, 68=xor16, 69=bad_part, 70=seen_nul, 71=ncyl.
// Buffer base: 256 (512 bytes -> slots 256..767).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn rbe16(s:ints, off:int) -> int = (rb(s, off) << 8) | rb(s, off + 1);
fn wbe16(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, (v >> 8) & 255) in
  wb(s1, off + 1, v & 255);

fn is_neg32(s:ints, off:int) -> int = rb(s, off) >= 128 ? 1 : 0;
fn rbe32_pos(s:ints, off:int) -> int =
  (rb(s, off) << 24) | (rb(s, off + 1) << 16) | (rb(s, off + 2) << 8) | rb(s, off + 3);
fn wbe32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, (v >> 24) & 127) in
  let s2 = wb(s1, off + 1, (v >> 16) & 255) in
  let s3 = wb(s2, off + 2, (v >> 8) & 255) in
  wb(s3, off + 3, v & 255);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 512, s);

fn xor16_step(s:ints, i:int) -> ints =
  let wv = rbe16(s, i * 2) in
  let acc = r(s, 68) in
  w(s, 68, acc ^ wv);

fn finalize_cksum(s:ints) -> ints =
  let s0 = w(wbe16(s, 510, 0), 68, 0) in
  let s1 = iterate(xor16_step, 255, s0) in
  let x = r(s1, 68) in
  wbe16(s1, 510, x);

// Write valid base Sun disklabel with finalized 16-bit XOR checksum.
fn build_base(s:ints) -> ints =
  let s0 = clear_buf(s) in
  // dkl_asciilabel: "SUN4.2G" at 0x00..0x06
  let s1 = wb(wb(wb(wb(s0, 0, 83), 1, 85), 2, 78), 3, 52) in
  let s2 = wb(wb(wb(s1, 4, 46), 5, 50), 6, 71) in
  // Geometry: rpm=5400 (0x1A4=420), pcyl=1024 (0x1A6=422), ncyl=1000 (0x1AC=428),
  //           nhead=16 (0x1B0=432), nsect=63 (0x1B4=436)
  let s3 = wbe16(s2, 420, 5400) in
  let s4 = wbe16(s3, 422, 1024) in
  let s5 = wbe16(s4, 428, 1000) in
  let s6 = wbe16(s5, 432, 16) in
  let s7 = wbe16(s6, 436, 63) in
  // Partition 0 at 0x1BC (444): start_cyl=0, num_blocks=204800
  let s8 = wbe32(wbe32(s7, 444, 0), 448, 204800) in
  // Partition 2 (backup) at 444+16=460: start_cyl=0, num_blocks=1008000
  let s9 = wbe32(wbe32(s8, 460, 0), 464, 1008000) in
  // Magic 0xDABE at 0x1FC (508)
  let s10 = wbe16(s9, 508, 55998) in
  let s11 = finalize_cksum(s10) in
  w(s11, 65, 512);

fn scan_label_step(s:ints, i:int) -> ints =
  let b = rb(s, i) in
  let sn = r(s, 70) in
  let bl = r(s, 66) in
  let bad = (sn != 0 && b != 0) ? 1 : (b != 0 && (b < 32 || b > 126)) ? 1 : bl in
  let nsn = b == 0 ? 1 : sn in
  w(w(s, 66, bad), 70, nsn);

fn scan_part_step(s:ints, i:int) -> ints =
  let off = 444 + i * 8 in
  let ncyl = r(s, 71) in
  let sc_neg = is_neg32(s, off) in
  let nb_neg = is_neg32(s, off + 4) in
  let sc = sc_neg != 0 ? 0 : rbe32_pos(s, off) in
  let bp = r(s, 69) in
  let nbp = (sc_neg != 0 || nb_neg != 0 || (ncyl > 0 && sc >= ncyl)) ? 1 : bp in
  w(s, 69, nbp);

// Error codes:
// 0 = OK
// 1 = truncation (<512)
// 2 = bad dkl_asciilabel (non-printable or non-NUL after NUL)
// 3 = bad geometry (rpm<1, ncyl<1, pcyl<ncyl, nhead<1, nsect<1)
// 4 = bad partition entry (start_cyl neg or >= ncyl, num_blocks neg)
// 5 = bad magic (!= 0xDABE)
// 6 = bad 16-bit XOR checksum (!= 0x0000)
fn validate_all(s:ints) -> ints =
  let ncyl = rbe16(s, 428) in
  let s0 = w(w(w(w(w(w(s, 66, 0), 67, 0), 68, 0), 69, 0), 70, 0), 71, ncyl) in
  let s1 = iterate(scan_label_step, 128, s0) in
  let s2 = iterate(scan_part_step, 8, s1) in
  let s3 = iterate(xor16_step, 256, s2) in
  let bl = r(s3, 65) in
  let bad_label = r(s3, 66) in
  let rpm = rbe16(s3, 420) in
  let pcyl = rbe16(s3, 422) in
  let nhead = rbe16(s3, 432) in
  let nsect = rbe16(s3, 436) in
  let bad_geom = (rpm < 1 || ncyl < 1 || pcyl < ncyl || nhead < 1 || nsect < 1) ? 1 : 0 in
  let bad_part = r(s3, 69) in
  let bad_magic = (rb(s3, 508) != 218 || rb(s3, 509) != 190) ? 1 : 0 in
  let bad_cksum = r(s3, 68) != 0 ? 1 : 0 in
  let e =
    bl < 512 ? 1 :
    bad_label != 0 ? 2 :
    bad_geom != 0 ? 3 :
    bad_part != 0 ? 4 :
    bad_magic != 0 ? 5 :
    bad_cksum != 0 ? 6 : 0 in
  w(s3, 67, e);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// 11 positive vectors (0..10)
fn pos_tests(s:ints) -> ints =
  let s0 = rec_test(build_base(s), 0, 0) in
  let s1 = rec_test(w(build_base(s0), 65, 1024), 1, 0) in
  let s2 = rec_test(finalize_cksum(wb(wb(wb(wb(wb(wb(wb(build_base(s1), 0, 0), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0)), 2, 0) in // empty NUL label
  let s3 = rec_test(finalize_cksum(wb(build_base(s2), 7, 126)), 3, 0) in           // '~' printable
  let s4 = rec_test(finalize_cksum(wbe16(build_base(s3), 420, 1)), 4, 0) in        // rpm=1
  let s5 = rec_test(finalize_cksum(wbe16(wbe16(build_base(s4), 422, 1), 428, 1)), 5, 0) in // pcyl=ncyl=1
  let s6 = rec_test(finalize_cksum(wbe16(build_base(s5), 432, 1)), 6, 0) in        // nhead=1
  let s7 = rec_test(finalize_cksum(wbe16(build_base(s6), 436, 1)), 7, 0) in        // nsect=1
  let s8 = rec_test(finalize_cksum(wbe32(build_base(s7), 444, 999)), 8, 0) in      // start_cyl=ncyl-1
  let s9 = rec_test(finalize_cksum(wbe32(build_base(s8), 448, 0)), 9, 0) in        // num_blocks=0
  rec_test(finalize_cksum(wbe32(build_base(s9), 500, 999)), 10, 0);                // part 7 valid

// Negative vectors 11..27 (truncation, label, geometry)
fn neg_tests_a(s:ints) -> ints =
  let s0 = rec_test(w(build_base(s), 65, 0), 11, 1) in
  let s1 = rec_test(w(build_base(s0), 65, 511), 12, 1) in
  let s2 = rec_test(w(build_base(s1), 65, 128), 13, 1) in
  let s3 = rec_test(finalize_cksum(wb(build_base(s2), 0, 31)), 14, 2) in           // ctrl char
  let s4 = rec_test(finalize_cksum(wb(build_base(s3), 2, 127)), 15, 2) in          // DEL char
  let s5 = rec_test(finalize_cksum(wb(build_base(s4), 6, 255)), 16, 2) in          // high byte
  let s6 = rec_test(finalize_cksum(wb(build_base(s5), 10, 65)), 17, 2) in          // non-NUL after NUL
  let s7 = rec_test(finalize_cksum(wb(build_base(s6), 127, 65)), 18, 2) in         // trailing byte after NUL
  let s8 = rec_test(finalize_cksum(wbe16(build_base(s7), 420, 0)), 19, 3) in       // rpm=0
  let s9 = rec_test(finalize_cksum(wbe16(build_base(s8), 428, 0)), 20, 3) in       // ncyl=0
  let s10 = rec_test(finalize_cksum(wbe16(build_base(s9), 422, 0)), 21, 3) in      // pcyl=0
  let s11 = rec_test(finalize_cksum(wbe16(build_base(s10), 422, 999)), 22, 3) in   // pcyl<ncyl
  let s12 = rec_test(finalize_cksum(wbe16(build_base(s11), 432, 0)), 23, 3) in     // nhead=0
  let s13 = rec_test(finalize_cksum(wbe16(build_base(s12), 436, 0)), 24, 3) in     // nsect=0
  let s14 = rec_test(finalize_cksum(wbe16(wbe16(build_base(s13), 422, 500), 428, 501)), 25, 3) in
  let s15 = rec_test(finalize_cksum(wbe16(wbe16(build_base(s14), 420, 0), 432, 0)), 26, 3) in
  rec_test(finalize_cksum(wbe16(wbe16(build_base(s15), 428, 0), 436, 0)), 27, 3);

// Negative vectors 28..43 (partitions, magic, XOR checksum)
fn neg_tests_b(s:ints) -> ints =
  let s0 = rec_test(finalize_cksum(wbe32(build_base(s), 444, 1000)), 28, 4) in     // part0 start_cyl==ncyl
  let s1 = rec_test(finalize_cksum(wbe32(build_base(s0), 444, 5000)), 29, 4) in    // part0 start_cyl>ncyl
  let s2 = rec_test(finalize_cksum(wb(build_base(s1), 444, 128)), 30, 4) in        // part0 start_cyl bit-31
  let s3 = rec_test(finalize_cksum(wb(build_base(s2), 448, 128)), 31, 4) in        // part0 num_blocks bit-31
  let s4 = rec_test(finalize_cksum(wbe32(build_base(s3), 500, 1000)), 32, 4) in    // part7 start_cyl==ncyl
  let s5 = rec_test(finalize_cksum(wb(build_base(s4), 504, 255)), 33, 4) in        // part7 num_blocks bit-31
  let s6 = rec_test(finalize_cksum(wbe16(build_base(s5), 508, 0)), 34, 5) in       // bad magic 0x0000
  let s7 = rec_test(finalize_cksum(wb(build_base(s6), 508, 219)), 35, 5) in        // bad magic 0xDBBE
  let s8 = rec_test(finalize_cksum(wb(build_base(s7), 509, 191)), 36, 5) in        // bad magic 0xDABF
  let s9 = rec_test(finalize_cksum(wbe16(build_base(s8), 508, 65535)), 37, 5) in   // bad magic 0xFFFF
  let t10 = build_base(s9) in
  let c10 = rb(t10, 511) in
  let s10 = rec_test(wb(t10, 511, c10 ^ 1), 38, 6) in                              // bad cksum LSB
  let t11 = build_base(s10) in
  let c11 = rb(t11, 510) in
  let s11 = rec_test(wb(t11, 510, c11 ^ 1), 39, 6) in                              // bad cksum MSB
  let t12 = build_base(s11) in
  let c12 = rb(t12, 510) in
  let s12 = rec_test(wb(t12, 510, c12 ^ 128), 40, 6) in                            // bad cksum bit 15
  let s13 = rec_test(wb(build_base(s12), 421, 1), 41, 6) in                        // mutated rpm breaks cksum
  let s14 = rec_test(wb(build_base(s13), 433, 1), 42, 6) in                        // mutated nhead breaks cksum
  rec_test(wb(build_base(s14), 1, 86), 43, 6);                                     // mutated label breaks cksum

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
