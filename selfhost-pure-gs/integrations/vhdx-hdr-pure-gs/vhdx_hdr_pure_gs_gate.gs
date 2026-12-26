// Pure-GS zero-libc strict Microsoft VHDX 1.0 File Type Identifier ("vhdxfile"),
// Header ("head"), and Region Table ("regi") security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Byte reader from compact VHDX descriptor buffer at s[2000..]
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);

// Safe LE readers (no signed bit-31 shifts)
fn le16u(s:ints, o:int) -> int = rb(s, o) + rb(s, o + 1) * 256;
fn le32_hi_bad(s:ints, o:int) -> int = (rb(s, o + 3) >= 64) ? 1 : 0; // cap < 1 GiB
fn le32_pos(s:ints, o:int) -> int =
  rb(s, o) + rb(s, o + 1) * 256 + rb(s, o + 2) * 65536 + rb(s, o + 3) * 16777216;

fn eq4(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (rb(s, o) == a && rb(s, o + 1) == b && rb(s, o + 2) == c && rb(s, o + 3) == d) ? 1 : 0;

// Real VHDX 1.0 BAT GUID (LE bytes):
// 66 77 C2 2D  23 F6  00 42  9D 64  11 5E 9B FD 4A 08
fn is_bat_guid(s:ints, o:int) -> int =
  (eq4(s, o, 102, 119, 194, 45) == 1
   && eq4(s, o + 4, 35, 246, 0, 66) == 1
   && eq4(s, o + 8, 157, 100, 17, 94) == 1
   && eq4(s, o + 12, 155, 253, 74, 8) == 1) ? 1 : 0;

// Real VHDX 1.0 Metadata GUID (LE bytes):
// 06 A2 7C 8B  90 47  9A 4B  B8 FE  57 5F 05 0F 88 6E
fn is_meta_guid(s:ints, o:int) -> int =
  (eq4(s, o, 6, 162, 124, 139) == 1
   && eq4(s, o + 4, 144, 71, 154, 75) == 1
   && eq4(s, o + 8, 184, 254, 87, 95) == 1
   && eq4(s, o + 12, 5, 15, 136, 110) == 1) ? 1 : 0;

fn same_guid(s:ints, a:int, b:int) -> int =
  (eq4(s, a, rb(s, b), rb(s, b + 1), rb(s, b + 2), rb(s, b + 3)) == 1
   && eq4(s, a + 4, rb(s, b + 4), rb(s, b + 5), rb(s, b + 6), rb(s, b + 7)) == 1
   && eq4(s, a + 8, rb(s, b + 8), rb(s, b + 9), rb(s, b + 10), rb(s, b + 11)) == 1
   && eq4(s, a + 12, rb(s, b + 12), rb(s, b + 13), rb(s, b + 14), rb(s, b + 15)) == 1) ? 1 : 0;

// Single Header ("head") validity check at offset `o` (16 or 80)
fn hdr_valid(s:ints, o:int) -> int =
  (eq4(s, o, 104, 101, 97, 100) == 1             // "head"
   && le32_hi_bad(s, o + 8) == 0                 // seq high safe
   && rb(s, o + 12) == 0 && rb(s, o + 13) == 0   // seq hi u32 == 0
   && rb(s, o + 14) == 0 && rb(s, o + 15) == 0
   && le16u(s, o + 32) == 0                      // log_version == 0
   && le16u(s, o + 34) == 1) ? 1 : 0;            // version == 1

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

// State slots s[0..19]:
//  0: mode
//     0 = CHECK_FILE_ID
//     1 = CHECK_HEADERS
//     2 = CHECK_REGI_HDR
//     3 = SCAN_REGI_ENTRIES
//     4 = PAIRWISE_CHECK (dup GUID + overlap)
//     5 = CHECK_REQUIRED_GUIDS
//     7 = DONE_OK
//    26 = CASE_DONE
//    27 = LOAD_CASE
//    28 = ALL_DONE
//  1: entry_i
//  2: entry_count
//  3: entry_j (for pairwise check)
//  4: has_bat (0/1)
//  5: has_meta (0/1)
//  6: active_hdr_off (16 or 80)
//  8: err (0=OK, 1..12)
//  9: cur_case_id

// Mode 0: CHECK_FILE_ID ("vhdxfile")
fn step_file_id(s:ints) -> ints =
  (eq4(s, 0, 118, 104, 100, 120) == 1
   && eq4(s, 4, 102, 105, 108, 101) == 1)
  ? w(s, 0, 1)
  : fail(s, 1);

// Mode 1: CHECK_HEADERS (active header selection + log bounds)
fn check_active_log(s:ints, ao:int) -> ints =
  (le32_hi_bad(s, ao + 36) == 1 || le32_hi_bad(s, ao + 40) == 1) ? fail(s, 4)
  : let llen = le32_pos(s, ao + 36) in
    let loff = le32_pos(s, ao + 40) in
    (llen == 0 || llen % 1048576 != 0 || llen > 16777216) ? fail(s, 4)
    : (loff < 1048576 || loff % 1048576 != 0) ? fail(s, 4)
    : w(w(s, 6, ao), 0, 2);

fn step_headers(s:ints) -> ints =
  let v1 = hdr_valid(s, 16) in
  let v2 = hdr_valid(s, 80) in
  (v1 == 0 && v2 == 0) ? fail(s, 2)
  : (v1 == 1 && v2 == 0) ? check_active_log(s, 16)
  : (v1 == 0 && v2 == 1) ? check_active_log(s, 80)
  : let q1 = le32_pos(s, 24) in
    let q2 = le32_pos(s, 88) in
    (q1 == q2 && q1 != 0) ? fail(s, 3)
    : check_active_log(s, (q2 > q1) ? 80 : 16);

// Mode 2: CHECK_REGI_HDR ("regi", entry_count, reserved)
fn step_regi_hdr(s:ints) -> ints =
  (eq4(s, 144, 114, 101, 103, 105) == 0) ? fail(s, 5)
  : (le32_hi_bad(s, 156) == 1 || le32_pos(s, 156) != 0) ? fail(s, 5)
  : (le32_hi_bad(s, 152) == 1) ? fail(s, 6)
  : let cnt = le32_pos(s, 152) in
    (cnt < 1 || cnt > 2047 || cnt > 8) ? fail(s, 6)
    : w(w(w(w(w(s, 2, cnt), 1, 0), 4, 0), 5, 0), 0, 3);

// Mode 3: SCAN_REGI_ENTRIES (1 MiB alignment, length bounds, required flags)
fn step_scan_entries(s:ints) -> ints =
  let i = r(s, 1) in
  let cnt = r(s, 2) in
  (i == cnt) ? w(w(w(s, 1, 0), 3, 1), 0, 4)
  : let o = 160 + i * 32 in
    let high_off = le32_hi_bad(s, o + 20) == 1 || le32_pos(s, o + 20) != 0 in
    (high_off || le32_hi_bad(s, o + 16) == 1) ? fail(s, 7)
    : let foff = le32_pos(s, o + 16) in
      (foff == 0 || foff % 1048576 != 0) ? fail(s, 7)
      : (le32_hi_bad(s, o + 24) == 1) ? fail(s, 8)
      : let flen = le32_pos(s, o + 24) in
        (flen == 0 || flen % 1048576 != 0 || flen > 268435456) ? fail(s, 8)
        : (foff + flen < foff) ? fail(s, 8)
        : let req = le32_pos(s, o + 28) in
          (req != 0 && req != 1) ? fail(s, 12)
          : let s1 = (is_bat_guid(s, o) == 1) ? w(s, 4, 1) : s in
            let s2 = (is_meta_guid(s, o) == 1) ? w(s1, 5, 1) : s1 in
            w(s2, 1, i + 1);

// Mode 4: PAIRWISE_CHECK (duplicate GUID + overlap)
fn step_pairwise(s:ints) -> ints =
  let i = r(s, 1) in
  let j = r(s, 3) in
  let cnt = r(s, 2) in
  (i + 1 >= cnt) ? w(s, 0, 5)
  : (j >= cnt) ? w(w(s, 1, i + 1), 3, i + 2)
  : let oi = 160 + i * 32 in
    let oj = 160 + j * 32 in
    (same_guid(s, oi, oj) == 1) ? fail(s, 9)
    : let ai = le32_pos(s, oi + 16) in
      let ei = ai + le32_pos(s, oi + 24) in
      let aj = le32_pos(s, oj + 16) in
      let ej = aj + le32_pos(s, oj + 24) in
      (ai < ej && aj < ei) ? fail(s, 10)
      : w(s, 3, j + 1);

// Mode 5: CHECK_REQUIRED_GUIDS
fn step_req_guids(s:ints) -> ints =
  (r(s, 4) == 1 && r(s, 5) == 1) ? w(s, 0, 7) : fail(s, 11);

// Builders for compact descriptor buffer at s[2000..]
fn put_le32(s:ints, o:int, v:int) -> ints =
  put4(s, 2000 + o, v % 256, (v / 256) % 256, (v / 65536) % 256, (v / 16777216) % 256);

fn put_bat_guid(s:ints, o:int) -> ints =
  put8(put8(s, 2000 + o, 102, 119, 194, 45, 35, 246, 0, 66), 2000 + o + 8, 157, 100, 17, 94, 155, 253, 74, 8);

fn put_meta_guid(s:ints, o:int) -> ints =
  put8(put8(s, 2000 + o, 6, 162, 124, 139, 144, 71, 154, 75), 2000 + o + 8, 184, 254, 87, 95, 5, 15, 136, 110);

fn put_opt_guid(s:ints, o:int, tag:int) -> ints =
  put8(put8(s, 2000 + o, tag, 1, 2, 3, 4, 5, 6, 7), 2000 + o + 8, 8, 9, 10, 11, 12, 13, 14, 15);

fn put_hdr(s:ints, o:int, seq:int, llen:int, loff:int) -> ints =
  let s1 = put4(s, 2000 + o, 104, 101, 97, 100) in // "head"
  let s2 = put_le32(put_le32(s1, o + 8, seq), o + 12, 0) in
  let s3 = put4(s2, 2000 + o + 32, 0, 0, 1, 0) in  // log_version=0, version=1
  put_le32(put_le32(s3, o + 36, llen), o + 40, loff);

fn put_reg_entry(s:ints, i:int, foff:int, flen:int, req:int) -> ints =
  let o = 160 + i * 32 in
  put_le32(put_le32(put_le32(put_le32(s, o + 16, foff), o + 20, 0), o + 24, flen), o + 28, req);

fn zero_buf(s:ints) -> ints =
  // zero 0..420 via unrolled blocks? No, clear inside harness via state?
  // Simpler: use clear_step in init? Remember zero nested iterate!
  // We just overwrite every field we read in base_vhdx directly.
  s;

fn base_vhdx(s:ints) -> ints =
  let s1 = put8(s, 2000, 118, 104, 100, 120, 102, 105, 108, 101) in // "vhdxfile"
  let s2 = put_hdr(s1, 16, 10, 1048576, 1048576) in
  let s3 = put_hdr(s2, 80, 11, 1048576, 1048576) in
  let s4 = put4(s3, 2144, 114, 101, 103, 105) in                   // "regi"
  let s5 = put_le32(put_le32(s4, 152, 2), 156, 0) in               // cnt=2, res=0
  let s6 = put_reg_entry(put_bat_guid(s5, 160), 0, 2097152, 1048576, 1) in
  put_reg_entry(put_meta_guid(s6, 192), 1, 3145728, 1048576, 1);

fn add_opt_entry(s:ints, idx:int, tag:int, foff:int, flen:int, req:int) -> ints =
  let s1 = put_le32(s, 152, idx + 1) in
  put_reg_entry(put_opt_guid(s1, 160 + idx * 32, tag), idx, foff, flen, req);

fn load_case(s:ints, id:int) -> ints =
  (id == 0) ? base_vhdx(s)
  : (id == 1) ? put_hdr(put_hdr(base_vhdx(s), 16, 12, 1048576, 1048576), 80, 11, 1048576, 1048576)
  : (id == 2) ? put_hdr(put_hdr(base_vhdx(s), 16, 1, 1048576, 1048576), 80, 50, 1048576, 1048576)
  : (id == 3) ? put4(base_vhdx(s), 2016, 98, 97, 100, 33)          // H1 corrupt, H2 valid
  : (id == 4) ? put4(base_vhdx(s), 2080, 98, 97, 100, 33)          // H2 corrupt, H1 valid
  : (id == 5) ? add_opt_entry(base_vhdx(s), 2, 17, 4194304, 1048576, 0)
  : (id == 6) ? add_opt_entry(add_opt_entry(base_vhdx(s), 2, 17, 4194304, 1048576, 0), 3, 18, 5242880, 1048576, 1)
  : (id == 7) ? put_hdr(base_vhdx(s), 80, 11, 1048576, 1048576)    // llen=1 MiB
  : (id == 8) ? put_hdr(base_vhdx(s), 80, 11, 16777216, 1048576)   // llen=16 MiB max
  : (id == 9) ? put_hdr(base_vhdx(s), 80, 11, 1048576, 2097152)    // loff=2 MiB
  : (id == 10) ? put_reg_entry(base_vhdx(s), 1, 3145728, 2097152, 0)// optional req=0
  : (id == 11) ? put_reg_entry(put_bat_guid(put_reg_entry(put_meta_guid(base_vhdx(s), 160), 0, 2097152, 1048576, 1), 192), 1, 3145728, 1048576, 1)
  : (id == 12) ? put_hdr(put_hdr(base_vhdx(s), 16, 0, 1048576, 1048576), 80, 0, 1048576, 1048576)
  : (id == 13) ? put_reg_entry(base_vhdx(s), 0, 1048576, 1048576, 1)
  : (id == 14) ? w(base_vhdx(s), 2003, 88)                         // "vhdXfile"
  : (id == 15) ? w(base_vhdx(s), 2000, 0)                          // bad sig
  : (id == 16) ? put4(put4(base_vhdx(s), 2016, 0, 0, 0, 0), 2080, 0, 0, 0, 0) // both bad
  : (id == 17) ? put4(put4(base_vhdx(s), 2048, 1, 0, 1, 0), 2112, 1, 0, 1, 0) // log_ver=1
  : (id == 18) ? put4(put4(base_vhdx(s), 2048, 0, 0, 2, 0), 2112, 0, 0, 2, 0) // ver=2
  : (id == 19) ? put_hdr(put_hdr(base_vhdx(s), 16, 7, 1048576, 1048576), 80, 7, 1048576, 1048576) // dup seq=7
  : (id == 20) ? put_hdr(base_vhdx(s), 80, 11, 0, 1048576)         // llen=0
  : (id == 21) ? put_hdr(base_vhdx(s), 80, 11, 1572864, 1048576)   // llen=1.5 MiB
  : (id == 22) ? put_hdr(base_vhdx(s), 80, 11, 17825792, 1048576)  // llen=17 MiB
  : (id == 23) ? put_hdr(base_vhdx(s), 80, 11, 1048576, 0)         // loff=0
  : (id == 24) ? put_hdr(base_vhdx(s), 80, 11, 1048576, 524288)    // loff=512 KiB
  : (id == 25) ? w(base_vhdx(s), 2147, 73)                         // "regI"
  : (id == 26) ? put_le32(base_vhdx(s), 156, 1)                    // regi.reserved != 0
  : (id == 27) ? put_le32(base_vhdx(s), 152, 0)                    // entry_count=0
  : (id == 28) ? put_le32(base_vhdx(s), 152, 2048)                 // entry_count=2048
  : (id == 29) ? put_le32(base_vhdx(s), 152, 9)                    // entry_count=9 > 8
  : (id == 30) ? put_le32(base_vhdx(s), 180, 1)                    // off_high != 0
  : (id == 31) ? put_reg_entry(base_vhdx(s), 0, 0, 1048576, 1)     // off=0
  : (id == 32) ? put_reg_entry(base_vhdx(s), 0, 1572864, 1048576, 1)// off=1.5 MiB
  : (id == 33) ? put_reg_entry(base_vhdx(s), 0, 2097152, 0, 1)     // len=0
  : (id == 34) ? put_reg_entry(base_vhdx(s), 0, 2097152, 1572864, 1)// len=1.5 MiB
  : (id == 35) ? put_reg_entry(base_vhdx(s), 0, 2097152, 536870912, 1)// len=512 MiB
  : (id == 36) ? put_bat_guid(base_vhdx(s), 192)                   // dup BAT GUID
  : (id == 37) ? put_meta_guid(base_vhdx(s), 160)                  // dup Meta GUID
  : (id == 38) ? put_reg_entry(put_reg_entry(base_vhdx(s), 0, 1048576, 2097152, 1), 1, 2097152, 2097152, 1) // overlap
  : (id == 39) ? put_reg_entry(put_reg_entry(base_vhdx(s), 0, 1048576, 4194304, 1), 1, 2097152, 1048576, 1) // nested
  : (id == 40) ? put_opt_guid(base_vhdx(s), 192, 99)               // missing Meta GUID
  : put_opt_guid(base_vhdx(s), 160, 99);                           // missing BAT GUID

fn case_exp(id:int) -> int =
  (id <= 13) ? 0
  : (id == 14 || id == 15) ? 1
  : (id >= 16 && id <= 18) ? 2
  : (id == 19) ? 3
  : (id >= 20 && id <= 24) ? 4
  : (id == 25 || id == 26) ? 5
  : (id >= 27 && id <= 29) ? 6
  : (id >= 30 && id <= 32) ? 7
  : (id >= 33 && id <= 35) ? 8
  : (id == 36 || id == 37) ? 9
  : (id == 38 || id == 39) ? 10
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
  : (m == 0) ? step_file_id(s)
  : (m == 1) ? step_headers(s)
  : (m == 2) ? step_regi_hdr(s)
  : (m == 3) ? step_scan_entries(s)
  : (m == 4) ? step_pairwise(s)
  : (m == 5) ? step_req_guids(s)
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
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1447576664); // "VHDX"

fn summarize(s:ints) -> ints =
  let s1 = iterate(sum_flag_step, 42, s, 0, 7937) in
  let s2 = iterate(sum_flag_step, 14, s1, 0, 7940) in
  let s3 = iterate(sum_flag_step, 14, s2, 14, 7941) in
  let s4 = iterate(sum_flag_step, 14, s3, 28, 7942) in
  __l_emit_hdr(iterate(first_fail_step, 42, s4));

fn main(s:ints) -> ints =
  let s0 = iterate(zero_step, 96, s, 7936) in
  let s1 = w(w(s0, 0, 27), 9, 0) in
  summarize(iterate(harness_tick, 1400, s1));
