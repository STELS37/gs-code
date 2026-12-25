// Standalone Pure-GS Zero-Libc RFC 5322 Headers, multipart/* & QP/Base64 CTE Gate
// Subsystem: selfhost-pure-gs/integrations/mime-multipart-pure-gs/mime_multipart_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input byte buffer (1 byte per i32 word, masked & 255)
//   s[512..767]   : Boundary byte buffer (up to 70 bytes)
//   s[1024..1079] : Metadata & error code
//     1024 = err_code (0=OK, 1=EMPTY, 2=BAD_HEADER_NAME, 3=BARE_CRLF_INJ,
//                      4=DUP_SMUGGLE, 5=MISSING_COLON, 6=BAD_BOUNDARY,
//                      7=MISSING_CLOSE_BOUNDARY, 8=TRUNCATED_BODY, 9=PART_LIMIT,
//                      10=DEPTH_LIMIT, 11=PATH_TRAVERSAL, 12=QP_INVALID, 13=B64_INVALID)
//     1025 = hdr_count, 1026 = seen_ct, 1027 = seen_cd, 1028 = unfolded_len
//     1029 = bndry_len, 1030 = part_count, 1031 = saw_close_bndry
//     1032 = preamble_len, 1033 = epilogue_len, 1034 = qp_out_len, 1035 = b64_out_len
//     1036 = hdr_ok_count, 1037..1055 = internal parser cursors/flags
//   s[2048..2559] : Decoded output buffer (unfolded value / QP / Base64)
//   s[3072..3327] : Part offset/length table (2 words per part: start, len)
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, hdr_ok, mp_cte_ok, abi_ver, magic)
//     magic = 1296649541 (0x4D494D45 "MIME"), abi_ver = 1
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (every `s` parameter used once per expr)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(zero_range(zero_range(zero_range(s, 0, 512), 512, 128), 1024, 56), 2048, 256), 3072, 32);

fn ascii_lower(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

fn is_ftext(c:int) -> int =
  (c >= 33 && c <= 126 && c != 58) ? 1 : 0;

fn hex_upper(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 65 && c <= 70) ? (c - 55) : -1;

fn b64_val(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  (c >= 97 && c <= 122) ? (c - 71) :
  (c >= 48 && c <= 57) ? (c + 4) :
  c == 43 ? 62 :
  c == 47 ? 63 : -1;

fn is_bndry_char(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 :
  (c >= 65 && c <= 90) ? 1 :
  (c >= 97 && c <= 122) ? 1 :
  (c == 32 || c == 39 || c == 40 || c == 41 || c == 43 ||
   c == 44 || c == 45 || c == 46 || c == 47 || c == 58 ||
   c == 61 || c == 63 || c == 95) ? 1 : 0;

fn match_ct(s:ints, pos:int, nlen:int) -> int =
  nlen != 12 ? 0 :
  (ascii_lower(b(s, pos)) == 99 &&
   ascii_lower(b(s, pos + 1)) == 111 &&
   ascii_lower(b(s, pos + 2)) == 110 &&
   ascii_lower(b(s, pos + 3)) == 116 &&
   ascii_lower(b(s, pos + 4)) == 101 &&
   ascii_lower(b(s, pos + 5)) == 110 &&
   ascii_lower(b(s, pos + 6)) == 116 &&
   b(s, pos + 7) == 45 &&
   ascii_lower(b(s, pos + 8)) == 116 &&
   ascii_lower(b(s, pos + 9)) == 121 &&
   ascii_lower(b(s, pos + 10)) == 112 &&
   ascii_lower(b(s, pos + 11)) == 101) ? 1 : 0;

fn match_cd(s:ints, pos:int, nlen:int) -> int =
  nlen != 19 ? 0 :
  (ascii_lower(b(s, pos)) == 99 &&
   ascii_lower(b(s, pos + 1)) == 111 &&
   ascii_lower(b(s, pos + 2)) == 110 &&
   ascii_lower(b(s, pos + 3)) == 116 &&
   ascii_lower(b(s, pos + 4)) == 101 &&
   ascii_lower(b(s, pos + 5)) == 110 &&
   ascii_lower(b(s, pos + 6)) == 116 &&
   b(s, pos + 7) == 45 &&
   ascii_lower(b(s, pos + 8)) == 100 &&
   ascii_lower(b(s, pos + 9)) == 105 &&
   ascii_lower(b(s, pos + 10)) == 115 &&
   ascii_lower(b(s, pos + 11)) == 112 &&
   ascii_lower(b(s, pos + 12)) == 111 &&
   ascii_lower(b(s, pos + 13)) == 115 &&
   ascii_lower(b(s, pos + 14)) == 105 &&
   ascii_lower(b(s, pos + 15)) == 116 &&
   ascii_lower(b(s, pos + 16)) == 105 &&
   ascii_lower(b(s, pos + 17)) == 111 &&
   ascii_lower(b(s, pos + 18)) == 110) ? 1 : 0;

// ---------------------------------------------------------------------------
// 1. RFC 5322 Header parser (unfolding CRLF SP/HTAB, bare CR/LF guard, dup CT/CD)
// ---------------------------------------------------------------------------
fn hdr_skip_ows_step(s:ints, i:int, dummy:int) -> ints =
  let p = r(s, 1037) in
  let lim = r(s, 1038) in
  (p < lim && (b(s, p) == 32 || b(s, p) == 9)) ? w(s, 1037, p + 1) : s;

fn hdr_scan_name_act(s:ints, p:int, c:int) -> ints =
  c == 58 ? w(s, 1041, 1) :
  (c == 13 || c == 10) ? w(set_err(s, 5), 1041, 2) :
  is_ftext(c) == 1 ? w(s, 1037, p + 1) :
  w(set_err(s, 2), 1041, 2);

fn hdr_scan_name_step(s:ints, i:int, start:int) -> ints =
  let p = r(s, 1037) in
  let lim = r(s, 1038) in
  let st = r(s, 1041) in
  (st != 0 || p >= lim) ? s : hdr_scan_name_act(s, p, b(s, p));

fn hdr_emit_val_byte(s:ints, c:int) -> ints =
  let op = r(s, 1040) in
  op < 256 ? w(w(s, 2048 + op, c), 1040, op + 1) : s;

fn hdr_val_step_crlf(s:ints, p:int, lim:int) -> ints =
  (p + 1 >= lim || b(s, p + 1) != 10) ? w(set_err(s, 3), 1042, 2) :
  (p + 2 < lim && (b(s, p + 2) == 32 || b(s, p + 2) == 9))
    ? w(hdr_emit_val_byte(s, 32), 1037, p + 3)
    : w(w(s, 1037, p + 2), 1042, 1);

fn hdr_scan_val_act(s:ints, p:int, lim:int, c:int) -> ints =
  c == 13 ? hdr_val_step_crlf(s, p, lim) :
  c == 10 ? w(set_err(s, 3), 1042, 2) :
  c == 0 ? w(set_err(s, 2), 1042, 2) :
  w(hdr_emit_val_byte(s, c), 1037, p + 1);

fn hdr_scan_val_step(s:ints, i:int, dummy:int) -> ints =
  let st = r(s, 1042) in
  let p = r(s, 1037) in
  let lim = r(s, 1038) in
  (st != 0 || p >= lim) ? s : hdr_scan_val_act(s, p, lim, b(s, p));

fn hdr_record_dup_cd(s:ints, is_cd:int) -> ints =
  is_cd == 1 ? (r(s, 1027) == 1 ? set_err(s, 4) : w(s, 1027, 1)) : s;

fn hdr_record_dup(s:ints, is_ct:int, is_cd:int) -> ints =
  hdr_record_dup_cd(is_ct == 1 ? (r(s, 1026) == 1 ? set_err(s, 4) : w(s, 1026, 1)) : s, is_cd);

fn hdr_finish_check(s:ints) -> ints =
  r(s, 1042) == 1 ? s : set_err(s, 3);

fn hdr_finish_line(s:ints, nstart:int, nlen:int) -> ints =
  let is_ct = match_ct(s, nstart, nlen) in
  let is_cd = match_cd(s, nstart, nlen) in
  hdr_finish_check(w(w(hdr_record_dup(s, is_ct, is_cd), 1025, r(s, 1025) + 1), 1028, r(s, 1040)));

fn hdr_after_val(s:ints, nstart:int, nlen:int) -> ints =
  r(s, 1024) != 0 ? w(s, 1039, 1) : hdr_finish_line(s, nstart, nlen);

fn hdr_parse_one_val(s:ints, nstart:int, nlen:int) -> ints =
  hdr_after_val(
    iterate(hdr_scan_val_step, 256,
      w(w(iterate(hdr_skip_ows_step, 32, w(s, 1037, r(s, 1037) + 1), 0), 1042, 0), 1040, 0),
      0),
    nstart, nlen);

fn hdr_parse_one_after_name(s:ints, nstart:int) -> ints =
  let st = r(s, 1041) in
  let nlen = r(s, 1037) - nstart in
  (r(s, 1024) != 0 || st != 1) ? w(set_err(s, 5), 1039, 1) :
  nlen == 0 ? w(set_err(s, 2), 1039, 1) :
  hdr_parse_one_val(s, nstart, nlen);

fn hdr_parse_line_go(s:ints, p:int) -> ints =
  hdr_parse_one_after_name(iterate(hdr_scan_name_step, 64, w(s, 1041, 0), p), p);

fn hdr_parse_line(s:ints, i:int, dummy:int) -> ints =
  let p = r(s, 1037) in
  let lim = r(s, 1038) in
  (r(s, 1039) != 0 || r(s, 1024) != 0) ? s :
  p >= lim ? w(s, 1039, 1) :
  (b(s, p) == 13 && p + 1 < lim && b(s, p + 1) == 10) ? w(w(s, 1037, p + 2), 1039, 1) :
  (b(s, p) == 13 || b(s, p) == 10) ? w(set_err(s, 3), 1039, 1) :
  hdr_parse_line_go(s, p);

fn parse_headers(s:ints, n:int) -> ints =
  n <= 0 ? set_err(s, 1) :
  iterate(hdr_parse_line, 24, w(w(w(s, 1037, 0), 1038, n), 1039, 0), 0);

// ---------------------------------------------------------------------------
// 2. Boundary validation, multipart/* splitting, depth/part guard, path guard
// ---------------------------------------------------------------------------
fn bndry_check_step(s:ints, i:int, blen:int) -> ints =
  i >= blen ? s :
  is_bndry_char(b(s, 512 + i)) == 1 ? s : set_err(s, 6);

fn validate_boundary(s:ints, blen:int) -> ints =
  (blen < 1 || blen > 70) ? set_err(s, 6) :
  b(s, 512 + blen - 1) == 32 ? set_err(s, 6) :
  iterate(bndry_check_step, 70, w(s, 1029, blen), blen);

fn match_bndry_inner(s:ints, i:int, base:int) -> ints =
  let blen = r(s, 1029) in
  (i >= blen || r(s, 1043) == 0) ? s :
  b(s, base + i) == b(s, 512 + i) ? s : w(s, 1043, 0);

fn match_bndry_at(s:ints, pos:int, lim:int) -> ints =
  let blen = r(s, 1029) in
  (pos + 2 + blen > lim || b(s, pos) != 45 || b(s, pos + 1) != 45)
    ? w(s, 1043, 0)
    : iterate(match_bndry_inner, 70, w(s, 1043, 1), pos + 2);

fn mp_record_close(s:ints, p:int, blen:int, lim:int) -> ints =
  let endp = p + 2 + blen + 2 in
  let epi = endp < lim ? (lim - endp) : 0 in
  w(w(w(w(s, 1031, 1), 1033, epi), 1044, lim), 1045, 1);

fn mp_record_open_cnt(s:ints, cnt:int, np:int) -> ints =
  w(cnt >= 4 ? set_err(s, 9) : w(s, 1030, cnt + 1), 1044, np);

fn mp_record_open_go(s:ints, p:int, blen:int, cnt:int) -> ints =
  let np = p + 2 + blen + 2 in
  let prev = r(s, 1047) in
  mp_record_open_cnt(
    w(cnt == 0 ? w(s, 1047, np) : w(w(s, 3072 + (cnt - 1) * 2 + 1, p - prev), 1047, np),
      3072 + cnt * 2, np),
    cnt, np);

fn mp_record_open_after(s:ints, p:int, blen:int, lim:int, cnt:int) -> ints =
  (p + 2 + blen + 1 < lim && b(s, p + 2 + blen) == 13 && b(s, p + 2 + blen + 1) == 10)
    ? mp_record_open_go(s, p, blen, cnt)
    : w(set_err(s, 8), 1045, 1);

fn mp_record_open(s:ints, p:int, blen:int, lim:int) -> ints =
  let cnt = r(s, 1030) in
  let pre = (cnt == 0 && r(s, 1046) == 0) ? p : r(s, 1032) in
  mp_record_open_after(w(w(s, 1032, pre), 1046, 1), p, blen, lim, cnt);

fn mp_scan_matched(s:ints, p:int, blen:int, lim:int) -> ints =
  r(s, 1043) == 0 ? w(s, 1044, p + 1) :
  (p + 2 + blen + 1 < lim && b(s, p + 2 + blen) == 45 && b(s, p + 2 + blen + 1) == 45)
    ? mp_record_close(s, p, blen, lim)
    : mp_record_open(s, p, blen, lim);

fn mp_scan_at_dash(s:ints, p:int, lim:int) -> ints =
  let blen = r(s, 1029) in
  mp_scan_matched(match_bndry_at(s, p, lim), p, blen, lim);

fn mp_scan_step(s:ints, i:int, lim:int) -> ints =
  let p = r(s, 1044) in
  (r(s, 1045) != 0 || r(s, 1024) != 0 || p >= lim) ? s :
  b(s, p) == 45 ? mp_scan_at_dash(s, p, lim) : w(s, 1044, p + 1);

fn mp_finalize(s:ints, depth:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1031) != 1 ? set_err(s, 7) :
  r(s, 1030) <= 0 ? set_err(s, 8) :
  s;

fn parse_multipart_after_b(s:ints, body_len:int, depth:int) -> ints =
  r(s, 1024) != 0 ? s :
  mp_finalize(iterate(mp_scan_step, 512, w(w(w(s, 1044, 0), 1045, 0), 1046, 0), body_len), depth);

fn parse_multipart(s:ints, blen:int, body_len:int, depth:int) -> ints =
  depth > 2 ? set_err(s, 10) : parse_multipart_after_b(validate_boundary(s, blen), body_len, depth);

fn fn_guard_act(s:ints, i:int, n:int, c:int) -> ints =
  (c == 0 || c == 92) ? set_err(s, 11) :
  (c == 46 && i + 2 < n && b(s, i + 1) == 46 && (b(s, i + 2) == 47 || b(s, i + 2) == 92))
    ? set_err(s, 11) :
  (c == 46 && i + 1 == n - 1 && b(s, i + 1) == 46) ? set_err(s, 11) : s;

fn fn_guard_step(s:ints, i:int, n:int) -> ints =
  (i >= n || r(s, 1024) != 0) ? s : fn_guard_act(s, i, n, b(s, i));

fn validate_filename(s:ints, n:int) -> ints =
  n <= 0 ? set_err(s, 11) :
  (b(s, 0) == 47 || b(s, 0) == 92) ? set_err(s, 11) :
  iterate(fn_guard_step, 128, s, n);

// ---------------------------------------------------------------------------
// 3. Quoted-Printable decoder (RFC 2045 §6.7: strict uppercase =XX, =\r\n)
// ---------------------------------------------------------------------------
fn qp_emit(s:ints, v:int, next_p:int) -> ints =
  let op = r(s, 1049) in
  w(w(w(s, 2048 + op, v), 1049, op + 1), 1048, next_p);

fn qp_handle_hex(s:ints, p:int) -> ints =
  let hi = hex_upper(b(s, p + 1)) in
  let lo = hex_upper(b(s, p + 2)) in
  (hi < 0 || lo < 0) ? w(set_err(s, 12), 1050, 1) :
  qp_emit(s, hi * 16 + lo, p + 3);

fn qp_handle_esc(s:ints, p:int, n:int) -> ints =
  p + 2 >= n ? w(set_err(s, 12), 1050, 1) :
  (b(s, p + 1) == 13 && b(s, p + 2) == 10) ? w(s, 1048, p + 3) :
  qp_handle_hex(s, p);

fn qp_step(s:ints, i:int, n:int) -> ints =
  let p = r(s, 1048) in
  (r(s, 1050) != 0 || r(s, 1024) != 0 || p >= n) ? s :
  b(s, p) == 61 ? qp_handle_esc(s, p, n) : qp_emit(s, b(s, p), p + 1);

fn qp_finish(s:ints) -> ints =
  r(s, 1024) == 0 ? w(s, 1034, r(s, 1049)) : s;

fn decode_qp(s:ints, n:int) -> ints =
  qp_finish(iterate(qp_step, 256, w(w(w(s, 1048, 0), 1049, 0), 1050, 0), n));

// ---------------------------------------------------------------------------
// 4. Strict canonical Base64 decoder (RFC 4648 §3.5: reject non-zero pad bits)
// ---------------------------------------------------------------------------
fn b64_emit3(s:ints, op:int, b0:int, b1:int, b2:int, cnt:int) -> ints =
  w(cnt >= 3 ? w(cnt >= 2 ? w(w(s, 2048 + op, b0), 2048 + op + 1, b1) : w(s, 2048 + op, b0), 2048 + op + 2, b2)
             : (cnt >= 2 ? w(w(s, 2048 + op, b0), 2048 + op + 1, b1) : w(s, 2048 + op, b0)),
    1051, op + cnt);

fn b64_pad1(s:ints, p:int, n:int, v0:int, v1:int, c2:int) -> ints =
  let v2 = b64_val(c2) in
  (p + 4 != n || v2 < 0 || (v2 & 3) != 0) ? set_err(s, 13) :
  b64_emit3(s, r(s, 1051), (v0 * 4) + (v1 / 16), ((v1 & 15) * 16) + (v2 / 4), 0, 2);

fn b64_full(s:ints, v0:int, v1:int, c2:int, c3:int) -> ints =
  let v2 = b64_val(c2) in
  let v3 = b64_val(c3) in
  (v2 < 0 || v3 < 0) ? set_err(s, 13) :
  b64_emit3(s, r(s, 1051), (v0 * 4) + (v1 / 16), ((v1 & 15) * 16) + (v2 / 4), ((v2 & 3) * 64) + v3, 3);

fn b64_quad_go(s:ints, p:int, n:int) -> ints =
  let c0 = b(s, p) in
  let c1 = b(s, p + 1) in
  let c2 = b(s, p + 2) in
  let c3 = b(s, p + 3) in
  let v0 = b64_val(c0) in
  let v1 = b64_val(c1) in
  (v0 < 0 || v1 < 0) ? set_err(s, 13) :
  (c2 == 61 && c3 == 61)
    ? ((p + 4 != n || (v1 & 15) != 0) ? set_err(s, 13)
       : b64_emit3(s, r(s, 1051), (v0 * 4) + (v1 / 16), 0, 0, 1)) :
  c2 == 61 ? set_err(s, 13) :
  c3 == 61 ? b64_pad1(s, p, n, v0, v1, c2) :
  b64_full(s, v0, v1, c2, c3);

fn b64_quad(s:ints, q:int, n:int) -> ints =
  let p = q * 4 in
  (r(s, 1024) != 0 || p >= n) ? s : b64_quad_go(s, p, n);

fn b64_finish(s:ints) -> ints =
  r(s, 1024) == 0 ? w(s, 1035, r(s, 1051)) : s;

fn decode_b64(s:ints, n:int) -> ints =
  (n < 0 || (n % 4) != 0) ? set_err(s, 13) :
  b64_finish(iterate(b64_quad, 64, w(s, 1051, 0), n));

// ---------------------------------------------------------------------------
// Strictly single-use check recorders (NO reuse of `s` across let + rec!)
// ---------------------------------------------------------------------------
fn rec_flag(s:ints, idx:int, ok:int) -> ints =
  w(s, 7943 + idx, ok);

fn chk_err(s:ints, idx:int, want:int) -> ints =
  rec_flag(s, idx, r(s, 1024) == want ? 1 : 0);

fn chk_err_and(s:ints, idx:int, slot:int, want:int) -> ints =
  rec_flag(s, idx, (r(s, 1024) == 0 && r(s, slot) == want) ? 1 : 0);

fn chk_fold_sp(s:ints, idx:int) -> ints =
  rec_flag(s, idx, (r(s, 1024) == 0 && r(s, 1028) == 8 && b(s, 2050) == 32 && b(s, 2051) == 119) ? 1 : 0);

fn chk_fold_htab(s:ints, idx:int) -> ints =
  rec_flag(s, idx, (r(s, 1024) == 0 && r(s, 1028) == 3 && b(s, 2049) == 32) ? 1 : 0);

fn chk_mp_valid2(s:ints, idx:int) -> ints =
  rec_flag(s, idx, (r(s, 1024) == 0 && r(s, 1030) == 2 && r(s, 1031) == 1 && r(s, 1032) == 1 && r(s, 1033) == 1) ? 1 : 0);

fn chk_qp_ab(s:ints, idx:int) -> ints =
  rec_flag(s, idx, (r(s, 1024) == 0 && r(s, 1034) == 3 && b(s, 2048) == 65 && b(s, 2049) == 32 && b(s, 2050) == 66) ? 1 : 0);

fn chk_qp_soft(s:ints, idx:int) -> ints =
  rec_flag(s, idx, (r(s, 1024) == 0 && r(s, 1034) == 2 && b(s, 2048) == 97 && b(s, 2049) == 98) ? 1 : 0);

fn chk_b64_man(s:ints, idx:int) -> ints =
  rec_flag(s, idx, (r(s, 1024) == 0 && r(s, 1035) == 3 && b(s, 2048) == 77 && b(s, 2049) == 97 && b(s, 2050) == 110) ? 1 : 0);

fn chk_b64_ma(s:ints, idx:int) -> ints =
  rec_flag(s, idx, (r(s, 1024) == 0 && r(s, 1035) == 2 && b(s, 2048) == 77 && b(s, 2049) == 97) ? 1 : 0);

fn chk_b64_m(s:ints, idx:int) -> ints =
  rec_flag(s, idx, (r(s, 1024) == 0 && r(s, 1035) == 1 && b(s, 2048) == 77) ? 1 : 0);

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn wb1(s:ints, p:int, a:int) -> ints = w(s, p, a);
fn wb4(s:ints, p:int, a:int, b1:int, c:int, d:int) -> ints =
  w(w(w(w(s, p, a), p + 1, b1), p + 2, c), p + 3, d);
fn wb8(s:ints, p:int, a:int, b1:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  wb4(wb4(s, p, a, b1, c, d), p + 4, e, f, g, h);

fn fx_h_simple(s:ints) -> ints =
  wb1(wb8(s, 0, 70, 114, 111, 109, 58, 32, 97, 13), 8, 10);

fn fx_h_fold_sp(s:ints) -> ints =
  wb1(wb4(wb8(wb8(s, 0, 83, 117, 98, 106, 101, 99, 116, 58), 8, 32, 104, 105, 13, 10, 32, 119, 111), 16, 114, 108, 100, 13), 20, 10);

fn fx_h_fold_htab(s:ints) -> ints =
  wb4(wb8(s, 0, 88, 45, 65, 58, 32, 97, 13, 10), 8, 9, 98, 13, 10);

fn fx_h_ct(s:ints) -> ints =
  wb1(wb1(wb8(wb8(wb8(s, 0, 67, 79, 78, 84, 69, 78, 84, 45), 8, 84, 89, 80, 69, 58, 32, 116, 101), 16, 120, 116, 47, 112, 108, 97, 105, 110), 24, 13), 25, 10);

fn fx_h_cd(s:ints) -> ints =
  wb1(wb4(wb8(wb8(wb8(s, 0, 99, 111, 110, 116, 101, 110, 116, 45), 8, 100, 105, 115, 112, 111, 115, 105, 116), 16, 105, 111, 110, 58, 32, 105, 110, 108), 24, 105, 110, 101, 13), 28, 10);

fn fx_h_dup_ct(s:ints) -> ints =
  wb1(wb8(wb8(wb1(wb8(wb8(s, 0, 67, 111, 110, 116, 101, 110, 116, 45), 8, 84, 121, 112, 101, 58, 32, 97, 13), 16, 10), 17, 67, 111, 110, 116, 101, 110, 116, 45), 25, 84, 121, 112, 101, 58, 32, 98, 13), 33, 10);

fn fx_h_dup_cd(s:ints) -> ints =
  wb8(wb8(wb8(wb8(wb8(wb8(s, 0, 67, 111, 110, 116, 101, 110, 116, 45), 8, 68, 105, 115, 112, 111, 115, 105, 116), 16, 105, 111, 110, 58, 32, 97, 13, 10), 24, 67, 111, 110, 116, 101, 110, 116, 45), 32, 68, 105, 115, 112, 111, 115, 105, 116), 40, 105, 111, 110, 58, 32, 98, 13, 10);

fn fx_h_bad_name(s:ints) -> ints =
  wb1(wb4(wb8(s, 0, 66, 97, 100, 32, 78, 97, 109, 101), 8, 58, 32, 120, 13), 12, 10);

fn fx_h_nocolon(s:ints) -> ints =
  wb1(wb8(s, 0, 78, 111, 67, 111, 108, 111, 110, 13), 8, 10);

fn fx_h_bare_lf(s:ints) -> ints =
  wb1(wb1(wb1(wb8(s, 0, 88, 58, 32, 97, 10, 89, 58, 32), 8, 98), 9, 13), 10, 10);

fn fx_h_bare_cr(s:ints) -> ints =
  wb1(wb1(wb1(wb8(s, 0, 88, 58, 32, 97, 13, 89, 58, 32), 8, 98), 9, 13), 10, 10);

fn fx_h_blank_end(s:ints) -> ints =
  wb8(s, 0, 88, 58, 32, 118, 13, 10, 13, 10);

fn fx_h_two(s:ints) -> ints =
  wb4(wb8(s, 0, 65, 58, 32, 49, 13, 10, 66, 58), 8, 32, 50, 13, 10);

fn fx_h_empty_name(s:ints) -> ints =
  wb1(wb8(s, 0, 58, 32, 101, 109, 112, 116, 121, 13), 8, 10);

fn set_b_b1(s:ints) -> ints = w(w(s, 512, 66), 513, 49);

fn fx_mp_valid2(s:ints) -> ints =
  wb1(wb1(wb8(wb8(wb8(set_b_b1(s), 0, 80, 45, 45, 66, 49, 13, 10, 97), 8, 13, 10, 45, 45, 66, 49, 13, 10), 16, 98, 13, 10, 45, 45, 66, 49, 45), 24, 45), 25, 69);

fn fx_mp_no_close(s:ints) -> ints =
  wb1(wb8(set_b_b1(s), 0, 45, 45, 66, 49, 13, 10, 97, 13), 8, 10);

fn fx_mp_trunc(s:ints) -> ints =
  wb4(set_b_b1(s), 0, 45, 45, 66, 49);

fn mp_write_part(s:ints, i:int, dummy:int) -> ints =
  let p = i * 6 in
  wb4(wb1(wb1(s, p + 4, 13), p + 5, 10), p, 45, 45, 66, 49);

fn fx_mp_5parts(s:ints) -> ints =
  wb4(wb1(wb1(iterate(mp_write_part, 5, set_b_b1(s), 0), 34, 45), 35, 45), 30, 45, 45, 66, 49);

fn fill_bndry_step(s:ints, i:int, c:int) -> ints = w(s, 512 + i, c);

// ---------------------------------------------------------------------------
// Checks 1..40 (strictly linear single-use `s` threading)
// ---------------------------------------------------------------------------
fn run_hdr_pos(s:ints) -> ints =
  let s1 = chk_err_and(parse_headers(fx_h_simple(reset_state(s)), 9), 1, 1025, 1) in
  let s2 = chk_fold_sp(parse_headers(fx_h_fold_sp(reset_state(s1)), 21), 2) in
  let s3 = chk_fold_htab(parse_headers(fx_h_fold_htab(reset_state(s2)), 12), 3) in
  let s4 = chk_err_and(parse_headers(fx_h_ct(reset_state(s3)), 26), 4, 1026, 1) in
  let s5 = chk_err_and(parse_headers(fx_h_cd(reset_state(s4)), 29), 5, 1027, 1) in
  let s6 = chk_err_and(parse_headers(fx_h_two(reset_state(s5)), 12), 6, 1025, 2) in
  let s7 = chk_err_and(parse_headers(fx_h_blank_end(reset_state(s6)), 8), 7, 1025, 1) in
  chk_err(parse_headers(reset_state(s7), 0), 8, 1);

fn run_hdr_neg(s:ints) -> ints =
  let s1 = chk_err(parse_headers(fx_h_dup_ct(reset_state(s)), 34), 9, 4) in
  let s2 = chk_err(parse_headers(fx_h_dup_cd(reset_state(s1)), 48), 10, 4) in
  let s3 = chk_err(parse_headers(fx_h_bad_name(reset_state(s2)), 13), 11, 2) in
  let s4 = chk_err(parse_headers(fx_h_nocolon(reset_state(s3)), 9), 12, 5) in
  let s5 = chk_err(parse_headers(fx_h_bare_lf(reset_state(s4)), 11), 13, 3) in
  let s6 = chk_err(parse_headers(fx_h_bare_cr(reset_state(s5)), 11), 14, 3) in
  let s7 = chk_err(parse_headers(fx_h_empty_name(reset_state(s6)), 9), 15, 2) in
  chk_err(parse_headers(wb8(reset_state(s7), 0, 88, 7, 58, 32, 97, 13, 10, 0), 7), 16, 2);

fn run_mp_a(s:ints) -> ints =
  let s1 = chk_err_and(validate_boundary(set_b_b1(reset_state(s)), 2), 17, 1029, 2) in
  let s2 = chk_err(validate_boundary(iterate(fill_bndry_step, 70, reset_state(s1), 65), 70), 18, 0) in
  let s3 = chk_err(validate_boundary(reset_state(s2), 0), 19, 6) in
  let s4 = chk_err(validate_boundary(iterate(fill_bndry_step, 71, reset_state(s3), 65), 71), 20, 6) in
  let s5 = chk_err(validate_boundary(wb4(reset_state(s4), 512, 65, 66, 32, 0), 3), 21, 6) in
  chk_mp_valid2(parse_multipart(fx_mp_valid2(reset_state(s5)), 2, 26, 1), 22);

fn run_mp_b(s:ints) -> ints =
  let s1 = chk_err(parse_multipart(fx_mp_no_close(reset_state(s)), 2, 9, 1), 23, 7) in
  let s2 = chk_err(parse_multipart(fx_mp_trunc(reset_state(s1)), 2, 4, 1), 24, 8) in
  let s3 = chk_err(parse_multipart(fx_mp_5parts(reset_state(s2)), 2, 36, 1), 25, 9) in
  let s4 = chk_err(parse_multipart(fx_mp_valid2(reset_state(s3)), 2, 26, 3), 26, 10) in
  let s5 = chk_err(validate_filename(wb4(wb1(reset_state(s4), 4, 116), 0, 97, 46, 116, 120), 5), 27, 0) in
  chk_err(validate_filename(wb4(wb1(wb1(reset_state(s5), 4, 116), 5, 99), 0, 46, 46, 47, 101), 6), 28, 11);

fn run_qp(s:ints) -> ints =
  let s1 = chk_qp_ab(decode_qp(wb1(wb8(reset_state(s), 0, 61, 52, 49, 61, 50, 48, 61, 52), 8, 50), 9), 29) in
  let s2 = chk_qp_soft(decode_qp(wb1(wb4(reset_state(s1), 0, 97, 61, 13, 10), 4, 98), 5), 30) in
  let s3 = chk_err(decode_qp(wb4(reset_state(s2), 0, 61, 50, 102, 0), 3), 31, 12) in
  let s4 = chk_err(decode_qp(wb4(reset_state(s3), 0, 61, 90, 90, 0), 3), 32, 12) in
  let s5 = chk_err(decode_qp(wb4(reset_state(s4), 0, 61, 52, 0, 0), 2), 33, 12) in
  chk_err(decode_qp(wb4(reset_state(s5), 0, 61, 10, 97, 0), 3), 34, 12);

fn run_b64(s:ints) -> ints =
  let s1 = chk_b64_man(decode_b64(wb4(reset_state(s), 0, 84, 87, 70, 117), 4), 35) in
  let s2 = chk_b64_ma(decode_b64(wb4(reset_state(s1), 0, 84, 87, 69, 61), 4), 36) in
  let s3 = chk_b64_m(decode_b64(wb4(reset_state(s2), 0, 84, 81, 61, 61), 4), 37) in
  let s4 = chk_err(decode_b64(wb4(reset_state(s3), 0, 65, 66, 67, 0), 3), 38, 13) in
  let s5 = chk_err(decode_b64(wb4(reset_state(s4), 0, 65, 66, 33, 68), 4), 39, 13) in
  chk_err(decode_b64(wb4(reset_state(s5), 0, 65, 66, 61, 61), 4), 40, 13);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7983]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1296649541);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_b64(run_qp(run_mp_b(run_mp_a(run_hdr_neg(run_hdr_pos(zero_range(s, 7936, 48))))))), 0));
