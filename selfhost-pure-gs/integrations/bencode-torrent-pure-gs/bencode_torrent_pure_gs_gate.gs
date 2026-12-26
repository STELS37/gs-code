// Standalone Pure-GS Zero-Libc BitTorrent Bencode (BEP-3) Parser & Security Guard
// Subsystem: selfhost-pure-gs/integrations/bencode-torrent-pure-gs/bencode_torrent_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed, does not touch std/.
// Strict single-use linear s:ints discipline via __l_* CPS helpers and pure iterate(...) loops.
// Avoids signed i32 shifts involving bit 31.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_byte_step(s:ints, i:int, p:int) -> ints = w(s, p + i, r(s, i));
fn load_bytes_2(s:ints, a:int, b:int) -> ints = w(w(s, 0, a), 1, b);
fn load_bytes_3(s:ints, a:int, b:int, c:int) -> ints = w(w(w(s, 0, a), 1, b), 2, c);
fn load_bytes_4(s:ints, a:int, b:int, c:int, d:int) -> ints = w(w(w(w(s, 0, a), 1, b), 2, c), 3, d);

// ---------------------------------------------------------------------------
// Arena layout (8192 i32 words):
//   0..511      input bytes (one byte per i32 slot)
//   7000..7019  parser state:
//     7000 = err (0=OK)
//     7001 = pos
//     7002 = end
//     7003 = depth (0..max_depth)
//     7004 = elems
//     7005 = max_elems
//     7006 = max_depth
//     7007 = sp (stack depth)
//     7008 = done (1=stop)
//     7009 = str_off
//     7010 = str_len
//     7011 = tmp_val
//     7012 = tmp_neg
//     7013 = tmp_cnt (digits seen)
//     7014 = tmp_lead_zero
//     7015 = tmp_done
//     7016 = int_val
//     7017 = cmp_res (-1/0/1)
//     7018 = cmp_done
//     7019 = cmp_len
//   7100..7109  stack kind (1=list, 2=dict)
//   7120..7129  stack expect_key (1=dict expecting key, 0=value/list)
//   7140..7149  stack has_prev_key (0/1)
//   7160..7169  stack prev_key_off
//   7180..7189  stack prev_key_len
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = int_str_ok (1)
//     7941 = struct_dict_ok (1)
//     7942 = e2e_ok (1)
//     7943 = magic 0x42454E43 ("BENC" = 1111838275)
//     7944..7985 = checks 1..42
//
// Error codes:
//   1 = unexpected EOF / empty input
//   2 = invalid token / unexpected byte
//   3 = invalid integer syntax (ie, i-e, i-0e, i01e, i-01e, non-digit, unterminated)
//   4 = integer overflow (> 999999999)
//   5 = invalid byte string length (leading zero, missing ':', overflow)
//   6 = truncated byte string payload
//   7 = nesting depth cap exceeded (> max_depth)
//   8 = element budget cap exceeded (> max_elems)
//   9 = dict key must be a byte string
//  10 = dict key duplicate or not strictly ascending lexicographical order
//  11 = dict missing value before 'e'
//  12 = unclosed container / unexpected 'e'
//  13 = trailing garbage after top-level value
// ---------------------------------------------------------------------------

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn chk_err(s:ints, id:int, expected:int) -> ints =
  rec(s, id, r(s, 7000) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// Lexicographical byte string compare: buf[off1..off1+len1] vs buf[off2..off2+len2]
// Sets 7017 = -1 if s1 < s2, 0 if s1 == s2, 1 if s1 > s2
// ---------------------------------------------------------------------------
fn cmp_step(s:ints, i:int, packed:int) -> ints =
  (r(s, 7018) != 0) ? s :
  let off1 = packed & 1023 in
  let off2 = (packed >> 10) & 1023 in
  let b1 = r(s, off1 + i) & 255 in
  let b2 = r(s, off2 + i) & 255 in
  (b1 < b2) ? w(w(s, 7017, -1), 7018, 1) :
  ((b1 > b2) ? w(w(s, 7017, 1), 7018, 1) : s);

fn __l_cmp_fin(s:ints, len1:int, len2:int) -> ints =
  (r(s, 7018) != 0) ? s :
  ((len1 < len2) ? w(s, 7017, -1) :
  ((len1 > len2) ? w(s, 7017, 1) : w(s, 7017, 0)));

fn cmp_bytes(s:ints, off1:int, len1:int, off2:int, len2:int) -> ints =
  let minl = (len1 < len2) ? len1 : len2 in
  let s0 = w(w(w(s, 7017, 0), 7018, 0), 7019, minl) in
  let packed = (off1 & 1023) | ((off2 & 1023) << 10) in
  __l_cmp_fin(iterate(cmp_step, minl, s0, packed), len1, len2);

// ---------------------------------------------------------------------------
// Integer parser: current byte is 'i' (105)
// Grammar: 'i' ['-'] ('0' | [1-9][0-9]*) 'e'
// Rejects i-0e, i01e, i-01e, ie, i-e, non-digit, overflow (>999999999), EOF
// ---------------------------------------------------------------------------
fn int_digit_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 7015) != 0 || r(s, 7000) != 0) ? s :
  let pos = r(s, 7001) in
  let end = r(s, 7002) in
  (pos >= end) ? w(w(s, 7000, 3), 7015, 1) :
  let c = r(s, pos) & 255 in
  (c == 101) ? w(w(s, 7001, pos + 1), 7015, 1) : // 'e'
  ((c < 48 || c > 57) ? w(w(s, 7000, 3), 7015, 1) :
  let d = c - 48 in
  let cnt = r(s, 7013) in
  let lead0 = r(s, 7014) in
  let val = r(s, 7011) in
  // leading zero check: if cnt==1 and lead0==1, another digit is forbidden
  ((cnt == 1 && lead0 == 1) ? w(w(s, 7000, 3), 7015, 1) :
  // overflow check: val > 99999999 || (val == 99999999 && d > 9)
  ((val > 99999999) ? w(w(s, 7000, 4), 7015, 1) :
  w(w(w(w(s, 7001, pos + 1), 7011, val * 10 + d), 7013, cnt + 1),
    7014, (cnt == 0 && d == 0) ? 1 : lead0))));

fn __l_int_fin(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  let done = r(s, 7015) in
  let cnt = r(s, 7013) in
  let neg = r(s, 7012) in
  let val = r(s, 7011) in
  (done == 0 || cnt == 0) ? w(s, 7000, 3) :
  ((neg == 1 && val == 0) ? w(s, 7000, 3) : // reject i-0e
  w(s, 7016, (neg == 1) ? (0 - val) : val));

fn __l_int_after_sign(s:ints) -> ints =
  let pos = r(s, 7001) in
  let end = r(s, 7002) in
  (pos >= end) ? w(s, 7000, 3) :
  let c = r(s, pos) & 255 in
  let is_neg = (c == 45) ? 1 : 0 in // '-'
  let s1 = w(w(w(w(w(w(s, 7001, pos + is_neg), 7011, 0), 7012, is_neg), 7013, 0), 7014, 0), 7015, 0) in
  __l_int_fin(iterate(int_digit_step, 16, s1, 0));

fn parse_int(s:ints) -> ints =
  let pos = r(s, 7001) in
  __l_int_after_sign(w(s, 7001, pos + 1));

// ---------------------------------------------------------------------------
// Byte string parser: current byte is '0'..'9'
// Grammar: ('0' | [1-9][0-9]*) ':' <len bytes>
// Rejects leading zeros (01:a, 00:), missing ':', overflow (>512), truncation
// Sets 7009 = str_off, 7010 = str_len
// ---------------------------------------------------------------------------
fn str_len_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 7015) != 0 || r(s, 7000) != 0) ? s :
  let pos = r(s, 7001) in
  let end = r(s, 7002) in
  (pos >= end) ? w(w(s, 7000, 5), 7015, 1) :
  let c = r(s, pos) & 255 in
  (c == 58) ? w(w(s, 7001, pos + 1), 7015, 1) : // ':'
  ((c < 48 || c > 57) ? w(w(s, 7000, 5), 7015, 1) :
  let d = c - 48 in
  let cnt = r(s, 7013) in
  let lead0 = r(s, 7014) in
  let val = r(s, 7011) in
  ((cnt == 1 && lead0 == 1) ? w(w(s, 7000, 5), 7015, 1) :
  ((val > 51) ? w(w(s, 7000, 5), 7015, 1) :
  w(w(w(w(s, 7001, pos + 1), 7011, val * 10 + d), 7013, cnt + 1),
    7014, (cnt == 0 && d == 0) ? 1 : lead0))));

fn __l_str_fin(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  let done = r(s, 7015) in
  let cnt = r(s, 7013) in
  let slen = r(s, 7011) in
  let pos = r(s, 7001) in
  let end = r(s, 7002) in
  (done == 0 || cnt == 0 || slen > 512) ? w(s, 7000, 5) :
  ((pos + slen > end) ? w(s, 7000, 6) :
  w(w(w(s, 7009, pos), 7010, slen), 7001, pos + slen));

fn parse_str(s:ints) -> ints =
  let s0 = w(w(w(w(s, 7011, 0), 7013, 0), 7014, 0), 7015, 0) in
  __l_str_fin(iterate(str_len_step, 10, s0, 0));

// ---------------------------------------------------------------------------
// Iterative BEP-3 container validator (list/dict, depth<=8, elems<=max_elems)
// ---------------------------------------------------------------------------
fn __l_bump_elem(s:ints) -> ints =
  let e = r(s, 7004) + 1 in
  (e > r(s, 7005)) ? w(s, 7000, 8) : w(s, 7004, e);

fn __l_after_key_cmp(s:ints, sp:int, k_off:int, k_len:int) -> ints =
  (r(s, 7017) >= 0) ? w(s, 7000, 10) : // prev >= cur => duplicate or unsorted
  w(w(w(w(s, 7120 + sp, 0), 7140 + sp, 1), 7160 + sp, k_off), 7180 + sp, k_len);

fn __l_check_dict_key(s:ints, sp:int) -> ints =
  let k_off = r(s, 7009) in
  let k_len = r(s, 7010) in
  let has_prev = r(s, 7140 + sp) in
  (has_prev == 0) ?
    w(w(w(w(s, 7120 + sp, 0), 7140 + sp, 1), 7160 + sp, k_off), 7180 + sp, k_len) :
    let p_off = r(s, 7160 + sp) in
    let p_len = r(s, 7180 + sp) in
    __l_after_key_cmp(cmp_bytes(s, p_off, p_len, k_off, k_len), sp, k_off, k_len);

fn __l_after_scalar_val(s:ints, sp:int, is_str:int) -> ints =
  (r(s, 7000) != 0) ? s :
  (sp == 0) ? w(s, 7008, 1) :
  let top = sp - 1 in
  let kind = r(s, 7100 + top) in
  let exp_k = r(s, 7120 + top) in
  (kind == 2 && exp_k == 1) ?
    ((is_str == 0) ? w(s, 7000, 9) : __l_check_dict_key(s, top)) :
  ((kind == 2 && exp_k == 0) ? w(s, 7120 + top, 1) : s);

fn __l_open_after_bump(s:ints, kind:int, sp:int, d:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let pos = r(s, 7001) in
  let mark_p = (sp > 0 && r(s, 7100 + (sp - 1)) == 2 && r(s, 7120 + (sp - 1)) == 0) ? 1 : 0 in
  let s2 = (mark_p != 0) ? w(s, 7120 + (sp - 1), 1) : s in
  w(w(w(w(w(w(s2, 7001, pos + 1), 7003, d), 7007, sp + 1),
    7100 + sp, kind), 7120 + sp, (kind == 2) ? 1 : 0), 7140 + sp, 0);

fn __l_open_container(s:ints, kind:int) -> ints =
  let sp = r(s, 7007) in
  let max_d = r(s, 7006) in
  // Check if dict is currently expecting a key (containers are forbidden as keys)
  let bad_key = (sp > 0 && r(s, 7100 + (sp - 1)) == 2 && r(s, 7120 + (sp - 1)) == 1) ? 1 : 0 in
  (bad_key != 0) ? w(s, 7000, 9) :
  let d = r(s, 7003) + 1 in
  (d > max_d) ? w(s, 7000, 7) :
  __l_open_after_bump(__l_bump_elem(s), kind, sp, d);

fn __l_close_container(s:ints) -> ints =
  let sp = r(s, 7007) in
  (sp <= 0) ? w(s, 7000, 2) :
  let top = sp - 1 in
  let kind = r(s, 7100 + top) in
  let exp_k = r(s, 7120 + top) in
  // Dict waiting for a value (exp_k == 0) cannot close
  (kind == 2 && exp_k == 0) ? w(s, 7000, 11) :
  let pos = r(s, 7001) in
  let d = r(s, 7003) - 1 in
  let s1 = w(w(w(s, 7001, pos + 1), 7003, d), 7007, top) in
  (top == 0) ? w(s1, 7008, 1) : s1;

fn __l_int_after_bump(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  __l_after_scalar_val(parse_int(s), r(s, 7007), 0);

fn __l_str_after_bump(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  __l_after_scalar_val(parse_str(s), r(s, 7007), 1);

fn __l_parse_step_int(s:ints) -> ints =
  __l_int_after_bump(__l_bump_elem(s));

fn __l_parse_step_str(s:ints) -> ints =
  __l_str_after_bump(__l_bump_elem(s));

fn parse_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 7000) != 0 || r(s, 7008) != 0) ? s :
  let pos = r(s, 7001) in
  let end = r(s, 7002) in
  let sp = r(s, 7007) in
  (pos >= end) ? w(s, 7000, (sp > 0) ? 12 : 1) :
  let c = r(s, pos) & 255 in
  (c == 105) ? __l_parse_step_int(s) :                // 'i'
  ((c >= 48 && c <= 57) ? __l_parse_step_str(s) :     // '0'..'9'
  ((c == 108) ? __l_open_container(s, 1) :            // 'l'
  ((c == 100) ? __l_open_container(s, 2) :            // 'd'
  ((c == 101) ? __l_close_container(s) :              // 'e'
  w(s, 7000, 2)))));

fn __l_parse_fin(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  ((r(s, 7007) != 0 || r(s, 7008) == 0) ? w(s, 7000, 12) :
  ((r(s, 7001) != r(s, 7002)) ? w(s, 7000, 13) : s));

fn parse_bencode(s:ints, len:int, max_depth:int, max_elems:int) -> ints =
  let s0 = w(w(w(w(w(w(w(w(w(s,
    7000, 0), 7001, 0), 7002, len), 7003, 0), 7004, 0),
    7005, max_elems), 7006, max_depth), 7007, 0), 7008, 0) in
  __l_parse_fin(iterate(parse_step, 160, s0, 0));

// ---------------------------------------------------------------------------
// Compact ASCII helpers for test fixtures
// ---------------------------------------------------------------------------
fn wb(s:ints, i:int, v:int) -> ints = w(s, i, v);
fn str_i0e(s:ints) -> ints = load_bytes_3(s, 105, 48, 101);                       // i0e
fn str_i42e(s:ints) -> ints = load_bytes_4(s, 105, 52, 50, 101);                  // i42e
fn str_in42e(s:ints) -> ints = wb(load_bytes_4(s, 105, 45, 52, 50), 4, 101);      // i-42e
fn str_ie(s:ints) -> ints = load_bytes_2(s, 105, 101);                            // ie
fn str_ine(s:ints) -> ints = load_bytes_3(s, 105, 45, 101);                       // i-e
fn str_in0e(s:ints) -> ints = load_bytes_4(s, 105, 45, 48, 101);                  // i-0e
fn str_i01e(s:ints) -> ints = load_bytes_4(s, 105, 48, 49, 101);                  // i01e
fn str_in01e(s:ints) -> ints = wb(load_bytes_4(s, 105, 45, 48, 49), 4, 101);      // i-01e
fn str_i12ae(s:ints) -> ints = wb(load_bytes_4(s, 105, 49, 50, 97), 4, 101);      // i12ae
fn str_i42(s:ints) -> ints = load_bytes_3(s, 105, 52, 50);                        // i42

fn write_nines_step(s:ints, i:int, off:int) -> ints = w(s, off + i, 57);          // '9'
fn write_l_step(s:ints, i:int, off:int) -> ints = w(s, off + i, 108);             // 'l'
fn write_e_step(s:ints, i:int, off:int) -> ints = w(s, off + i, 101);             // 'e'

fn str_i999m(s:ints) -> ints =
  w(w(iterate(write_nines_step, 9, s, 1), 0, 105), 10, 101);                      // i999999999e

fn str_i1000m(s:ints) -> ints =
  w(w(w(w(iterate(zero_step, 9, s, 2), 0, 105), 1, 49), 11, 101), 2, 48);         // dummy replaced below

fn write_zero_ascii_step(s:ints, i:int, off:int) -> ints = w(s, off + i, 48);     // '0'
fn str_i1b(s:ints) -> ints =
  w(w(w(iterate(write_zero_ascii_step, 9, s, 2), 0, 105), 1, 49), 11, 101);       // i1000000000e

// ---------------------------------------------------------------------------
// Tests 1..12: Integer grammar & overflow
// ---------------------------------------------------------------------------
fn tests_1_12(s:ints) -> ints =
  let s1  = chk_err(parse_bencode(str_i0e(s), 3, 8, 64), 1, 0) in
  let s2  = chk_err(parse_bencode(str_i42e(s1), 4, 8, 64), 2, 0) in
  let s3  = chk_err(parse_bencode(str_in42e(s2), 5, 8, 64), 3, 0) in
  let s4  = chk_err(parse_bencode(str_i999m(s3), 11, 8, 64), 4, 0) in
  let s5  = chk_err(parse_bencode(str_ie(s4), 2, 8, 64), 5, 3) in
  let s6  = chk_err(parse_bencode(str_ine(s5), 3, 8, 64), 6, 3) in
  let s7  = chk_err(parse_bencode(str_in0e(s6), 4, 8, 64), 7, 3) in
  let s8  = chk_err(parse_bencode(str_i01e(s7), 4, 8, 64), 8, 3) in
  let s9  = chk_err(parse_bencode(str_in01e(s8), 5, 8, 64), 9, 3) in
  let s10 = chk_err(parse_bencode(str_i1b(s9), 12, 8, 64), 10, 4) in
  let s11 = chk_err(parse_bencode(str_i12ae(s10), 5, 8, 64), 11, 3) in
  chk_err(parse_bencode(str_i42(s11), 3, 8, 64), 12, 3);

// ---------------------------------------------------------------------------
// Tests 13..22: Byte strings & trailing garbage
// ---------------------------------------------------------------------------
fn write_digits_step(s:ints, i:int, off:int) -> ints = w(s, off + i, 48 + i);     // "0123456789"
fn str_spam(s:ints) -> ints = wb(wb(load_bytes_4(s, 52, 58, 115, 112), 4, 97), 5, 109); // 4:spam
fn str_5spam(s:ints) -> ints = wb(wb(load_bytes_4(s, 53, 58, 115, 112), 4, 97), 5, 109); // 5:spam
fn str_10dig(s:ints) -> ints = wb(wb(wb(iterate(write_digits_step, 10, s, 3), 0, 49), 1, 48), 2, 58); // 10:0123456789
fn str_4spam_nocol(s:ints) -> ints = wb(load_bytes_4(s, 52, 115, 112, 97), 4, 109); // 4spam
fn str_trail(s:ints) -> ints = wb(wb(load_bytes_4(s, 105, 49, 101, 105), 4, 50), 5, 101); // i1ei2e

fn tests_13_22(s:ints) -> ints =
  let s13 = chk_err(parse_bencode(load_bytes_2(s, 48, 58), 2, 8, 64), 13, 0) in              // 0:
  let s14 = chk_err(parse_bencode(str_spam(s13), 6, 8, 64), 14, 0) in                        // 4:spam
  let s15 = chk_err(parse_bencode(load_bytes_3(s14, 49, 58, 97), 3, 8, 64), 15, 0) in        // 1:a
  let s16 = chk_err(parse_bencode(str_10dig(s15), 13, 8, 64), 16, 0) in                      // 10:0123456789
  let s17 = chk_err(parse_bencode(load_bytes_4(s16, 48, 49, 58, 97), 4, 8, 64), 17, 5) in    // 01:a
  let s18 = chk_err(parse_bencode(load_bytes_3(s17, 48, 48, 58), 3, 8, 64), 18, 5) in        // 00:
  let s19 = chk_err(parse_bencode(str_5spam(s18), 6, 8, 64), 19, 6) in                       // 5:spam
  let s20 = chk_err(parse_bencode(str_4spam_nocol(s19), 5, 8, 64), 20, 5) in                 // 4spam
  let s21 = chk_err(parse_bencode(str_trail(s20), 6, 8, 64), 21, 13) in                      // i1ei2e
  chk_err(parse_bencode(s21, 0, 8, 64), 22, 1);                                              // ""

// ---------------------------------------------------------------------------
// Tests 23..32: Lists, dicts, canonical sorting & duplicate keys
// ---------------------------------------------------------------------------
fn fx_l_spam_eggs(s:ints) -> ints =
  // l4:spam4:eggse (14 bytes)
  let s1 = wb(wb(wb(wb(wb(wb(wb(s, 0, 108), 1, 52), 2, 58), 3, 115), 4, 112), 5, 97), 6, 109) in
  wb(wb(wb(wb(wb(wb(wb(s1, 7, 52), 8, 58), 9, 101), 10, 103), 11, 103), 12, 115), 13, 101);

fn fx_l_nested(s:ints) -> ints =
  // li1el2:ab3:cdeee (16 bytes)
  let s1 = wb(wb(wb(wb(wb(wb(wb(wb(s, 0, 108), 1, 105), 2, 49), 3, 101), 4, 108), 5, 50), 6, 58), 7, 97) in
  wb(wb(wb(wb(wb(wb(wb(wb(s1, 8, 98), 9, 51), 10, 58), 11, 99), 12, 100), 13, 101), 14, 101), 15, 101);

fn fx_d_cow_spam(s:ints) -> ints =
  // d3:cow3:moo4:spam4:eggse (24 bytes)
  let s1 = wb(wb(wb(wb(wb(wb(wb(wb(s, 0, 100), 1, 51), 2, 58), 3, 99), 4, 111), 5, 119), 6, 51), 7, 58) in
  let s2 = wb(wb(wb(wb(wb(wb(wb(wb(s1, 8, 109), 9, 111), 10, 111), 11, 52), 12, 58), 13, 115), 14, 112), 15, 97) in
  wb(wb(wb(wb(wb(wb(wb(wb(s2, 16, 109), 17, 52), 18, 58), 19, 101), 20, 103), 21, 103), 22, 115), 23, 101);

fn fx_d_a_aa_b(s:ints) -> ints =
  // d1:ai1e2:aai2e1:bi3ee (21 bytes)
  let s1 = wb(wb(wb(wb(wb(wb(wb(s, 0, 100), 1, 49), 2, 58), 3, 97), 4, 105), 5, 49), 6, 101) in
  let s2 = wb(wb(wb(wb(wb(wb(wb(s1, 7, 50), 8, 58), 9, 97), 10, 97), 11, 105), 12, 50), 13, 101) in
  wb(wb(wb(wb(wb(wb(wb(s2, 14, 49), 15, 58), 16, 98), 17, 105), 18, 51), 19, 101), 20, 101);

fn fx_d_b_a(s:ints) -> ints =
  // d1:bi1e1:ai2ee (14 bytes)
  let s1 = wb(wb(wb(wb(wb(wb(wb(s, 0, 100), 1, 49), 2, 58), 3, 98), 4, 105), 5, 49), 6, 101) in
  wb(wb(wb(wb(wb(wb(wb(s1, 7, 49), 8, 58), 9, 97), 10, 105), 11, 50), 12, 101), 13, 101);

fn fx_d_a_a(s:ints) -> ints =
  // d1:ai1e1:ai2ee (14 bytes)
  let s1 = wb(wb(wb(wb(wb(wb(wb(s, 0, 100), 1, 49), 2, 58), 3, 97), 4, 105), 5, 49), 6, 101) in
  wb(wb(wb(wb(wb(wb(wb(s1, 7, 49), 8, 58), 9, 97), 10, 105), 11, 50), 12, 101), 13, 101);

fn fx_d_aa_a(s:ints) -> ints =
  // d2:aai1e1:ai2ee (15 bytes)
  let s1 = wb(wb(wb(wb(wb(wb(wb(wb(s, 0, 100), 1, 50), 2, 58), 3, 97), 4, 97), 5, 105), 6, 49), 7, 101) in
  wb(wb(wb(wb(wb(wb(wb(s1, 8, 49), 9, 58), 10, 97), 11, 105), 12, 50), 13, 101), 14, 101);

fn fx_d_int_key(s:ints) -> ints =
  // di1ei2ee (8 bytes)
  wb(wb(wb(wb(wb(wb(wb(wb(s, 0, 100), 1, 105), 2, 49), 3, 101), 4, 105), 5, 50), 6, 101), 7, 101);

fn tests_23_32(s:ints) -> ints =
  let s23 = chk_err(parse_bencode(load_bytes_2(s, 108, 101), 2, 8, 64), 23, 0) in              // le
  let s24 = chk_err(parse_bencode(fx_l_spam_eggs(s23), 14, 8, 64), 24, 0) in
  let s25 = chk_err(parse_bencode(fx_l_nested(s24), 16, 8, 64), 25, 0) in
  let s26 = chk_err(parse_bencode(load_bytes_2(s25, 100, 101), 2, 8, 64), 26, 0) in          // de
  let s27 = chk_err(parse_bencode(fx_d_cow_spam(s26), 24, 8, 64), 27, 0) in
  let s28 = chk_err(parse_bencode(fx_d_a_aa_b(s27), 21, 8, 64), 28, 0) in
  let s29 = chk_err(parse_bencode(fx_d_b_a(s28), 14, 8, 64), 29, 10) in
  let s30 = chk_err(parse_bencode(fx_d_a_a(s29), 14, 8, 64), 30, 10) in
  let s31 = chk_err(parse_bencode(fx_d_aa_a(s30), 15, 8, 64), 31, 10) in
  chk_err(parse_bencode(fx_d_int_key(s31), 8, 8, 64), 32, 9);

// ---------------------------------------------------------------------------
// Tests 33..42: Malformed containers, anti-DoS depth/elem caps, E2E torrent
// ---------------------------------------------------------------------------
fn fx_d_odd(s:ints) -> ints =
  // d1:ai1e1:be (11 bytes)
  let s1 = wb(wb(wb(wb(wb(wb(wb(s, 0, 100), 1, 49), 2, 58), 3, 97), 4, 105), 5, 49), 6, 101) in
  wb(wb(wb(wb(s1, 7, 49), 8, 58), 9, 98), 10, 101);

fn fx_l_unclosed(s:ints) -> ints = load_bytes_4(s, 108, 49, 58, 97); // l1:a
fn fx_d_unclosed(s:ints) -> ints =
  // d1:ai1e (7 bytes)
  wb(wb(wb(wb(wb(wb(wb(s, 0, 100), 1, 49), 2, 58), 3, 97), 4, 105), 5, 49), 6, 101);

fn fx_depth(s:ints, n:int) -> ints =
  iterate(write_e_step, n, iterate(write_l_step, n, s, 0), n);

fn fx_l_3ints(s:ints) -> ints =
  // li1ei2ei3ee (11 bytes)
  let s1 = wb(wb(wb(wb(wb(wb(wb(s, 0, 108), 1, 105), 2, 49), 3, 101), 4, 105), 5, 50), 6, 101) in
  wb(wb(wb(wb(s1, 7, 105), 8, 51), 9, 101), 10, 101);

fn fx_l_4ints(s:ints) -> ints =
  // li1ei2ei3ei4ee (14 bytes)
  let s1 = wb(wb(wb(wb(wb(wb(wb(s, 0, 108), 1, 105), 2, 49), 3, 101), 4, 105), 5, 50), 6, 101) in
  wb(wb(wb(wb(wb(wb(wb(s1, 7, 105), 8, 51), 9, 101), 10, 105), 11, 52), 12, 101), 13, 101);

fn fx_torrent_e2e(s:ints) -> ints =
  // d8:announce4:http4:infod6:lengthi1024e4:name4:testee (53 bytes)
  let s1 = wb(wb(wb(wb(wb(wb(wb(wb(s, 0, 100), 1, 56), 2, 58), 3, 97), 4, 110), 5, 110), 6, 111), 7, 117) in
  let s2 = wb(wb(wb(wb(wb(wb(wb(wb(s1, 8, 110), 9, 99), 10, 101), 11, 52), 12, 58), 13, 104), 14, 116), 15, 116) in
  let s3 = wb(wb(wb(wb(wb(wb(wb(wb(s2, 16, 112), 17, 52), 18, 58), 19, 105), 20, 110), 21, 102), 22, 111), 23, 100) in
  let s4 = wb(wb(wb(wb(wb(wb(wb(wb(s3, 24, 54), 25, 58), 26, 108), 27, 101), 28, 110), 29, 103), 30, 116), 31, 104) in
  let s5 = wb(wb(wb(wb(wb(wb(wb(wb(s4, 32, 105), 33, 49), 34, 48), 35, 50), 36, 52), 37, 101), 38, 52), 39, 58) in
  let s6 = wb(wb(wb(wb(wb(wb(wb(wb(s5, 40, 110), 41, 97), 42, 109), 43, 101), 44, 52), 45, 58), 46, 116), 47, 101) in
  wb(wb(wb(wb(s6, 48, 115), 49, 116), 50, 101), 51, 101);

fn tests_33_42(s:ints) -> ints =
  let s33 = chk_err(parse_bencode(fx_d_odd(s), 11, 8, 64), 33, 11) in
  let s34 = chk_err(parse_bencode(fx_l_unclosed(s33), 4, 8, 64), 34, 12) in
  let s35 = chk_err(parse_bencode(fx_d_unclosed(s34), 7, 8, 64), 35, 12) in
  let s36 = chk_err(parse_bencode(wb(s35, 0, 101), 1, 8, 64), 36, 2) in                      // e
  let s37 = chk_err(parse_bencode(fx_depth(s36, 8), 16, 8, 64), 37, 0) in                    // 8 nested lists
  let s38 = chk_err(parse_bencode(fx_depth(s37, 9), 18, 8, 64), 38, 7) in                    // 9 nested lists
  let s39 = chk_err(parse_bencode(fx_l_3ints(s38), 11, 8, 4), 39, 0) in                      // 4 elems == cap
  let s40 = chk_err(parse_bencode(fx_l_4ints(s39), 14, 8, 4), 40, 8) in                      // 5 elems > cap
  let s41 = chk_err(parse_bencode(wb(s40, 0, 120), 1, 8, 64), 41, 2) in                      // x
  chk_err(parse_bencode(fx_torrent_e2e(s41), 52, 8, 32), 42, 0);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x42454E43 = "BENC" = 1111838275
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1111838275);

fn main(s:ints) -> ints =
  finalize(tests_33_42(tests_23_32(tests_13_22(tests_1_12(zero_range(s, 7936, 64))))));
