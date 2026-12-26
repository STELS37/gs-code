// Pure-GS zero-libc strict VMware VMDK SparseExtentHeader ("KDMV") parser
// and anti-bomb security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Byte reader from VMDK header buffer at s[2000..]
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);

// Safe LE readers (no signed bit-31 shifts)
fn le16u(s:ints, o:int) -> int = rb(s, o) + rb(s, o + 1) * 256;
fn le32_hi_bad(s:ints, o:int) -> int = (rb(s, o + 3) >= 64) ? 1 : 0; // cap < 1 GiB
fn le32_pos(s:ints, o:int) -> int =
  rb(s, o) + rb(s, o + 1) * 256 + rb(s, o + 2) * 65536 + rb(s, o + 3) * 16777216;
fn le64_hi_nz(s:ints, o:int) -> int =
  (rb(s, o + 4) != 0 || rb(s, o + 5) != 0 || rb(s, o + 6) != 0 || rb(s, o + 7) != 0) ? 1 : 0;

// Exact power-of-2 check for grainSize in 16..65536
fn is_valid_grain(g:int) -> int =
  (g == 16 || g == 32 || g == 64 || g == 128 || g == 256 || g == 512
   || g == 1024 || g == 2048 || g == 4096 || g == 8192
   || g == 16384 || g == 32768 || g == 65536) ? 1 : 0;

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

// State slots s[0..15]:
//  0: mode
//     0 = CHECK_CORE (magic, version, grainSize, capacity, numGTEsPerGT, overHead)
//     1 = CHECK_SENTINELS_AND_COMPRESS
//     2 = CHECK_DESC_AND_GD
//     7 = DONE_OK
//    26 = CASE_DONE
//    27 = LOAD_CASE
//    28 = ALL_DONE
//  3: overHead
//  8: err (0=OK, 1..11)
//  9: cur_case_id

fn step_core(s:ints) -> ints =
  // "KDMV" LE = 0x4B, 0x44, 0x4D, 0x56 = 75, 68, 77, 86
  (rb(s, 0) != 75 || rb(s, 1) != 68 || rb(s, 2) != 77 || rb(s, 3) != 86) ? fail(s, 1)
  : (le32_hi_bad(s, 4) == 1 || le32_pos(s, 4) != 1) ? fail(s, 2)
  : (le64_hi_nz(s, 20) == 1 || le32_hi_bad(s, 20) == 1) ? fail(s, 3)
  : let gs = le32_pos(s, 20) in
    (is_valid_grain(gs) == 0) ? fail(s, 3)
    : (le64_hi_nz(s, 12) == 1 || le32_hi_bad(s, 12) == 1) ? fail(s, 4)
    : let cap = le32_pos(s, 12) in
      (cap == 0 || cap > 268435456 || cap % gs != 0) ? fail(s, 4)
      : (le32_hi_bad(s, 44) == 1 || le32_pos(s, 44) != 512) ? fail(s, 5)
      : (le64_hi_nz(s, 64) == 1 || le32_hi_bad(s, 64) == 1) ? fail(s, 6)
      : let oh = le32_pos(s, 64) in
        (oh == 0 || oh > cap) ? fail(s, 6)
        : w(w(s, 3, oh), 0, 1);

fn step_sentinels(s:ints) -> ints =
  (rb(s, 72) > 1) ? fail(s, 7)
  : (rb(s, 73) != 10 || rb(s, 74) != 32 || rb(s, 75) != 13 || rb(s, 76) != 10) ? fail(s, 7)
  : (le16u(s, 77) > 1) ? fail(s, 8)
  : w(s, 0, 2);

fn step_desc_and_gd(s:ints) -> ints =
  let oh = r(s, 3) in
  (le64_hi_nz(s, 28) == 1 || le32_hi_bad(s, 28) == 1) ? fail(s, 9)
  : (le64_hi_nz(s, 36) == 1 || le32_hi_bad(s, 36) == 1) ? fail(s, 9)
  : (le64_hi_nz(s, 48) == 1 || le32_hi_bad(s, 48) == 1) ? fail(s, 10)
  : (le64_hi_nz(s, 56) == 1 || le32_hi_bad(s, 56) == 1) ? fail(s, 10)
  : let doff = le32_pos(s, 28) in
    let dsz = le32_pos(s, 36) in
    let rgd = le32_pos(s, 48) in
    let gd = le32_pos(s, 56) in
    let d_both_z = (doff == 0 && dsz == 0) ? 1 : 0 in
    (d_both_z == 0 && (doff == 0 || dsz == 0 || doff + dsz < doff || doff + dsz > oh)) ? fail(s, 9)
    : (gd == 0 || gd >= oh || (rgd != 0 && rgd >= oh)) ? fail(s, 10)
    : (d_both_z == 0 && gd >= doff && gd < doff + dsz) ? fail(s, 11)
    : (d_both_z == 0 && rgd != 0 && rgd >= doff && rgd < doff + dsz) ? fail(s, 11)
    : w(s, 0, 7);

// LE writers
fn put_le32(s:ints, o:int, v:int) -> ints =
  put4(s, 2000 + o, v % 256, (v / 256) % 256, (v / 65536) % 256, (v / 16777216) % 256);

fn put_le64_lo(s:ints, o:int, v:int) -> ints =
  put_le32(put_le32(s, o, v), o + 4, 0);

// Valid base VMDK SparseExtentHeader (80B):
//  magic="KDMV", version=1, flags=1, capacity=131072, grainSize=128,
//  descOff=1, descSz=20, numGTEsPerGT=512, rgdOff=21, gdOff=64, overHead=128,
//  unclean=0, '\n', ' ', '\r', '\n', compress=0
fn base_vmdk(s:ints) -> ints =
  let s1 = put4(s, 2000, 75, 68, 77, 86) in          // "KDMV"
  let s2 = put_le32(put_le32(s1, 4, 1), 8, 1) in     // version=1, flags=1
  let s3 = put_le64_lo(put_le64_lo(s2, 12, 131072), 20, 128) in // cap=131072, grain=128
  let s4 = put_le64_lo(put_le64_lo(s3, 28, 1), 36, 20) in       // descOff=1, descSz=20
  let s5 = put_le32(s4, 44, 512) in                             // numGTEsPerGT=512
  let s6 = put_le64_lo(put_le64_lo(s5, 48, 21), 56, 64) in      // rgd=21, gd=64
  let s7 = put_le64_lo(s6, 64, 128) in                          // overHead=128
  let s8 = put8(s7, 2072, 0, 10, 32, 13, 10, 0, 0, 0) in        // sentinels + compress=0
  s8;

fn load_case(s:ints, id:int) -> ints =
  (id == 0) ? base_vmdk(s)
  : (id == 1) ? put_le64_lo(base_vmdk(s), 20, 16)                          // grain=16
  : (id == 2) ? put_le64_lo(base_vmdk(s), 20, 64)                          // grain=64
  : (id == 3) ? put_le64_lo(base_vmdk(s), 20, 128)                         // grain=128
  : (id == 4) ? put_le64_lo(base_vmdk(s), 20, 1024)                        // grain=1024
  : (id == 5) ? put_le64_lo(base_vmdk(s), 20, 65536)                       // grain=65536
  : (id == 6) ? put4(base_vmdk(s), 2077, 0, 0, 0, 0)                       // compress=0
  : (id == 7) ? put4(base_vmdk(s), 2077, 1, 0, 0, 0)                       // compress=1 deflate
  : (id == 8) ? w(base_vmdk(s), 2072, 0)                                   // unclean=0
  : (id == 9) ? w(base_vmdk(s), 2072, 1)                                   // unclean=1
  : (id == 10) ? put_le64_lo(put_le64_lo(base_vmdk(s), 28, 0), 36, 0)      // no descriptor
  : (id == 11) ? put_le64_lo(base_vmdk(s), 48, 0)                          // rgd=0
  : (id == 12) ? put_le64_lo(base_vmdk(s), 48, 22)                         // rgd=22 separate
  : (id == 13) ? put_le64_lo(base_vmdk(s), 64, 131072)                     // overHead==capacity
  : (id == 14) ? w(base_vmdk(s), 2000, 74)                                 // bad magic byte 0
  : (id == 15) ? w(base_vmdk(s), 2003, 87)                                 // bad magic byte 3
  : (id == 16) ? put_le32(base_vmdk(s), 4, 0)                              // version=0
  : (id == 17) ? put_le32(base_vmdk(s), 4, 2)                              // version=2
  : (id == 18) ? put_le64_lo(base_vmdk(s), 20, 8)                          // grain=8 < 16
  : (id == 19) ? put_le64_lo(base_vmdk(s), 20, 15)                         // grain=15 not pow2
  : (id == 20) ? put_le64_lo(base_vmdk(s), 20, 18)                         // grain=18 not pow2
  : (id == 21) ? put_le64_lo(base_vmdk(s), 20, 131072)                     // grain=131072 > 65536
  : (id == 22) ? put_le64_lo(base_vmdk(s), 12, 0)                          // capacity=0
  : (id == 23) ? put_le32(base_vmdk(s), 16, 1)                             // capacity hi!=0
  : (id == 24) ? put_le64_lo(base_vmdk(s), 12, 131073)                     // cap not % grain
  : (id == 25) ? put_le64_lo(base_vmdk(s), 12, 268435584)                  // cap > 268435456
  : (id == 26) ? put_le32(base_vmdk(s), 44, 256)                           // numGTEsPerGT=256
  : (id == 27) ? put_le32(base_vmdk(s), 44, 1024)                          // numGTEsPerGT=1024
  : (id == 28) ? put_le64_lo(base_vmdk(s), 64, 0)                          // overHead=0
  : (id == 29) ? put_le64_lo(base_vmdk(s), 64, 131073)                     // overHead>capacity
  : (id == 30) ? w(base_vmdk(s), 2072, 2)                                  // unclean=2
  : (id == 31) ? w(base_vmdk(s), 2073, 13)                                 // bad singleEndLineChar
  : (id == 32) ? w(base_vmdk(s), 2074, 9)                                  // bad nonEndLineChar
  : (id == 33) ? w(base_vmdk(s), 2075, 10)                                 // bad doubleEndLineChar1
  : (id == 34) ? w(base_vmdk(s), 2076, 13)                                 // bad doubleEndLineChar2
  : (id == 35) ? put4(base_vmdk(s), 2077, 2, 0, 0, 0)                      // compress=2
  : (id == 36) ? put4(base_vmdk(s), 2077, 255, 0, 0, 0)                    // compress=255
  : (id == 37) ? put_le64_lo(put_le64_lo(base_vmdk(s), 28, 1), 36, 0)      // descOff!=0, descSz=0
  : (id == 38) ? put_le64_lo(put_le64_lo(base_vmdk(s), 28, 120), 36, 20)   // desc > overHead
  : (id == 39) ? put_le64_lo(base_vmdk(s), 56, 128)                        // gd >= overHead
  : (id == 40) ? put_le64_lo(base_vmdk(s), 48, 128)                        // rgd >= overHead
  : put_le64_lo(base_vmdk(s), 56, 10);                                     // gd overlaps desc [1..21)

fn case_exp(id:int) -> int =
  (id <= 13) ? 0
  : (id == 14 || id == 15) ? 1
  : (id == 16 || id == 17) ? 2
  : (id >= 18 && id <= 21) ? 3
  : (id >= 22 && id <= 25) ? 4
  : (id == 26 || id == 27) ? 5
  : (id == 28 || id == 29) ? 6
  : (id >= 30 && id <= 34) ? 7
  : (id == 35 || id == 36) ? 8
  : (id == 37 || id == 38) ? 9
  : (id == 39 || id == 40) ? 10
  : 11;

fn init_case_state(s:ints, id:int) -> ints =
  let s1 = load_case(s, id) in
  w(w(put8(s1, 0, 0, 0, 0, 0, 0, 0, 0, 0), 8, 0), 9, id);

fn record_and_next(s:ints) -> ints =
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
  : (m == 26) ? record_and_next(s)
  : (m == 7) ? w(s, 0, 26)
  : (m == 0) ? step_core(s)
  : (m == 1) ? step_sentinels(s)
  : (m == 2) ? step_desc_and_gd(s)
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
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1447904331); // "VMDK"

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
