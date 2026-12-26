// Pure-GS zero-libc strict IEC 61850-8-1 GOOSE header, BER goosePdu (0x61),
// and security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Byte reader from frame buffer at s[2000..]
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);

// Safe BE unsigned 16-bit reader (no bit-31 shifts)
fn be16u(s:ints, o:int) -> int = rb(s, o) * 256 + rb(s, o + 1);

fn is_ascii_ok(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

// State slots s[0..19]:
//  0: mode
//     0 = CHECK_HEADER
//     1 = CHECK_OUTER_BER
//     2 = PARSE_TLV
//     3 = CHECK_STR_BYTES
//     4 = CHECK_REQUIRED_AND_MONO
//     7 = DONE_OK
//    26 = CASE_DONE
//    27 = LOAD_CASE
//    28 = ALL_DONE
//  1: pos (current byte offset)
//  2: end (buf_len)
//  3: pdu_end
//  4: last_tag (init -1)
//  5: req_mask (bits for 0x80,0x81,0x82,0x85,0x86,0x87,0x88,0x89,0x8A => 0x1FF=511)
//  6: str_end
//  7: str_tag_pos_next
//  8: err (0=OK, 1..14)
//  9: cur_case_id
// 10: st_num
// 11: sq_num
// 12: prev_enabled (0/1)
// 13: prev_st_num
// 14: prev_sq_num
// 15: tmp_val (for decoded uint)
// 16: tmp_tag

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

// BER canonical length decoder helpers (returns len >= 0 or -1 on invalid/non-canonical)
fn ber_len_hdr_bytes(s:ints, pos:int, end:int) -> int =
  (pos >= end) ? 0
  : let b = rb(s, pos) in
    (b < 128) ? 1
    : (b == 129 && pos + 2 <= end) ? 2
    : (b == 130 && pos + 3 <= end) ? 3
    : 0;

fn ber_len_val(s:ints, pos:int) -> int =
  let b = rb(s, pos) in
  (b < 128) ? b
  : (b == 129) ?
    let v = rb(s, pos + 1) in
    (v >= 128) ? v : -1
  : (b == 130) ?
    let v = be16u(s, pos + 1) in
    (v >= 256) ? v : -1
  : -1;

// Safe unsigned BE int (1..4 bytes), caps at 1073741823 (no bit-31 overflow)
fn read_uint_val(s:ints, pos:int, n:int) -> int =
  (n == 1) ? rb(s, pos)
  : (n == 2) ? be16u(s, pos)
  : (n == 3) ? (rb(s, pos) * 65536 + rb(s, pos + 1) * 256 + rb(s, pos + 2))
  : (n == 4 && rb(s, pos) < 64) ?
    (rb(s, pos) * 16777216 + rb(s, pos + 1) * 65536 + rb(s, pos + 2) * 256 + rb(s, pos + 3))
  : -1;

fn tag_req_bit(tag:int) -> int =
  (tag == 128) ? 1     // 0x80 gocbRef
  : (tag == 129) ? 2   // 0x81 timeAllowedToLive
  : (tag == 130) ? 4   // 0x82 datSet
  : (tag == 133) ? 8   // 0x85 stNum
  : (tag == 134) ? 16  // 0x86 sqNum
  : (tag == 135) ? 32  // 0x87 simulation
  : (tag == 136) ? 64  // 0x88 confRev
  : (tag == 137) ? 128 // 0x89 ndsCom
  : (tag == 138) ? 256 // 0x8A numDatSetEntries
  : 0;

fn is_allowed_tag(tag:int) -> int =
  ((tag >= 128 && tag <= 138) || tag == 171) ? 1 : 0; // 0x80..0x8A or 0xAB

fn add_req_bit(s:ints, tag:int) -> ints =
  let b = tag_req_bit(tag) in
  (b == 0) ? s : w(s, 5, r(s, 5) + b);

// Mode 0: CHECK_HEADER (8 bytes: APPID, Length, Reserved1, Reserved2)
fn step_check_header(s:ints) -> ints =
  let end = r(s, 2) in
  (end < 8 || end > 1500) ? fail(s, 1)
  : let appid = be16u(s, 0) in
    (appid > 16383) ? fail(s, 2)
    : let hlen = be16u(s, 2) in
      (hlen < 8 || hlen > 1500 || hlen != end) ? fail(s, 3)
      : let r1 = be16u(s, 4) in
        let r2 = be16u(s, 6) in
        (r1 != 0 || r2 != 0) ? fail(s, 4)
        : w(w(s, 1, 8), 0, 1);

// Mode 1: CHECK_OUTER_BER (tag 0x61 + canonical DER/BER length)
fn step_check_outer_ber(s:ints) -> ints =
  let pos = r(s, 1) in
  let end = r(s, 2) in
  (pos >= end || rb(s, pos) != 97) ? fail(s, 5)
  : let hb = ber_len_hdr_bytes(s, pos + 1, end) in
    (hb == 0) ? fail(s, 6)
    : let lv = ber_len_val(s, pos + 1) in
      (lv < 0) ? fail(s, 6)
      : let vstart = pos + 1 + hb in
        let pdu_end = vstart + lv in
        (pdu_end != end) ? fail(s, 7)
        : w(w(w(w(s, 1, vstart), 3, pdu_end), 4, -1), 0, 2);

// Mode 3: CHECK_STR_BYTES
fn step_check_str(s:ints) -> ints =
  let pos = r(s, 1) in
  let send = r(s, 6) in
  (pos >= send) ? w(w(s, 1, r(s, 7)), 0, 2)
  : (is_ascii_ok(rb(s, pos)) == 0) ? fail(s, 11)
  : w(s, 1, pos + 1);

// TLV value dispatchers
fn handle_str_tlv(s:ints, tag:int, vstart:int, lv:int, next:int) -> ints =
  (lv < 1 || lv > 65) ? fail(s, 11)
  : w(w(w(w(add_req_bit(w(s, 4, tag), tag), 1, vstart), 6, vstart + lv), 7, next), 0, 3);

fn handle_uint_tlv(s:ints, tag:int, vstart:int, lv:int, next:int) -> ints =
  (lv < 1 || lv > 4) ? fail(s, 11)
  : let val = read_uint_val(s, vstart, lv) in
    (val < 0) ? fail(s, 11)
    : (tag == 129 && val == 0) ? fail(s, 11)   // timeAllowedToLive > 0
    : (tag == 138 && val > 32) ? fail(s, 12)   // numDatSetEntries <= 32 anti-DoS cap
    : let s1 = add_req_bit(w(w(w(s, 4, tag), 1, next), 0, 2), tag) in
      (tag == 133) ? w(s1, 10, val)
      : (tag == 134) ? w(s1, 11, val)
      : s1;

fn handle_bool_tlv(s:ints, tag:int, vstart:int, lv:int, next:int) -> ints =
  (lv != 1) ? fail(s, 11)
  : let bv = rb(s, vstart) in
    (bv != 0 && bv != 1) ? fail(s, 11)
    : (tag == 135 && bv == 1) ? fail(s, 11) // simulation == 1 rejected in strict production mode
    : add_req_bit(w(w(w(s, 4, tag), 1, next), 0, 2), tag);

fn handle_opt_tlv(s:ints, tag:int, vstart:int, lv:int, next:int) -> ints =
  (tag == 132 && lv != 8) ? fail(s, 11) // UTC timestamp must be 8 bytes
  : w(w(w(s, 4, tag), 1, next), 0, 2);

// Mode 2: PARSE_TLV
fn step_parse_tlv(s:ints) -> ints =
  let pos = r(s, 1) in
  let pdu_end = r(s, 3) in
  (pos >= pdu_end) ? w(s, 0, 4)
  : let tag = rb(s, pos) in
    (is_allowed_tag(tag) == 0) ? fail(s, 9)
    : (tag <= r(s, 4)) ? fail(s, 8) // duplicate or out-of-order
    : let hb = ber_len_hdr_bytes(s, pos + 1, pdu_end) in
      (hb == 0) ? fail(s, 10)
      : let lv = ber_len_val(s, pos + 1) in
        (lv < 0) ? fail(s, 10)
        : let vstart = pos + 1 + hb in
          let next = vstart + lv in
          (next > pdu_end) ? fail(s, 10)
          : (tag == 128 || tag == 130 || tag == 131) ? handle_str_tlv(s, tag, vstart, lv, next)
          : (tag == 129 || tag == 133 || tag == 134 || tag == 136 || tag == 138) ? handle_uint_tlv(s, tag, vstart, lv, next)
          : (tag == 135 || tag == 137) ? handle_bool_tlv(s, tag, vstart, lv, next)
          : handle_opt_tlv(s, tag, vstart, lv, next);

// Mode 4: CHECK_REQUIRED_AND_MONO
fn step_check_req_mono(s:ints) -> ints =
  (r(s, 5) != 511) ? fail(s, 13)
  : (r(s, 12) == 0) ? w(s, 0, 7)
  : let st = r(s, 10) in
    let sq = r(s, 11) in
    let pst = r(s, 13) in
    let psq = r(s, 14) in
    (st < pst) ? fail(s, 14)
    : (st == pst && sq <= psq) ? fail(s, 14)
    : (st > pst && sq != 0) ? fail(s, 14)
    : w(s, 0, 7);

// Canonical valid GOOSE frame (43 bytes):
// Header [0..7]: APPID=0x0001, Len=43, Res1=0, Res2=0
// Outer  [8..9]: 0x61, 0x21 (33 bytes)
//  [10..13]: 0x80 0x02 'A' '1'    (gocbRef)
//  [14..17]: 0x81 0x02 0x03 0xE8  (TAL=1000)
//  [18..21]: 0x82 0x02 'D' '1'    (datSet)
//  [22..24]: 0x85 0x01 0x05       (stNum=5)
//  [25..27]: 0x86 0x01 0x03       (sqNum=3)
//  [28..30]: 0x87 0x01 0x00       (simulation=0)
//  [31..33]: 0x88 0x01 0x01       (confRev=1)
//  [34..36]: 0x89 0x01 0x00       (ndsCom=0)
//  [37..39]: 0x8A 0x01 0x02       (numDatSetEntries=2)
// Wait: 10..39 is 30 bytes! So total = 40 bytes, outer len = 30 (0x1E).
fn load_base_goose(s:ints) -> ints =
  let s1 = put8(s, 2000, 0, 1, 0, 40, 0, 0, 0, 0) in
  let s2 = put8(s1, 2008, 97, 30, 128, 2, 65, 49, 129, 2) in
  let s3 = put8(s2, 2016, 3, 232, 130, 2, 68, 49, 133, 1) in
  let s4 = put8(s3, 2024, 5, 134, 1, 3, 135, 1, 0, 136) in
  put8(s4, 2032, 1, 1, 137, 1, 0, 138, 1, 2);

// Base frame with optional goID(0x83, 4B), t(0x84, 10B), allData(0xAB, 4B) => +18 => len=58, outer=48
fn load_opt_goose(s:ints) -> ints =
  let s1 = put8(s, 2000, 0, 1, 0, 58, 0, 0, 0, 0) in
  let s2 = put8(s1, 2008, 97, 48, 128, 2, 65, 49, 129, 2) in
  let s3 = put8(s2, 2016, 3, 232, 130, 2, 68, 49, 131, 2) in
  let s4 = put8(s3, 2024, 71, 49, 132, 8, 1, 2, 3, 4) in
  let s5 = put8(s4, 2032, 5, 6, 7, 8, 133, 1, 5, 134) in
  let s6 = put8(s5, 2040, 1, 3, 135, 1, 0, 136, 1, 1) in
  put8(put4(s6, 2048, 137, 1, 0, 138), 2052, 1, 2, 171, 2, 131, 1, 1, 0);

// 40-byte frame with missing tag (drop 0x88 confRev, 3B) => len=37, outer=27
fn load_missing_confrev(s:ints) -> ints =
  let s1 = put8(s, 2000, 0, 1, 0, 37, 0, 0, 0, 0) in
  let s2 = put8(s1, 2008, 97, 27, 128, 2, 65, 49, 129, 2) in
  let s3 = put8(s2, 2016, 3, 232, 130, 2, 68, 49, 133, 1) in
  let s4 = put8(s3, 2024, 5, 134, 1, 3, 135, 1, 0, 137) in
  put4(s4, 2032, 1, 0, 138, 1) ;

fn load_missing_confrev_full(s:ints) -> ints =
  w(load_missing_confrev(s), 2036, 2);

// Missing 0x8A numDatSetEntries => len=37, outer=27
fn load_missing_num_ds(s:ints) -> ints =
  let s1 = put8(s, 2000, 0, 1, 0, 37, 0, 0, 0, 0) in
  let s2 = put8(s1, 2008, 97, 27, 128, 2, 65, 49, 129, 2) in
  let s3 = put8(s2, 2016, 3, 232, 130, 2, 68, 49, 133, 1) in
  let s4 = put8(s3, 2024, 5, 134, 1, 3, 135, 1, 0, 136) in
  put4(w(s4, 2036, 0), 2032, 1, 1, 137, 1);

// Case 20: duplicate 0x80
fn load_dup_80(s:ints) -> ints =
  let s1 = put8(s, 2000, 0, 1, 0, 44, 0, 0, 0, 0) in
  let s2 = put8(s1, 2008, 97, 34, 128, 2, 65, 49, 128, 2) in
  put8(put8(put8(put4(s2, 2016, 65, 50, 129, 2), 2020, 3, 232, 130, 2, 68, 49, 133, 1), 2028, 5, 134, 1, 3, 135, 1, 0, 136), 2036, 1, 1, 137, 1, 0, 138, 1, 2);

// Case 21: out of order 0x86 before 0x85
fn load_ooo_86_85(s:ints) -> ints =
  w(w(load_base_goose(s), 2022, 134), 2025, 133);

// Case 22: duplicate 0x85
fn load_dup_85(s:ints) -> ints =
  w(w(load_base_goose(s), 2025, 133), 2027, 6);

// Case 29: empty gocbRef (len=0)
fn load_empty_gocb(s:ints) -> ints =
  let s1 = put8(s, 2000, 0, 1, 0, 38, 0, 0, 0, 0) in
  let s2 = put8(s1, 2008, 97, 28, 128, 0, 129, 2, 3, 232) in
  let s3 = put8(s2, 2016, 130, 2, 68, 49, 133, 1, 5, 134) in
  put8(put4(s3, 2024, 1, 3, 135, 1), 2028, 0, 136, 1, 1, 137, 1, 0, 138);

fn load_empty_gocb_full(s:ints) -> ints =
  w(w(load_empty_gocb(s), 2036, 1), 2037, 2);

// Case 15: non-canonical outer BER 0x81 0x1E (30 < 128) => total 41
fn load_noncanon_outer_81(s:ints) -> ints =
  let s1 = put8(s, 2000, 0, 1, 0, 41, 0, 0, 0, 0) in
  let s2 = put8(s1, 2008, 97, 129, 30, 128, 2, 65, 49, 129) in
  let s3 = put8(s2, 2016, 2, 3, 232, 130, 2, 68, 49, 133) in
  let s4 = put8(s3, 2024, 1, 5, 134, 1, 3, 135, 1, 0) in
  put8(w(s4, 2040, 2), 2032, 136, 1, 1, 137, 1, 0, 138, 1);

// Case 16: non-canonical outer BER 0x82 0x00 0x1E (30 < 256) => total 42
fn load_noncanon_outer_82(s:ints) -> ints =
  let s1 = put8(s, 2000, 0, 1, 0, 42, 0, 0, 0, 0) in
  let s2 = put8(s1, 2008, 97, 130, 0, 30, 128, 2, 65, 49) in
  let s3 = put8(s2, 2016, 129, 2, 3, 232, 130, 2, 68, 49) in
  let s4 = put8(s3, 2024, 133, 1, 5, 134, 1, 3, 135, 1) in
  put8(put4(s4, 2032, 0, 136, 1, 1), 2036, 137, 1, 0, 138, 1, 2, 0, 0);

// Case 26: non-canonical inner TLV length 0x81 0x02 on gocbRef => total 41, outer 31
fn load_noncanon_inner_81(s:ints) -> ints =
  let s1 = put8(s, 2000, 0, 1, 0, 41, 0, 0, 0, 0) in
  let s2 = put8(s1, 2008, 97, 31, 128, 129, 2, 65, 49, 129) in
  let s3 = put8(s2, 2016, 2, 3, 232, 130, 2, 68, 49, 133) in
  let s4 = put8(s3, 2024, 1, 5, 134, 1, 3, 135, 1, 0) in
  put8(w(s4, 2040, 2), 2032, 136, 1, 1, 137, 1, 0, 138, 1);

fn load_case_frame(s:ints, id:int) -> ints =
  (id == 0) ? load_base_goose(s)
  : (id == 1) ? w(w(load_base_goose(s), 2000, 63), 2001, 255) // APPID 0x3FFF
  : (id == 2) ? w(w(load_base_goose(s), 2000, 0), 2001, 0)    // APPID 0x0000
  : (id == 3) ? load_opt_goose(s)
  : (id == 4) ? put4(load_opt_goose(s), 2054, 171, 2, 133, 0) // allData alt
  : (id == 5) ? load_base_goose(s)                            // end=7 < 8
  : (id == 6) ? w(w(load_base_goose(s), 2000, 64), 2001, 0)   // APPID 0x4000
  : (id == 7) ? w(w(load_base_goose(s), 2000, 255), 2001, 255)// APPID 0xFFFF
  : (id == 8) ? w(load_base_goose(s), 2003, 41)               // Length 41 != 40
  : (id == 9) ? w(load_base_goose(s), 2003, 39)               // Length 39 != 40
  : (id == 10) ? w(load_base_goose(s), 2003, 7)               // Length 7 < 8
  : (id == 11) ? w(load_base_goose(s), 2005, 1)               // Reserved1 != 0
  : (id == 12) ? w(load_base_goose(s), 2007, 1)               // Reserved2 != 0
  : (id == 13) ? w(load_base_goose(s), 2008, 96)              // outer tag 0x60
  : (id == 14) ? w(load_base_goose(s), 2009, 128)             // outer len 0x80 indef
  : (id == 15) ? load_noncanon_outer_81(s)
  : (id == 16) ? load_noncanon_outer_82(s)
  : (id == 17) ? w(load_base_goose(s), 2009, 131)             // outer len 0x83
  : (id == 18) ? w(load_base_goose(s), 2009, 31)              // outer len > buf
  : (id == 19) ? w(load_base_goose(s), 2009, 29)              // outer len < buf
  : (id == 20) ? load_dup_80(s)
  : (id == 21) ? load_ooo_86_85(s)
  : (id == 22) ? load_dup_85(s)
  : (id == 23) ? w(load_base_goose(s), 2037, 139)             // unknown tag 0x8B
  : (id == 24) ? w(load_base_goose(s), 2037, 127)             // unknown tag 0x7F
  : (id == 25) ? w(load_base_goose(s), 2038, 5)               // inner TLV truncated
  : (id == 26) ? load_noncanon_inner_81(s)
  : (id == 27) ? load_missing_confrev_full(s)
  : (id == 28) ? w(load_base_goose(s), 2012, 0)               // gocbRef NUL byte
  : (id == 29) ? load_empty_gocb_full(s)
  : (id == 30) ? w(w(load_base_goose(s), 2016, 0), 2017, 0)   // TAL = 0
  : (id == 31) ? w(load_base_goose(s), 2030, 1)               // simulation = 1
  : (id == 32) ? w(load_base_goose(s), 2030, 2)               // simulation = 2
  : (id == 33) ? w(load_base_goose(s), 2036, 2)               // ndsCom = 2
  : (id == 34) ? w(load_base_goose(s), 2036, 1)               // ndsCom = 1 (valid bool)
  : (id == 35) ? w(load_base_goose(s), 2039, 32)              // numDatSetEntries = 32
  : (id == 36) ? w(load_base_goose(s), 2039, 33)              // numDatSetEntries = 33
  : (id == 37) ? load_missing_num_ds(s)
  : (id == 38) ? load_base_goose(s)                           // st=5, sq=3 vs prev 5,3
  : (id == 39) ? w(w(load_base_goose(s), 2024, 4), 2027, 9)   // st=4, sq=9 vs prev 5,3
  : (id == 40) ? w(w(load_base_goose(s), 2024, 6), 2027, 1)   // st=6, sq=1 vs prev 5,3
  : w(w(load_base_goose(s), 2024, 6), 2027, 0);               // st=6, sq=0 vs prev 5,3

fn case_len(id:int) -> int =
  (id == 3 || id == 4) ? 58
  : (id == 5) ? 7
  : (id == 15 || id == 26) ? 41
  : (id == 16) ? 42
  : (id == 20) ? 44
  : (id == 27 || id == 37) ? 37
  : (id == 29) ? 38
  : 40;

fn case_exp(id:int) -> int =
  (id <= 4) ? 0
  : (id == 5) ? 1
  : (id == 6 || id == 7) ? 2
  : (id == 8 || id == 9 || id == 10) ? 3
  : (id == 11 || id == 12) ? 4
  : (id == 13) ? 5
  : (id >= 14 && id <= 17) ? 6
  : (id == 18 || id == 19) ? 7
  : (id >= 20 && id <= 22) ? 8
  : (id == 23 || id == 24) ? 9
  : (id == 25 || id == 26) ? 10
  : (id == 27) ? 13
  : (id >= 28 && id <= 33) ? 11
  : (id == 34 || id == 35) ? 0
  : (id == 36) ? 12
  : (id == 37) ? 13
  : (id >= 38 && id <= 40) ? 14
  : 0;

fn init_case_state(s:ints, id:int) -> ints =
  let prev_en = (id >= 38) ? 1 : 0 in
  let s1 = load_case_frame(s, id) in
  let s2 = put8(s1, 0, 0, 0, case_len(id), 0, -1, 0, 0, 0) in
  put8(s2, 8, 0, id, 0, 0, prev_en, 5, 3, 0);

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
  : (m == 0) ? step_check_header(s)
  : (m == 1) ? step_check_outer_ber(s)
  : (m == 2) ? step_parse_tlv(s)
  : (m == 3) ? step_check_str(s)
  : (m == 4) ? step_check_req_mono(s)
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
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1196379973); // "GOSE"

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
