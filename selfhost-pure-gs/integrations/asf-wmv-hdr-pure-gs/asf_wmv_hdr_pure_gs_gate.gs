// GS-CODE-PURE-GS-ASF-WMV-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Microsoft ASF / WMV Header Object (16-byte ASF_Header_Object GUID,
// LE64 size anti-overflow, num_header_objects anti-bomb cap, reserved1/2,
// and flat iterative sub-object GUID/size walk within bounds).
//
// Strict linear `s:ints` (zero recursion, zero nested `iterate`, no linear reuse,
// no signed bit-31 shifts, constant `iterate` bounds, 3-arg ints_get & step fns).
//
// Region layout (8192 ints):
//   0..511     : ASF input byte buffer (1 byte per int)
//   7000..7017 : parser state & parsed metadata
//   7936..7943 : summary <8i (total, pass, fail, last_err, last_ok, magic, last_hsz, last_nob)
//   7944..7986 : per-check flags (43 checks: 1=PASS, 0=FAIL)

fn wb(s:ints, off:int, v:int) -> ints = ints_set(s, off, v & 255);
fn ws(s:ints, off:int, v:int) -> ints = ints_set(s, off, v);
fn rb(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;
fn rs(s:ints, off:int) -> int = ints_get(s, off, 0);

fn clear_buf_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);

fn reset_state(s:ints) -> ints =
  let s1 = iterate(clear_buf_step, 256, s, 0) in
  let s2 = ws(s1, 7000, 0) in
  let s3 = ws(s2, 7001, 0) in
  let s4 = ws(s3, 7002, 0) in
  let s5 = ws(s4, 7003, 0) in
  let s6 = ws(s5, 7004, 0) in
  let s7 = ws(s6, 7005, 0) in
  let s8 = ws(s7, 7006, 0) in
  let s9 = ws(s8, 7007, 0) in
  let s10 = ws(s9, 7008, 1) in
  let s11 = ws(s10, 7009, 0) in
  let s12 = ws(s11, 7010, 0) in
  let s13 = ws(s12, 7011, 0) in
  let s14 = ws(s13, 7012, 0) in
  let s15 = ws(s14, 7013, 0) in
  let s16 = ws(s15, 7014, 0) in
  let s17 = ws(s16, 7015, 0) in
  let s18 = ws(s17, 7016, 0) in
  ws(s18, 7017, 0);

// --- 16-byte ASF GUID writers ---
// ASF_Header_Object: 30 26 B2 75 8E 66 CF 11 A6 D9 00 AA 00 62 CE 6C
fn write_hdr_guid_a(s:ints, off:int) -> ints =
  let s1 = wb(s, off, 48) in
  let s2 = wb(s1, off + 1, 38) in
  let s3 = wb(s2, off + 2, 178) in
  let s4 = wb(s3, off + 3, 117) in
  let s5 = wb(s4, off + 4, 142) in
  let s6 = wb(s5, off + 5, 102) in
  let s7 = wb(s6, off + 6, 207) in
  wb(s7, off + 7, 17);

fn write_hdr_guid_b(s:ints, off:int) -> ints =
  let s1 = wb(s, off + 8, 166) in
  let s2 = wb(s1, off + 9, 217) in
  let s3 = wb(s2, off + 10, 0) in
  let s4 = wb(s3, off + 11, 170) in
  let s5 = wb(s4, off + 12, 0) in
  let s6 = wb(s5, off + 13, 98) in
  let s7 = wb(s6, off + 14, 206) in
  wb(s7, off + 15, 108);

fn write_hdr_guid(s:ints, off:int) -> ints =
  let s1 = write_hdr_guid_a(s, off) in
  write_hdr_guid_b(s1, off);

// ASF_File_Properties_Object: A1 DC AB 8C 47 A9 CF 11 8E E4 00 C0 0C 20 53 65
fn write_file_props_guid_a(s:ints, off:int) -> ints =
  let s1 = wb(s, off, 161) in
  let s2 = wb(s1, off + 1, 220) in
  let s3 = wb(s2, off + 2, 171) in
  let s4 = wb(s3, off + 3, 140) in
  let s5 = wb(s4, off + 4, 71) in
  let s6 = wb(s5, off + 5, 169) in
  let s7 = wb(s6, off + 6, 207) in
  wb(s7, off + 7, 17);

fn write_file_props_guid_b(s:ints, off:int) -> ints =
  let s1 = wb(s, off + 8, 142) in
  let s2 = wb(s1, off + 9, 228) in
  let s3 = wb(s2, off + 10, 0) in
  let s4 = wb(s3, off + 11, 192) in
  let s5 = wb(s4, off + 12, 12) in
  let s6 = wb(s5, off + 13, 32) in
  let s7 = wb(s6, off + 14, 83) in
  wb(s7, off + 15, 101);

fn write_file_props_guid(s:ints, off:int) -> ints =
  let s1 = write_file_props_guid_a(s, off) in
  write_file_props_guid_b(s1, off);

// ASF_Stream_Properties_Object: 91 07 DC B7 B7 A9 CF 11 8E E6 00 C0 0C 20 53 65
fn write_stream_props_guid_a(s:ints, off:int) -> ints =
  let s1 = wb(s, off, 145) in
  let s2 = wb(s1, off + 1, 7) in
  let s3 = wb(s2, off + 2, 220) in
  let s4 = wb(s3, off + 3, 183) in
  let s5 = wb(s4, off + 4, 183) in
  let s6 = wb(s5, off + 5, 169) in
  let s7 = wb(s6, off + 6, 207) in
  wb(s7, off + 7, 17);

fn write_stream_props_guid_b(s:ints, off:int) -> ints =
  let s1 = wb(s, off + 8, 142) in
  let s2 = wb(s1, off + 9, 230) in
  let s3 = wb(s2, off + 10, 0) in
  let s4 = wb(s3, off + 11, 192) in
  let s5 = wb(s4, off + 12, 12) in
  let s6 = wb(s5, off + 13, 32) in
  let s7 = wb(s6, off + 14, 83) in
  wb(s7, off + 15, 101);

fn write_stream_props_guid(s:ints, off:int) -> ints =
  let s1 = write_stream_props_guid_a(s, off) in
  write_stream_props_guid_b(s1, off);

// ASF_Content_Description_Object: 33 26 B2 75 8E 66 CF 11 A6 D9 00 AA 00 62 CE 6C
fn write_content_desc_guid_a(s:ints, off:int) -> ints =
  let s1 = wb(s, off, 51) in
  let s2 = wb(s1, off + 1, 38) in
  let s3 = wb(s2, off + 2, 178) in
  let s4 = wb(s3, off + 3, 117) in
  let s5 = wb(s4, off + 4, 142) in
  let s6 = wb(s5, off + 5, 102) in
  let s7 = wb(s6, off + 6, 207) in
  wb(s7, off + 7, 17);

fn write_content_desc_guid_b(s:ints, off:int) -> ints =
  let s1 = wb(s, off + 8, 166) in
  let s2 = wb(s1, off + 9, 217) in
  let s3 = wb(s2, off + 10, 0) in
  let s4 = wb(s3, off + 11, 170) in
  let s5 = wb(s4, off + 12, 0) in
  let s6 = wb(s5, off + 13, 98) in
  let s7 = wb(s6, off + 14, 206) in
  wb(s7, off + 15, 108);

fn write_content_desc_guid(s:ints, off:int) -> ints =
  let s1 = write_content_desc_guid_a(s, off) in
  write_content_desc_guid_b(s1, off);

// ASF_Header_Extension_Object: B5 03 BF 5F 2E A9 CF 11 8E E3 00 C0 0C 20 53 65
fn write_hdr_ext_guid_a(s:ints, off:int) -> ints =
  let s1 = wb(s, off, 181) in
  let s2 = wb(s1, off + 1, 3) in
  let s3 = wb(s2, off + 2, 191) in
  let s4 = wb(s3, off + 3, 95) in
  let s5 = wb(s4, off + 4, 46) in
  let s6 = wb(s5, off + 5, 169) in
  let s7 = wb(s6, off + 6, 207) in
  wb(s7, off + 7, 17);

fn write_hdr_ext_guid_b(s:ints, off:int) -> ints =
  let s1 = wb(s, off + 8, 142) in
  let s2 = wb(s1, off + 9, 227) in
  let s3 = wb(s2, off + 10, 0) in
  let s4 = wb(s3, off + 11, 192) in
  let s5 = wb(s4, off + 12, 12) in
  let s6 = wb(s5, off + 13, 32) in
  let s7 = wb(s6, off + 14, 83) in
  wb(s7, off + 15, 101);

fn write_hdr_ext_guid(s:ints, off:int) -> ints =
  let s1 = write_hdr_ext_guid_a(s, off) in
  write_hdr_ext_guid_b(s1, off);

fn write_vendor_guid(s:ints, off:int) -> ints =
  let s1 = wb(s, off, 170) in
  let s2 = wb(s1, off + 1, 187) in
  let s3 = wb(s2, off + 2, 204) in
  wb(s3, off + 3, 221);

fn w_le32_small(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  let s2 = wb(s1, off + 1, (v / 256) & 255) in
  let s3 = wb(s2, off + 2, 0) in
  wb(s3, off + 3, 0);

fn w_le64_small(s:ints, off:int, v:int) -> ints =
  let s1 = w_le32_small(s, off, v) in
  w_le32_small(s1, off + 4, 0);

fn write_asf_top_hdr(s:ints, hdr_size:int, num_objs:int) -> ints =
  let s1 = write_hdr_guid(s, 0) in
  let s2 = w_le64_small(s1, 16, hdr_size) in
  let s3 = w_le32_small(s2, 24, num_objs) in
  let s4 = wb(s3, 28, 1) in
  wb(s4, 29, 2);

// --- Check helpers (single-use linear state) ---
fn rec_check(s:ints, idx:int, ok:int) -> ints =
  let flag = (ok == 1) ? 1 : 0 in
  let s1 = ws(s, 7944 + idx, flag) in
  let prev_pass = rs(s1, 7937) in
  let prev_fail = rs(s1, 7938) in
  let s2 = ws(s1, 7937, prev_pass + flag) in
  ws(s2, 7938, prev_fail + (1 - flag));

fn chk_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let v = rs(s, slot) in
  rec_check(s, idx, (v == expected) ? 1 : 0);

// --- GUID matching helpers ---
fn is_hdr_guid_a(s:ints, off:int) -> int =
  ((rb(s, off) == 48) && (rb(s, off + 1) == 38) && (rb(s, off + 2) == 178) && (rb(s, off + 3) == 117) &&
   (rb(s, off + 4) == 142) && (rb(s, off + 5) == 102) && (rb(s, off + 6) == 207) && (rb(s, off + 7) == 17)) ? 1 : 0;

fn is_hdr_guid_b(s:ints, off:int) -> int =
  ((rb(s, off + 8) == 166) && (rb(s, off + 9) == 217) && (rb(s, off + 10) == 0) && (rb(s, off + 11) == 170) &&
   (rb(s, off + 12) == 0) && (rb(s, off + 13) == 98) && (rb(s, off + 14) == 206) && (rb(s, off + 15) == 108)) ? 1 : 0;

fn is_hdr_guid(s:ints, off:int) -> int =
  ((is_hdr_guid_a(s, off) == 1) && (is_hdr_guid_b(s, off) == 1)) ? 1 : 0;

fn is_zero_guid_a(s:ints, off:int) -> int =
  ((rb(s, off) == 0) && (rb(s, off + 1) == 0) && (rb(s, off + 2) == 0) && (rb(s, off + 3) == 0) &&
   (rb(s, off + 4) == 0) && (rb(s, off + 5) == 0) && (rb(s, off + 6) == 0) && (rb(s, off + 7) == 0)) ? 1 : 0;

fn is_zero_guid_b(s:ints, off:int) -> int =
  ((rb(s, off + 8) == 0) && (rb(s, off + 9) == 0) && (rb(s, off + 10) == 0) && (rb(s, off + 11) == 0) &&
   (rb(s, off + 12) == 0) && (rb(s, off + 13) == 0) && (rb(s, off + 14) == 0) && (rb(s, off + 15) == 0)) ? 1 : 0;

fn is_zero_guid(s:ints, off:int) -> int =
  ((is_zero_guid_a(s, off) == 1) && (is_zero_guid_b(s, off) == 1)) ? 1 : 0;

fn is_file_props_guid(s:ints, off:int) -> int =
  ((rb(s, off) == 161) && (rb(s, off + 1) == 220) && (rb(s, off + 2) == 171) && (rb(s, off + 3) == 140) &&
   (rb(s, off + 4) == 71) && (rb(s, off + 5) == 169) && (rb(s, off + 6) == 207) && (rb(s, off + 7) == 17) &&
   (rb(s, off + 8) == 142) && (rb(s, off + 9) == 228) && (rb(s, off + 10) == 0) && (rb(s, off + 11) == 192) &&
   (rb(s, off + 12) == 12) && (rb(s, off + 13) == 32) && (rb(s, off + 14) == 83) && (rb(s, off + 15) == 101)) ? 1 : 0;

fn is_stream_props_guid(s:ints, off:int) -> int =
  ((rb(s, off) == 145) && (rb(s, off + 1) == 7) && (rb(s, off + 2) == 220) && (rb(s, off + 3) == 183) &&
   (rb(s, off + 4) == 183) && (rb(s, off + 5) == 169) && (rb(s, off + 6) == 207) && (rb(s, off + 7) == 17) &&
   (rb(s, off + 8) == 142) && (rb(s, off + 9) == 230) && (rb(s, off + 10) == 0) && (rb(s, off + 11) == 192) &&
   (rb(s, off + 12) == 12) && (rb(s, off + 13) == 32) && (rb(s, off + 14) == 83) && (rb(s, off + 15) == 101)) ? 1 : 0;

fn is_content_desc_guid(s:ints, off:int) -> int =
  ((rb(s, off) == 51) && (rb(s, off + 1) == 38) && (rb(s, off + 2) == 178) && (rb(s, off + 3) == 117) &&
   (rb(s, off + 4) == 142) && (rb(s, off + 5) == 102) && (rb(s, off + 6) == 207) && (rb(s, off + 7) == 17) &&
   (rb(s, off + 8) == 166) && (rb(s, off + 9) == 217) && (rb(s, off + 10) == 0) && (rb(s, off + 11) == 170) &&
   (rb(s, off + 12) == 0) && (rb(s, off + 13) == 98) && (rb(s, off + 14) == 206) && (rb(s, off + 15) == 108)) ? 1 : 0;

fn is_hdr_ext_guid(s:ints, off:int) -> int =
  ((rb(s, off) == 181) && (rb(s, off + 1) == 3) && (rb(s, off + 2) == 191) && (rb(s, off + 3) == 95) &&
   (rb(s, off + 4) == 46) && (rb(s, off + 5) == 169) && (rb(s, off + 6) == 207) && (rb(s, off + 7) == 17) &&
   (rb(s, off + 8) == 142) && (rb(s, off + 9) == 227) && (rb(s, off + 10) == 0) && (rb(s, off + 11) == 192) &&
   (rb(s, off + 12) == 12) && (rb(s, off + 13) == 32) && (rb(s, off + 14) == 83) && (rb(s, off + 15) == 101)) ? 1 : 0;

fn le64_hi_bad(s:ints, off:int) -> int =
  ((rb(s, off + 4) != 0) || (rb(s, off + 5) != 0) || (rb(s, off + 6) != 0) || (rb(s, off + 7) != 0) || (rb(s, off + 3) >= 128)) ? 1 : 0;

fn le32_low_pos(s:ints, off:int) -> int =
  rb(s, off) + (rb(s, off + 1) * 256) + (rb(s, off + 2) * 65536) + (rb(s, off + 3) * 16777216);

// --- Parser ---
fn fail_with(s:ints, code:int) -> ints =
  let s1 = ws(s, 7000, code) in
  let s2 = ws(s1, 7008, 0) in
  ws(s2, 7017, 0);

fn record_known_guid(s:ints, off:int) -> ints =
  let s1 = ws(s, 7011, (rs(s, 7011) == 1 || is_file_props_guid(s, off) == 1) ? 1 : 0) in
  let s2 = ws(s1, 7012, (rs(s1, 7012) == 1 || is_stream_props_guid(s1, off) == 1) ? 1 : 0) in
  let s3 = ws(s2, 7013, (rs(s2, 7013) == 1 || is_content_desc_guid(s2, off) == 1) ? 1 : 0) in
  ws(s3, 7014, (rs(s3, 7014) == 1 || is_hdr_ext_guid(s3, off) == 1) ? 1 : 0);

fn bump_walk_count(s:ints, idx:int) -> ints = ws(s, 7009, idx + 1);

fn walk_accept_obj_cnt(s:ints, pos:int, obj_sz:int, idx:int) -> ints =
  let s1 = record_known_guid(s, pos) in
  let s2 = ws(s1, 7010, obj_sz) in
  let s3 = ws(s2, 7007, pos + obj_sz) in
  bump_walk_count(s3, idx);

fn walk_fail_zero(s:ints) -> ints =
  let s1 = ws(s, 7015, 1) in
  fail_with(s1, 10);

fn walk_check_size(s:ints, pos:int, hdr_size:int, idx:int) -> ints =
  let obj_sz = le32_low_pos(s, pos + 16) in
  (obj_sz < 24) ? fail_with(s, 12) :
  (obj_sz > (hdr_size - pos)) ? fail_with(s, 13) :
  walk_accept_obj_cnt(s, pos, obj_sz, idx);

fn walk_one_obj(s:ints, pos:int, hdr_size:int, idx:int) -> ints =
  ((pos + 24) > hdr_size) ? fail_with(s, 9) :
  (is_zero_guid(s, pos) == 1) ? walk_fail_zero(s) :
  (le64_hi_bad(s, pos + 16) == 1) ? fail_with(s, 11) :
  walk_check_size(s, pos, hdr_size, idx);

fn walk_obj_step(s:ints, i:int, _arg:int) -> ints =
  let walk_ok = rs(s, 7008) in
  let num_objs = rs(s, 7004) in
  let pos = rs(s, 7007) in
  let hdr_size = rs(s, 7002) in
  ((walk_ok == 1) && (i < num_objs)) ? walk_one_obj(s, pos, hdr_size, i) : s;

fn finish_walk(s:ints) -> ints =
  let s1 = ws(s, 7016, 1) in
  ws(s1, 7017, 1);

fn parse_walk_children(s:ints) -> ints =
  let s1 = ws(s, 7007, 30) in
  let s2 = iterate(walk_obj_step, 16, s1, 0) in
  let walk_ok = rs(s2, 7008) in
  let pos = rs(s2, 7007) in
  let hdr_size = rs(s2, 7002) in
  (walk_ok == 0) ? s2 :
  (pos != hdr_size) ? fail_with(s2, 14) :
  finish_walk(s2);

fn parse_reserved(s:ints) -> ints =
  let r1 = rb(s, 28) in
  let r2 = rb(s, 29) in
  let s1 = ws(s, 7005, r1) in
  let s2 = ws(s1, 7006, r2) in
  (r1 != 1) ? fail_with(s2, 7) :
  (r2 != 2) ? fail_with(s2, 8) :
  parse_walk_children(s2);

fn parse_num_objs(s:ints) -> ints =
  let hi_bad = (rb(s, 27) >= 128) ? 1 : 0 in
  let num_objs = le32_low_pos(s, 24) in
  let s1 = ws(s, 7004, num_objs) in
  ((hi_bad == 1) || (num_objs < 1) || (num_objs > 16)) ? fail_with(s1, 6) :
  parse_reserved(s1);

fn parse_hdr_size(s:ints, buf_len:int) -> ints =
  let hdr_size = le32_low_pos(s, 16) in
  let s1 = ws(s, 7002, hdr_size) in
  (hdr_size < 30) ? fail_with(s1, 4) :
  (hdr_size > buf_len) ? fail_with(s1, 5) :
  parse_num_objs(s1);

fn fail_hi_bad(s:ints) -> ints =
  let s1 = ws(s, 7003, 1) in
  fail_with(s1, 3);

fn parse_asf_hdr(s:ints, buf_len:int) -> ints =
  let s1 = ws(s, 7001, buf_len) in
  (buf_len < 30) ? fail_with(s1, 1) :
  (is_hdr_guid(s1, 0) == 0) ? fail_with(s1, 2) :
  (le64_hi_bad(s1, 16) == 1) ? fail_hi_bad(s1) :
  parse_hdr_size(s1, buf_len);

// --- Test Groups ---
fn build_min54(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_asf_top_hdr(s0, 54, 1) in
  let s2 = write_file_props_guid(s1, 30) in
  w_le64_small(s2, 46, 24);

// G1: Valid minimal 1-object ASF header (54B) — checks 0..6
fn run_g1(s:ints) -> ints =
  let s0 = build_min54(s) in
  let s1 = parse_asf_hdr(s0, 54) in
  let c0 = chk_eq(s1, 0, 7017, 1) in
  let c1 = chk_eq(c0, 1, 7000, 0) in
  let c2 = chk_eq(c1, 2, 7002, 54) in
  let c3 = chk_eq(c2, 3, 7004, 1) in
  let c4 = chk_eq(c3, 4, 7009, 1) in
  let c5 = chk_eq(c4, 5, 7011, 1) in
  chk_eq(c5, 6, 7016, 1);

// G2: Valid 2-object ASF header (86B) — checks 7..12
fn run_g2(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_asf_top_hdr(s0, 86, 2) in
  let s2 = write_file_props_guid(s1, 30) in
  let s3 = w_le64_small(s2, 46, 32) in
  let s4 = write_stream_props_guid(s3, 62) in
  let s5 = w_le64_small(s4, 78, 24) in
  let s6 = parse_asf_hdr(s5, 86) in
  let c0 = chk_eq(s6, 7, 7017, 1) in
  let c1 = chk_eq(c0, 8, 7000, 0) in
  let c2 = chk_eq(c1, 9, 7002, 86) in
  let c3 = chk_eq(c2, 10, 7009, 2) in
  let c4 = chk_eq(c3, 11, 7011, 1) in
  chk_eq(c4, 12, 7012, 1);

// G3: Valid 4-object ASF header (134B) — checks 13..18
fn run_g3_build(s:ints) -> ints =
  let s1 = write_asf_top_hdr(s, 134, 4) in
  let s2 = write_file_props_guid(s1, 30) in
  let s3 = w_le64_small(s2, 46, 24) in
  let s4 = write_stream_props_guid(s3, 54) in
  let s5 = w_le64_small(s4, 70, 24) in
  let s6 = write_content_desc_guid(s5, 78) in
  let s7 = w_le64_small(s6, 94, 32) in
  let s8 = write_hdr_ext_guid(s7, 110) in
  w_le64_small(s8, 126, 24);

fn run_g3(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = run_g3_build(s0) in
  let s2 = parse_asf_hdr(s1, 134) in
  let c0 = chk_eq(s2, 13, 7017, 1) in
  let c1 = chk_eq(c0, 14, 7002, 134) in
  let c2 = chk_eq(c1, 15, 7004, 4) in
  let c3 = chk_eq(c2, 16, 7009, 4) in
  let c4 = chk_eq(c3, 17, 7013, 1) in
  chk_eq(c4, 18, 7014, 1);

// G4: Valid ASF header with trailing data after Header Object — checks 19..21
fn run_g4(s:ints) -> ints =
  let s0 = build_min54(s) in
  let s1 = parse_asf_hdr(s0, 64) in
  let c0 = chk_eq(s1, 19, 7017, 1) in
  let c1 = chk_eq(c0, 20, 7002, 54) in
  chk_eq(c1, 21, 7007, 54);

// G5: Valid ASF header with unknown vendor child GUID — checks 22..24
fn run_g5(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_asf_top_hdr(s0, 54, 1) in
  let s2 = write_vendor_guid(s1, 30) in
  let s3 = w_le64_small(s2, 46, 24) in
  let s4 = parse_asf_hdr(s3, 54) in
  let c0 = chk_eq(s4, 22, 7017, 1) in
  let c1 = chk_eq(c0, 23, 7009, 1) in
  chk_eq(c1, 24, 7011, 0);

// Negative tests 25..30
fn run_neg_a(s:ints) -> ints =
  let a0 = build_min54(s) in
  let a1 = parse_asf_hdr(a0, 29) in
  let c25 = chk_eq(a1, 25, 7000, 1) in
  let b0 = reset_state(c25) in
  let b1 = parse_asf_hdr(b0, 0) in
  let c26 = chk_eq(b1, 26, 7000, 1) in
  let d0 = build_min54(c26) in
  let d1 = wb(d0, 0, 49) in
  let d2 = parse_asf_hdr(d1, 54) in
  let c27 = chk_eq(d2, 27, 7000, 2) in
  let e0 = build_min54(c27) in
  let e1 = wb(e0, 15, 109) in
  let e2 = parse_asf_hdr(e1, 54) in
  let c28 = chk_eq(e2, 28, 7000, 2) in
  let f0 = build_min54(c28) in
  let f1 = wb(f0, 20, 1) in
  let f2 = parse_asf_hdr(f1, 54) in
  let c29 = chk_eq(f2, 29, 7000, 3) in
  let g0 = build_min54(c29) in
  let g1 = wb(g0, 19, 128) in
  let g2 = parse_asf_hdr(g1, 54) in
  chk_eq(g2, 30, 7000, 3);

// Negative tests 31..36
fn run_neg_b(s:ints) -> ints =
  let a0 = build_min54(s) in
  let a1 = w_le64_small(a0, 16, 24) in
  let a2 = parse_asf_hdr(a1, 54) in
  let c31 = chk_eq(a2, 31, 7000, 4) in
  let b0 = build_min54(c31) in
  let b1 = w_le64_small(b0, 16, 55) in
  let b2 = parse_asf_hdr(b1, 54) in
  let c32 = chk_eq(b2, 32, 7000, 5) in
  let d0 = build_min54(c32) in
  let d1 = w_le32_small(d0, 24, 0) in
  let d2 = parse_asf_hdr(d1, 54) in
  let c33 = chk_eq(d2, 33, 7000, 6) in
  let e0 = build_min54(c33) in
  let e1 = w_le32_small(e0, 24, 17) in
  let e2 = parse_asf_hdr(e1, 54) in
  let c34 = chk_eq(e2, 34, 7000, 6) in
  let f0 = build_min54(c34) in
  let f1 = wb(f0, 28, 0) in
  let f2 = parse_asf_hdr(f1, 54) in
  let c35 = chk_eq(f2, 35, 7000, 7) in
  let g0 = build_min54(c35) in
  let g1 = wb(g0, 29, 3) in
  let g2 = parse_asf_hdr(g1, 54) in
  chk_eq(g2, 36, 7000, 8);

// Negative tests 37..42
fn run_neg_c(s:ints) -> ints =
  let a0 = build_min54(s) in
  let a1 = w_le64_small(a0, 16, 48) in
  let a2 = parse_asf_hdr(a1, 54) in
  let c37 = chk_eq(a2, 37, 7000, 9) in
  let b0 = reset_state(c37) in
  let b1 = write_asf_top_hdr(b0, 54, 1) in
  let b2 = w_le64_small(b1, 46, 24) in
  let b3 = parse_asf_hdr(b2, 54) in
  let c38 = chk_eq(b3, 38, 7000, 10) in
  let d0 = build_min54(c38) in
  let d1 = wb(d0, 50, 1) in
  let d2 = parse_asf_hdr(d1, 54) in
  let c39 = chk_eq(d2, 39, 7000, 11) in
  let e0 = build_min54(c39) in
  let e1 = w_le64_small(e0, 46, 16) in
  let e2 = parse_asf_hdr(e1, 54) in
  let c40 = chk_eq(e2, 40, 7000, 12) in
  let f0 = build_min54(c40) in
  let f1 = w_le64_small(f0, 46, 32) in
  let f2 = parse_asf_hdr(f1, 54) in
  let c41 = chk_eq(f2, 41, 7000, 13) in
  let g0 = build_min54(c41) in
  let g1 = w_le64_small(g0, 16, 60) in
  let g2 = parse_asf_hdr(g1, 60) in
  chk_eq(g2, 42, 7000, 14);

fn write_summary(s:ints) -> ints =
  let err = rs(s, 7000) in
  let ok = rs(s, 7017) in
  let hsz = rs(s, 7002) in
  let nob = rs(s, 7004) in
  let s1 = ws(s, 7936, 43) in
  let s2 = ws(s1, 7939, err) in
  let s3 = ws(s2, 7940, ok) in
  let s4 = ws(s3, 7941, 1095976497) in
  let s5 = ws(s4, 7942, hsz) in
  ws(s5, 7943, nob);

fn main(s:ints) -> ints =
  let s0 = ws(s, 7937, 0) in
  let s1 = ws(s0, 7938, 0) in
  let s2 = run_g1(s1) in
  let s3 = run_g2(s2) in
  let s4 = run_g3(s3) in
  let s5 = run_g4(s4) in
  let s6 = run_g5(s5) in
  let s7 = run_neg_a(s6) in
  let s8 = run_neg_b(s7) in
  let s9 = run_neg_c(s8) in
  write_summary(s9);
