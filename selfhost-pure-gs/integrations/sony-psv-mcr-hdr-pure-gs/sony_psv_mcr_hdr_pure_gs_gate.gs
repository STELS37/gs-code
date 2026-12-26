// Pure-GS zero-libc validator for Sony PlayStation 1 .mcr/.mcd 128-byte Memory Card
// header frame ("MC" + reserved zeros + XOR checksum 0x0E) and directory frames.
// Strict linear s:ints, flat iterate loops, no recursion, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=bad_res, 67=err, 68=xor_acc, 69=frame_off,
//                70=bad_alloc, 71=bad_fsize, 72=bad_dxor.
// Buffer base: 256 (up to 4 frames * 128 B = 512 B -> slots 256..767).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 512, s);

fn is_valid_alloc(b:int) -> int =
  (b == 81 || b == 82 || b == 83 || b == 160 || b == 161 || b == 162 || b == 163 || b == 255) ? 1 : 0;

fn xor_step(s:ints, i:int) -> ints =
  let off = r(s, 69) in
  let b = rb(s, off + i) in
  let acc = r(s, 68) in
  w(s, 68, acc ^ b);

fn scan_hdr_res_step(s:ints, i:int) -> ints =
  let b = rb(s, 2 + i) in
  let cur = r(s, 66) in
  w(s, 66, b != 0 ? 1 : cur);

fn compute_frame_xor(s:ints, off:int) -> ints =
  let s0 = w(w(s, 68, 0), 69, off) in
  iterate(xor_step, 127, s0);

fn finalize_frame_xor(s:ints, off:int) -> ints =
  let s0 = compute_frame_xor(s, off) in
  let x = r(s0, 68) in
  wb(s0, off + 127, x);

// Build valid header frame (0..127) with default buf_len=128
fn build_base(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wb(wb(s0, 0, 77), 1, 67) in // "MC" = 0x4D, 0x43
  let s2 = wb(s1, 127, 14) in          // 0x4D ^ 0x43 = 0x0E = 14
  w(s2, 65, 128);

// Add a valid directory frame at offset off (128, 256, 384)
fn put_dir_frame(s:ints, off:int, alloc:int, fsize:int) -> ints =
  let s1 = wb(s, off, alloc) in
  let s2 = wb(s1, off + 4, fsize & 255) in
  let s3 = wb(s2, off + 5, (fsize >> 8) & 255) in
  let s4 = wb(s3, off + 6, (fsize >> 16) & 255) in
  let s5 = wb(s4, off + 7, (fsize >> 24) & 127) in
  finalize_frame_xor(s5, off);

fn build_with_dir(s:ints, alloc:int, fsize:int) -> ints =
  let s0 = build_base(s) in
  let s1 = put_dir_frame(s0, 128, alloc, fsize) in
  w(s1, 65, 256);

fn check_one_dir(s:ints, off:int) -> ints =
  let bl = r(s, 65) in
  let active = bl >= off + 128 ? 1 : 0 in
  let s1 = compute_frame_xor(s, off) in
  let x = r(s1, 68) in
  let alloc = rb(s1, off) in
  let fs_neg = rb(s1, off + 7) >= 128 ? 1 : 0 in
  let ba = r(s1, 70) in
  let bf = r(s1, 71) in
  let bx = r(s1, 72) in
  let na = (active != 0 && is_valid_alloc(alloc) == 0) ? 1 : ba in
  let nf = (active != 0 && alloc != 255 && fs_neg != 0) ? 1 : bf in
  let nx = (active != 0 && x != rb(s1, off + 127)) ? 1 : bx in
  w(w(w(s1, 70, na), 71, nf), 72, nx);

// Error codes:
// 0 = OK
// 1 = truncation (<128)
// 2 = bad header magic (!= "MC")
// 3 = non-zero header reserved byte (0x02..0x7E)
// 4 = bad header XOR checksum
// 5 = invalid directory alloc_state
// 6 = negative directory LE32 file_size (bit 31 set)
// 7 = bad directory XOR checksum
fn validate_all(s:ints) -> ints =
  let s0 = w(w(w(w(w(s, 66, 0), 67, 0), 70, 0), 71, 0), 72, 0) in
  let s1 = iterate(scan_hdr_res_step, 125, s0) in
  let s2 = compute_frame_xor(s1, 0) in
  let hx = r(s2, 68) in
  let s3 = check_one_dir(s2, 128) in
  let s4 = check_one_dir(s3, 256) in
  let s5 = check_one_dir(s4, 384) in
  let bl = r(s5, 65) in
  let bad_magic = (rb(s5, 0) != 77 || rb(s5, 1) != 67) ? 1 : 0 in
  let bad_res = r(s5, 66) in
  let bad_hxor = hx != rb(s5, 127) ? 1 : 0 in
  let bad_alloc = r(s5, 70) in
  let bad_fsize = r(s5, 71) in
  let bad_dxor = r(s5, 72) in
  let e =
    bl < 128 ? 1 :
    bad_magic != 0 ? 2 :
    bad_res != 0 ? 3 :
    bad_hxor != 0 ? 4 :
    bad_alloc != 0 ? 5 :
    bad_fsize != 0 ? 6 :
    bad_dxor != 0 ? 7 : 0 in
  w(s5, 67, e);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// 12 positive vectors (0..11)
fn pos_tests(s:ints) -> ints =
  let s0 = rec_test(build_base(s), 0, 0) in
  let s1 = rec_test(build_with_dir(s0, 81, 8192), 1, 0) in    // 0x51 first link
  let s2 = rec_test(build_with_dir(s1, 82, 8192), 2, 0) in    // 0x52 mid link
  let s3 = rec_test(build_with_dir(s2, 83, 8192), 3, 0) in    // 0x53 last link
  let s4 = rec_test(build_with_dir(s3, 160, 0), 4, 0) in      // 0xA0 free
  let s5 = rec_test(build_with_dir(s4, 161, 8192), 5, 0) in   // 0xA1 deleted first
  let s6 = rec_test(build_with_dir(s5, 162, 8192), 6, 0) in   // 0xA2 deleted mid
  let s7 = rec_test(build_with_dir(s6, 163, 8192), 7, 0) in   // 0xA3 deleted last
  let s8 = rec_test(build_with_dir(s7, 255, 0), 8, 0) in      // 0xFF unusable
  let s9 = rec_test(w(put_dir_frame(build_with_dir(s8, 81, 8192), 256, 160, 0), 65, 384), 9, 0) in
  let s10 = rec_test(w(put_dir_frame(put_dir_frame(build_with_dir(s9, 81, 8192), 256, 82, 8192), 384, 83, 8192), 65, 512), 10, 0) in
  rec_test(finalize_frame_xor(wb(build_with_dir(s10, 255, 0), 135, 255), 128), 11, 0);

// Negative vectors 12..27 (truncation, magic, reserved, header XOR)
fn neg_tests_a(s:ints) -> ints =
  let s0 = rec_test(w(build_base(s), 65, 0), 12, 1) in
  let s1 = rec_test(w(build_base(s0), 65, 1), 13, 1) in
  let s2 = rec_test(w(build_base(s1), 65, 127), 14, 1) in
  let s3 = rec_test(wb(build_base(s2), 0, 78), 15, 2) in      // 'N'
  let s4 = rec_test(wb(build_base(s3), 1, 68), 16, 2) in      // 'D'
  let s5 = rec_test(wb(build_base(s4), 0, 0), 17, 2) in
  let s6 = rec_test(wb(build_base(s5), 1, 0), 18, 2) in
  let s7 = rec_test(wb(build_base(s6), 2, 1), 19, 3) in
  let s8 = rec_test(wb(build_base(s7), 64, 255), 20, 3) in
  let s9 = rec_test(wb(build_base(s8), 126, 1), 21, 3) in
  let s10 = rec_test(finalize_frame_xor(wb(build_base(s9), 2, 1), 0), 22, 3) in
  let s11 = rec_test(wb(build_base(s10), 127, 0), 23, 4) in
  let s12 = rec_test(wb(build_base(s11), 127, 15), 24, 4) in
  let s13 = rec_test(wb(build_base(s12), 127, 13), 25, 4) in
  let s14 = rec_test(wb(build_base(s13), 127, 255), 26, 4) in
  rec_test(wb(build_base(s14), 127, 128), 27, 4);

// Negative vectors 28..43 (dir alloc_state, dir file_size bit-31, dir XOR)
fn neg_tests_b(s:ints) -> ints =
  let s0 = rec_test(build_with_dir(s, 0, 0), 28, 5) in
  let s1 = rec_test(build_with_dir(s0, 80, 0), 29, 5) in      // 0x50
  let s2 = rec_test(build_with_dir(s1, 84, 0), 30, 5) in      // 0x54
  let s3 = rec_test(build_with_dir(s2, 159, 0), 31, 5) in     // 0x9F
  let s4 = rec_test(build_with_dir(s3, 164, 0), 32, 5) in     // 0xA4
  let s5 = rec_test(build_with_dir(s4, 254, 0), 33, 5) in     // 0xFE
  let s6 = rec_test(finalize_frame_xor(wb(build_with_dir(s5, 81, 8192), 135, 128), 128), 34, 6) in
  let s7 = rec_test(finalize_frame_xor(wb(build_with_dir(s6, 160, 0), 135, 255), 128), 35, 6) in
  let s8 = rec_test(finalize_frame_xor(wb(build_with_dir(s7, 82, 8192), 135, 192), 128), 36, 6) in
  let t9 = build_with_dir(s8, 81, 8192) in
  let x9 = rb(t9, 255) in
  let s9 = rec_test(wb(t9, 255, x9 ^ 1), 37, 7) in
  let s10 = rec_test(wb(build_with_dir(s9, 160, 0), 255, 1), 38, 7) in
  let s11 = rec_test(wb(build_with_dir(s10, 255, 0), 255, 0), 39, 7) in
  let s12 = rec_test(w(put_dir_frame(build_with_dir(s11, 81, 8192), 256, 1, 0), 65, 384), 40, 5) in
  let s13 = rec_test(w(wb(put_dir_frame(build_with_dir(s12, 81, 8192), 256, 160, 0), 383, 1), 65, 384), 41, 7) in
  let s14 = rec_test(w(put_dir_frame(put_dir_frame(build_with_dir(s13, 81, 8192), 256, 82, 8192), 384, 7, 0), 65, 512), 42, 5) in
  rec_test(w(wb(put_dir_frame(put_dir_frame(build_with_dir(s14, 81, 8192), 256, 82, 8192), 384, 83, 8192), 511, 1), 65, 512), 43, 7);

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
