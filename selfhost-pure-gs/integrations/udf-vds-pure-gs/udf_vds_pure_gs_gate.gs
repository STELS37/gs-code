// Pure-GS zero-libc strict ECMA-167 / UDF Volume Recognition Sequence (VRS)
// and Anchor Volume Descriptor Pointer (AVDP) security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Safe LE readers (no signed bit-31 shifts)
fn le16u(s:ints, o:int) -> int = r(s, o) + r(s, o + 1) * 256;
fn le32_hi_bad(s:ints, o:int) -> int = (r(s, o + 3) >= 64) ? 1 : 0; // cap < 1 GiB
fn le32_pos(s:ints, o:int) -> int =
  r(s, o) + r(s, o + 1) * 256 + r(s, o + 2) * 65536 + r(s, o + 3) * 16777216;

// LE writers
fn put_le16(s:ints, o:int, v:int) -> ints =
  w(w(s, o, v % 256), o + 1, (v / 256) % 256);

fn put_le32(s:ints, o:int, v:int) -> ints =
  put4(s, o, v % 256, (v / 256) % 256, (v / 65536) % 256, (v / 16777216) % 256);

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

// VRS buffer layout: 3 entries x 12 bytes at s[2000..2035]
//   +0..+3: sector byte offset (LE u32)
//   +4:     struct_type (must be 0)
//   +5..+9: standard_id (5 ASCII bytes)
//   +10:    struct_version (must be 1)
//
// AVDP buffer layout: 32 bytes at s[2100..2131]
//   +0..+1:   tag_identifier (must be 2)
//   +2..+3:   descriptor_version (2 or 3)
//   +4:       tag_checksum (sum mod 256 of bytes 0..3 + 5..15)
//   +5:       reserved (must be 0)
//   +6..+7:   tag_serial_number
//   +8..+9:   descriptor_crc
//   +10..+11: descriptor_crc_length (16..496)
//   +12..+15: tag_location (>= 256)
//   +16..+19: main_vds_len (32768..16777216, % 2048 == 0)
//   +20..+23: main_vds_loc (> 0)
//   +24..+27: resv_vds_len (32768..16777216, % 2048 == 0)
//   +28..+31: resv_vds_loc (> 0)

fn is_bea01(s:ints, o:int) -> int =
  (r(s, o + 4) == 0 && r(s, o + 10) == 1
   && r(s, o + 5) == 66 && r(s, o + 6) == 69 && r(s, o + 7) == 65
   && r(s, o + 8) == 48 && r(s, o + 9) == 49) ? 1 : 0;

fn is_nsr02_or_03(s:ints, o:int) -> int =
  (r(s, o + 4) == 0 && r(s, o + 10) == 1
   && r(s, o + 5) == 78 && r(s, o + 6) == 83 && r(s, o + 7) == 82
   && r(s, o + 8) == 48 && (r(s, o + 9) == 50 || r(s, o + 9) == 51)) ? 1 : 0;

fn is_tea01(s:ints, o:int) -> int =
  (r(s, o + 4) == 0 && r(s, o + 10) == 1
   && r(s, o + 5) == 84 && r(s, o + 6) == 69 && r(s, o + 7) == 65
   && r(s, o + 8) == 48 && r(s, o + 9) == 49) ? 1 : 0;

fn avdp_tag_csum(s:ints) -> int =
  (r(s, 2100) + r(s, 2101) + r(s, 2102) + r(s, 2103)
   + r(s, 2105) + r(s, 2106) + r(s, 2107) + r(s, 2108)
   + r(s, 2109) + r(s, 2110) + r(s, 2111) + r(s, 2112)
   + r(s, 2113) + r(s, 2114) + r(s, 2115)) % 256;

fn fix_avdp_csum(s:ints) -> ints =
  w(s, 2104, avdp_tag_csum(s));

// State slots s[0..15]:
//  0: mode (0=CHECK_VRS, 1=CHECK_AVDP_TAG, 2=CHECK_AVDP_EXTENTS, 7=DONE_OK,
//           26=CASE_DONE, 27=LOAD_CASE, 28=ALL_DONE)
//  8: err (0=OK, 1..13)
//  9: cur_case_id

fn step_vrs(s:ints) -> ints =
  (is_bea01(s, 2000) == 0) ? fail(s, 1)
  : (is_nsr02_or_03(s, 2012) == 0) ? fail(s, 2)
  : (is_tea01(s, 2024) == 0) ? fail(s, 3)
  : (le32_hi_bad(s, 2000) == 1 || le32_hi_bad(s, 2012) == 1 || le32_hi_bad(s, 2024) == 1) ? fail(s, 4)
  : let o0 = le32_pos(s, 2000) in
    let o1 = le32_pos(s, 2012) in
    let o2 = le32_pos(s, 2024) in
    (o0 % 2048 != 0 || o1 - o0 != 2048 || o2 - o1 != 2048) ? fail(s, 4)
    : w(s, 0, 1);

fn step_avdp_tag(s:ints) -> ints =
  let tid = le16u(s, 2100) in
  let dver = le16u(s, 2102) in
  let csum = r(s, 2104) in
  let resv = r(s, 2105) in
  let clen = le16u(s, 2110) in
  (tid != 2) ? fail(s, 5)
  : (dver != 2 && dver != 3) ? fail(s, 6)
  : (csum != avdp_tag_csum(s)) ? fail(s, 7)
  : (resv != 0) ? fail(s, 8)
  : (clen < 16 || clen > 496) ? fail(s, 9)
  : (le32_hi_bad(s, 2112) == 1 || le32_pos(s, 2112) < 256) ? fail(s, 10)
  : w(s, 0, 2);

fn step_avdp_extents(s:ints) -> ints =
  (le32_hi_bad(s, 2116) == 1 || le32_hi_bad(s, 2120) == 1) ? fail(s, 11)
  : (le32_hi_bad(s, 2124) == 1 || le32_hi_bad(s, 2128) == 1) ? fail(s, 12)
  : let mlen = le32_pos(s, 2116) in
    let mloc = le32_pos(s, 2120) in
    let rlen = le32_pos(s, 2124) in
    let rloc = le32_pos(s, 2128) in
    (mlen < 32768 || mlen > 16777216 || mlen % 2048 != 0 || mloc == 0) ? fail(s, 11)
    : (rlen < 32768 || rlen > 16777216 || rlen % 2048 != 0 || rloc == 0) ? fail(s, 12)
    : let msec = mlen / 2048 in
      let rsec = rlen / 2048 in
      let mend = mloc + msec in
      let rend = rloc + rsec in
      (mend < mloc || rend < rloc || (mend > rloc && rend > mloc)) ? fail(s, 13)
      : w(s, 0, 7);

fn put_vrs_entry(s:ints, o:int, off:int, ty:int, a:int, b:int, c:int, d:int, e:int, ver:int) -> ints =
  let s1 = put_le32(s, o, off) in
  let s2 = w(s1, o + 4, ty) in
  let s3 = put4(s2, o + 5, a, b, c, d) in
  w(w(s3, o + 9, e), o + 10, ver);

fn base_udf(s:ints) -> ints =
  let s1 = put_vrs_entry(s, 2000, 32768, 0, 66, 69, 65, 48, 49, 1) in    // BEA01 @ 16*2048
  let s2 = put_vrs_entry(s1, 2012, 34816, 0, 78, 83, 82, 48, 50, 1) in   // NSR02 @ 17*2048
  let s3 = put_vrs_entry(s2, 2024, 36864, 0, 84, 69, 65, 48, 49, 1) in   // TEA01 @ 18*2048
  let s4 = put8(s3, 2100, 2, 0, 2, 0, 0, 0, 1, 0) in                     // tag=2, ver=2, csum=0, resv=0, serial=1
  let s5 = put4(s4, 2108, 0, 0, 240, 1) in                               // crc=0, crc_len=496
  let s6 = put_le32(s5, 2112, 256) in                                    // tag_loc=256
  let s7 = put_le32(put_le32(s6, 2116, 32768), 2120, 32) in              // main: 32768 B @ 32
  let s8 = put_le32(put_le32(s7, 2124, 32768), 2128, 257) in             // resv: 32768 B @ 257
  fix_avdp_csum(s8);

fn load_case(s:ints, id:int) -> ints =
  (id == 0) ? base_udf(s)
  : (id == 1) ? w(base_udf(s), 2021, 51)                                              // NSR03
  : (id == 2) ? fix_avdp_csum(put_le16(base_udf(s), 2102, 3))                         // desc ver=3
  : (id == 3) ? fix_avdp_csum(put_le32(base_udf(s), 2112, 512))                       // tag_loc=512
  : (id == 4) ? fix_avdp_csum(put_le16(base_udf(s), 2110, 16))                        // crc_len=16
  : (id == 5) ? fix_avdp_csum(put_le16(base_udf(s), 2110, 496))                       // crc_len=496
  : (id == 6) ? put_le32(base_udf(s), 2116, 65536)                                    // main_len=65536
  : (id == 7) ? put_le32(put_le32(base_udf(s), 2116, 16777216), 2128, 10000)          // main_len=16MiB
  : (id == 8) ? put_le32(put_le32(base_udf(s), 2124, 16777216), 2128, 10000)          // resv_len=16MiB
  : (id == 9) ? put_le32(put_le32(base_udf(s), 2120, 257), 2128, 32)                  // swapped order
  : (id == 10) ? put_le32(base_udf(s), 2128, 48)                                      // adjacent [32..48),[48..64)
  : (id == 11) ? put_le32(put_le32(put_le32(base_udf(s), 2000, 34816), 2012, 36864), 2024, 38912)
  : (id == 12) ? fix_avdp_csum(put_le32(put_le16(w(base_udf(s), 2021, 51), 2102, 3), 2112, 1000))
  : (id == 13) ? fix_avdp_csum(put_le16(base_udf(s), 2106, 42))                       // serial=42
  : (id == 14) ? w(base_udf(s), 2005, 88)                                             // VRS[0] XEA01
  : (id == 15) ? w(base_udf(s), 2004, 1)                                              // VRS[0] type=1
  : (id == 16) ? w(base_udf(s), 2010, 2)                                              // VRS[0] ver=2
  : (id == 17) ? w(base_udf(s), 2021, 52)                                             // VRS[1] NSR04
  : (id == 18) ? put4(base_udf(s), 2017, 84, 69, 65, 48)                              // VRS[1] TEA01
  : (id == 19) ? w(base_udf(s), 2022, 0)                                              // VRS[1] ver=0
  : (id == 20) ? w(base_udf(s), 2033, 50)                                             // VRS[2] TEA02
  : (id == 21) ? put4(base_udf(s), 2029, 78, 83, 82, 48)                              // VRS[2] NSR02
  : (id == 22) ? put_le32(base_udf(s), 2000, 32769)                                   // VRS[0] unaligned
  : (id == 23) ? put_le32(base_udf(s), 2012, 35000)                                   // VRS[1] bad spacing
  : (id == 24) ? put_le32(base_udf(s), 2024, 38912)                                   // VRS[2] bad spacing
  : (id == 25) ? fix_avdp_csum(put_le16(base_udf(s), 2100, 1))                        // tag=1
  : (id == 26) ? fix_avdp_csum(put_le16(base_udf(s), 2100, 0))                        // tag=0
  : (id == 27) ? fix_avdp_csum(put_le16(base_udf(s), 2102, 1))                        // desc ver=1
  : (id == 28) ? fix_avdp_csum(put_le16(base_udf(s), 2102, 4))                        // desc ver=4
  : (id == 29) ? w(base_udf(s), 2104, (r(base_udf(s), 2104) + 1) % 256)               // bad csum
  : (id == 30) ? fix_avdp_csum(w(base_udf(s), 2105, 1))                               // reserved=1
  : (id == 31) ? fix_avdp_csum(put_le16(base_udf(s), 2110, 15))                       // crc_len=15
  : (id == 32) ? fix_avdp_csum(put_le16(base_udf(s), 2110, 497))                      // crc_len=497
  : (id == 33) ? fix_avdp_csum(put_le32(base_udf(s), 2112, 255))                      // tag_loc=255
  : (id == 34) ? fix_avdp_csum(put_le32(base_udf(s), 2112, 0))                        // tag_loc=0
  : (id == 35) ? put_le32(base_udf(s), 2116, 30720)                                   // main_len < 32768
  : (id == 36) ? put_le32(base_udf(s), 2116, 32769)                                   // main_len % 2048 != 0
  : (id == 37) ? put_le32(base_udf(s), 2116, 16779264)                                // main_len > 16MiB
  : (id == 38) ? put_le32(base_udf(s), 2120, 0)                                       // main_loc=0
  : (id == 39) ? put_le32(base_udf(s), 2124, 16384)                                   // resv_len < 32768
  : (id == 40) ? put_le32(base_udf(s), 2128, 0)                                       // resv_loc=0
  : put_le32(base_udf(s), 2128, 47);                                                  // overlap [32..48)

fn case_exp(id:int) -> int =
  (id <= 13) ? 0
  : (id >= 14 && id <= 16) ? 1
  : (id >= 17 && id <= 19) ? 2
  : (id == 20 || id == 21) ? 3
  : (id >= 22 && id <= 24) ? 4
  : (id == 25 || id == 26) ? 5
  : (id == 27 || id == 28) ? 6
  : (id == 29) ? 7
  : (id == 30) ? 8
  : (id == 31 || id == 32) ? 9
  : (id == 33 || id == 34) ? 10
  : (id >= 35 && id <= 38) ? 11
  : (id == 39 || id == 40) ? 12
  : 13;

fn init_case_state(s:ints, id:int) -> ints =
  let s1 = load_case(s, id) in
  w(w(put8(s1, 0, 0, 0, 0, 0, 0, 0, 0, 0), 8, 0), 9, id);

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
  : (m == 26) ? store_and_next(s)
  : (m == 7) ? w(s, 0, 26)
  : (m == 0) ? step_vrs(s)
  : (m == 1) ? step_avdp_tag(s)
  : (m == 2) ? step_avdp_extents(s)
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
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1430537777); // "UDF1"

fn summarize(s:ints) -> ints =
  let s1 = iterate(sum_flag_step, 42, s, 0, 7937) in
  let s2 = iterate(sum_flag_step, 14, s1, 0, 7940) in
  let s3 = iterate(sum_flag_step, 14, s2, 14, 7941) in
  let s4 = iterate(sum_flag_step, 14, s3, 28, 7942) in
  __l_emit_hdr(iterate(first_fail_step, 42, s4));

fn main(s:ints) -> ints =
  let s0 = iterate(zero_step, 96, s, 7936) in
  let s1 = w(w(s0, 0, 27), 9, 0) in
  summarize(iterate(harness_tick, 800, s1));
