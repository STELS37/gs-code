// Pure-GS zero-libc strict RAD Game Tools Bink (.bik) header and frame index
// monotonicity/bounds security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

// Byte reader from Bink buffer at s[2000..]
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);

// Safe LE readers (no signed bit-31 shifts)
fn le32_hi_bad(s:ints, o:int) -> int = (rb(s, o + 3) >= 64) ? 1 : 0; // cap < 1 GiB
fn le32_pos(s:ints, o:int) -> int =
  rb(s, o) + rb(s, o + 1) * 256 + rb(s, o + 2) * 65536 + rb(s, o + 3) * 16777216;

fn put_le32(s:ints, o:int, v:int) -> ints =
  put4(s, 2000 + o, v % 256, (v / 256) % 256, (v / 65536) % 256, (v / 16777216) % 256);

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

// State slots s[0..15]:
//  0: mode (0=CHECK_HDR, 1=CHECK_INDEX_ENTRY, 7=DONE_OK,
//           26=CASE_DONE, 27=LOAD_CASE, 28=ALL_DONE)
//  1: num_frames
//  2: idx_start
//  3: idx_end
//  4: cur_j (0..num_frames)
//  5: prev_off
//  8: err (0=OK, 1..11)
//  9: cur_case_id
// 10: buf_len

fn is_bink_magic(s:ints) -> int =
  // "BIKf"/"BIKg"/"BIKh"/"BIKi" = 66, 73, 75, 102..105
  (rb(s, 0) == 66 && rb(s, 1) == 73 && rb(s, 2) == 75
   && rb(s, 3) >= 102 && rb(s, 3) <= 105) ? 1 : 0;

fn step_hdr(s:ints) -> ints =
  let blen = r(s, 10) in
  (blen < 44) ? fail(s, 8)
  : (is_bink_magic(s) == 0) ? fail(s, 1)
  : (le32_hi_bad(s, 4) == 1) ? fail(s, 2)
  : let fsz = le32_pos(s, 4) in
    (fsz + 8 != blen) ? fail(s, 2)
    : (le32_hi_bad(s, 8) == 1) ? fail(s, 3)
    : let nf = le32_pos(s, 8) in
      (nf < 1 || nf > 32) ? fail(s, 3)
      : (le32_hi_bad(s, 20) == 1 || le32_pos(s, 20) < 1 || le32_pos(s, 20) > 16384) ? fail(s, 4)
      : (le32_hi_bad(s, 24) == 1 || le32_pos(s, 24) < 1 || le32_pos(s, 24) > 16384) ? fail(s, 5)
      : (le32_hi_bad(s, 28) == 1 || le32_pos(s, 28) == 0
         || le32_hi_bad(s, 32) == 1 || le32_pos(s, 32) == 0) ? fail(s, 6)
      : (le32_hi_bad(s, 40) == 1) ? fail(s, 7)
      : let na = le32_pos(s, 40) in
        (na > 8) ? fail(s, 7)
        : let istart = 44 + na * 12 in
          let iend = istart + (nf + 1) * 4 in
          (iend > blen) ? fail(s, 9)
          : w(w(w(w(w(w(s, 1, nf), 2, istart), 3, iend), 4, 0), 5, 0), 0, 1);

fn step_index_entry(s:ints) -> ints =
  let nf = r(s, 1) in
  let istart = r(s, 2) in
  let iend = r(s, 3) in
  let j = r(s, 4) in
  let prev = r(s, 5) in
  let blen = r(s, 10) in
  let pos = istart + j * 4 in
  (le32_hi_bad(s, pos) == 1) ? fail(s, 10)
  : let raw = le32_pos(s, pos) in
    let off = raw - (raw % 2) in // mask keyframe bit 0
    (j == 0 && (off < iend || off > blen)) ? fail(s, 10)
    : (j > 0 && (off <= prev || off > blen)) ? fail(s, 10)
    : (j == nf && off != blen) ? fail(s, 11)
    : (j == nf) ? w(s, 0, 7)
    : w(w(s, 5, off), 4, j + 1);

// Write a monotonic (nf+1)-entry index table from istart..istart+(nf+1)*4
fn fill_idx_step(s:ints, i:int, istart:int, base_off:int, nf:int, blen:int) -> ints =
  let val = (i == nf) ? blen : (base_off + i * 16) in
  put_le32(s, istart + i * 4, val);

fn build_valid_bink(s:ints, mag3:int, nf:int, wpx:int, hpx:int, fnum:int, fden:int, na:int, blen:int, gap:int) -> ints =
  let s1 = put4(s, 2000, 66, 73, 75, mag3) in
  let s2 = put_le32(put_le32(s1, 4, blen - 8), 8, nf) in
  let s3 = put_le32(put_le32(s2, 20, wpx), 24, hpx) in
  let s4 = put_le32(put_le32(s3, 28, fnum), 32, fden) in
  let s5 = put_le32(s4, 40, na) in
  let istart = 44 + na * 12 in
  let iend = istart + (nf + 1) * 4 in
  iterate(fill_idx_step, nf + 1, s5, istart, iend + gap, nf, blen);

fn base_bink(s:ints) -> ints =
  build_valid_bink(s, 102, 4, 640, 480, 30, 1, 0, 400, 0);

fn load_case(s:ints, id:int) -> ints =
  (id == 0) ? base_bink(s)
  : (id == 1) ? w(base_bink(s), 2003, 103)                                     // BIKg
  : (id == 2) ? w(base_bink(s), 2003, 104)                                     // BIKh
  : (id == 3) ? w(base_bink(s), 2003, 105)                                     // BIKi
  : (id == 4) ? build_valid_bink(s, 102, 1, 640, 480, 30, 1, 0, 400, 0)        // nf=1
  : (id == 5) ? build_valid_bink(s, 102, 32, 640, 480, 30, 1, 0, 800, 0)       // nf=32
  : (id == 6) ? build_valid_bink(s, 102, 4, 1, 1, 30, 1, 0, 400, 0)            // 1x1
  : (id == 7) ? build_valid_bink(s, 102, 4, 16384, 16384, 30, 1, 0, 400, 0)    // 16384x16384
  : (id == 8) ? build_valid_bink(s, 102, 4, 640, 480, 24000, 1001, 0, 400, 0)  // 24000/1001
  : (id == 9) ? build_valid_bink(s, 102, 4, 640, 480, 30, 1, 1, 400, 0)        // audio=1
  : (id == 10) ? build_valid_bink(s, 102, 4, 640, 480, 30, 1, 8, 400, 0)       // audio=8
  : (id == 11) ? put_le32(base_bink(s), 44, 65)                                // keyframe bit on f0
  : (id == 12) ? put_le32(base_bink(s), 52, 97)                                // keyframe bit on f2
  : (id == 13) ? build_valid_bink(s, 102, 4, 640, 480, 30, 1, 0, 400, 16)      // gap after index
  : (id == 14) ? w(base_bink(s), 2003, 101)                                    // BIKe
  : (id == 15) ? w(base_bink(s), 2003, 106)                                    // BIKj
  : (id == 16) ? w(base_bink(s), 2000, 88)                                     // XIKf
  : (id == 17) ? put_le32(base_bink(s), 4, 391)                                // fsz+8 < blen
  : (id == 18) ? put_le32(base_bink(s), 4, 393)                                // fsz+8 > blen
  : (id == 19) ? w(base_bink(s), 2007, 64)                                     // fsz hi bad
  : (id == 20) ? put_le32(base_bink(s), 8, 0)                                  // nf=0
  : (id == 21) ? put_le32(base_bink(s), 8, 33)                                 // nf=33
  : (id == 22) ? put_le32(base_bink(s), 20, 0)                                 // w=0
  : (id == 23) ? put_le32(base_bink(s), 20, 16385)                             // w > 16384
  : (id == 24) ? put_le32(base_bink(s), 24, 0)                                 // h=0
  : (id == 25) ? put_le32(base_bink(s), 24, 16385)                             // h > 16384
  : (id == 26) ? put_le32(base_bink(s), 28, 0)                                 // fps_num=0
  : (id == 27) ? put_le32(base_bink(s), 32, 0)                                 // fps_den=0
  : (id == 28) ? put_le32(base_bink(s), 40, 9)                                 // audio=9
  : (id == 29) ? base_bink(s)                                                  // blen=43
  : (id == 30) ? base_bink(s)                                                  // blen=0
  : (id == 31) ? put_le32(put_le32(base_bink(s), 40, 3), 4, 80)                // idx trunc (audio=3, iend=100 > blen=88)
  : (id == 32) ? put_le32(put_le32(base_bink(s), 8, 32), 4, 92)                // idx trunc (nf=32, blen=100)
  : (id == 33) ? put_le32(base_bink(s), 44, 63)                                // off[0] < iend
  : (id == 34) ? put_le32(base_bink(s), 44, 0)                                 // off[0] == 0
  : (id == 35) ? put_le32(base_bink(s), 52, 79)                                // off[2] < off[1]
  : (id == 36) ? put_le32(base_bink(s), 52, 80)                                // off[2] == off[1]
  : (id == 37) ? put_le32(base_bink(s), 48, 401)                               // off[1] > blen
  : (id == 38) ? w(base_bink(s), 2051, 64)                                     // off[1] hi bad
  : (id == 39) ? put_le32(base_bink(s), 60, 399)                               // final != blen
  : (id == 40) ? put_le32(base_bink(s), 60, 402)                               // final > blen (even after & ~1)
  : w(base_bink(s), 2031, 64);                                                 // fps_num hi bad

fn case_exp(id:int) -> int =
  (id <= 13) ? 0
  : (id >= 14 && id <= 16) ? 1
  : (id >= 17 && id <= 19) ? 2
  : (id == 20 || id == 21) ? 3
  : (id == 22 || id == 23) ? 4
  : (id == 24 || id == 25) ? 5
  : (id == 26 || id == 27) ? 6
  : (id == 28) ? 7
  : (id == 29 || id == 30) ? 8
  : (id == 31 || id == 32) ? 9
  : (id >= 33 && id <= 38) ? 10
  : (id == 39) ? 11
  : (id == 40) ? 10
  : 6;

fn init_case_state(s:ints, id:int) -> ints =
  let s1 = load_case(s, id) in
  let blen = (id == 5) ? 800 : (id == 29) ? 43 : (id == 30) ? 0 : (id == 31) ? 88 : (id == 32) ? 100 : 400 in
  put4(put4(s1, 0, 0, 0, 0, 0), 8, 0, id, blen, 0);

fn store_and_next(s:ints) -> ints =
  let id = r(s, 9) in
  let got = r(s, 8) in
  let ok = (got == case_exp(id)) ? 1 : 0 in
  let s1 = w(w(s, 7944 + id, ok), 7986 + id, got) in
  (id + 1 >= 42) ? w(s1, 0, 28) : w(w(s1, 9, id + 1), 0, 27);

// Single flat state-machine loop across all 42 test cases
fn harness_tick(s:ints, i:int) -> ints =
  let m = r(s, 0) in
  (m == 28) ? s
  : (m == 27) ? init_case_state(s, r(s, 9))
  : (m == 26) ? store_and_next(s)
  : (m == 7) ? w(s, 0, 26)
  : (m == 0) ? step_hdr(s)
  : (m == 1) ? step_index_entry(s)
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
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1112100427); // "BINK"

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
