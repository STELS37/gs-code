// dwarf5_abbrev_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc DWARF v5 CU Header & .debug_abbrev guard.
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Runtime ABI:
//   Input (stdin)  : struct.pack("<Q", 8192) + bytes(32768)
//   s[0..511]      : input byte buffer (1 byte per cell, 0..255)
//   s[1024..1039]  : registers:
//     1024=err, 1025=unit_len, 1026=unit_type, 1027=addr_size, 1028=abbrev_off,
//     1029=cur, 1030=state, 1031=attr_cnt, 1032=abbrev_cnt, 1033=cur_attr_name,
//     1034=u_val, 1035=u_next, 1036=u_err, 1037=end_pos
//   s[1536..2047]  : O(1) direct-mapped seen abbrev_code table (codes 1..511)
//   s[7936..7943]  : Summary (overall_ok, passed, total, last_fail,
//                    cu_ok, uleb_ok, abbrev_ok, magic)
//                    magic = 1146569013 (0x44574135 "DWA5")
//   s[7944..7985]  : Per-check PASS(1)/FAIL(0) flags for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);
fn reset_io(s:ints) -> ints = zero_range(zero_range(s, 0, 200), 1024, 16);

fn chk(s:ints, idx:int, reg:int, expected:int) -> ints =
  w(s, 7943 + idx, r(s, reg) == expected ? 1 : 0);

fn set_err(s:ints, code:int) -> ints = w(s, 1024, code);

// ---------------------------------------------------------------------------
// 1. Safe little-endian readers (zero bit-31 shifts)
// ---------------------------------------------------------------------------
fn le16(s:ints, o:int) -> int = (r(s, o) & 255) + (r(s, o + 1) & 255) * 256;

fn is_reserved_unit_len(s:ints, o:int) -> int =
  let b0 = r(s, o) & 255 in
  let b1 = r(s, o + 1) & 255 in
  let b2 = r(s, o + 2) & 255 in
  let b3 = r(s, o + 3) & 255 in
  (b3 == 255 && b2 == 255 && b1 == 255 && b0 >= 240) ? 1 : 0;

// Safe unsigned LE32 when hi byte < 64, else -1
fn le32_safe(s:ints, o:int) -> int =
  let b3 = r(s, o + 3) & 255 in
  b3 >= 64 ? -1 :
  (r(s, o) & 255) + (r(s, o + 1) & 255) * 256 + (r(s, o + 2) & 255) * 65536 + b3 * 16777216;

fn w32_pos(s:ints, o:int, v:int) -> ints =
  w(w(w(w(s, o, v & 255), o + 1, (v >> 8) & 255), o + 2, (v >> 16) & 255), o + 3, (v >> 24) & 63);

// ---------------------------------------------------------------------------
// 2. Canonical ULEB128 Decoder (unrolled max 4 bytes -> 28-bit unsigned)
//    Stores result in s[1034]=val, s[1035]=next_pos, s[1036]=err (0=OK)
//    err: 10=truncated, 11=overlong, 12=overflow (>4 bytes)
// ---------------------------------------------------------------------------
fn set_uleb(s:ints, val:int, next:int, err:int) -> ints =
  w(w(w(s, 1034, val), 1035, next), 1036, err);

fn decode_uleb(s:ints, pos:int, end:int) -> ints =
  pos >= end ? set_uleb(s, 0, pos, 10) :
  let b0 = r(s, pos) & 255 in
  b0 < 128 ? set_uleb(s, b0, pos + 1, 0) :
  pos + 1 >= end ? set_uleb(s, 0, pos, 10) :
  let b1 = r(s, pos + 1) & 255 in
  b1 < 128 ? (b1 == 0 ? set_uleb(s, 0, pos, 11) : set_uleb(s, (b0 & 127) + b1 * 128, pos + 2, 0)) :
  pos + 2 >= end ? set_uleb(s, 0, pos, 10) :
  let b2 = r(s, pos + 2) & 255 in
  b2 < 128 ? (b2 == 0 ? set_uleb(s, 0, pos, 11) : set_uleb(s, (b0 & 127) + (b1 & 127) * 128 + b2 * 16384, pos + 3, 0)) :
  pos + 3 >= end ? set_uleb(s, 0, pos, 10) :
  let b3 = r(s, pos + 3) & 255 in
  b3 < 128 ? (b3 == 0 ? set_uleb(s, 0, pos, 11) : set_uleb(s, (b0 & 127) + (b1 & 127) * 128 + (b2 & 127) * 16384 + b3 * 2097152, pos + 4, 0)) :
  set_uleb(s, 0, pos, 12);

// ---------------------------------------------------------------------------
// 3. DWARF v5 Compilation Unit Header Validator (32-bit mode)
// ---------------------------------------------------------------------------
fn is_valid_utype(ut:int) -> int = (ut >= 1 && ut <= 6) ? 1 : 0;

fn validate_cu_body(sr:ints, buf_len:int, ulen:int) -> ints =
  let ver = le16(sr, 4) in
  ver != 5 ? set_err(sr, 4) :
  let ut = r(sr, 6) & 255 in
  is_valid_utype(ut) == 0 ? set_err(sr, 5) :
  let asz = r(sr, 7) & 255 in
  (asz != 4 && asz != 8) ? set_err(sr, 6) :
  let aoff = le32_safe(sr, 8) in
  (aoff < 0 || aoff > buf_len) ? set_err(sr, 7) :
  w(w(w(w(sr, 1025, ulen), 1026, ut), 1027, asz), 1028, aoff);

fn validate_cu_hdr(s:ints, buf_len:int, max_abbrev_len:int) -> ints =
  let sr = zero_range(s, 1024, 16) in
  buf_len < 12 ? set_err(sr, 1) :
  is_reserved_unit_len(sr, 0) == 1 ? set_err(sr, 2) :
  let ulen = le32_safe(sr, 0) in
  (ulen < 8 || 4 + ulen != buf_len) ? set_err(sr, 3) :
  let aoff = le32_safe(sr, 8) in
  (aoff < 0 || aoff > max_abbrev_len) ? set_err(sr, 7) :
  validate_cu_body(sr, buf_len, ulen);

// ---------------------------------------------------------------------------
// 4. .debug_abbrev Single Flat FSM (zero nested iterate)
//    States: 0=code, 1=tag, 2=has_children, 3=attr_name, 4=attr_form, 5=done
// ---------------------------------------------------------------------------
fn abbrev_handle_code(s:ints, val:int, next:int, end:int) -> ints =
  val == 0 ?
    (next == end ? w(w(s, 1029, next), 1030, 5) : set_err(s, 19)) :
  val > 511 ? set_err(s, 13) :
  r(s, 1536 + val) != 0 ? set_err(s, 16) :
  w(w(w(w(w(s, 1536 + val, 1), 1029, next), 1030, 1), 1031, 0), 1032, r(s, 1032) + 1);

fn abbrev_handle_tag(s:ints, val:int, next:int) -> ints =
  (val == 0 || val > 65535) ? set_err(s, 14) :
  w(w(s, 1029, next), 1030, 2);

fn abbrev_handle_hc(s:ints, cur:int, end:int) -> ints =
  cur >= end ? set_err(s, 10) :
  let hc = r(s, cur) & 255 in
  (hc != 0 && hc != 1) ? set_err(s, 15) :
  w(w(s, 1029, cur + 1), 1030, 3);

fn abbrev_handle_form(s:ints, val:int, next:int) -> ints =
  let an = r(s, 1033) in
  an == 0 ?
    (val != 0 ? set_err(s, 18) : w(w(s, 1029, next), 1030, 0)) :
  val == 0 ? set_err(s, 18) :
  let ac = r(s, 1031) + 1 in
  ac > 32 ? set_err(s, 17) :
  w(w(w(s, 1029, next), 1030, 3), 1031, ac);

fn abbrev_step(s:ints, i:int, dummy:int) -> ints =
  r(s, 1024) != 0 ? s :
  let st = r(s, 1030) in
  st == 5 ? s :
  let cur = r(s, 1029) in
  let end = r(s, 1037) in
  st == 2 ? abbrev_handle_hc(s, cur, end) :
  let s1 = decode_uleb(s, cur, end) in
  r(s1, 1036) != 0 ? set_err(s1, r(s1, 1036)) :
  let val = r(s1, 1034) in
  let nxt = r(s1, 1035) in
  st == 0 ? abbrev_handle_code(s1, val, nxt, end) :
  st == 1 ? abbrev_handle_tag(s1, val, nxt) :
  st == 3 ? w(w(w(s1, 1033, val), 1029, nxt), 1030, 4) :
  abbrev_handle_form(s1, val, nxt);

fn validate_abbrev(s:ints, len:int) -> ints =
  let s0 = zero_range(zero_range(s, 1024, 16), 1536, 512) in
  len < 1 ? set_err(s0, 10) :
  let s1 = iterate(abbrev_step, 160, w(s0, 1037, len), 0) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1030) != 5 ? set_err(s1, 18) : s1;

// ---------------------------------------------------------------------------
// 5. Compact Builders
// ---------------------------------------------------------------------------
fn mk_cu(s:ints, ulen:int, ver:int, ut:int, asz:int, aoff:int) -> ints =
  w32_pos(w(w(w(w(w32_pos(reset_io(s), 0, ulen), 4, ver & 255), 5, (ver >> 8) & 255), 6, ut), 7, asz), 8, aoff);

// Minimal valid abbrev: code=1, tag=0x11(17), hc=1, name=3, form=8, 0,0, 0 (8B)
fn mk_ab_valid(s:ints) -> ints =
  w(w(w(w(w(w(w(w(reset_io(s), 0, 1), 1, 17), 2, 1), 3, 3), 4, 8), 5, 0), 6, 0), 7, 0);

fn fill_33_attrs_step(s:ints, i:int, base:int) -> ints =
  w(w(s, base + i * 2, 3), base + i * 2 + 1, 8);

// ---------------------------------------------------------------------------
// 6. Test Suites (42 checks -> s[7944..7985])
// ---------------------------------------------------------------------------
// Group A: DWARF v5 CU Header framing (1..12)
fn run_c1_c12(s:ints) -> ints =
  let c1 = chk(validate_cu_hdr(mk_cu(s, 8, 5, 1, 8, 0), 12, 64), 1, 1024, 0) in
  let c2 = chk(validate_cu_hdr(mk_cu(c1, 8, 5, 2, 4, 4), 12, 64), 2, 1024, 0) in
  let c3 = chk(validate_cu_hdr(mk_cu(c2, 8, 5, 3, 8, 0), 12, 64), 3, 1024, 0) in
  let c4 = chk(validate_cu_hdr(mk_cu(c3, 8, 5, 4, 8, 0), 12, 64), 4, 1024, 0) in
  let c5 = chk(validate_cu_hdr(mk_cu(c4, 8, 5, 5, 8, 0), 12, 64), 5, 1024, 0) in
  let c6 = chk(validate_cu_hdr(mk_cu(c5, 8, 5, 6, 8, 0), 12, 64), 6, 1024, 0) in
  let c7 = chk(validate_cu_hdr(reset_io(c6), 11, 64), 7, 1024, 1) in
  // DWARF64 marker 0xFFFFFFFF rejected
  let s8 = w(w(w(w(mk_cu(c7, 8, 5, 1, 8, 0), 0, 255), 1, 255), 2, 255), 3, 255) in
  let c8 = chk(validate_cu_hdr(s8, 12, 64), 8, 1024, 2) in
  // Reserved 0xFFFFFFF0 rejected
  let s9 = w(w(w(w(mk_cu(c8, 8, 5, 1, 8, 0), 0, 240), 1, 255), 2, 255), 3, 255) in
  let c9 = chk(validate_cu_hdr(s9, 12, 64), 9, 1024, 2) in
  let c10 = chk(validate_cu_hdr(mk_cu(c9, 10, 5, 1, 8, 0), 12, 64), 10, 1024, 3) in
  let c11 = chk(validate_cu_hdr(mk_cu(c10, 8, 4, 1, 8, 0), 12, 64), 11, 1024, 4) in
  chk(validate_cu_hdr(mk_cu(c11, 8, 5, 7, 8, 0), 12, 64), 12, 1024, 5);

// Group B: CU address_size, abbrev_off & Canonical ULEB128 (13..24)
fn run_c13_c24(s:ints) -> ints =
  let c13 = chk(validate_cu_hdr(mk_cu(s, 8, 5, 1, 2, 0), 12, 64), 13, 1024, 6) in
  let c14 = chk(validate_cu_hdr(mk_cu(c13, 8, 5, 1, 8, 65), 12, 64), 14, 1024, 7) in
  // ULEB128: 0 -> 0 (1B)
  let c15 = chk(decode_uleb(w(reset_io(c14), 0, 0), 0, 1), 15, 1036, 0) in
  let c16 = chk(c15, 16, 1034, 0) in
  // ULEB128: 127 -> 127 (1B)
  let c17 = chk(decode_uleb(w(reset_io(c16), 0, 127), 0, 1), 17, 1034, 127) in
  // ULEB128: 0xE5 0x8E 0x26 = 624485 (official DWARF example)
  let c18 = chk(decode_uleb(w(w(w(reset_io(c17), 0, 229), 1, 142), 2, 38), 0, 3), 18, 1034, 624485) in
  let c19 = chk(c18, 19, 1035, 3) in
  // ULEB128 overlong: 0x81 0x00
  let c20 = chk(decode_uleb(w(w(reset_io(c19), 0, 129), 1, 0), 0, 2), 20, 1036, 11) in
  // ULEB128 truncated: 0x81
  let c21 = chk(decode_uleb(w(reset_io(c20), 0, 129), 0, 1), 21, 1036, 10) in
  // ULEB128 overflow (>4 bytes): 0x81 0x81 0x81 0x81 0x01
  let s22 = w(w(w(w(w(reset_io(c21), 0, 129), 1, 129), 2, 129), 3, 129), 4, 1) in
  let c22 = chk(decode_uleb(s22, 0, 5), 22, 1036, 12) in
  // ULEB128 empty buffer
  let c23 = chk(decode_uleb(reset_io(c22), 0, 0), 23, 1036, 10) in
  // ULEB128 2-byte valid: 0x80 0x01 = 128
  chk(decode_uleb(w(w(reset_io(c23), 0, 128), 1, 1), 0, 2), 24, 1034, 128);

// Group C: .debug_abbrev valid & structural guards (25..34)
fn run_c25_c34(s:ints) -> ints =
  let c25 = chk(validate_abbrev(mk_ab_valid(s), 8), 25, 1024, 0) in
  let c26 = chk(c25, 26, 1032, 1) in
  // Empty table (just terminator 0)
  let c27 = chk(validate_abbrev(w(reset_io(c26), 0, 0), 1), 27, 1024, 0) in
  // Empty buffer (0B)
  let c28 = chk(validate_abbrev(reset_io(c27), 0), 28, 1024, 10) in
  // Two valid abbrev entries (codes 1 & 2) + terminator 0
  let s29 = w(w(w(w(w(w(w(mk_ab_valid(c28), 7, 2), 8, 36), 9, 0), 10, 62), 11, 11), 12, 0), 13, 0) in
  let c29 = chk(validate_abbrev(w(s29, 14, 0), 15), 29, 1024, 0) in
  let c30 = chk(c29, 30, 1032, 2) in
  // Invalid tag=0
  let c31 = chk(validate_abbrev(w(mk_ab_valid(c30), 1, 0), 8), 31, 1024, 14) in
  // Invalid has_children=2
  let c32 = chk(validate_abbrev(w(mk_ab_valid(c31), 2, 2), 8), 32, 1024, 15) in
  // Overlong ULEB code rejected
  let c33 = chk(validate_abbrev(w(w(mk_ab_valid(c32), 0, 129), 1, 0), 8), 33, 1024, 11) in
  // Missing terminating 0 byte
  chk(validate_abbrev(mk_ab_valid(c33), 7), 34, 1024, 10);

// Group D: Duplicate codes, attribute cap <= 32, (0,0) pair, trailing garbage (35..42)
fn run_c35_c42(s:ints) -> ints =
  // 35: Duplicate abbrev code=1 rejected
  let s35 = w(w(w(w(w(w(w(mk_ab_valid(s), 7, 1), 8, 17), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0) in
  let c35 = chk(validate_abbrev(s35, 13), 35, 1024, 16) in
  // 36: Non-zero form with zero name rejected (bad (0, form) pair)
  let c36 = chk(validate_abbrev(w(mk_ab_valid(c35), 6, 8), 8), 36, 1024, 18) in
  // 37: Zero form with non-zero name rejected (bad (name, 0) pair)
  let c37 = chk(validate_abbrev(w(mk_ab_valid(c36), 4, 0), 8), 37, 1024, 18) in
  // 38: Trailing garbage after terminator 0
  let c38 = chk(validate_abbrev(w(mk_ab_valid(c37), 8, 99), 9), 38, 1024, 19) in
  // 39: Attribute count cap exceeded (33 attrs)
  let s39 = iterate(fill_33_attrs_step, 33, w(w(w(reset_io(c38), 0, 1), 1, 17), 2, 0), 3) in
  let c39 = chk(validate_abbrev(w(w(w(s39, 69, 0), 70, 0), 71, 0), 72), 39, 1024, 17) in
  // 40: Exactly 32 attributes accepted
  let s40 = iterate(fill_33_attrs_step, 32, w(w(w(reset_io(c39), 0, 1), 1, 17), 2, 0), 3) in
  let c40 = chk(validate_abbrev(w(w(w(s40, 67, 0), 68, 0), 69, 0), 70), 40, 1024, 0) in
  // 41: Abbrev code > 511 rejected (anti-DoS cap)
  let c41 = chk(validate_abbrev(w(w(w(reset_io(c40), 0, 128), 1, 4), 2, 17), 3), 41, 1024, 13) in
  // 42: Tag > 0xFFFF rejected (0x10000 = 0x80 0x80 0x04)
  let s42 = w(w(w(w(w(w(w(w(reset_io(c41), 0, 1), 1, 128), 2, 128), 3, 4), 4, 0), 5, 0), 6, 0), 7, 0) in
  chk(validate_abbrev(s42, 8), 42, 1024, 14);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1146569013);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c35_c42(run_c25_c34(run_c13_c24(run_c1_c12(zero_range(s, 7936, 50))))), 0));
