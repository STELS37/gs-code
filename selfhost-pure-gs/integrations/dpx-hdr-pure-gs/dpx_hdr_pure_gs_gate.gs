// Pure-GS zero-libc strict SMPTE 268M DPX (Digital Picture Exchange) header
// parser and anti-bomb security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Byte reader from DPX header buffer at s[2000..3663]
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);

// Endianness-aware safe readers (ed=0 BE "SDPX", ed=1 LE "XPDS", no bit-31 shifts)
fn u16e(s:ints, o:int, ed:int) -> int =
  (ed == 0) ? (rb(s, o) * 256 + rb(s, o + 1)) : (rb(s, o) + rb(s, o + 1) * 256);

fn u32e_hi_bad(s:ints, o:int, ed:int) -> int =
  (ed == 0) ? ((rb(s, o) >= 64) ? 1 : 0) : ((rb(s, o + 3) >= 64) ? 1 : 0);

fn u32e_pos(s:ints, o:int, ed:int) -> int =
  (ed == 0)
  ? (rb(s, o) * 16777216 + rb(s, o + 1) * 65536 + rb(s, o + 2) * 256 + rb(s, o + 3))
  : (rb(s, o) + rb(s, o + 1) * 256 + rb(s, o + 2) * 65536 + rb(s, o + 3) * 16777216);

// Endianness-aware writers
fn put_u16e(s:ints, o:int, v:int, ed:int) -> ints =
  (ed == 0)
  ? w(w(s, 2000 + o, (v / 256) % 256), 2000 + o + 1, v % 256)
  : w(w(s, 2000 + o, v % 256), 2000 + o + 1, (v / 256) % 256);

fn put_u32e(s:ints, o:int, v:int, ed:int) -> ints =
  (ed == 0)
  ? put4(s, 2000 + o, (v / 16777216) % 256, (v / 65536) % 256, (v / 256) % 256, v % 256)
  : put4(s, 2000 + o, v % 256, (v / 256) % 256, (v / 65536) % 256, (v / 16777216) % 256);

fn is_valid_bdepth(b:int) -> int =
  (b == 1 || b == 8 || b == 10 || b == 12 || b == 16 || b == 32 || b == 64) ? 1 : 0;

fn is_valid_ver(s:ints) -> int =
  // "V1.0\0\0\0\0" or "V2.0\0\0\0\0"
  (rb(s, 8) == 86 && (rb(s, 9) == 49 || rb(s, 9) == 50)
   && rb(s, 10) == 46 && rb(s, 11) == 48
   && rb(s, 12) == 0 && rb(s, 13) == 0 && rb(s, 14) == 0 && rb(s, 15) == 0) ? 1 : 0;

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

// State slots s[0..15]:
//  0: mode (0=CHECK_FILE_INFO, 1=CHECK_IMAGE_INFO, 7=DONE_OK,
//           26=CASE_DONE, 27=LOAD_CASE, 28=ALL_DONE)
//  1: endian (0=BE "SDPX", 1=LE "XPDS")
//  8: err (0=OK, 1..12)
//  9: cur_case_id
// 10: buf_len

fn step_file_info(s:ints) -> ints =
  let blen = r(s, 10) in
  (blen < 1664) ? fail(s, 12)
  : let is_be = (rb(s, 0) == 83 && rb(s, 1) == 68 && rb(s, 2) == 80 && rb(s, 3) == 88) ? 1 : 0 in
    let is_le = (rb(s, 0) == 88 && rb(s, 1) == 80 && rb(s, 2) == 68 && rb(s, 3) == 83) ? 1 : 0 in
    (is_be == 0 && is_le == 0) ? fail(s, 1)
    : let ed = (is_le == 1) ? 1 : 0 in
      (u32e_hi_bad(s, 4, ed) == 1) ? fail(s, 2)
      : let off = u32e_pos(s, 4, ed) in
        (off < 1664 || off > blen) ? fail(s, 2)
        : (is_valid_ver(s) == 0) ? fail(s, 3)
        : (u32e_hi_bad(s, 16, ed) == 1 || u32e_pos(s, 16, ed) != blen) ? fail(s, 4)
        : w(w(s, 1, ed), 0, 1);

fn step_image_info(s:ints) -> ints =
  let ed = r(s, 1) in
  let ori = u16e(s, 768, ed) in
  let nel = u16e(s, 770, ed) in
  (ori > 7) ? fail(s, 5)
  : (nel < 1 || nel > 8) ? fail(s, 6)
  : (u32e_hi_bad(s, 772, ed) == 1) ? fail(s, 7)
  : let wpx = u32e_pos(s, 772, ed) in
    (wpx < 1 || wpx > 16384) ? fail(s, 7)
    : (u32e_hi_bad(s, 776, ed) == 1) ? fail(s, 8)
    : let hpx = u32e_pos(s, 776, ed) in
      (hpx < 1 || hpx > 16384) ? fail(s, 8)
      : (is_valid_bdepth(rb(s, 803)) == 0) ? fail(s, 9)
      : (u16e(s, 804, ed) > 2) ? fail(s, 10)
      : (u16e(s, 806, ed) > 1) ? fail(s, 11)
      : w(s, 0, 7);

// Build valid base DPX header with chosen endianness (ed=0 BE, ed=1 LE)
fn base_dpx(s:ints, ed:int) -> ints =
  let s1 = (ed == 0)
    ? put4(s, 2000, 83, 68, 80, 88)     // "SDPX"
    : put4(s, 2000, 88, 80, 68, 83) in  // "XPDS"
  let s2 = put_u32e(s1, 4, 1664, ed) in
  let s3 = put8(s2, 2008, 86, 49, 46, 48, 0, 0, 0, 0) in // "V1.0\0\0\0\0"
  let s4 = put_u32e(s3, 16, 2048, ed) in
  let s5 = put_u16e(put_u16e(s4, 768, 0, ed), 770, 1, ed) in
  let s6 = put_u32e(put_u32e(s5, 772, 1920, ed), 776, 1080, ed) in
  let s7 = w(s6, 2803, 10) in // bit_depth=10
  put_u16e(put_u16e(s7, 804, 1, ed), 806, 0, ed); // packing=1, encoding=0

fn load_case(s:ints, id:int) -> ints =
  (id == 0) ? base_dpx(s, 0)
  : (id == 1) ? base_dpx(s, 1)
  : (id == 2) ? w(base_dpx(s, 0), 2009, 50)                                    // BE V2.0
  : (id == 3) ? w(base_dpx(s, 1), 2009, 50)                                    // LE V2.0
  : (id == 4) ? put_u32e(base_dpx(s, 0), 4, 2048, 0)                           // offset==buf_len
  : (id == 5) ? put_u16e(base_dpx(s, 0), 768, 7, 0)                            // orientation=7
  : (id == 6) ? put_u16e(base_dpx(s, 0), 770, 8, 0)                            // elems=8
  : (id == 7) ? put_u32e(put_u32e(base_dpx(s, 0), 772, 1, 0), 776, 1, 0)       // 1x1
  : (id == 8) ? put_u32e(put_u32e(base_dpx(s, 0), 772, 16384, 0), 776, 16384, 0) // 16384x16384
  : (id == 9) ? w(base_dpx(s, 0), 2803, 1)                                     // bdepth=1
  : (id == 10) ? w(base_dpx(s, 0), 2803, 16)                                   // bdepth=16
  : (id == 11) ? w(base_dpx(s, 0), 2803, 32)                                   // bdepth=32
  : (id == 12) ? w(base_dpx(s, 0), 2803, 64)                                   // bdepth=64
  : (id == 13) ? put_u16e(put_u16e(base_dpx(s, 0), 804, 2, 0), 806, 1, 0)      // pack=2, enc=1
  : (id == 14) ? w(base_dpx(s, 0), 2000, 84)                                   // bad magic[0]
  : (id == 15) ? w(base_dpx(s, 0), 2003, 89)                                   // bad magic[3]
  : (id == 16) ? put_u32e(base_dpx(s, 0), 4, 1663, 0)                          // off < 1664
  : (id == 17) ? put_u32e(base_dpx(s, 0), 4, 2049, 0)                          // off > buf_len
  : (id == 18) ? w(base_dpx(s, 0), 2004, 64)                                   // off hi bad
  : (id == 19) ? w(base_dpx(s, 0), 2009, 51)                                   // V3.0
  : (id == 20) ? w(base_dpx(s, 0), 2011, 49)                                   // V1.1
  : (id == 21) ? w(base_dpx(s, 0), 2012, 88)                                   // trailing non-NUL
  : (id == 22) ? put_u32e(base_dpx(s, 0), 16, 2047, 0)                         // file_sz < buf_len
  : (id == 23) ? put_u32e(base_dpx(s, 0), 16, 2049, 0)                         // file_sz > buf_len
  : (id == 24) ? w(base_dpx(s, 0), 2016, 64)                                   // file_sz hi bad
  : (id == 25) ? put_u16e(base_dpx(s, 0), 768, 8, 0)                           // orient=8
  : (id == 26) ? put_u16e(base_dpx(s, 0), 770, 0, 0)                           // elems=0
  : (id == 27) ? put_u16e(base_dpx(s, 0), 770, 9, 0)                           // elems=9
  : (id == 28) ? put_u32e(base_dpx(s, 0), 772, 0, 0)                           // w=0
  : (id == 29) ? put_u32e(base_dpx(s, 0), 772, 16385, 0)                       // w > 16384
  : (id == 30) ? put_u32e(base_dpx(s, 0), 776, 0, 0)                           // h=0
  : (id == 31) ? put_u32e(base_dpx(s, 0), 776, 16385, 0)                       // h > 16384
  : (id == 32) ? w(base_dpx(s, 0), 2803, 0)                                    // bdepth=0
  : (id == 33) ? w(base_dpx(s, 0), 2803, 7)                                    // bdepth=7
  : (id == 34) ? w(base_dpx(s, 0), 2803, 24)                                   // bdepth=24
  : (id == 35) ? w(base_dpx(s, 0), 2803, 128)                                  // bdepth=128
  : (id == 36) ? put_u16e(base_dpx(s, 0), 804, 3, 0)                           // packing=3
  : (id == 37) ? put_u16e(base_dpx(s, 0), 806, 2, 0)                           // encoding=2
  : (id == 38) ? put_u32e(base_dpx(s, 1), 772, 0, 1)                           // LE w=0
  : (id == 39) ? put_u32e(base_dpx(s, 1), 4, 1000, 1)                          // LE off < 1664
  : base_dpx(s, 0);                                                            // truncated

fn case_exp(id:int) -> int =
  (id <= 13) ? 0
  : (id == 14 || id == 15) ? 1
  : (id >= 16 && id <= 18) ? 2
  : (id >= 19 && id <= 21) ? 3
  : (id >= 22 && id <= 24) ? 4
  : (id == 25) ? 5
  : (id == 26 || id == 27) ? 6
  : (id == 28 || id == 29) ? 7
  : (id == 30 || id == 31) ? 8
  : (id >= 32 && id <= 35) ? 9
  : (id == 36) ? 10
  : (id == 37) ? 11
  : (id == 38) ? 7
  : (id == 39) ? 2
  : 12;

fn init_case_state(s:ints, id:int) -> ints =
  let s1 = load_case(s, id) in
  let blen = (id == 40) ? 1663 : (id == 41) ? 0 : 2048 in
  put4(put4(s1, 0, 0, 0, 0, 0), 8, 0, id, blen, 0);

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
  : (m == 0) ? step_file_info(s)
  : (m == 1) ? step_image_info(s)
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
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1146116145); // "DPX1"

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
