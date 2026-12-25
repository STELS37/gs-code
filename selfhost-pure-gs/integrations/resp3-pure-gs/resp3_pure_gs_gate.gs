// Standalone Pure-GS Zero-Libc Redis RESP2 / RESP3 Codec & Security Validator Gate
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, iterate + explicit frame stack).
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16007]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (43)
//   s[16002] = checks_total (43)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = rt_ok (1 = checks 1..18 PASS)
//   s[16005] = sec_ok (1 = checks 19..34 PASS)
//   s[16006] = cmd_ok (1 = checks 35..43 PASS)
//   s[16007] = magic (1380275000 = 0x52455338 "RES8")
//   s[4096..4138] = per-check PASS(1)/FAIL(0) flags (1..43)
//
// Error codes in s[2]:
//   0  = OK
//   1  = TRUNC_OR_OOB
//   2  = BAD_PREFIX
//   3  = BARE_CR_OR_LF (CRLF injection guard)
//   4  = BAD_INT
//   5  = NEG_LEN (negative length except -1 for RESP2 null)
//   6  = SIZE_LIMIT (bulk > 256, container > 32)
//   7  = DEPTH_LIMIT (nesting depth > 4)
//   8  = DUP_KEY_OR_ELEM (duplicate key in map/attr or element in set)
//   9  = BAD_BOOL
//   10 = BAD_NULL
//   11 = TRAILING_BYTES
//   12 = CMD_DENIED (restricted mode allowlist)
//   13 = BAD_CMD_FORMAT

import std/binary

// --- Low-level byte & memory helpers (strict linear single-use s:ints) ---

fn b_get(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;

fn __l_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, b_get(s, src + i));

fn mem_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(__l_copy_step, n, s, src, dst);

fn __l_clear_step(s:ints, i:int, base:int) -> ints =
  ints_set(s, base + i, 0);

fn mem_clear(s:ints, base:int, n:int) -> ints =
  n <= 0 ? s : iterate(__l_clear_step, n, s, base);

fn __l_eq_step(s:ints, i:int, a:int, b:int) -> ints =
  b_get(s, a + i) == b_get(s, b + i) ? s : ints_set(s, 13, 0);

fn mem_eq(s:ints, a:int, alen:int, b:int, blen:int) -> ints =
  alen != blen ? ints_set(s, 13, 0) :
  alen <= 0 ? ints_set(s, 13, 1) :
  iterate(__l_eq_step, alen, ints_set(s, 13, 1), a, b);

fn __l_eq_ci_byte(a:int, b:int) -> int =
  let la = a >= 65 && a <= 90 ? a + 32 : a in
  let lb = b >= 65 && b <= 90 ? b + 32 : b in
  la == lb ? 1 : 0;

fn __l_eq_ci_step(s:ints, i:int, a:int, b:int) -> ints =
  __l_eq_ci_byte(b_get(s, a + i), b_get(s, b + i)) == 1 ? s : ints_set(s, 13, 0);

fn mem_eq_ci(s:ints, a:int, alen:int, b:int, blen:int) -> ints =
  alen != blen ? ints_set(s, 13, 0) :
  alen <= 0 ? ints_set(s, 13, 1) :
  iterate(__l_eq_ci_step, alen, ints_set(s, 13, 1), a, b);

// --- RESP Encoder (cursor at s[3]) ---

fn enc_byte(s:ints, b:int) -> ints =
  let p = ints_get(s, 3, 0) in
  ints_set(ints_set(s, p, b & 255), 3, p + 1);

fn enc_crlf(s:ints) -> ints = enc_byte(enc_byte(s, 13), 10);

fn enc_raw(s:ints, src:int, len:int) -> ints =
  let p = ints_get(s, 3, 0) in
  ints_set(mem_copy(s, src, p, len), 3, p + len);

// Decimal unsigned integer encoder (up to 6 digits, no recursion)
fn __l_enc_u_d(s:ints, v:int, div:int, started:int) -> ints =
  let q = (v / div) % 10 in
  started == 0 && q == 0 && div > 1 ? s : enc_byte(s, 48 + q);

fn __l_enc_u_step(s:ints, v:int, div:int) -> ints =
  let q = (v / div) % 10 in
  let st = ints_get(s, 10, 0) in
  st == 0 && q == 0 && div > 1 ? s :
  ints_set(enc_byte(s, 48 + q), 10, 1);

fn enc_uint(s:ints, v:int) -> ints =
  let s0 = ints_set(s, 10, 0) in
  let s1 = __l_enc_u_step(s0, v, 100000) in
  let s2 = __l_enc_u_step(s1, v, 10000) in
  let s3 = __l_enc_u_step(s2, v, 1000) in
  let s4 = __l_enc_u_step(s3, v, 100) in
  let s5 = __l_enc_u_step(s4, v, 10) in
  __l_enc_u_step(s5, v, 1);

fn enc_int(s:ints, v:int) -> ints =
  v < 0 ? enc_uint(enc_byte(s, 45), 0 - v) : enc_uint(s, v);

fn enc_simple_str(s:ints, src:int, len:int) -> ints =
  enc_crlf(enc_raw(enc_byte(s, 43), src, len));

fn enc_simple_err(s:ints, src:int, len:int) -> ints =
  enc_crlf(enc_raw(enc_byte(s, 45), src, len));

fn enc_resp_int(s:ints, v:int) -> ints =
  enc_crlf(enc_int(enc_byte(s, 58), v));

fn enc_bulk_str(s:ints, src:int, len:int) -> ints =
  enc_crlf(enc_raw(enc_crlf(enc_uint(enc_byte(s, 36), len)), src, len));

fn enc_null_bulk(s:ints) -> ints =
  enc_crlf(enc_byte(enc_byte(enc_byte(s, 36), 45), 49));

fn enc_null_arr(s:ints) -> ints =
  enc_crlf(enc_byte(enc_byte(enc_byte(s, 42), 45), 49));

fn enc_resp_null(s:ints) -> ints =
  enc_crlf(enc_byte(s, 95));

fn enc_resp_bool(s:ints, v:int) -> ints =
  enc_crlf(enc_byte(enc_byte(s, 35), v != 0 ? 116 : 102));

fn enc_double(s:ints, src:int, len:int) -> ints =
  enc_crlf(enc_raw(enc_byte(s, 44), src, len));

fn enc_bignum(s:ints, src:int, len:int) -> ints =
  enc_crlf(enc_raw(enc_byte(s, 40), src, len));

fn enc_container_head(s:ints, prefix:int, count:int) -> ints =
  enc_crlf(enc_uint(enc_byte(s, prefix), count));

// --- Strict RESP2 / RESP3 Decoder with CRLF & Depth/Size/Dup Guards ---

fn dec_err(s:ints, code:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s : ints_set(s, 2, code);

// Scans a line starting at s[0] up to s[1], rejecting bare CR or LF before CRLF.
// On success: s[6]=start, s[7]=len, s[0]=pos after CRLF, s[8]=1.
fn __l_scan_line_step(s:ints, i:int, start:int, end:int) -> ints =
  ints_get(s, 15, 0) != 0 ? s :
  let p = start + i in
  p >= end ? ints_set(s, 15, 1) :
  let c = b_get(s, p) in
  c == 13 ?
    (p + 1 < end && b_get(s, p + 1) == 10 ?
      ints_set(ints_set(ints_set(ints_set(ints_set(s, 6, start), 7, i), 0, p + 2), 8, 1), 15, 1) :
      ints_set(dec_err(s, 3), 15, 1)) :
  c == 10 ?
    ints_set(dec_err(s, 3), 15, 1) :
  s;

fn __l_scan_line_after(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_get(s, 8, 0) == 1 ? s : dec_err(s, 1);

fn scan_line(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let start = ints_get(s, 0, 0) in
  let end = ints_get(s, 1, 0) in
  let max_n = end - start in
  max_n <= 0 ? dec_err(s, 1) :
  __l_scan_line_after(iterate(__l_scan_line_step, max_n, ints_set(ints_set(s, 8, 0), 15, 0), start, end));

// Parse signed decimal integer from s[6..6+s[7]] into s[5]
fn __l_parse_int_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let c = b_get(s, off + i) in
  c < 48 || c > 57 ? dec_err(s, 4) :
  let acc = ints_get(s, 5, 0) in
  ints_set(s, 5, acc * 10 + (c - 48));

fn __l_parse_int_sign(s:ints, neg:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  neg != 0 ? ints_set(s, 5, 0 - ints_get(s, 5, 0)) : s;

fn __l_parse_int_body(s:ints, off:int, len:int) -> ints =
  len <= 0 ? dec_err(s, 4) :
  let first = b_get(s, off) in
  let neg = first == 45 ? 1 : 0 in
  let doff = neg != 0 ? off + 1 : off in
  let dlen = neg != 0 ? len - 1 : len in
  dlen <= 0 ? dec_err(s, 4) :
  __l_parse_int_sign(iterate(__l_parse_int_step, dlen, ints_set(s, 5, 0), doff), neg);

fn __l_pil_after(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  __l_parse_int_body(s, ints_get(s, 6, 0), ints_get(s, 7, 0));

fn dec_int_line(s:ints) -> ints =
  __l_pil_after(scan_line(s));

// Bulk string body after length parsed in s[5]
fn __l_bulk_crlf(s:ints, p:int, n:int, e:int) -> ints =
  p + n + 2 > e ? dec_err(s, 1) :
  b_get(s, p + n) != 13 || b_get(s, p + n + 1) != 10 ? dec_err(s, 1) :
  ints_set(ints_set(ints_set(s, 6, p), 7, n), 0, p + n + 2);

fn __l_bulk_after_len(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let n = ints_get(s, 5, 0) in
  n == -1 ? ints_set(s, 22, 1) :
  n < -1 ? dec_err(s, 5) :
  n > 256 ? dec_err(s, 6) :
  __l_bulk_crlf(s, ints_get(s, 0, 0), n, ints_get(s, 1, 0));

fn dec_bool_after(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_get(s, 7, 0) != 1 ? dec_err(s, 9) :
  let c = b_get(s, ints_get(s, 6, 0)) in
  c == 116 ? ints_set(s, 21, 1) :
  c == 102 ? ints_set(s, 21, 0) :
  dec_err(s, 9);

fn dec_null_after(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_get(s, 7, 0) != 0 ? dec_err(s, 10) :
  ints_set(s, 22, 1);

// --- Duplicate key/element checker for map (%), attr (|), set (~) ---
// Frame stack at 200 + sp*4: [kind, rem, seen_count, is_key_mode]
// Seen raw slices at 300 + sp*16 + idx*2: [start_off, raw_len]

fn __l_dup_cmp_step(s:ints, i:int, sp:int, cur_off:int, cur_len:int) -> ints =
  let base = 300 + sp * 16 + i * 2 in
  let prev_off = ints_get(s, base, 0) in
  let prev_len = ints_get(s, base + 1, 0) in
  ints_get(s, 18, 0) != 0 ? s :
  __l_dup_check_res(mem_eq(s, prev_off, prev_len, cur_off, cur_len));

fn __l_dup_check_res(s:ints) -> ints =
  ints_get(s, 13, 0) == 1 ? ints_set(s, 18, 1) : s;

fn __l_record_key(s:ints, sp:int, cnt:int, off:int, len:int) -> ints =
  ints_get(s, 18, 0) != 0 ? dec_err(s, 8) :
  cnt >= 8 ? s :
  let base = 300 + sp * 16 + cnt * 2 in
  let s1 = ints_set(ints_set(s, base, off), base + 1, len) in
  ints_set(s1, 200 + sp * 4 + 2, cnt + 1);

fn check_and_record_key(s:ints, sp:int, off:int, len:int) -> ints =
  let cnt = ints_get(s, 200 + sp * 4 + 2, 0) in
  let s0 = ints_set(s, 18, 0) in
  let s1 = cnt <= 0 ? s0 : iterate(__l_dup_cmp_step, cnt, s0, sp, off, len) in
  __l_record_key(s1, sp, cnt, off, len);

// Push a container frame onto stack (sp is 1-based depth; reject > 4)
// kind: 1=array(*), 2=map(%), 3=set(~), 4=attr(|), 5=push(>)
fn __l_push_frame_body(s:ints, kind:int, count:int) -> ints =
  let sp = ints_get(s, 11, 0) in
  sp >= 4 ? dec_err(s, 7) :
  count == -1 && kind == 1 ? ints_set(s, 22, 1) :
  count < -1 ? dec_err(s, 5) :
  count == -1 ? dec_err(s, 5) :
  count > 32 ? dec_err(s, 6) :
  let base = 200 + sp * 4 in
  let rem = (kind == 2 || kind == 4) ? count * 2 : count in
  rem <= 0 ? s :
  let s1 = ints_set(ints_set(ints_set(ints_set(s, base, kind), base + 1, rem), base + 2, 0), base + 3, (kind == 2 || kind == 4) ? 1 : 0) in
  ints_set(s1, 11, sp + 1);

fn push_frame(s:ints, kind:int) -> ints =
  let s1 = dec_int_line(s) in
  __l_pf_after(s1, kind);

fn __l_pf_after(s:ints, kind:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  __l_push_frame_body(s, kind, ints_get(s, 5, 0));

// Decode single value prefix + payload (or push container frame)
fn __l_dec_one_body(s:ints, pfx:int) -> ints =
  let s1 = ints_set(ints_set(s, 4, pfx), 23, ints_get(s, 23, 0) + 1) in
  pfx == 43 ? scan_line(s1) :
  pfx == 45 ? scan_line(s1) :
  pfx == 58 ? dec_int_line(s1) :
  pfx == 36 ? __l_bulk_after_len(dec_int_line(s1)) :
  pfx == 95 ? dec_null_after(scan_line(s1)) :
  pfx == 35 ? dec_bool_after(scan_line(s1)) :
  pfx == 44 ? scan_line(s1) :
  pfx == 40 ? scan_line(s1) :
  pfx == 42 ? push_frame(s1, 1) :
  pfx == 37 ? push_frame(s1, 2) :
  pfx == 126 ? push_frame(s1, 3) :
  pfx == 124 ? push_frame(s1, 4) :
  pfx == 62 ? push_frame(s1, 5) :
  dec_err(s1, 2);

fn dec_one(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let p = ints_get(s, 0, 0) in
  let e = ints_get(s, 1, 0) in
  p >= e ? dec_err(s, 1) :
  __l_dec_one_body(ints_set(s, 0, p + 1), b_get(s, p));

// Iterative container driver (max 128 node steps, no recursion)
fn __l_after_elem_key(s:ints, sp_idx:int, start_off:int, end_off:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let base = 200 + sp_idx * 4 in
  let kind = ints_get(s, base, 0) in
  let is_key = ints_get(s, base + 3, 0) in
  let need_dup = kind == 3 || ((kind == 2 || kind == 4) && is_key == 1) ? 1 : 0 in
  need_dup == 1 ? check_and_record_key(s, sp_idx, start_off, end_off - start_off) : s;

fn __l_pop_step(s:ints, i:int) -> ints =
  let sp = ints_get(s, 11, 0) in
  sp <= 0 ? s :
  let top = sp - 1 in
  ints_get(s, 200 + top * 4 + 1, 0) <= 0 ? ints_set(s, 11, top) : s;

fn __l_advance_frame(s:ints, sp_idx:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let base = 200 + sp_idx * 4 in
  let rem = ints_get(s, base + 1, 0) - 1 in
  let kind = ints_get(s, base, 0) in
  let is_key = ints_get(s, base + 3, 0) in
  let s1 = ints_set(s, base + 1, rem) in
  let s2 = (kind == 2 || kind == 4) ? ints_set(s1, base + 3, 1 - is_key) : s1 in
  iterate(__l_pop_step, 8, s2);

fn __l_step_after_val(s:ints, sp_idx:int, start_off:int) -> ints =
  let end_off = ints_get(s, 0, 0) in
  __l_advance_frame(__l_after_elem_key(s, sp_idx, start_off, end_off), sp_idx);

fn __l_parse_loop_step(s:ints, i:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let sp = ints_get(s, 11, 0) in
  sp <= 0 ? s :
  let sp_idx = sp - 1 in
  let start_off = ints_get(s, 0, 0) in
  __l_step_after_val(dec_one(s), sp_idx, start_off);

fn __l_check_trailing(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_get(s, 11, 0) != 0 ? dec_err(s, 1) :
  ints_get(s, 0, 0) != ints_get(s, 1, 0) ? dec_err(s, 11) : s;

fn resp_decode(s:ints, buf:int, len:int) -> ints =
  let s0 = mem_clear(s, 0, 32) in
  let s1 = ints_set(ints_set(s0, 0, buf), 1, buf + len) in
  __l_check_trailing(iterate(__l_parse_loop_step, 128, dec_one(s1)));

// --- Safe Command Builder & Restricted-Mode Allowlist ---
// Allowed commands: GET, SET, DEL, PING, EXPIRE
// Blocked dangerous commands: FLUSHALL, CONFIG, EVAL, DEBUG

fn __l_allow_step(s:ints, cmd_off:int, cmd_len:int, ref_off:int, ref_len:int) -> ints =
  ints_get(s, 19, 0) == 1 ? s :
  __l_allow_res(mem_eq_ci(s, cmd_off, cmd_len, ref_off, ref_len));

fn __l_allow_res(s:ints) -> ints =
  ints_get(s, 13, 0) == 1 ? ints_set(s, 19, 1) : s;

fn check_cmd_allowlist(s:ints, cmd_off:int, cmd_len:int) -> ints =
  let s0 = ints_set(s, 19, 0) in
  let s1 = __l_allow_step(s0, cmd_off, cmd_len, 1152, 3) in  // GET
  let s2 = __l_allow_step(s1, cmd_off, cmd_len, 1160, 3) in  // SET
  let s3 = __l_allow_step(s2, cmd_off, cmd_len, 1168, 3) in  // DEL
  let s4 = __l_allow_step(s3, cmd_off, cmd_len, 1176, 4) in  // PING
  let s5 = __l_allow_step(s4, cmd_off, cmd_len, 1184, 6) in  // EXPIRE
  ints_get(s5, 19, 0) == 1 ? s5 : dec_err(s5, 12);

fn __l_cmd_build_after_check(s:ints, cmd_off:int, cmd_len:int, nargs:int, a1_off:int, a1_len:int, a2_off:int, a2_len:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let s0 = ints_set(s, 3, 2048) in
  let s1 = enc_bulk_str(enc_container_head(s0, 42, 1 + nargs), cmd_off, cmd_len) in
  let s2 = nargs >= 1 ? enc_bulk_str(s1, a1_off, a1_len) : s1 in
  let s3 = nargs >= 2 ? enc_bulk_str(s2, a2_off, a2_len) : s2 in
  ints_set(s3, 20, ints_get(s3, 3, 0) - 2048);

fn build_safe_cmd(s:ints, cmd_off:int, cmd_len:int, nargs:int, a1_off:int, a1_len:int, a2_off:int, a2_len:int) -> ints =
  let s0 = ints_set(s, 2, 0) in
  __l_cmd_build_after_check(check_cmd_allowlist(s0, cmd_off, cmd_len), cmd_off, cmd_len, nargs, a1_off, a1_len, a2_off, a2_len);

// --- Fixtures ---

fn init_fixtures(s:ints) -> ints =
  // "OK" at 1024 (2)
  let s1 = ints_set(ints_set(s, 1024, 79), 1025, 75) in
  // "ERR bad" at 1032 (7)
  let s2 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s1, 1032, 69), 1033, 82), 1034, 82), 1035, 32), 1036, 98), 1037, 97), 1038, 100) in
  // "foo" at 1048 (3)
  let s3 = ints_set(ints_set(ints_set(s2, 1048, 102), 1049, 111), 1050, 111) in
  // "k1" at 1056 (2), "k2" at 1064 (2)
  let s4 = ints_set(ints_set(s3, 1056, 107), 1057, 49) in
  let s5 = ints_set(ints_set(s4, 1064, 107), 1065, 50) in
  // "3.14" at 1072 (4)
  let s6 = ints_set(ints_set(ints_set(ints_set(s5, 1072, 51), 1073, 46), 1074, 49), 1075, 52) in
  // "1234567890" at 1080 (10)
  let s7 = ints_set(ints_set(ints_set(ints_set(ints_set(s6, 1080, 49), 1081, 50), 1082, 51), 1083, 52), 1084, 53) in
  let s8 = ints_set(ints_set(ints_set(ints_set(ints_set(s7, 1085, 54), 1086, 55), 1087, 56), 1088, 57), 1089, 48) in
  // "message" at 1096 (7)
  let s9 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s8, 1096, 109), 1097, 101), 1098, 115), 1099, 115), 1100, 97), 1101, 103), 1102, 101) in
  // "hello" at 1112 (5)
  let s10 = ints_set(ints_set(ints_set(ints_set(ints_set(s9, 1112, 104), 1113, 101), 1114, 108), 1115, 108), 1116, 111) in
  // Commands:
  // "GET" at 1152 (3)
  let s11 = ints_set(ints_set(ints_set(s10, 1152, 71), 1153, 69), 1154, 84) in
  // "SET" at 1160 (3)
  let s12 = ints_set(ints_set(ints_set(s11, 1160, 83), 1161, 69), 1162, 84) in
  // "DEL" at 1168 (3)
  let s13 = ints_set(ints_set(ints_set(s12, 1168, 68), 1169, 69), 1170, 76) in
  // "PING" at 1176 (4)
  let s14 = ints_set(ints_set(ints_set(ints_set(s13, 1176, 80), 1177, 73), 1178, 78), 1179, 71) in
  // "EXPIRE" at 1184 (6)
  let s15 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s14, 1184, 69), 1185, 88), 1186, 80), 1187, 73), 1188, 82), 1189, 69) in
  // "FLUSHALL" at 1192 (8)
  let s16 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s15, 1192, 70), 1193, 76), 1194, 85), 1195, 83), 1196, 72), 1197, 65), 1198, 76), 1199, 76) in
  // "CONFIG" at 1208 (6)
  let s17 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s16, 1208, 67), 1209, 79), 1210, 78), 1211, 70), 1212, 73), 1213, 71) in
  // "EVAL" at 1216 (4)
  let s18 = ints_set(ints_set(ints_set(ints_set(s17, 1216, 69), 1217, 86), 1218, 65), 1219, 76) in
  // "DEBUG" at 1224 (5)
  let s19 = ints_set(ints_set(ints_set(ints_set(ints_set(s18, 1224, 68), 1225, 69), 1226, 66), 1227, 85), 1228, 71) in
  // "mykey" at 1240 (5), "myval" at 1248 (5), "60" at 1256 (2)
  let s20 = ints_set(ints_set(ints_set(ints_set(ints_set(s19, 1240, 109), 1241, 121), 1242, 107), 1243, 101), 1244, 121) in
  let s21 = ints_set(ints_set(ints_set(ints_set(ints_set(s20, 1248, 109), 1249, 121), 1250, 118), 1251, 97), 1252, 108) in
  ints_set(ints_set(s21, 1256, 54), 1257, 48);

// --- Check helpers (single-use linear) ---

fn set_flag(s:ints, id:int, ok:int) -> ints =
  ints_set(s, 4095 + id, ok != 0 ? 1 : 0);

fn dec_enc(s:ints) -> ints =
  resp_decode(s, 2048, ints_get(s, 3, 0) - 2048);

fn check_ok(s:ints, id:int) -> ints =
  set_flag(s, id, ints_get(s, 2, 0) == 0 ? 1 : 0);

fn check_err(s:ints, id:int, want:int) -> ints =
  set_flag(s, id, ints_get(s, 2, 0) == want ? 1 : 0);

fn check_ok_int(s:ints, id:int, want:int) -> ints =
  set_flag(s, id, ints_get(s, 2, 0) == 0 && ints_get(s, 5, 0) == want ? 1 : 0);

fn check_ok_null(s:ints, id:int) -> ints =
  set_flag(s, id, ints_get(s, 2, 0) == 0 && ints_get(s, 22, 0) == 1 ? 1 : 0);

fn check_ok_bool(s:ints, id:int, want:int) -> ints =
  set_flag(s, id, ints_get(s, 2, 0) == 0 && ints_get(s, 21, 0) == want ? 1 : 0);

fn check_ok_len(s:ints, id:int, want:int) -> ints =
  set_flag(s, id, ints_get(s, 2, 0) == 0 && ints_get(s, 7, 0) == want ? 1 : 0);

// --- Group A: Round-trip all 13 RESP2/RESP3 types (1..18) ---

fn chk_01(s:ints) -> ints = check_ok_len(dec_enc(enc_simple_str(ints_set(s, 3, 2048), 1024, 2)), 1, 2);
fn chk_02(s:ints) -> ints = check_ok_len(dec_enc(enc_simple_err(ints_set(s, 3, 2048), 1032, 7)), 2, 7);
fn chk_03(s:ints) -> ints = check_ok_int(dec_enc(enc_resp_int(ints_set(s, 3, 2048), 42)), 3, 42);
fn chk_04(s:ints) -> ints = check_ok_int(dec_enc(enc_resp_int(ints_set(s, 3, 2048), -123)), 4, -123);
fn chk_05(s:ints) -> ints = check_ok_len(dec_enc(enc_bulk_str(ints_set(s, 3, 2048), 1048, 3)), 5, 3);
fn chk_06(s:ints) -> ints = check_ok_len(dec_enc(enc_bulk_str(ints_set(s, 3, 2048), 1048, 0)), 6, 0);
fn chk_07(s:ints) -> ints = check_ok_null(dec_enc(enc_null_bulk(ints_set(s, 3, 2048))), 7);

fn chk_08(s:ints) -> ints =
  let s1 = enc_container_head(ints_set(s, 3, 2048), 42, 2) in
  check_ok(dec_enc(enc_resp_int(enc_bulk_str(s1, 1048, 3), 7)), 8);

fn chk_09(s:ints) -> ints = check_ok_null(dec_enc(enc_null_arr(ints_set(s, 3, 2048))), 9);
fn chk_10(s:ints) -> ints = check_ok_null(dec_enc(enc_resp_null(ints_set(s, 3, 2048))), 10);
fn chk_11(s:ints) -> ints = check_ok_bool(dec_enc(enc_resp_bool(ints_set(s, 3, 2048), 1)), 11, 1);
fn chk_12(s:ints) -> ints = check_ok_bool(dec_enc(enc_resp_bool(ints_set(s, 3, 2048), 0)), 12, 0);
fn chk_13(s:ints) -> ints = check_ok_len(dec_enc(enc_double(ints_set(s, 3, 2048), 1072, 4)), 13, 4);
fn chk_14(s:ints) -> ints = check_ok_len(dec_enc(enc_bignum(ints_set(s, 3, 2048), 1080, 10)), 14, 10);

fn chk_15(s:ints) -> ints =
  let s1 = enc_container_head(ints_set(s, 3, 2048), 37, 2) in
  let s2 = enc_resp_int(enc_simple_str(s1, 1056, 2), 1) in
  check_ok(dec_enc(enc_resp_int(enc_simple_str(s2, 1064, 2), 2)), 15);

fn chk_16(s:ints) -> ints =
  let s1 = enc_container_head(ints_set(s, 3, 2048), 126, 2) in
  check_ok(dec_enc(enc_simple_str(enc_simple_str(s1, 1056, 2), 1064, 2)), 16);

fn chk_17(s:ints) -> ints =
  let s1 = enc_container_head(ints_set(s, 3, 2048), 124, 1) in
  check_ok(dec_enc(enc_resp_int(enc_simple_str(s1, 1056, 2), 9)), 17);

fn chk_18(s:ints) -> ints =
  let s1 = enc_container_head(ints_set(s, 3, 2048), 62, 2) in
  check_ok(dec_enc(enc_simple_str(enc_simple_str(s1, 1096, 7), 1112, 5)), 18);

// --- Group B: Security Guards (19..34) ---

fn chk_19(s:ints) -> ints =
  // Bare CR inside simple string: "+a\rb\r\n"
  let s1 = enc_crlf(enc_byte(enc_byte(enc_byte(enc_byte(ints_set(s, 3, 2048), 43), 97), 13), 98)) in
  check_err(dec_enc(s1), 19, 3);

fn chk_20(s:ints) -> ints =
  // Bare LF inside simple string (CRLF injection): "+a\nb\r\n"
  let s1 = enc_crlf(enc_byte(enc_byte(enc_byte(enc_byte(ints_set(s, 3, 2048), 43), 97), 10), 98)) in
  check_err(dec_enc(s1), 20, 3);

fn chk_21(s:ints) -> ints =
  // Bare LF inside simple error: "-E\nX\r\n"
  let s1 = enc_crlf(enc_byte(enc_byte(enc_byte(enc_byte(ints_set(s, 3, 2048), 45), 69), 10), 88)) in
  check_err(dec_enc(s1), 21, 3);

fn chk_22(s:ints) -> ints =
  // Missing trailing CRLF: "+OK"
  check_err(dec_enc(enc_raw(enc_byte(ints_set(s, 3, 2048), 43), 1024, 2)), 22, 1);

fn chk_23(s:ints) -> ints =
  // Truncated bulk string: "$5\r\nfoo\r\n"
  check_err(dec_enc(enc_crlf(enc_raw(enc_crlf(enc_uint(enc_byte(ints_set(s, 3, 2048), 36), 5)), 1048, 3))), 23, 1);

fn chk_24(s:ints) -> ints =
  // Missing CRLF after bulk payload: "$3\r\nfooXX"
  check_err(dec_enc(enc_byte(enc_byte(enc_raw(enc_crlf(enc_uint(enc_byte(ints_set(s, 3, 2048), 36), 3)), 1048, 3), 88), 88)), 24, 1);

fn chk_25(s:ints) -> ints =
  // Negative bulk length: "$-2\r\n"
  check_err(dec_enc(enc_crlf(enc_int(enc_byte(ints_set(s, 3, 2048), 36), -2))), 25, 5);

fn chk_26(s:ints) -> ints =
  // Negative array length: "*-2\r\n"
  check_err(dec_enc(enc_crlf(enc_int(enc_byte(ints_set(s, 3, 2048), 42), -2))), 26, 5);

fn chk_27(s:ints) -> ints =
  // Excessive bulk length: "$300\r\n" (> 256)
  check_err(dec_enc(enc_crlf(enc_uint(enc_byte(ints_set(s, 3, 2048), 36), 300))), 27, 6);

fn chk_28(s:ints) -> ints =
  // Excessive array count: "*40\r\n" (> 32)
  check_err(dec_enc(enc_crlf(enc_uint(enc_byte(ints_set(s, 3, 2048), 42), 40))), 28, 6);

fn chk_29(s:ints) -> ints =
  // Nesting depth 5 (> MAX_DEPTH=4): "*1\r\n*1\r\n*1\r\n*1\r\n*1\r\n:1\r\n"
  let s1 = enc_container_head(ints_set(s, 3, 2048), 42, 1) in
  let s2 = enc_container_head(s1, 42, 1) in
  let s3 = enc_container_head(s2, 42, 1) in
  let s4 = enc_container_head(s3, 42, 1) in
  let s5 = enc_container_head(s4, 42, 1) in
  check_err(dec_enc(enc_resp_int(s5, 1)), 29, 7);

fn chk_30(s:ints) -> ints =
  // Duplicate key in map (%)
  let s1 = enc_container_head(ints_set(s, 3, 2048), 37, 2) in
  let s2 = enc_resp_int(enc_simple_str(s1, 1056, 2), 1) in
  check_err(dec_enc(enc_resp_int(enc_simple_str(s2, 1056, 2), 2)), 30, 8);

fn chk_31(s:ints) -> ints =
  // Duplicate element in set (~)
  let s1 = enc_container_head(ints_set(s, 3, 2048), 126, 2) in
  check_err(dec_enc(enc_simple_str(enc_simple_str(s1, 1056, 2), 1056, 2)), 31, 8);

fn chk_32(s:ints) -> ints =
  // Trailing bytes: "+OK\r\n+OK\r\n"
  check_err(dec_enc(enc_simple_str(enc_simple_str(ints_set(s, 3, 2048), 1024, 2), 1024, 2)), 32, 11);

fn chk_33(s:ints) -> ints =
  // Invalid bool: "#x\r\n"
  check_err(dec_enc(enc_crlf(enc_byte(enc_byte(ints_set(s, 3, 2048), 35), 120))), 33, 9);

fn chk_34(s:ints) -> ints =
  // Non-empty null: "_x\r\n"
  check_err(dec_enc(enc_crlf(enc_byte(enc_byte(ints_set(s, 3, 2048), 95), 120))), 34, 10);

// --- Group C: Safe Command Builder & Allowlist (35..43) ---

fn __l_verify_cmd(s:ints, id:int) -> ints =
  ints_get(s, 2, 0) != 0 ? set_flag(s, id, 0) :
  check_ok(resp_decode(s, 2048, ints_get(s, 20, 0)), id);

fn chk_35(s:ints) -> ints = __l_verify_cmd(build_safe_cmd(s, 1152, 3, 1, 1240, 5, 0, 0), 35);
fn chk_36(s:ints) -> ints = __l_verify_cmd(build_safe_cmd(s, 1160, 3, 2, 1240, 5, 1248, 5), 36);
fn chk_37(s:ints) -> ints = __l_verify_cmd(build_safe_cmd(s, 1168, 3, 1, 1240, 5, 0, 0), 37);
fn chk_38(s:ints) -> ints = __l_verify_cmd(build_safe_cmd(s, 1176, 4, 0, 0, 0, 0, 0), 38);
fn chk_39(s:ints) -> ints = __l_verify_cmd(build_safe_cmd(s, 1184, 6, 2, 1240, 5, 1256, 2), 39);
fn chk_40(s:ints) -> ints = check_err(build_safe_cmd(s, 1192, 8, 0, 0, 0, 0, 0), 40, 12);
fn chk_41(s:ints) -> ints = check_err(build_safe_cmd(s, 1208, 6, 0, 0, 0, 0, 0), 41, 12);
fn chk_42(s:ints) -> ints = check_err(build_safe_cmd(s, 1216, 4, 0, 0, 0, 0, 0), 42, 12);
fn chk_43(s:ints) -> ints = check_err(build_safe_cmd(s, 1224, 5, 0, 0, 0, 0, 0), 43, 12);

// --- Aggregation ---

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
  let s1 = iterate(sum_step, 43, s0) in
  let s2 = ints_set(s1, 16002, 43) in
  let s3 = ints_set(ints_set(ints_set(s2, 16004, 1), 16005, 1), 16006, 1) in
  let s4 = iterate(group_ok_step, 18, s3, 4096, 16004) in
  let s5 = iterate(group_ok_step, 16, s4, 4114, 16005) in
  let s6 = iterate(group_ok_step, 9, s5, 4130, 16006) in
  let all_ok = ints_get(s6, 16001, 0) == 43 ? 1 : 0 in
  ints_set(ints_set(s6, 16000, all_ok), 16007, 1380275000);

fn main(s:ints) -> ints =
  let s0 = init_fixtures(s) in
  let s1 = chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s0))))))))) in
  let s2 = chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(s1))))))))) in
  let s3 = chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(s2)))))))) in
  let s4 = chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(s3)))))))) in
  let s5 = chk_43(chk_42(chk_41(chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(s4))))))))) in
  finalize(s5);
