// Pure-GS zero-libc validator for Apollo Domain/OS 68k COFF 20-byte BE file header (0x00..0x13).
// Strict linear s:ints, flat iterate loops, no recursion, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 67=err.
// Buffer base: 256 (20 bytes -> slots 256..275).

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
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 20, s);

// Base valid Apollo 68k COFF header:
// f_magic=0x0268 (616), f_nscns=2, f_timdat=0x30000000, f_symptr=128, f_nsyms=4, f_opthdr=28, f_flags=0x0002
// sec_end = 20 + 28 + 2*40 = 128; buf_len = 256
fn build_base(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wbe16(s0, 0, 616) in       // 0x0268 Apollo 68k
  let s2 = wbe16(s1, 2, 2) in         // f_nscns = 2
  let s3 = wbe32(s2, 4, 805306368) in // f_timdat
  let s4 = wbe32(s3, 8, 128) in       // f_symptr = 128
  let s5 = wbe32(s4, 12, 4) in        // f_nsyms = 4
  let s6 = wbe16(s5, 16, 28) in       // f_opthdr = 28
  let s7 = wbe16(s6, 18, 2) in        // f_flags = 0x0002
  w(s7, 65, 256);

// Error codes:
// 0 = OK
// 1 = truncation (buf_len < 20)
// 2 = bad f_magic (not 0x0268, 0x0150, 0x0151)
// 3 = bad f_nscns (not in 1..64)
// 4 = bad f_opthdr (not 0, 28, or 36)
// 5 = optional header + section table exceeds buf_len
// 6 = bad f_symptr (bit 31 set, or non-zero and < sec_end or > buf_len)
// 7 = bad f_nsyms (bit 31 set, or f_symptr == 0 && f_nsyms != 0)
fn validate_all(s:ints) -> ints =
  let bl = r(s, 65) in
  let magic = rbe16(s, 0) in
  let nscns = rbe16(s, 2) in
  let sym_neg = is_neg32(s, 8) in
  let symptr = sym_neg != 0 ? 0 : rbe32_pos(s, 8) in
  let nsym_neg = is_neg32(s, 12) in
  let nsyms = nsym_neg != 0 ? 0 : rbe32_pos(s, 12) in
  let opthdr = rbe16(s, 16) in
  let bad_magic = (magic != 616 && magic != 336 && magic != 337) ? 1 : 0 in
  let bad_nscns = (nscns < 1 || nscns > 64) ? 1 : 0 in
  let bad_opt = (opthdr != 0 && opthdr != 28 && opthdr != 36) ? 1 : 0 in
  let sec_end = 20 + opthdr + nscns * 40 in
  let bad_sec_oob = sec_end > bl ? 1 : 0 in
  let bad_symptr = (sym_neg != 0 || (symptr != 0 && (symptr < sec_end || symptr > bl))) ? 1 : 0 in
  let bad_nsyms = (nsym_neg != 0 || (symptr == 0 && nsyms != 0)) ? 1 : 0 in
  let e =
    bl < 20 ? 1 :
    bad_magic != 0 ? 2 :
    bad_nscns != 0 ? 3 :
    bad_opt != 0 ? 4 :
    bad_sec_oob != 0 ? 5 :
    bad_symptr != 0 ? 6 :
    bad_nsyms != 0 ? 7 : 0 in
  w(s, 67, e);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// 12 positive vectors (0..11)
fn pos_tests(s:ints) -> ints =
  let s0 = rec_test(build_base(s), 0, 0) in
  let s1 = rec_test(wbe16(build_base(s0), 0, 336), 1, 0) in                        // 0x0150 MC68K
  let s2 = rec_test(wbe16(build_base(s1), 0, 337), 2, 0) in                        // 0x0151 MC68KWR
  let s3 = rec_test(wbe16(build_base(s2), 16, 0), 3, 0) in                         // f_opthdr = 0
  let s4 = rec_test(wbe16(wbe32(build_base(s3), 8, 136), 16, 36), 4, 0) in         // f_opthdr = 36
  let s5 = rec_test(w(wbe16(wbe16(wbe32(wbe32(build_base(s4), 8, 0), 12, 0), 2, 1), 16, 0), 65, 60), 5, 0) in
  let s6 = rec_test(w(wbe16(wbe32(build_base(s5), 8, 2616), 2, 64), 65, 4096), 6, 0) in // nscns=64
  let s7 = rec_test(wbe32(wbe32(build_base(s6), 8, 0), 12, 0), 7, 0) in            // stripped
  let s8 = rec_test(wbe32(build_base(s7), 8, 256), 8, 0) in                        // symptr == buf_len
  let s9 = rec_test(wb(build_base(s8), 4, 255), 9, 0) in                           // f_timdat high byte allowed
  let s10 = rec_test(wbe16(build_base(s9), 18, 65535), 10, 0) in                   // f_flags unconstrained
  rec_test(w(build_base(s10), 65, 128), 11, 0);                                    // exact fit

// Negative vectors 12..27 (truncation, magic, nscns, opthdr)
fn neg_tests_a(s:ints) -> ints =
  let s0 = rec_test(w(build_base(s), 65, 0), 12, 1) in
  let s1 = rec_test(w(build_base(s0), 65, 19), 13, 1) in
  let s2 = rec_test(w(build_base(s1), 65, 1), 14, 1) in
  let s3 = rec_test(wbe16(build_base(s2), 0, 0), 15, 2) in
  let s4 = rec_test(wbe16(build_base(s3), 0, 617), 16, 2) in                       // 0x0269
  let s5 = rec_test(wbe16(build_base(s4), 0, 335), 17, 2) in                       // 0x014F
  let s6 = rec_test(wbe16(build_base(s5), 0, 338), 18, 2) in                       // 0x0152
  let s7 = rec_test(wbe16(build_base(s6), 0, 65535), 19, 2) in
  let s8 = rec_test(wbe16(build_base(s7), 2, 0), 20, 3) in                         // nscns = 0
  let s9 = rec_test(wbe16(build_base(s8), 2, 65), 21, 3) in                        // nscns = 65
  let s10 = rec_test(wbe16(build_base(s9), 2, 65535), 22, 3) in
  let s11 = rec_test(wbe16(build_base(s10), 16, 1), 23, 4) in                      // bad opthdr 1
  let s12 = rec_test(wbe16(build_base(s11), 16, 20), 24, 4) in                     // bad opthdr 20
  let s13 = rec_test(wbe16(build_base(s12), 16, 27), 25, 4) in                     // bad opthdr 27
  let s14 = rec_test(wbe16(build_base(s13), 16, 32), 26, 4) in                     // bad opthdr 32
  rec_test(wbe16(build_base(s14), 16, 40), 27, 4);                                 // bad opthdr 40

// Negative vectors 28..43 (sec_end OOB, f_symptr, f_nsyms)
fn neg_tests_b(s:ints) -> ints =
  let s0 = rec_test(w(build_base(s), 65, 127), 28, 5) in                           // sec_end 128 > 127
  let s1 = rec_test(w(wbe16(build_base(s0), 16, 36), 65, 135), 29, 5) in           // sec_end 136 > 135
  let s2 = rec_test(wbe16(build_base(s1), 2, 10), 30, 5) in                        // sec_end 448 > 256
  let s3 = rec_test(wbe32(build_base(s2), 8, 127), 31, 6) in                       // symptr < sec_end
  let s4 = rec_test(wbe32(build_base(s3), 8, 1), 32, 6) in                         // symptr < sec_end
  let s5 = rec_test(wbe32(build_base(s4), 8, 257), 33, 6) in                       // symptr > buf_len
  let s6 = rec_test(wbe32(build_base(s5), 8, 4096), 34, 6) in                      // symptr > buf_len
  let s7 = rec_test(wb(build_base(s6), 8, 128), 35, 6) in                          // symptr bit-31
  let s8 = rec_test(wb(build_base(s7), 8, 255), 36, 6) in                          // symptr bit-31
  let s9 = rec_test(wbe32(build_base(s8), 8, 0), 37, 7) in                         // symptr==0, nsyms==4
  let s10 = rec_test(wbe32(wbe32(build_base(s9), 8, 0), 12, 1), 38, 7) in          // symptr==0, nsyms==1
  let s11 = rec_test(wb(build_base(s10), 12, 128), 39, 7) in                       // nsyms bit-31
  let s12 = rec_test(wb(build_base(s11), 12, 255), 40, 7) in                       // nsyms bit-31
  let s13 = rec_test(wbe16(build_base(s12), 16, 65535), 41, 4) in                  // opthdr 0xFFFF
  let s14 = rec_test(w(wbe16(build_base(s13), 2, 1), 65, 87), 42, 5) in            // 20+28+40=88 > 87
  rec_test(w(wbe16(wbe16(build_base(s14), 2, 1), 16, 0), 65, 59), 43, 5);          // 20+0+40=60 > 59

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
