// Pure-GS zero-libc strict Microsoft VHD 512-byte Footer ("conectix") parser
// and security/integrity verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Byte reader from VHD footer buffer at s[2000..2511]
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);

// Safe BE readers (no signed bit-31 shifts)
fn be16u(s:ints, o:int) -> int = rb(s, o) * 256 + rb(s, o + 1);
fn be32_hi_bad(s:ints, o:int) -> int = (rb(s, o) >= 64) ? 1 : 0; // cap < 1 GiB
fn be32_pos(s:ints, o:int) -> int =
  rb(s, o) * 16777216 + rb(s, o + 1) * 65536 + rb(s, o + 2) * 256 + rb(s, o + 3);
fn be64_hi_nz(s:ints, o:int) -> int =
  (rb(s, o) != 0 || rb(s, o + 1) != 0 || rb(s, o + 2) != 0 || rb(s, o + 3) != 0) ? 1 : 0;
fn be64_all_ff(s:ints, o:int) -> int =
  (rb(s, o) == 255 && rb(s, o + 1) == 255 && rb(s, o + 2) == 255 && rb(s, o + 3) == 255
   && rb(s, o + 4) == 255 && rb(s, o + 5) == 255 && rb(s, o + 6) == 255 && rb(s, o + 7) == 255) ? 1 : 0;

// BE writers
fn put_be16(s:ints, o:int, v:int) -> ints =
  w(w(s, 2000 + o, (v / 256) % 256), 2000 + o + 1, v % 256);

fn put_be32(s:ints, o:int, v:int) -> ints =
  put4(s, 2000 + o, (v / 16777216) % 256, (v / 65536) % 256, (v / 256) % 256, v % 256);

fn put_be64_lo(s:ints, o:int, v:int) -> ints =
  put_be32(put4(s, 2000 + o, 0, 0, 0, 0), o + 4, v);

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

// Sum 16 bytes starting at offset o, skipping checksum field 64..67
fn sb(s:ints, o:int) -> int = (o >= 64 && o <= 67) ? 0 : rb(s, o);
fn sum16(s:ints, o:int) -> int =
  sb(s, o) + sb(s, o + 1) + sb(s, o + 2) + sb(s, o + 3)
  + sb(s, o + 4) + sb(s, o + 5) + sb(s, o + 6) + sb(s, o + 7)
  + sb(s, o + 8) + sb(s, o + 9) + sb(s, o + 10) + sb(s, o + 11)
  + sb(s, o + 12) + sb(s, o + 13) + sb(s, o + 14) + sb(s, o + 15);

// State slots s[0..15]:
//  0: mode
//     0 = CHECK_CORE (buf_len, cookie, version, disk_type, data_offset, sizes, CHS, uuid, saved_state)
//     1 = SUM_CSUM (accumulating 512 bytes in 32 ticks of 16 bytes each)
//     2 = VERIFY_CSUM
//     7 = DONE_OK
//    20 = SETUP_SUM_CSUM (compute valid checksum into 2064..2067 for fixture)
//    21 = SETUP_WRITE_CSUM
//    26 = CASE_DONE
//    27 = LOAD_CASE
//    28 = ALL_DONE
//  1: csum_acc
//  2: csum_idx (0, 16, 32, ..., 512)
//  8: err (0=OK, 1..11)
//  9: cur_case_id
// 10: buf_len
// 11: corrupt_csum_flag

fn eq_cookie(s:ints) -> int =
  // "conectix" = 99, 111, 110, 101, 99, 116, 105, 120
  (rb(s, 0) == 99 && rb(s, 1) == 111 && rb(s, 2) == 110 && rb(s, 3) == 101
   && rb(s, 4) == 99 && rb(s, 5) == 116 && rb(s, 6) == 105 && rb(s, 7) == 120) ? 1 : 0;

fn eq_sizes(s:ints) -> int =
  (rb(s, 40) == rb(s, 48) && rb(s, 41) == rb(s, 49)
   && rb(s, 42) == rb(s, 50) && rb(s, 43) == rb(s, 51)
   && rb(s, 44) == rb(s, 52) && rb(s, 45) == rb(s, 53)
   && rb(s, 46) == rb(s, 54) && rb(s, 47) == rb(s, 55)) ? 1 : 0;

fn uuid_nz(s:ints) -> int =
  rb(s, 68) + rb(s, 69) + rb(s, 70) + rb(s, 71)
  + rb(s, 72) + rb(s, 73) + rb(s, 74) + rb(s, 75)
  + rb(s, 76) + rb(s, 77) + rb(s, 78) + rb(s, 79)
  + rb(s, 80) + rb(s, 81) + rb(s, 82) + rb(s, 83);

fn data_off_bad(s:ints, dt:int) -> int =
  (dt == 2)
  ? ((be64_all_ff(s, 16) == 1) ? 0 : 1)
  : ((be64_hi_nz(s, 16) == 1 || rb(s, 20) >= 16)
     ? 1
     : ((be32_pos(s, 20) < 512) ? 1 : 0));

fn step_core(s:ints) -> ints =
  (r(s, 10) < 512) ? fail(s, 11)
  : (eq_cookie(s) == 0) ? fail(s, 1)
  : (rb(s, 12) != 0 || rb(s, 13) != 1 || rb(s, 14) != 0 || rb(s, 15) != 0) ? fail(s, 2)
  : (be32_hi_bad(s, 60) == 1) ? fail(s, 3)
  : let dt = be32_pos(s, 60) in
    (dt != 2 && dt != 3 && dt != 4) ? fail(s, 3)
    : (data_off_bad(s, dt) == 1) ? fail(s, 4)
    : (be64_hi_nz(s, 40) == 1 || be32_hi_bad(s, 44) == 1) ? fail(s, 5)
    : let osz = be32_pos(s, 44) in
      (osz == 0 || osz % 512 != 0) ? fail(s, 5)
      : (eq_sizes(s) == 0) ? fail(s, 6)
      : (be16u(s, 56) == 0 || rb(s, 58) == 0 || rb(s, 58) > 16 || rb(s, 59) == 0) ? fail(s, 7)
      : (uuid_nz(s) == 0) ? fail(s, 9)
      : (rb(s, 84) > 1) ? fail(s, 10)
      : w(w(w(s, 1, 0), 2, 0), 0, 1);

fn step_sum_csum(s:ints, next_mode:int) -> ints =
  let acc = r(s, 1) in
  let idx = r(s, 2) in
  let acc2 = acc + sum16(s, idx) in
  let idx2 = idx + 16 in
  (idx2 >= 512) ? w(w(w(s, 1, acc2), 2, idx2), 0, next_mode)
  : w(w(s, 1, acc2), 2, idx2);

fn step_verify_csum(s:ints) -> ints =
  let acc = r(s, 1) in
  let c0 = 255 - (acc / 16777216) % 256 in
  let c1 = 255 - (acc / 65536) % 256 in
  let c2 = 255 - (acc / 256) % 256 in
  let c3 = 255 - acc % 256 in
  (rb(s, 64) == c0 && rb(s, 65) == c1 && rb(s, 66) == c2 && rb(s, 67) == c3)
  ? w(s, 0, 7)
  : fail(s, 8);

fn step_setup_write_csum(s:ints) -> ints =
  let acc = r(s, 1) in
  let c0 = 255 - (acc / 16777216) % 256 in
  let c1 = 255 - (acc / 65536) % 256 in
  let c2 = 255 - (acc / 256) % 256 in
  let c3 = (255 - acc % 256 + r(s, 11)) % 256 in
  w(w(w(put4(s, 2064, c0, c1, c2, c3), 1, 0), 2, 0), 0, 0);

// Base valid Dynamic VHD 512-byte Footer
fn base_vhd(s:ints) -> ints =
  let s1 = put8(s, 2000, 99, 111, 110, 101, 99, 116, 105, 120) in    // "conectix"
  let s2 = put8(s1, 2008, 0, 0, 0, 2, 0, 1, 0, 0) in                 // features=2, ver=0x00010000
  let s3 = put_be64_lo(s2, 16, 512) in                               // data_offset=512
  let s4 = put_be64_lo(put_be64_lo(s3, 40, 104857600), 48, 104857600) in // orig=cur=100 MiB
  let s5 = put4(s4, 2056, 0, 200, 16, 63) in                         // CHS 200/16/63
  let s6 = put_be32(s5, 60, 3) in                                    // disk_type=3 (Dynamic)
  let s7 = put4(s6, 2064, 0, 0, 0, 0) in                             // csum filled in setup
  let s8 = put8(s7, 2068, 1, 2, 3, 4, 5, 6, 7, 8) in                 // uuid[0..7]
  let s9 = put8(s8, 2076, 9, 10, 11, 12, 13, 14, 15, 16) in          // uuid[8..15]
  w(s9, 2084, 0);                                                    // saved_state=0

fn clear_uuid(s:ints) -> ints =
  put8(put8(s, 2068, 0, 0, 0, 0, 0, 0, 0, 0), 2076, 0, 0, 0, 0, 0, 0, 0, 0);

fn put_fixed_off(s:ints) -> ints =
  put8(s, 2016, 255, 255, 255, 255, 255, 255, 255, 255);

fn load_case(s:ints, id:int) -> ints =
  (id == 0) ? base_vhd(s)
  : (id == 1) ? put_be32(put_fixed_off(base_vhd(s)), 60, 2)                           // Fixed
  : (id == 2) ? put_be32(base_vhd(s), 60, 4)                                          // Differencing
  : (id == 3) ? put_be64_lo(base_vhd(s), 16, 4096)                                    // data_off=4096
  : (id == 4) ? put_be64_lo(base_vhd(s), 16, 268435455)                               // data_off=0x0FFFFFFF
  : (id == 5) ? put_be64_lo(put_be64_lo(base_vhd(s), 40, 512), 48, 512)               // size=512
  : (id == 6) ? put_be64_lo(put_be64_lo(base_vhd(s), 40, 536870912), 48, 536870912)   // size=512 MiB
  : (id == 7) ? put4(base_vhd(s), 2056, 0, 1, 1, 1)                                   // CHS min
  : (id == 8) ? put4(base_vhd(s), 2056, 255, 255, 16, 255)                            // CHS max
  : (id == 9) ? w(base_vhd(s), 2084, 1)                                               // saved_state=1
  : (id == 10) ? w(base_vhd(s), 2084, 0)                                              // saved_state=0
  : (id == 11) ? w(clear_uuid(base_vhd(s)), 2083, 1)                                  // uuid last byte=1
  : (id == 12) ? base_vhd(s)                                                          // buf_len=512
  : (id == 13) ? base_vhd(s)                                                          // buf_len=1024
  : (id == 14) ? w(base_vhd(s), 2000, 100)                                            // bad cookie[0]
  : (id == 15) ? w(base_vhd(s), 2007, 121)                                            // bad cookie[7]
  : (id == 16) ? put4(base_vhd(s), 2012, 0, 2, 0, 0)                                  // ver 2.0
  : (id == 17) ? put4(base_vhd(s), 2012, 0, 1, 0, 1)                                  // ver 1.1
  : (id == 18) ? put_be32(base_vhd(s), 60, 0)                                         // type=0
  : (id == 19) ? put_be32(base_vhd(s), 60, 1)                                         // type=1
  : (id == 20) ? put_be32(base_vhd(s), 60, 5)                                         // type=5
  : (id == 21) ? put_be32(base_vhd(s), 60, 2)                                         // Fixed with off=512
  : (id == 22) ? w(put_be32(put_fixed_off(base_vhd(s)), 60, 2), 2023, 254)            // Fixed off byte 0xFE
  : (id == 23) ? put_be64_lo(base_vhd(s), 16, 511)                                    // Dynamic off=511
  : (id == 24) ? put_be64_lo(base_vhd(s), 16, 268435456)                              // Dynamic off=0x10000000
  : (id == 25) ? w(base_vhd(s), 2019, 1)                                              // Dynamic off hi!=0
  : (id == 26) ? put_be32(put_fixed_off(base_vhd(s)), 60, 4)                          // Diff off=all FF
  : (id == 27) ? put_be64_lo(base_vhd(s), 16, 0)                                      // Dynamic off=0
  : (id == 28) ? put_be64_lo(put_be64_lo(base_vhd(s), 40, 0), 48, 0)                  // orig=0
  : (id == 29) ? put_be64_lo(put_be64_lo(base_vhd(s), 40, 513), 48, 513)              // orig % 512 != 0
  : (id == 30) ? w(base_vhd(s), 2043, 1)                                              // orig hi!=0
  : (id == 31) ? put_be64_lo(base_vhd(s), 48, 104857088)                              // cur != orig
  : (id == 32) ? w(base_vhd(s), 2048, 1)                                              // cur hi differs
  : (id == 33) ? put4(base_vhd(s), 2056, 0, 0, 16, 63)                                // cyl=0
  : (id == 34) ? put4(base_vhd(s), 2056, 0, 200, 0, 63)                               // heads=0
  : (id == 35) ? put4(base_vhd(s), 2056, 0, 200, 17, 63)                              // heads=17
  : (id == 36) ? put4(base_vhd(s), 2056, 0, 200, 16, 0)                               // sectors=0
  : (id == 37) ? base_vhd(s)                                                          // corrupt csum
  : (id == 38) ? clear_uuid(base_vhd(s))                                              // zero uuid
  : (id == 39) ? w(base_vhd(s), 2084, 2)                                              // saved_state=2
  : base_vhd(s);                                                                      // truncated

fn case_exp(id:int) -> int =
  (id <= 13) ? 0
  : (id == 14 || id == 15) ? 1
  : (id == 16 || id == 17) ? 2
  : (id >= 18 && id <= 20) ? 3
  : (id >= 21 && id <= 27) ? 4
  : (id >= 28 && id <= 30) ? 5
  : (id == 31 || id == 32) ? 6
  : (id >= 33 && id <= 36) ? 7
  : (id == 37) ? 8
  : (id == 38) ? 9
  : (id == 39) ? 10
  : 11;

fn init_case_state(s:ints, id:int) -> ints =
  let s1 = load_case(s, id) in
  let blen = (id == 13) ? 1024 : (id == 40) ? 511 : (id == 41) ? 0 : 512 in
  let badc = (id == 37) ? 1 : 0 in
  let s2 = put4(s1, 8, 0, id, blen, badc) in
  w(w(w(s2, 1, 0), 2, 0), 0, 20);

fn store_and_next(s:ints) -> ints =
  let id = r(s, 9) in
  let got = r(s, 8) in
  let ok = (got == case_exp(id)) ? 1 : 0 in
  let s1 = w(w(s, 7944 + id, ok), 7986 + id, got) in
  (id + 1 >= 42) ? w(s1, 0, 28) : w(w(s1, 9, id + 1), 0, 27);

// Single flat state-machine loop across all 42 test cases (zero nested iterate)
fn harness_tick(s:ints, i:int) -> ints =
  let m = r(s, 0) in
  (m == 28) ? s
  : (m == 27) ? init_case_state(s, r(s, 9))
  : (m == 20) ? step_sum_csum(s, 21)
  : (m == 21) ? step_setup_write_csum(s)
  : (m == 26) ? store_and_next(s)
  : (m == 7) ? w(s, 0, 26)
  : (m == 0) ? step_core(s)
  : (m == 1) ? step_sum_csum(s, 2)
  : (m == 2) ? step_verify_csum(s)
  : s;

fn zero_step(s:ints, i:int, o:int) -> ints = w(s, o + i, 0);
fn sum_flag_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, 7944 + base + i));
fn first_fail_step(s:ints, i:int) -> ints =
  (r(s, 7939) == 0 && r(s, 7944 + i) == 0) ? w(s, 7939, i + 1) : s;

fn __l_emit_hdr(s:ints) -> ints =
  let passed = r(s, 7937) in
  let ff = r(s, 7939) in
  let g1 = (r(s, 7940) == 14) ? 1 : 0 in
  let g2 = (r(s, 7941) == 14) ? 1 : 0 in
  let g3 = (r(s, 7942) == 14) ? 1 : 0 in
  let all = (passed == 42 && ff == 0) ? 1 : 0 in
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1447576625); // "VHD1"

fn summarize(s:ints) -> ints =
  let s1 = iterate(sum_flag_step, 42, s, 0, 7937) in
  let s2 = iterate(sum_flag_step, 14, s1, 0, 7940) in
  let s3 = iterate(sum_flag_step, 14, s2, 14, 7941) in
  let s4 = iterate(sum_flag_step, 14, s3, 28, 7942) in
  __l_emit_hdr(iterate(first_fail_step, 42, s4));

fn main(s:ints) -> ints =
  let s0 = iterate(zero_step, 96, s, 7936) in
  let s1 = iterate(zero_step, 512, s0, 2000) in
  let s2 = w(w(s1, 0, 27), 9, 0) in
  summarize(iterate(harness_tick, 3200, s2));
