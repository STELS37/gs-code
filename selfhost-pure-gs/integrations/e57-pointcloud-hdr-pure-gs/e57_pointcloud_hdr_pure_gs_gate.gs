// Pure-GS zero-libc validator for ASTM E2807 .E57 3D point cloud 48-byte header (0x00..0x2F).
// Strict linear s:ints, flat logic, no nested iterate, no recursion, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 78=result.
// Buffer base: 256 (48 bytes -> slots 256..303).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

// Safe LE32 reader: only trusted after checking byte 3 <= 127 (no signed bit-31 shift).
fn rle32_pos(s:ints, off:int) -> int =
  rb(s, off) | (rb(s, off + 1) << 8) | (rb(s, off + 2) << 16) | (rb(s, off + 3) << 24);

fn wle32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  let s2 = wb(s1, off + 1, (v >> 8) & 255) in
  let s3 = wb(s2, off + 2, (v >> 16) & 255) in
  wb(s3, off + 3, (v >> 24) & 127);

fn wle64(s:ints, off:int, lo:int) -> ints =
  let s1 = wle32(s, off, lo) in
  wb(wb(wb(wb(s1, off + 4, 0), off + 5, 0), off + 6, 0), off + 7, 0);

fn hi32_zero(s:ints, off:int) -> int =
  (rb(s, off + 4) == 0 && rb(s, off + 5) == 0 && rb(s, off + 6) == 0 && rb(s, off + 7) == 0) ? 1 : 0;

// Base valid E57 header: file_len=1024, xml_off=48, xml_len=100, page_size=1024, buf_len=1024.
fn build_base(s:ints) -> ints =
  let s0 = wb(wb(wb(wb(s, 0, 65), 1, 83), 2, 84), 3, 77) in // "ASTM"
  let s1 = wb(wb(wb(wb(s0, 4, 45), 5, 69), 6, 53), 7, 55) in // "-E57"
  let s2 = wle32(s1, 8, 1) in                                // major_version = 1
  let s3 = wle32(s2, 12, 0) in                               // minor_version = 0
  let s4 = wle64(s3, 16, 1024) in                            // file_physical_length
  let s5 = wle64(s4, 24, 48) in                              // xml_physical_offset
  let s6 = wle64(s5, 32, 100) in                             // xml_logical_length
  let s7 = wle64(s6, 40, 1024) in                            // page_size = 1024
  w(s7, 65, 1024);

fn check_magic(s:ints) -> int =
  (rb(s, 0) == 65 && rb(s, 1) == 83 && rb(s, 2) == 84 && rb(s, 3) == 77 &&
   rb(s, 4) == 45 && rb(s, 5) == 69 && rb(s, 6) == 53 && rb(s, 7) == 55) ? 1 : 0;

fn check_version(s:ints) -> int =
  (rb(s, 8) == 1 && rb(s, 9) == 0 && rb(s, 10) == 0 && rb(s, 11) == 0 &&
   rb(s, 12) == 0 && rb(s, 13) == 0 && rb(s, 14) == 0 && rb(s, 15) == 0) ? 1 : 0;

fn check_page_size(s:ints) -> int =
  (rb(s, 40) == 0 && rb(s, 41) == 4 && rb(s, 42) == 0 && rb(s, 43) == 0 &&
   hi32_zero(s, 40) == 1) ? 1 : 0;

fn check_bounds(blen:int, flen:int, xoff:int, xlen:int) -> int =
  (flen >= 48 && flen == blen && xoff >= 48 && xoff < flen && xlen >= 1 && xlen <= (flen - xoff)) ? 1 : 0;

fn validate(s:ints) -> ints =
  let blen = r(s, 65) in
  let ok_pre = (blen >= 48 && check_magic(s) == 1 && check_version(s) == 1 && check_page_size(s) == 1) ? 1 : 0 in
  let ok_hi = (hi32_zero(s, 16) == 1 && hi32_zero(s, 24) == 1 && hi32_zero(s, 32) == 1) ? 1 : 0 in
  let ok_b3 = (rb(s, 19) <= 127 && rb(s, 27) <= 127 && rb(s, 35) <= 127) ? 1 : 0 in
  let flen = rle32_pos(s, 16) in
  let xoff = rle32_pos(s, 24) in
  let xlen = rle32_pos(s, 32) in
  let ok = (ok_pre == 1 && ok_hi == 1 && ok_b3 == 1 && check_bounds(blen, flen, xoff, xlen) == 1) ? 1 : 0 in
  w(s, 78, ok);

fn rec_test(s:ints, tid:int, expect:int) -> ints =
  let s1 = validate(s) in
  let got = r(s1, 78) in
  w(s1, tid, got == expect ? 1 : 0);

fn run_pos(b:ints, tid:int) -> ints =
  tid == 0 ? rec_test(b, tid, 1)
  : tid == 1 ? rec_test(wle64(b, 32, 976), tid, 1)
  : tid == 2 ? rec_test(w(wle64(wle64(wle64(b, 16, 4096), 24, 3072), 32, 1024), 65, 4096), tid, 1)
  : tid == 3 ? rec_test(wle64(wle64(b, 24, 1023), 32, 1), tid, 1)
  : tid == 4 ? rec_test(wle64(wle64(b, 24, 512), 32, 512), tid, 1)
  : tid == 5 ? rec_test(w(wle64(wle64(b, 16, 200), 32, 152), 65, 200), tid, 1)
  : tid == 6 ? rec_test(w(wle64(wle64(b, 16, 49), 32, 1), 65, 49), tid, 1)
  : tid == 7 ? rec_test(w(wle64(wle64(wle64(b, 16, 2048), 24, 1024), 32, 256), 65, 2048), tid, 1)
  : tid == 8 ? rec_test(w(wle64(wle64(wle64(b, 16, 16384), 24, 8192), 32, 4096), 65, 16384), tid, 1)
  : tid == 9 ? rec_test(wle64(b, 32, 1), tid, 1)
  : tid == 10 ? rec_test(wle64(wle64(b, 24, 100), 32, 900), tid, 1)
  : rec_test(w(wle64(wle64(wle64(b, 16, 1048576), 24, 1000000), 32, 48576), 65, 1048576), tid, 1);

fn run_neg_a(b:ints, tid:int) -> ints =
  tid == 12 ? rec_test(w(b, 65, 47), tid, 0)
  : tid == 13 ? rec_test(w(b, 65, 0), tid, 0)
  : tid == 14 ? rec_test(w(b, 65, 8), tid, 0)
  : tid == 15 ? rec_test(wb(b, 0, 66), tid, 0)
  : tid == 16 ? rec_test(wb(b, 4, 95), tid, 0)
  : tid == 17 ? rec_test(wb(b, 5, 70), tid, 0)
  : tid == 18 ? rec_test(wb(b, 7, 56), tid, 0)
  : tid == 19 ? rec_test(wb(b, 7, 54), tid, 0)
  : tid == 20 ? rec_test(wle32(b, 8, 0), tid, 0)
  : tid == 21 ? rec_test(wle32(b, 8, 2), tid, 0)
  : tid == 22 ? rec_test(wle32(b, 12, 1), tid, 0)
  : tid == 23 ? rec_test(wb(b, 11, 1), tid, 0)
  : tid == 24 ? rec_test(wb(b, 15, 1), tid, 0)
  : tid == 25 ? rec_test(wle32(b, 8, 256), tid, 0)
  : tid == 26 ? rec_test(wle32(b, 12, 256), tid, 0)
  : rec_test(wb(b, 20, 1), tid, 0);

fn run_neg_b(b:ints, tid:int) -> ints =
  tid == 28 ? rec_test(wb(b, 28, 1), tid, 0)
  : tid == 29 ? rec_test(wb(b, 36, 1), tid, 0)
  : tid == 30 ? rec_test(wb(b, 44, 1), tid, 0)
  : tid == 31 ? rec_test(w(wle64(b, 16, 47), 65, 47), tid, 0)
  : tid == 32 ? rec_test(wle64(b, 16, 1023), tid, 0)
  : tid == 33 ? rec_test(wb(b, 19, 128), tid, 0)
  : tid == 34 ? rec_test(wle64(b, 24, 47), tid, 0)
  : tid == 35 ? rec_test(wle64(b, 24, 1024), tid, 0)
  : tid == 36 ? rec_test(wb(b, 27, 128), tid, 0)
  : tid == 37 ? rec_test(wle64(b, 32, 0), tid, 0)
  : tid == 38 ? rec_test(wle64(b, 32, 977), tid, 0)
  : tid == 39 ? rec_test(wb(b, 35, 128), tid, 0)
  : tid == 40 ? rec_test(wle64(b, 40, 0), tid, 0)
  : tid == 41 ? rec_test(wle64(b, 40, 512), tid, 0)
  : tid == 42 ? rec_test(wle64(b, 40, 2048), tid, 0)
  : rec_test(wle64(b, 40, 4096), tid, 0);

fn test_step(s:ints, i:int) -> ints =
  let b = build_base(s) in
  i < 12 ? run_pos(b, i) : (i < 28 ? run_neg_a(b, i) : run_neg_b(b, i));

fn sum_step(s:ints, i:int) -> ints =
  w(s, 60, r(s, 60) + r(s, i));

fn main(s:ints) -> ints =
  let s1 = iterate(test_step, 44, s) in
  let s2 = w(s1, 60, 0) in
  let s3 = iterate(sum_step, 44, s2) in
  w(s3, 61, 44);
