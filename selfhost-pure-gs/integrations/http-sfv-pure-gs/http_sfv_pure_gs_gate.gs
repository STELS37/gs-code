// Standalone Pure-GS Zero-Libc RFC 9651 HTTP Structured Field Values Gate
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, iterate only).
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16007]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = types_ok (1 = checks 1..16 PASS)
//   s[16005] = struct_ok (1 = checks 17..28 PASS)
//   s[16006] = sec_ok (1 = checks 29..42 PASS)
//   s[16007] = magic (1397118529 = 0x53465631 "SFV1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (1..42)
//
// Error codes in s[2]:
//   0  = OK
//   1  = CRLF_OR_CTL_INJECTION
//   2  = EMPTY_OR_TRUNCATED
//   3  = BAD_NUMBER_RANGE
//   4  = BAD_STRING_ESCAPE
//   5  = BAD_TOKEN
//   6  = BAD_BYTESEQUENCE
//   7  = BAD_BOOLEAN
//   8  = BAD_KEY
//   9  = DUP_KEY
//   10 = TRAILING_COMMA_OR_GARBAGE
//   11 = UNCLOSED_INNER_LIST
//   12 = DOS_LIMIT

import std/binary

// ---- Helpers ----

fn clr_step(s:ints, i:int, base:int) -> ints =
  ints_set(s, base + i, 0);

fn mem_clear(s:ints, base:int, n:int) -> ints =
  iterate(clr_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  ints_set(ints_set(s, 0, 0), 2, code);

fn set_chk(s:ints, cid:int, ok:int) -> ints =
  ints_set(s, 4096 + cid - 1, ok);

fn w1(s:ints, b:int, i:int, c:int) -> ints =
  ints_set(s, b + i, c);

fn fill_step(s:ints, i:int, b:int, v:int) -> ints =
  ints_set(s, b + i, v);

fn finish_ok(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s : ints_set(s, 0, 1);

// ---- Character classes (RFC 9651) ----

fn is_digit(c:int) -> int = c >= 48 && c <= 57 ? 1 : 0;
fn is_lcalpha(c:int) -> int = c >= 97 && c <= 122 ? 1 : 0;
fn is_ucalpha(c:int) -> int = c >= 65 && c <= 90 ? 1 : 0;
fn is_alpha(c:int) -> int = is_lcalpha(c) == 1 || is_ucalpha(c) == 1 ? 1 : 0;
fn is_sp(c:int) -> int = c == 32 ? 1 : 0;

fn is_key_start(c:int) -> int = is_lcalpha(c) == 1 || c == 42 ? 1 : 0;
fn is_key_char(c:int) -> int =
  is_lcalpha(c) == 1 || is_digit(c) == 1 || c == 95 || c == 45 || c == 46 || c == 42 ? 1 : 0;

fn is_tok_start(c:int) -> int = is_alpha(c) == 1 || c == 42 ? 1 : 0;
fn is_tchar(c:int) -> int =
  is_alpha(c) == 1 || is_digit(c) == 1 ||
  c == 33 || c == 35 || c == 36 || c == 37 || c == 38 || c == 39 ||
  c == 42 || c == 43 || c == 45 || c == 46 || c == 94 || c == 95 ||
  c == 96 || c == 124 || c == 126 ? 1 : 0;
fn is_tok_char(c:int) -> int = is_tchar(c) == 1 || c == 58 || c == 47 ? 1 : 0;

fn b64_val(c:int) -> int =
  c >= 65 && c <= 90 ? c - 65 :
  (c >= 97 && c <= 122 ? c - 71 :
  (c >= 48 && c <= 57 ? c + 4 :
  (c == 43 ? 62 :
  (c == 47 ? 63 : -1))));

// ---- Input security pre-scan (CRLF / CTL / non-ASCII injection guard) ----

fn ctl_scan_step(s:ints, i:int, base:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let c = ints_get(s, base + i, 0) in
  c < 32 || c > 126 ? set_err(s, 1) : s;

fn skip_sp_step(s:ints, i:int, base:int, len:int) -> ints =
  let p = ints_get(s, 7, 0) in
  p < len && is_sp(ints_get(s, base + p, 0)) == 1 ? ints_set(s, 7, p + 1) : s;

fn skip_sp(s:ints, base:int, len:int) -> ints =
  iterate(skip_sp_step, 32, s, base, len);

// ---- Exact key deduplication helpers ----
// Dict keys: lengths at s[980..995], bytes at s[1000..1255] (16 x 16)
// Param keys: lengths at s[1280..1287], bytes at s[1300..1427] (8 x 16)

fn key_eq_step(s:ints, i:int, kbase:int, base:int, kstart:int) -> ints =
  ints_get(s, kbase + i, 0) == ints_get(s, base + kstart + i, 0) ? s : ints_set(s, 19, 0);

fn key_dup_finish(s:ints) -> ints =
  ints_get(s, 19, 0) == 1 ? set_err(s, 9) : s;

fn key_chk_dup_step(s:ints, idx:int, len_base:int, data_base:int, base:int, kstart:int, klen:int, cnt:int) -> ints =
  idx >= cnt || ints_get(s, 2, 0) != 0 ? s :
  ints_get(s, len_base + idx, 0) != klen ? s :
  key_dup_finish(iterate(key_eq_step, klen, ints_set(s, 19, 1), data_base + (idx * 16), base, kstart));

fn key_copy_step(s:ints, i:int, dst:int, src:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0));

fn key_record_store(s:ints, len_base:int, data_base:int, cnt_reg:int, base:int, kstart:int, klen:int, cnt:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_set(iterate(key_copy_step, klen, ints_set(s, len_base + cnt, klen), data_base + (cnt * 16), base + kstart), cnt_reg, cnt + 1);

fn key_record(s:ints, is_dict:int, base:int, kstart:int, klen:int) -> ints =
  let max_k = is_dict == 1 ? 16 : 8 in
  let cnt_reg = is_dict == 1 ? 11 : 12 in
  let len_base = is_dict == 1 ? 980 : 1280 in
  let data_base = is_dict == 1 ? 1000 : 1300 in
  let cnt = ints_get(s, cnt_reg, 0) in
  klen > 16 || cnt >= max_k ? set_err(s, 12) :
  key_record_store(iterate(key_chk_dup_step, max_k, s, len_base, data_base, base, kstart, klen, cnt), len_base, data_base, cnt_reg, base, kstart, klen, cnt);

fn key_scan_step(s:ints, i:int, base:int, len:int) -> ints =
  ints_get(s, 9, 0) != 0 ? s :
  let p = ints_get(s, 7, 0) in
  p >= len ? ints_set(s, 9, 1) :
  is_key_char(ints_get(s, base + p, 0)) == 1 ? ints_set(s, 7, p + 1) : ints_set(s, 9, 1);

fn parse_key_after_start(s:ints, is_dict:int, base:int, len:int, kstart:int) -> ints =
  let s1 = iterate(key_scan_step, 20, ints_set(ints_set(s, 7, kstart + 1), 9, 0), base, len) in
  let klen = ints_get(s1, 7, 0) - kstart in
  key_record(s1, is_dict, base, kstart, klen);

fn parse_key(s:ints, is_dict:int, base:int, len:int) -> ints =
  let p = ints_get(s, 7, 0) in
  p >= len ? set_err(s, 2) :
  (is_key_start(ints_get(s, base + p, 0)) == 0 ? set_err(s, 8) :
  parse_key_after_start(s, is_dict, base, len, p));

// ---- Bare Item parsers ----

fn parse_bool(s:ints, base:int, len:int) -> ints =
  let p = ints_get(s, 7, 0) in
  p + 1 >= len ? set_err(s, 7) :
  let b = ints_get(s, base + p + 1, 0) in
  b != 48 && b != 49 ? set_err(s, 7) :
  ints_set(ints_set(ints_set(s, 7, p + 2), 3, 6), 8, b - 48);

fn str_scan_step(s:ints, i:int, base:int, len:int) -> ints =
  ints_get(s, 9, 0) != 0 || ints_get(s, 2, 0) != 0 ? s :
  let p = ints_get(s, 7, 0) in
  p >= len ? set_err(s, 4) :
  let c = ints_get(s, base + p, 0) in
  c == 34 ? ints_set(ints_set(s, 7, p + 1), 9, 1) :
  (c == 92 ?
    (p + 1 >= len ? set_err(s, 4) :
    let nx = ints_get(s, base + p + 1, 0) in
    nx == 92 || nx == 34 ? ints_set(s, 7, p + 2) : set_err(s, 4))
  : (c < 32 || c > 126 ? set_err(s, 4) : ints_set(s, 7, p + 1)));

fn str_finish(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  (ints_get(s, 9, 0) == 0 ? set_err(s, 4) : ints_set(s, 3, 3));

fn parse_string(s:ints, base:int, len:int) -> ints =
  let p = ints_get(s, 7, 0) in
  let s1 = iterate(str_scan_step, 64, ints_set(ints_set(s, 7, p + 1), 9, 0), base, len) in
  str_finish(s1);

fn tok_scan_step(s:ints, i:int, base:int, len:int) -> ints =
  ints_get(s, 9, 0) != 0 ? s :
  let p = ints_get(s, 7, 0) in
  p >= len ? ints_set(s, 9, 1) :
  is_tok_char(ints_get(s, base + p, 0)) == 1 ? ints_set(s, 7, p + 1) : ints_set(s, 9, 1);

fn parse_token(s:ints, base:int, len:int) -> ints =
  let p = ints_get(s, 7, 0) in
  is_tok_start(ints_get(s, base + p, 0)) == 0 ? set_err(s, 5) :
  let s1 = iterate(tok_scan_step, 64, ints_set(ints_set(s, 7, p + 1), 9, 0), base, len) in
  ints_set(s1, 3, 4);

fn num_int_step(s:ints, i:int, base:int, len:int) -> ints =
  ints_get(s, 9, 0) != 0 ? s :
  let p = ints_get(s, 7, 0) in
  p >= len ? ints_set(s, 9, 1) :
  is_digit(ints_get(s, base + p, 0)) == 1 ? ints_set(ints_set(s, 7, p + 1), 20, ints_get(s, 20, 0) + 1) :
  ints_set(s, 9, 1);

fn num_frac_step(s:ints, i:int, base:int, len:int) -> ints =
  ints_get(s, 9, 0) != 0 ? s :
  let p = ints_get(s, 7, 0) in
  p >= len ? ints_set(s, 9, 1) :
  is_digit(ints_get(s, base + p, 0)) == 1 ? ints_set(ints_set(s, 7, p + 1), 21, ints_get(s, 21, 0) + 1) :
  ints_set(s, 9, 1);

fn num_check_frac(s:ints, idigs:int) -> ints =
  let fdigs = ints_get(s, 21, 0) in
  idigs > 12 || fdigs < 1 || fdigs > 3 ? set_err(s, 3) : ints_set(s, 3, 2);

fn num_after_int(s:ints, base:int, len:int) -> ints =
  let idigs = ints_get(s, 20, 0) in
  idigs == 0 ? set_err(s, 3) :
  let p = ints_get(s, 7, 0) in
  p < len && ints_get(s, base + p, 0) == 46 ?
    let s1 = iterate(num_frac_step, 8, ints_set(ints_set(ints_set(s, 7, p + 1), 21, 0), 9, 0), base, len) in
    num_check_frac(s1, idigs)
  : (idigs > 15 ? set_err(s, 3) : ints_set(s, 3, 1));

fn parse_number(s:ints, base:int, len:int) -> ints =
  let p = ints_get(s, 7, 0) in
  let p0 = ints_get(s, base + p, 0) == 45 ? p + 1 : p in
  let s1 = iterate(num_int_step, 20, ints_set(ints_set(ints_set(s, 7, p0), 20, 0), 9, 0), base, len) in
  num_after_int(s1, base, len);

// ---- Canonical Base64 Byte Sequence (:...:) ----

fn bseq_find_end(s:ints, i:int, base:int, len:int) -> ints =
  ints_get(s, 9, 0) != 0 || ints_get(s, 2, 0) != 0 ? s :
  let p = ints_get(s, 7, 0) in
  p >= len ? set_err(s, 6) :
  ints_get(s, base + p, 0) == 58 ? ints_set(s, 9, 1) : ints_set(s, 7, p + 1);

fn bseq_grp_check(s:ints, base:int, gi:int, ulen:int) -> ints =
  let rem = ulen - gi in
  rem == 1 ? set_err(s, 6) :
  let v0 = b64_val(ints_get(s, base + gi, 0)) in
  let v1 = b64_val(ints_get(s, base + gi + 1, 0)) in
  v0 < 0 || v1 < 0 ? set_err(s, 6) :
  (rem == 2 ? ((v1 % 16) != 0 ? set_err(s, 6) : s) :
  let v2 = b64_val(ints_get(s, base + gi + 2, 0)) in
  v2 < 0 ? set_err(s, 6) :
  (rem == 3 ? ((v2 % 4) != 0 ? set_err(s, 6) : s) :
  let v3 = b64_val(ints_get(s, base + gi + 3, 0)) in
  v3 < 0 ? set_err(s, 6) : s));

fn bseq_grp_step(s:ints, i:int, base:int, bstart:int, ulen:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  bseq_grp_check(s, base + bstart, i * 4, ulen);

fn bseq_finish(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s : ints_set(s, 3, 5);

fn bseq_validate_body(s:ints, base:int, bstart:int, blen:int) -> ints =
  blen == 0 ? ints_set(s, 3, 5) :
  ((blen % 4) != 0 ? set_err(s, 6) :
  let p1 = ints_get(s, base + bstart + blen - 1, 0) == 61 ? 1 : 0 in
  let p2 = blen > 1 && p1 == 1 && ints_get(s, base + bstart + blen - 2, 0) == 61 ? 1 : 0 in
  let ulen = blen - (p1 + p2) in
  bseq_finish(iterate(bseq_grp_step, blen / 4, s, base, bstart, ulen)));

fn bseq_after_scan(s:ints, base:int, bstart:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  (ints_get(s, 9, 0) == 0 ? set_err(s, 6) :
  let bend = ints_get(s, 7, 0) in
  let s1 = ints_set(s, 7, bend + 1) in
  bseq_validate_body(s1, base, bstart, bend - bstart));

fn parse_bytes(s:ints, base:int, len:int) -> ints =
  let bstart = ints_get(s, 7, 0) + 1 in
  let s1 = iterate(bseq_find_end, 68, ints_set(ints_set(s, 7, bstart), 9, 0), base, len) in
  bseq_after_scan(s1, base, bstart);

fn parse_bare(s:ints, base:int, len:int) -> ints =
  let p = ints_get(s, 7, 0) in
  p >= len ? set_err(s, 2) :
  let c = ints_get(s, base + p, 0) in
  c == 63 ? parse_bool(s, base, len) :
  (c == 34 ? parse_string(s, base, len) :
  (c == 58 ? parse_bytes(s, base, len) :
  (c == 45 || is_digit(c) == 1 ? parse_number(s, base, len) :
  (is_tok_start(c) == 1 ? parse_token(s, base, len) : set_err(s, 5)))));

// ---- Parameters (;key[=bare])* ----

fn param_val_maybe(s:ints, base:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let p = ints_get(s, 7, 0) in
  p < len && ints_get(s, base + p, 0) == 61 ?
    parse_bare(ints_set(s, 7, p + 1), base, len)
  : s;

fn param_inc(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s : ints_set(s, 5, ints_get(s, 5, 0) + 1);

fn param_step(s:ints, i:int, base:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 || ints_get(s, 17, 0) != 0 ? s :
  let p = ints_get(s, 7, 0) in
  p < len && ints_get(s, base + p, 0) == 59 ?
    param_inc(param_val_maybe(parse_key(skip_sp(ints_set(s, 7, p + 1), base, len), 0, base, len), base, len))
  : ints_set(s, 17, 1);

fn parse_params(s:ints, base:int, len:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(s, 12, 0), 17, 0), 5, 0) in
  iterate(param_step, 9, s0, base, len);

// ---- Item / Inner List / List / Dictionary ----

fn item_after_bare(s:ints, base:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s : parse_params(s, base, len);

fn parse_item_body(s:ints, base:int, len:int) -> ints =
  item_after_bare(parse_bare(s, base, len), base, len);

fn inner_after_item(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s : ints_set(s, 6, ints_get(s, 6, 0) + 1);

fn inner_step_at(s:ints, base:int, len:int) -> ints =
  let p = ints_get(s, 7, 0) in
  p >= len ? set_err(s, 11) :
  ints_get(s, base + p, 0) == 41 ?
    ints_set(ints_set(s, 7, p + 1), 18, 1)
  : inner_after_item(parse_item_body(s, base, len));

fn inner_step(s:ints, i:int, base:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 || ints_get(s, 18, 0) != 0 ? s :
  inner_step_at(skip_sp(s, base, len), base, len);

fn inner_finish(s:ints, base:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  (ints_get(s, 18, 0) == 0 ? set_err(s, 11) : parse_params(s, base, len));

fn parse_member(s:ints, base:int, len:int) -> ints =
  let p = ints_get(s, 7, 0) in
  p >= len ? set_err(s, 2) :
  ints_get(s, base + p, 0) == 40 ?
    inner_finish(iterate(inner_step, 17, ints_set(ints_set(ints_set(s, 7, p + 1), 18, 0), 6, 0), base, len), base, len)
  : parse_item_body(s, base, len);

fn sfv_init(s:ints, base:int, len:int, kind:int) -> ints =
  let s1 = ints_set(mem_clear(s, 0, 24), 1, kind) in
  len <= 0 ? set_err(s1, 2) :
  (len > 512 ? set_err(s1, 12) :
  iterate(ctl_scan_step, len, s1, base));

fn eof_check_pos(s:ints, len:int) -> ints =
  ints_get(s, 7, 0) != len ? set_err(s, 10) : ints_set(s, 0, 1);

fn check_eof(s:ints, base:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  eof_check_pos(skip_sp(s, base, len), len);

fn sfv_run_item(s:ints, base:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  check_eof(parse_item_body(skip_sp(s, base, len), base, len), base, len);

fn sfv_parse_item(s:ints, base:int, len:int) -> ints =
  sfv_run_item(sfv_init(s, base, len, 1), base, len);

fn after_comma_check(s:ints, len:int) -> ints =
  ints_get(s, 7, 0) >= len ? set_err(s, 10) : s;

fn list_after_sp(s:ints, base:int, len:int) -> ints =
  let p = ints_get(s, 7, 0) in
  p >= len ? ints_set(s, 16, 1) :
  (ints_get(s, base + p, 0) == 44 ?
    after_comma_check(skip_sp(ints_set(s, 7, p + 1), base, len), len)
  : set_err(s, 10));

fn list_after_member(s:ints, base:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  list_after_sp(skip_sp(ints_set(s, 4, ints_get(s, 4, 0) + 1), base, len), base, len);

fn list_step(s:ints, i:int, base:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 || ints_get(s, 16, 0) != 0 ? s :
  i >= 16 ? set_err(s, 12) :
  list_after_member(parse_member(s, base, len), base, len);

fn sfv_run_list(s:ints, base:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  check_eof(iterate(list_step, 17, skip_sp(s, base, len), base, len), base, len);

fn sfv_parse_list(s:ints, base:int, len:int) -> ints =
  sfv_run_list(sfv_init(s, base, len, 2), base, len);

fn dict_after_sp(s:ints, base:int, len:int) -> ints =
  let p = ints_get(s, 7, 0) in
  p >= len ? ints_set(s, 16, 1) :
  (ints_get(s, base + p, 0) == 44 ?
    after_comma_check(skip_sp(ints_set(s, 7, p + 1), base, len), len)
  : set_err(s, 10));

fn dict_after_entry(s:ints, base:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  dict_after_sp(skip_sp(ints_set(s, 4, ints_get(s, 4, 0) + 1), base, len), base, len);

fn dict_val_maybe(s:ints, base:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let p = ints_get(s, 7, 0) in
  p < len && ints_get(s, base + p, 0) == 61 ?
    parse_member(ints_set(s, 7, p + 1), base, len)
  : parse_params(s, base, len);

fn dict_step(s:ints, i:int, base:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 || ints_get(s, 16, 0) != 0 ? s :
  i >= 16 ? set_err(s, 12) :
  dict_after_entry(dict_val_maybe(parse_key(s, 1, base, len), base, len), base, len);

fn sfv_run_dict(s:ints, base:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  check_eof(iterate(dict_step, 17, skip_sp(s, base, len), base, len), base, len);

fn sfv_parse_dict(s:ints, base:int, len:int) -> ints =
  sfv_run_dict(sfv_init(s, base, len, 3), base, len);

// ---- Checks 1..16: RFC 9651 Bare Types ----

fn chk_01(s:ints) -> ints =
  // Integer "42"
  let s0 = w1(w1(s, 200, 0, 52), 200, 1, 50) in
  let s1 = sfv_parse_item(s0, 200, 2) in
  set_chk(s1, 1, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 1 ? 1 : 0);

fn chk_02(s:ints) -> ints =
  // Negative Integer "-999"
  let s0 = w1(w1(w1(w1(s, 200, 0, 45), 200, 1, 57), 200, 2, 57), 200, 3, 57) in
  let s1 = sfv_parse_item(s0, 200, 4) in
  set_chk(s1, 2, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 1 ? 1 : 0);

fn chk_03(s:ints) -> ints =
  // Max 15-digit Integer
  let s0 = iterate(fill_step, 15, s, 200, 57) in
  let s1 = sfv_parse_item(s0, 200, 15) in
  set_chk(s1, 3, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 1 ? 1 : 0);

fn chk_04(s:ints) -> ints =
  // Decimal "12.345"
  let s0 = w1(w1(w1(w1(w1(w1(s, 200, 0, 49), 200, 1, 50), 200, 2, 46), 200, 3, 51), 200, 4, 52), 200, 5, 53) in
  let s1 = sfv_parse_item(s0, 200, 6) in
  set_chk(s1, 4, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 2 ? 1 : 0);

fn chk_05(s:ints) -> ints =
  // Negative Decimal "-0.5"
  let s0 = w1(w1(w1(w1(s, 200, 0, 45), 200, 1, 48), 200, 2, 46), 200, 3, 53) in
  let s1 = sfv_parse_item(s0, 200, 4) in
  set_chk(s1, 5, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 2 ? 1 : 0);

fn chk_06(s:ints) -> ints =
  // String "\"hi\""
  let s0 = w1(w1(w1(w1(s, 200, 0, 34), 200, 1, 104), 200, 2, 105), 200, 3, 34) in
  let s1 = sfv_parse_item(s0, 200, 4) in
  set_chk(s1, 6, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 3 ? 1 : 0);

fn chk_07(s:ints) -> ints =
  // String with valid escapes "\\" and "\"" -> "\"\\\""
  let s0 = w1(w1(w1(w1(w1(w1(s, 200, 0, 34), 200, 1, 92), 200, 2, 92), 200, 3, 92), 200, 4, 34), 200, 5, 34) in
  let s1 = sfv_parse_item(s0, 200, 6) in
  set_chk(s1, 7, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 3 ? 1 : 0);

fn chk_08(s:ints) -> ints =
  // Token "foo/bar:1"
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 102), 200, 1, 111), 200, 2, 111), 200, 3, 47), 200, 4, 98), 200, 5, 97), 200, 6, 114), 200, 7, 58), 200, 8, 49) in
  let s1 = sfv_parse_item(s0, 200, 9) in
  set_chk(s1, 8, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 4 ? 1 : 0);

fn chk_09(s:ints) -> ints =
  // Token starting with '*' ("*a")
  let s0 = w1(w1(s, 200, 0, 42), 200, 1, 97) in
  let s1 = sfv_parse_item(s0, 200, 2) in
  set_chk(s1, 9, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 4 ? 1 : 0);

fn chk_10(s:ints) -> ints =
  // Byte sequence ":Zg==:" ("f")
  let s0 = w1(w1(w1(w1(w1(w1(s, 200, 0, 58), 200, 1, 90), 200, 2, 103), 200, 3, 61), 200, 4, 61), 200, 5, 58) in
  let s1 = sfv_parse_item(s0, 200, 6) in
  set_chk(s1, 10, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 5 ? 1 : 0);

fn chk_11(s:ints) -> ints =
  // Empty byte sequence "::"
  let s0 = w1(w1(s, 200, 0, 58), 200, 1, 58) in
  let s1 = sfv_parse_item(s0, 200, 2) in
  set_chk(s1, 11, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 5 ? 1 : 0);

fn chk_12(s:ints) -> ints =
  // Boolean "?1"
  let s0 = w1(w1(s, 200, 0, 63), 200, 1, 49) in
  let s1 = sfv_parse_item(s0, 200, 2) in
  set_chk(s1, 12, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 6 && ints_get(s1, 8, 0) == 1 ? 1 : 0);

fn chk_13(s:ints) -> ints =
  // Boolean "?0"
  let s0 = w1(w1(s, 200, 0, 63), 200, 1, 48) in
  let s1 = sfv_parse_item(s0, 200, 2) in
  set_chk(s1, 13, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 6 && ints_get(s1, 8, 0) == 0 ? 1 : 0);

fn chk_14(s:ints) -> ints =
  // Item with leading/trailing spaces "  7  "
  let s0 = w1(w1(w1(w1(w1(s, 200, 0, 32), 200, 1, 32), 200, 2, 55), 200, 3, 32), 200, 4, 32) in
  let s1 = sfv_parse_item(s0, 200, 5) in
  set_chk(s1, 14, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 1 ? 1 : 0);

fn chk_15(s:ints) -> ints =
  // Byte sequence ":Zm9v:" ("foo")
  let s0 = w1(w1(w1(w1(w1(w1(s, 200, 0, 58), 200, 1, 90), 200, 2, 109), 200, 3, 57), 200, 4, 118), 200, 5, 58) in
  let s1 = sfv_parse_item(s0, 200, 6) in
  set_chk(s1, 15, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 5 ? 1 : 0);

fn chk_16(s:ints) -> ints =
  // Empty string "\"\""
  let s0 = w1(w1(s, 200, 0, 34), 200, 1, 34) in
  let s1 = sfv_parse_item(s0, 200, 2) in
  set_chk(s1, 16, ints_get(s1, 0, 0) == 1 && ints_get(s1, 3, 0) == 3 ? 1 : 0);

// ---- Checks 17..28: Parameters, Lists, Inner Lists, Dictionaries ----

fn chk_17(s:ints) -> ints =
  // Item with boolean param "1;a"
  let s0 = w1(w1(w1(s, 200, 0, 49), 200, 1, 59), 200, 2, 97) in
  let s1 = sfv_parse_item(s0, 200, 3) in
  set_chk(s1, 17, ints_get(s1, 0, 0) == 1 && ints_get(s1, 5, 0) == 1 ? 1 : 0);

fn chk_18(s:ints) -> ints =
  // Item with two params "1;a=2;b=?0"
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 49), 200, 1, 59), 200, 2, 97), 200, 3, 61), 200, 4, 50), 200, 5, 59), 200, 6, 98), 200, 7, 61), 200, 8, 63), 200, 9, 48) in
  let s1 = sfv_parse_item(s0, 200, 10) in
  set_chk(s1, 18, ints_get(s1, 0, 0) == 1 && ints_get(s1, 5, 0) == 2 ? 1 : 0);

fn chk_19(s:ints) -> ints =
  // List "1, 2, 3"
  let s0 = w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 49), 200, 1, 44), 200, 2, 32), 200, 3, 50), 200, 4, 44), 200, 5, 32), 200, 6, 51) in
  let s1 = sfv_parse_list(s0, 200, 7) in
  set_chk(s1, 19, ints_get(s1, 0, 0) == 1 && ints_get(s1, 4, 0) == 3 ? 1 : 0);

fn chk_20(s:ints) -> ints =
  // List single token "gzip"
  let s0 = w1(w1(w1(w1(s, 200, 0, 103), 200, 1, 122), 200, 2, 105), 200, 3, 112) in
  let s1 = sfv_parse_list(s0, 200, 4) in
  set_chk(s1, 20, ints_get(s1, 0, 0) == 1 && ints_get(s1, 4, 0) == 1 ? 1 : 0);

fn chk_21(s:ints) -> ints =
  // Inner list "(1 2);p"
  let s0 = w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 40), 200, 1, 49), 200, 2, 32), 200, 3, 50), 200, 4, 41), 200, 5, 59), 200, 6, 112) in
  let s1 = sfv_parse_list(s0, 200, 7) in
  set_chk(s1, 21, ints_get(s1, 0, 0) == 1 && ints_get(s1, 6, 0) == 2 && ints_get(s1, 5, 0) == 1 ? 1 : 0);

fn chk_22(s:ints) -> ints =
  // Empty inner list "()"
  let s0 = w1(w1(s, 200, 0, 40), 200, 1, 41) in
  let s1 = sfv_parse_list(s0, 200, 2) in
  set_chk(s1, 22, ints_get(s1, 0, 0) == 1 && ints_get(s1, 6, 0) == 0 ? 1 : 0);

fn chk_23(s:ints) -> ints =
  // List with inner list and item "(a b), c"
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 40), 200, 1, 97), 200, 2, 32), 200, 3, 98), 200, 4, 41), 200, 5, 44), 200, 6, 32), 200, 7, 99) in
  let s1 = sfv_parse_list(s0, 200, 8) in
  set_chk(s1, 23, ints_get(s1, 0, 0) == 1 && ints_get(s1, 4, 0) == 2 ? 1 : 0);

fn chk_24(s:ints) -> ints =
  // Dict "a=1, b=2"
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 97), 200, 1, 61), 200, 2, 49), 200, 3, 44), 200, 4, 32), 200, 5, 98), 200, 6, 61), 200, 7, 50) in
  let s1 = sfv_parse_dict(s0, 200, 8) in
  set_chk(s1, 24, ints_get(s1, 0, 0) == 1 && ints_get(s1, 4, 0) == 2 ? 1 : 0);

fn chk_25(s:ints) -> ints =
  // Dict boolean true shorthand "a, b;p=1"
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 97), 200, 1, 44), 200, 2, 32), 200, 3, 98), 200, 4, 59), 200, 5, 112), 200, 6, 61), 200, 7, 49) in
  let s1 = sfv_parse_dict(s0, 200, 8) in
  set_chk(s1, 25, ints_get(s1, 0, 0) == 1 && ints_get(s1, 4, 0) == 2 && ints_get(s1, 5, 0) == 1 ? 1 : 0);

fn chk_26(s:ints) -> ints =
  // Dict with inner list "a=(1 2)"
  let s0 = w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 97), 200, 1, 61), 200, 2, 40), 200, 3, 49), 200, 4, 32), 200, 5, 50), 200, 6, 41) in
  let s1 = sfv_parse_dict(s0, 200, 7) in
  set_chk(s1, 26, ints_get(s1, 0, 0) == 1 && ints_get(s1, 4, 0) == 1 && ints_get(s1, 6, 0) == 2 ? 1 : 0);

fn chk_27(s:ints) -> ints =
  // Dict key allowed chars "a_1-2.3*"
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 97), 200, 1, 95), 200, 2, 49), 200, 3, 45), 200, 4, 50), 200, 5, 46), 200, 6, 51), 200, 7, 42) in
  let s1 = sfv_parse_dict(s0, 200, 8) in
  set_chk(s1, 27, ints_get(s1, 0, 0) == 1 && ints_get(s1, 11, 0) == 1 ? 1 : 0);

fn chk_28(s:ints) -> ints =
  // Dict with 16-char distinct keys "aa=1, ab=2"
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 97), 200, 1, 97), 200, 2, 61), 200, 3, 49), 200, 4, 44), 200, 5, 32), 200, 6, 97), 200, 7, 98), 200, 8, 61), 200, 9, 50) in
  let s1 = sfv_parse_dict(s0, 200, 10) in
  set_chk(s1, 28, ints_get(s1, 0, 0) == 1 && ints_get(s1, 11, 0) == 2 ? 1 : 0);

// ---- Checks 29..42: Security & Strict RFC 9651 Rejection Guards ----

fn chk_29(s:ints) -> ints =
  // Reject integer > 15 digits (16 digits)
  let s0 = iterate(fill_step, 16, s, 200, 57) in
  let s1 = sfv_parse_item(s0, 200, 16) in
  set_chk(s1, 29, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 3 ? 1 : 0);

fn chk_30(s:ints) -> ints =
  // Reject decimal > 3 fractional digits "1.2345"
  let s0 = w1(w1(w1(w1(w1(w1(s, 200, 0, 49), 200, 1, 46), 200, 2, 50), 200, 3, 51), 200, 4, 52), 200, 5, 53) in
  let s1 = sfv_parse_item(s0, 200, 6) in
  set_chk(s1, 30, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 3 ? 1 : 0);

fn chk_31(s:ints) -> ints =
  // Reject decimal trailing dot "1."
  let s0 = w1(w1(s, 200, 0, 49), 200, 1, 46) in
  let s1 = sfv_parse_item(s0, 200, 2) in
  set_chk(s1, 31, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 3 ? 1 : 0);

fn chk_32(s:ints) -> ints =
  // Reject invalid string escape "\"\n\"" -> literal "\x"
  let s0 = w1(w1(w1(w1(s, 200, 0, 34), 200, 1, 92), 200, 2, 120), 200, 3, 34) in
  let s1 = sfv_parse_item(s0, 200, 4) in
  set_chk(s1, 32, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 4 ? 1 : 0);

fn chk_33(s:ints) -> ints =
  // Reject unclosed string "\"abc"
  let s0 = w1(w1(w1(w1(s, 200, 0, 34), 200, 1, 97), 200, 2, 98), 200, 3, 99) in
  let s1 = sfv_parse_item(s0, 200, 4) in
  set_chk(s1, 33, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 4 ? 1 : 0);

fn chk_34(s:ints) -> ints =
  // Reject non-canonical Base64 byte-sequence padding bit ":Zh==:"
  let s0 = w1(w1(w1(w1(w1(w1(s, 200, 0, 58), 200, 1, 90), 200, 2, 104), 200, 3, 61), 200, 4, 61), 200, 5, 58) in
  let s1 = sfv_parse_item(s0, 200, 6) in
  set_chk(s1, 34, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 6 ? 1 : 0);

fn chk_35(s:ints) -> ints =
  // Reject unpadded / bad-length Base64 byte-sequence ":Zg:"
  let s0 = w1(w1(w1(w1(s, 200, 0, 58), 200, 1, 90), 200, 2, 103), 200, 3, 58) in
  let s1 = sfv_parse_item(s0, 200, 4) in
  set_chk(s1, 35, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 6 ? 1 : 0);

fn chk_36(s:ints) -> ints =
  // Reject invalid boolean "?2"
  let s0 = w1(w1(s, 200, 0, 63), 200, 1, 50) in
  let s1 = sfv_parse_item(s0, 200, 2) in
  set_chk(s1, 36, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 7 ? 1 : 0);

fn chk_37(s:ints) -> ints =
  // Reject uppercase dictionary key "Foo=1"
  let s0 = w1(w1(w1(w1(w1(s, 200, 0, 70), 200, 1, 111), 200, 2, 111), 200, 3, 61), 200, 4, 49) in
  let s1 = sfv_parse_dict(s0, 200, 5) in
  set_chk(s1, 37, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 8 ? 1 : 0);

fn chk_38(s:ints) -> ints =
  // Reject duplicate dictionary key "a=1, a=2"
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 97), 200, 1, 61), 200, 2, 49), 200, 3, 44), 200, 4, 32), 200, 5, 97), 200, 6, 61), 200, 7, 50) in
  let s1 = sfv_parse_dict(s0, 200, 8) in
  set_chk(s1, 38, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 9 ? 1 : 0);

fn chk_39(s:ints) -> ints =
  // Reject duplicate parameter key "1;p=1;p=2"
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 49), 200, 1, 59), 200, 2, 112), 200, 3, 61), 200, 4, 49), 200, 5, 59), 200, 6, 112), 200, 7, 61), 200, 8, 50) in
  let s1 = sfv_parse_item(s0, 200, 9) in
  set_chk(s1, 39, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 9 ? 1 : 0);

fn chk_40(s:ints) -> ints =
  // Reject trailing comma in list "1, 2,"
  let s0 = w1(w1(w1(w1(w1(s, 200, 0, 49), 200, 1, 44), 200, 2, 32), 200, 3, 50), 200, 4, 44) in
  let s1 = sfv_parse_list(s0, 200, 5) in
  set_chk(s1, 40, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 10 ? 1 : 0);

fn chk_41(s:ints) -> ints =
  // Reject CRLF injection "1\r\n"
  let s0 = w1(w1(w1(s, 200, 0, 49), 200, 1, 13), 200, 2, 10) in
  let s1 = sfv_parse_item(s0, 200, 3) in
  set_chk(s1, 41, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 1 ? 1 : 0);

fn chk_42(s:ints) -> ints =
  // Reject unclosed inner list "(1 2"
  let s0 = w1(w1(w1(w1(s, 200, 0, 40), 200, 1, 49), 200, 2, 32), 200, 3, 50) in
  let s1 = sfv_parse_list(s0, 200, 4) in
  set_chk(s1, 42, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 11 ? 1 : 0);

// ---- Finalize & main ----

fn sum_step(s:ints, i:int) -> ints =
  let ok = ints_get(s, 4096 + i, 0) == 1 ? 1 : 0 in
  let passed = ints_get(s, 16001, 0) in
  let ff = ints_get(s, 16003, 0) in
  let s1 = ints_set(s, 16001, passed + ok) in
  ok == 0 && ff == 0 ? ints_set(s1, 16003, i + 1) : s1;

fn group_ok_step(s:ints, i:int, start:int, out_reg:int) -> ints =
  ints_get(s, start + i, 0) == 1 ? s : ints_set(s, out_reg, 0);

fn finalize(s:ints) -> ints =
  let s0 = mem_clear(s, 16000, 8) in
  let s1 = iterate(sum_step, 42, s0) in
  let s2 = ints_set(s1, 16002, 42) in
  let s3 = ints_set(ints_set(ints_set(s2, 16004, 1), 16005, 1), 16006, 1) in
  let s4 = iterate(group_ok_step, 16, s3, 4096, 16004) in
  let s5 = iterate(group_ok_step, 12, s4, 4112, 16005) in
  let s6 = iterate(group_ok_step, 14, s5, 4124, 16006) in
  let all_ok = ints_get(s6, 16001, 0) == 42 ? 1 : 0 in
  ints_set(ints_set(s6, 16000, all_ok), 16007, 1397118529);

fn main(s:ints) -> ints =
  let s1 = chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))) in
  let s2 = chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(s1))))))) in
  let s3 = chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(s2))))))) in
  let s4 = chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(s3))))))) in
  let s5 = chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(s4))))))) in
  let s6 = chk_42(chk_41(chk_40(chk_39(chk_38(chk_37(chk_36(s5))))))) in
  finalize(s6);
