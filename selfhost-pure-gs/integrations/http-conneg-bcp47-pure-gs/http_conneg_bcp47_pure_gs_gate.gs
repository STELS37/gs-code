// Standalone Pure-GS Zero-Libc BCP 47 (RFC 5646 / RFC 4647) Language Tag
// Parser/Canonicalizer/Matcher & RFC 9110 HTTP Content Negotiation Validator
// (Accept, Accept-Language, Accept-Encoding with q=0.000..1.000 & anti-DoS).
// Subsystem: selfhost-pure-gs/integrations/http-conneg-bcp47-pure-gs/http_conneg_bcp47_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion)
// and STRICT single-use linear s:ints parameter passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

// ---------------------------------------------------------------------------
// Low-level strict-linear helpers (zero multi-use let bindings on s:ints)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn wb(s:ints, p:int, a:int) -> ints = w(s, p, a & 255);
fn wb2(s:ints, p:int, a:int, b:int) -> ints = wb(wb(s, p, a), p + 1, b);
fn wb3(s:ints, p:int, a:int, b:int, c:int) -> ints = wb(wb2(s, p, a, b), p + 2, c);
fn wb4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = wb(wb3(s, p, a, b, c), p + 3, d);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn rec_err(s:ints, id:int, code:int) -> ints =
  rec(s, id, r(s, 1024) == code ? 1 : 0);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

// ---------------------------------------------------------------------------
// Character classification & casing helpers
// ---------------------------------------------------------------------------
fn to_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn to_upper(c:int) -> int = (c >= 97 && c <= 122) ? (c - 32) : c;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alnum(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_ows(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_ctrl_bad(c:int) -> int =
  (c == 0 || c == 13 || c == 10 || (c < 32 && c != 9) || c == 127) ? 1 : 0;
fn is_bcp_ctrl(c:int) -> int = (c < 32 || c == 127) ? 1 : 0;

fn singleton_idx(c:int) -> int =
  let lc = to_lower(c) in
  (lc >= 97 && lc <= 122) ? (lc - 97) :
  ((lc >= 48 && lc <= 57) ? (26 + (lc - 48)) : 36);

// ---------------------------------------------------------------------------
// Error codes (s[1024]):
//   0  OK
//   1  ERR_CTRL_OR_CRLF       (NUL, CR, LF, or control byte)
//   2  ERR_LENGTH             (empty or exceeds max_len)
//   3  ERR_EMPTY_SUBTAG       (leading '-', trailing '-', or '--')
//   4  ERR_INVALID_CHAR       (non-alnum in BCP 47 subtag)
//   5  ERR_PRIMARY_LANG       (invalid primary language subtag)
//   6  ERR_SUBTAG_LEN_ORDER   (subtag > 8 chars or invalid length/order)
//   7  ERR_DUP_SINGLETON      (duplicate extension singleton)
//   8  ERR_BAD_EXTENSION      (dangling/invalid extension or privateuse)
//   9  ERR_BAD_QVALUE         (q= outside 0.000..1.000 or >3 decimals)
//   10 ERR_DOS_LIMIT          (>16 items or >4 params per item)
//   11 ERR_MEDIA_TYPE         (missing '/', empty type/subtype, or '*/sub')
//   12 ERR_ENCODING           (empty encoding token)
//   13 ERR_HEADER_SYNTAX      (missing '=' in param or empty lang token)
//
// State layout (s[1024..1071]):
//   1024 err_code        1025 canon_len       1026 q_val           1027 item_count
//   1028 best_idx        1029 best_q          1030 best_spec       1031 tok_end
//   1032 base            1033 len             1034 pos             1035 end
//   1036 out_pos         1037 phase           1038 ext_count       1039 scan_done
//   1040 all_alpha       1041 all_digit       1042 all_alnum       1043 sub_mode
//   1044 match_ok        1045 item_pos        1046 item_end        1047 p_pos
//   1048 p_end           1049 p_count         1050 eq_pos          1051 wc_seen
//   1052 wc_q            1053 target_len      1054 cur_q           1055 cur_ts
//   1056 cur_te          1057 sl_pos          1058 q_mult          1059 q_acc
//   1060 q_ok            1061 eq_flag         1062 bcp_sub_base    1063 bcp_sub_len
//
// Region layout:
//   s[0..511]     : primary input bytes
//   s[512..767]   : secondary input bytes (match target / offered tag)
//   s[768..895]   : canonicalized BCP 47 output buffer
//   s[1100..1135] : singleton seen flags (0..35)
//   s[1200..1207] : per-encoding q values (1=gzip, 2=br, 3=zstd, 4=identity)
//   s[1220..1227] : per-encoding seen flags
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1129270855)
//   s[7944..7985] : per-check flags 1..42
// ---------------------------------------------------------------------------

fn clear_input(s:ints) -> ints = zero_range(zero_range(s, 0, 512), 512, 256);

fn check_hdr_ctrl_step(s:ints, i:int, base:int) -> ints =
  let len = r(s, 1033) in
  (i >= len || r(s, 1024) != 0) ? s :
  (is_ctrl_bad(r(s, base + i)) == 1 ? w(s, 1024, 1) : s);

fn check_header_safe(s:ints, base:int, len:int, max_len:int) -> ints =
  (len <= 0 || len > max_len) ? w(s, 1024, 2) :
  iterate(check_hdr_ctrl_step, len, w(w(s, 1024, 0), 1033, len), base);

// ---------------------------------------------------------------------------
// BCP 47 / RFC 5646 parser & canonicalizer
// ---------------------------------------------------------------------------
fn bcp_ctrl_step(s:ints, i:int, base:int) -> ints =
  (r(s, 1024) != 0) ? s :
  (is_bcp_ctrl(r(s, base + i)) == 1 ? w(s, 1024, 1) : s);

fn bcp_find_dash_step(s:ints, i:int, base:int) -> ints =
  let len = r(s, 1033) in
  let pos = r(s, 1034) in
  let idx = pos + i in
  (r(s, 1039) == 1) ? s :
  ((idx >= len || r(s, base + idx) == 45) ? w(w(s, 1035, idx), 1039, 1) : s);

fn bcp_classify_step(s:ints, i:int, sub_base:int) -> ints =
  let c = r(s, sub_base + i) in
  let a0 = (is_alpha(c) == 1) ? r(s, 1040) : 0 in
  let d0 = (is_digit(c) == 1) ? r(s, 1041) : 0 in
  let n0 = (is_alnum(c) == 1) ? r(s, 1042) : 0 in
  w(w(w(s, 1040, a0), 1041, d0), 1042, n0);

fn bcp_canon_step(s:ints, i:int, dst:int) -> ints =
  let src = r(s, 1062) in
  let mode = r(s, 1043) in
  let c = r(s, src + i) in
  let out = (mode == 1) ? to_upper(c) :
            ((mode == 2) ? (i == 0 ? to_upper(c) : to_lower(c)) : to_lower(c)) in
  w(s, dst + i, out);

fn bcp_emit_sub(s:ints, sub_base:int, slen:int, mode:int, new_phase:int, new_ext:int) -> ints =
  let op0 = r(s, 1036) in
  let op = op0 > 0 ? (op0 + 1) : op0 in
  let s1 = op0 > 0 ? w(s, 768 + op0, 45) : s in
  let s2 = w(w(s1, 1062, sub_base), 1043, mode) in
  let s3 = iterate(bcp_canon_step, slen, s2, 768 + op) in
  w(w(w(s3, 1036, op + slen), 1037, new_phase), 1038, new_ext);

fn bcp_emit_singleton(s:ints, sub_base:int, sc:int) -> ints =
  let sidx = singleton_idx(sc) in
  let phase = r(s, 1037) in
  let extc = r(s, 1038) in
  (phase == 5 && extc == 0) ? w(s, 1024, 8) :
  (sidx >= 36 ? w(s, 1024, 8) :
  (sc == 120 ? bcp_emit_sub(s, sub_base, 1, 0, 6, 0) :
  (r(s, 1100 + sidx) == 1 ? w(s, 1024, 7) :
   bcp_emit_sub(w(s, 1100 + sidx, 1), sub_base, 1, 0, 5, 0))));

fn bcp_handle_sub(s:ints, sub_base:int, slen:int) -> ints =
  let phase = r(s, 1037) in
  let extc = r(s, 1038) in
  let aa = r(s, 1040) in
  let ad = r(s, 1041) in
  let an = r(s, 1042) in
  let c0 = to_lower(r(s, sub_base)) in
  (slen == 0) ? w(s, 1024, 3) :
  (slen > 8 ? w(s, 1024, 6) :
  (an == 0 ? w(s, 1024, 4) :
  (phase == 0 ? (
    (slen == 1 && c0 == 120) ? bcp_emit_sub(s, sub_base, slen, 0, 6, 0) :
    ((slen >= 2 && slen <= 8 && aa == 1) ? bcp_emit_sub(s, sub_base, slen, 0, 1, 0) :
     w(s, 1024, 5))
  ) :
  (phase == 6 ? bcp_emit_sub(s, sub_base, slen, 0, 6, extc + 1) :
  (slen == 1 ? bcp_emit_singleton(s, sub_base, c0) :
  (phase == 5 ? (
    (slen >= 2 && slen <= 8) ? bcp_emit_sub(s, sub_base, slen, 0, 5, extc + 1) :
    w(s, 1024, 8)
  ) :
  ((phase == 1 && slen == 4 && aa == 1) ? bcp_emit_sub(s, sub_base, slen, 2, 2, 0) :
  (((phase == 1 || phase == 2) && ((slen == 2 && aa == 1) || (slen == 3 && ad == 1))) ? bcp_emit_sub(s, sub_base, slen, 1, 3, 0) :
  (((slen >= 5 && slen <= 8) || (slen == 4 && is_digit(r(s, sub_base)) == 1)) ? bcp_emit_sub(s, sub_base, slen, 0, 4, 0) :
   w(s, 1024, 6))))))))));

fn bcp_advance(s:ints, base:int, len:int, end:int) -> ints =
  let next_pos = (end < len && r(s, base + end) == 45) ? (end + 1) : end in
  w(s, 1034, next_pos);

fn bcp_sub_after_classify(s:ints, base:int, len:int, sub_base:int, slen:int, end:int) -> ints =
  bcp_advance(bcp_handle_sub(s, sub_base, slen), base, len, end);

fn bcp_sub_step(s:ints, i:int, base:int) -> ints =
  let len = r(s, 1033) in
  let pos = r(s, 1034) in
  (r(s, 1024) != 0 || pos >= len) ? s :
  bcp_sub_process(iterate(bcp_find_dash_step, len - pos + 1, w(w(s, 1035, len), 1039, 0), base), base, len, pos);

fn bcp_sub_process(s:ints, base:int, len:int, pos:int) -> ints =
  let end = r(s, 1035) in
  let slen = end - pos in
  let sb = base + pos in
  (slen == 0) ? w(s, 1024, 3) :
  (slen > 8 ? w(s, 1024, 6) :
  bcp_sub_after_classify(
    iterate(bcp_classify_step, slen, w(w(w(s, 1040, 1), 1041, 1), 1042, 1), sb),
    base, len, sb, slen, end));

fn bcp_finalize(s:ints) -> ints =
  let err = r(s, 1024) in
  let phase = r(s, 1037) in
  let extc = r(s, 1038) in
  (err != 0) ? w(s, 1025, 0) :
  (((phase == 5 || phase == 6) && extc == 0) ? w(w(s, 1024, 8), 1025, 0) :
   w(s, 1025, r(s, 1036)));

fn bcp_parse_body(s:ints, base:int, len:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, base) == 45 || r(s, base + len - 1) == 45) ? w(s, 1024, 3) :
   bcp_finalize(iterate(bcp_sub_step, len, s, base)));

fn bcp47_parse_range(s:ints, base:int, len:int) -> ints =
  let s0 = zero_range(zero_range(s, 768, 128), 1100, 36) in
  let s1 = w(w(w(w(w(w(s0, 1024, 0), 1025, 0), 1033, len), 1034, 0), 1036, 0), 1037, 0) in
  let s2 = w(s1, 1038, 0) in
  (len <= 0 || len > 128) ? w(s2, 1024, 2) :
  bcp_parse_body(iterate(bcp_ctrl_step, len, s2, base), base, len);

// ---------------------------------------------------------------------------
// RFC 4647 Basic Filtering & Lookup
// ---------------------------------------------------------------------------
fn eq_ci_step(s:ints, i:int, rbase:int) -> ints =
  let tbase = r(s, 1062) in
  (to_lower(r(s, rbase + i)) != to_lower(r(s, tbase + i))) ? w(s, 1061, 0) : s;

fn bcp47_match_score(s:ints, rbase:int, rlen:int, tbase:int, tlen:int) -> ints =
  // Writes match score to s[1044]: 3=exact, 2=prefix, 1=wildcard '*', 0=no match
  (rlen == 1 && r(s, rbase) == 42) ? w(s, 1044, 1) :
  ((rlen <= 0 || tlen <= 0 || rlen > tlen) ? w(s, 1044, 0) :
  bcp47_match_finish(iterate(eq_ci_step, rlen, w(w(s, 1061, 1), 1062, tbase), rbase), rlen, tbase, tlen));

fn bcp47_match_finish(s:ints, rlen:int, tbase:int, tlen:int) -> ints =
  (r(s, 1061) == 0) ? w(s, 1044, 0) :
  (rlen == tlen ? w(s, 1044, 3) :
  (r(s, tbase + rlen) == 45 ? w(s, 1044, 2) : w(s, 1044, 0)));

fn eq_raw_step(s:ints, i:int, base:int) -> ints =
  let exp = r(s, 1062) in
  (r(s, base + i) != r(s, exp + i)) ? w(s, 1061, 0) : s;

fn canon_eq(s:ints, base:int, len:int, exp:int, elen:int) -> ints =
  (len != elen) ? w(s, 1061, 0) :
  iterate(eq_raw_step, len, w(w(s, 1061, 1), 1062, exp), base);

// ---------------------------------------------------------------------------
// RFC 9110 q-value parser (strict integer 0..1000, max 3 decimals)
// ---------------------------------------------------------------------------
fn trim_left_step(s:ints, i:int, base:int) -> ints =
  let p = r(s, 1055) in
  let q = r(s, 1056) in
  (p < q && is_ows(r(s, base + p)) == 1) ? w(s, 1055, p + 1) : s;

fn trim_right_step(s:ints, i:int, base:int) -> ints =
  let p = r(s, 1055) in
  let q = r(s, 1056) in
  (q > p && is_ows(r(s, base + q - 1)) == 1) ? w(s, 1056, q - 1) : s;

fn trim_range(s:ints, base:int, start:int, end:int) -> ints =
  let s1 = w(w(s, 1055, start), 1056, end) in
  let n = end - start in
  (n <= 0) ? s1 :
  iterate(trim_right_step, n, iterate(trim_left_step, n, s1, base), base);

fn q_frac0_step(s:ints, i:int, pbase:int) -> ints =
  let ch = r(s, pbase + 2 + i) in
  let m = r(s, 1058) in
  let acc = r(s, 1059) in
  (r(s, 1060) == 0) ? s :
  (is_digit(ch) == 0 ? w(s, 1060, 0) :
   w(w(s, 1059, acc + (ch - 48) * m), 1058, m / 10));

fn q_frac1_step(s:ints, i:int, pbase:int) -> ints =
  (r(s, pbase + 2 + i) != 48) ? w(s, 1060, 0) : s;

fn q_parse_trimmed(s:ints, base:int) -> ints =
  let p = r(s, 1055) in
  let q = r(s, 1056) in
  let l = q - p in
  let pb = base + p in
  let c0 = r(s, pb) in
  (l <= 0 || l > 5) ? w(w(s, 1024, 9), 1026, 0) :
  (c0 == 48 ? (
    l == 1 ? w(w(s, 1024, 0), 1026, 0) :
    ((r(s, pb + 1) != 46 || l == 2) ? w(w(s, 1024, 9), 1026, 0) :
     q_finish_0(iterate(q_frac0_step, l - 2, w(w(w(s, 1058, 100), 1059, 0), 1060, 1), pb)))
  ) :
  (c0 == 49 ? (
    l == 1 ? w(w(s, 1024, 0), 1026, 1000) :
    ((r(s, pb + 1) != 46 || l == 2) ? w(w(s, 1024, 9), 1026, 0) :
     q_finish_1(iterate(q_frac1_step, l - 2, w(s, 1060, 1), pb)))
  ) : w(w(s, 1024, 9), 1026, 0)));

fn q_finish_0(s:ints) -> ints =
  r(s, 1060) == 0 ? w(w(s, 1024, 9), 1026, 0) : w(w(s, 1024, 0), 1026, r(s, 1059));

fn q_finish_1(s:ints) -> ints =
  r(s, 1060) == 0 ? w(w(s, 1024, 9), 1026, 0) : w(w(s, 1024, 0), 1026, 1000);

fn parse_q_range(s:ints, base:int, start:int, end:int) -> ints =
  q_parse_trimmed(trim_range(s, base, start, end), base);

// ---------------------------------------------------------------------------
// Generic parameter scanner (';param=val' after token end)
// Sets s[1024]=err, s[1026]=q (default 1000), s[1031]=tok_end
// ---------------------------------------------------------------------------
fn find_char_step(s:ints, i:int, target:int) -> ints =
  let base = r(s, 1032) in
  let pos = r(s, 1047) in
  let lim = r(s, 1048) in
  let idx = pos + i in
  (r(s, 1039) == 1) ? s :
  ((idx >= lim || r(s, base + idx) == target) ? w(w(s, 1050, idx), 1039, 1) : s);

fn find_char(s:ints, base:int, start:int, end:int, ch:int) -> ints =
  iterate(find_char_step, end - start + 1, w(w(w(w(w(s, 1032, base), 1047, start), 1048, end), 1050, end), 1039, 0), ch);

fn param_handle_eq(s:ints, base:int, ks:int, pe:int) -> ints =
  let eqp = r(s, 1050) in
  (eqp >= pe) ? w(s, 1024, 13) :
  param_handle_kv(trim_range(s, base, ks, eqp), base, eqp + 1, pe);

fn param_handle_kv(s:ints, base:int, vs:int, ve:int) -> ints =
  let ks = r(s, 1055) in
  let ke = r(s, 1056) in
  ((ke - ks == 1) && to_lower(r(s, base + ks)) == 113) ? parse_q_range(s, base, vs, ve) : s;

fn param_step(s:ints, i:int, base:int) -> ints =
  let p = r(s, 1045) in
  let end = r(s, 1046) in
  let pc = r(s, 1049) in
  (r(s, 1024) != 0 || p >= end) ? s :
  (pc >= 4 ? w(s, 1024, 10) :
   param_after_semi(find_char(w(w(s, 1049, pc + 1), 1045, p + 1), base, p + 1, end, 59), base, p + 1));

fn param_after_semi(s:ints, base:int, ps:int) -> ints =
  let pe = r(s, 1050) in
  param_after_trim(trim_range(w(s, 1045, pe), base, ps, pe), base, pe);

fn param_after_trim(s:ints, base:int, pe:int) -> ints =
  let ks = r(s, 1055) in
  param_handle_eq(find_char(s, base, ks, pe, 61), base, ks, pe);

fn parse_item_q(s:ints, base:int, start:int, end:int) -> ints =
  let s1 = find_char(w(w(s, 1024, 0), 1026, 1000), base, start, end, 59) in
  let tok_end = r(s1, 1050) in
  let s2 = w(w(w(w(s1, 1031, tok_end), 1045, tok_end), 1046, end), 1049, 0) in
  iterate(param_step, 5, s2, base);

// ---------------------------------------------------------------------------
// RFC 9110 Accept-Encoding Negotiator
// ---------------------------------------------------------------------------
fn match_ci4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (to_lower(r(s, p)) == a && to_lower(r(s, p + 1)) == b &&
   to_lower(r(s, p + 2)) == c && to_lower(r(s, p + 3)) == d) ? 1 : 0;

fn enc_id(s:ints, start:int, len:int) -> int =
  (len == 1 && r(s, start) == 42) ? 5 :
  ((len == 2 && to_lower(r(s, start)) == 98 && to_lower(r(s, start + 1)) == 114) ? 2 :
  ((len == 4 && match_ci4(s, start, 103, 122, 105, 112) == 1) ? 1 :
  ((len == 4 && match_ci4(s, start, 122, 115, 116, 100) == 1) ? 3 :
  ((len == 8 && match_ci4(s, start, 105, 100, 101, 110) == 1 && match_ci4(s, start + 4, 116, 105, 116, 121) == 1) ? 4 : 0))));

fn enc_record(s:ints, ts:int, te:int, qv:int) -> ints =
  (te <= ts) ? w(s, 1024, 12) :
  let eid = enc_id(s, ts, te - ts) in
  (eid == 5 ? w(w(s, 1051, 1), 1052, qv) :
  ((eid >= 1 && eid <= 4) ? w(w(s, 1220 + eid, 1), 1200 + eid, qv) : s));

fn enc_item_after_q(s:ints, start:int) -> ints =
  (r(s, 1024) != 0) ? s :
  enc_item_after_trim(trim_range(s, 0, start, r(s, 1031)), r(s, 1026));

fn enc_item_after_trim(s:ints, qv:int) -> ints =
  enc_record(s, r(s, 1055), r(s, 1056), qv);

fn enc_item_step(s:ints, i:int, len:int) -> ints =
  let p = r(s, 1034) in
  let items = r(s, 1027) in
  (r(s, 1024) != 0 || p >= len) ? s :
  (items >= 16 ? w(s, 1024, 10) :
   enc_item_found(find_char(w(s, 1027, items + 1), 0, p, len, 44), p));

fn enc_item_found(s:ints, p:int) -> ints =
  let ie = r(s, 1050) in
  enc_item_after_q(parse_item_q(w(s, 1034, ie + 1), 0, p, ie), p);

fn enc_pick_step(s:ints, k:int, dummy:int) -> ints =
  let cid = k == 0 ? 3 : (k == 1 ? 2 : (k == 2 ? 1 : 4)) in
  let cq = r(s, 1220 + cid) == 1 ? r(s, 1200 + cid) :
           (r(s, 1051) == 1 ? r(s, 1052) : (cid == 4 ? 1 : 0)) in
  (cq > r(s, 1029)) ? w(w(s, 1028, cid), 1029, cq) : s;

fn enc_finalize(s:ints) -> ints =
  (r(s, 1024) != 0) ? w(w(s, 1028, 0), 1029, 0) :
  iterate(enc_pick_step, 4, w(w(s, 1028, 0), 1029, 0), 0);

fn negotiate_encoding(s:ints, len:int) -> ints =
  let s0 = check_header_safe(s, 0, len, 256) in
  (r(s0, 1024) != 0) ? s0 :
  enc_finalize(iterate(enc_item_step, 17,
    w(w(w(w(zero_range(zero_range(s0, 1200, 8), 1220, 8), 1034, 0), 1027, 0), 1051, 0), 1052, 0), len));

// ---------------------------------------------------------------------------
// RFC 9110 Accept Media-Type Specificity
// ---------------------------------------------------------------------------
fn media_eval(s:ints, ts:int, te:int, qv:int, idx:int) -> ints =
  let sl = r(s, 1050) in
  (sl <= ts || sl + 1 >= te) ? w(s, 1024, 11) :
  let t_wc = (sl - ts == 1 && r(s, ts) == 42) ? 1 : 0 in
  let st_wc = (te - (sl + 1) == 1 && r(s, sl + 1) == 42) ? 1 : 0 in
  (t_wc == 1 && st_wc == 0) ? w(s, 1024, 11) :
  let spec = t_wc == 1 ? 1 : (st_wc == 1 ? 2 : 3) in
  ((qv > r(s, 1029)) || (qv == r(s, 1029) && spec > r(s, 1030))) ?
    w(w(w(s, 1028, idx), 1029, qv), 1030, spec) : s;

fn media_after_q(s:ints, start:int, idx:int) -> ints =
  (r(s, 1024) != 0) ? s :
  media_after_trim(trim_range(s, 0, start, r(s, 1031)), r(s, 1026), idx);

fn media_after_trim(s:ints, qv:int, idx:int) -> ints =
  let ts = r(s, 1055) in
  let te = r(s, 1056) in
  media_eval(find_char(s, 0, ts, te, 47), ts, te, qv, idx);

fn media_item_step(s:ints, i:int, len:int) -> ints =
  let p = r(s, 1034) in
  let items = r(s, 1027) in
  (r(s, 1024) != 0 || p >= len) ? s :
  (items >= 16 ? w(s, 1024, 10) :
   media_item_found(find_char(w(s, 1027, items + 1), 0, p, len, 44), p, items + 1));

fn media_item_found(s:ints, p:int, idx:int) -> ints =
  let ie = r(s, 1050) in
  media_after_q(parse_item_q(w(s, 1034, ie + 1), 0, p, ie), p, idx);

fn parse_accept_media(s:ints, len:int) -> ints =
  let s0 = check_header_safe(s, 0, len, 256) in
  (r(s0, 1024) != 0) ? s0 :
  iterate(media_item_step, 17,
    w(w(w(w(w(s0, 1034, 0), 1027, 0), 1028, 0), 1029, 0), 1030, 0), len);

// ---------------------------------------------------------------------------
// RFC 9110 Accept-Language Negotiator (BCP 47 + RFC 4647)
// ---------------------------------------------------------------------------
fn lang_score_update(s:ints, qv:int, idx:int) -> ints =
  let sc = r(s, 1044) in
  (sc > 0 && (qv > r(s, 1029) || (qv == r(s, 1029) && sc > r(s, 1030)))) ?
    w(w(w(s, 1028, idx), 1029, qv), 1030, sc) : s;

fn lang_after_parse(s:ints, qv:int, idx:int, tlen:int) -> ints =
  (r(s, 1024) != 0) ? s :
  lang_score_update(bcp47_match_score(s, 768, r(s, 1025), 512, tlen), qv, idx);

fn lang_eval(s:ints, ts:int, te:int, qv:int, idx:int, tlen:int) -> ints =
  (te <= ts) ? w(s, 1024, 13) :
  ((te - ts == 1 && r(s, ts) == 42) ?
    ((qv > r(s, 1029) || (qv == r(s, 1029) && 1 > r(s, 1030))) ?
      w(w(w(s, 1028, idx), 1029, qv), 1030, 1) : s) :
   lang_after_parse(bcp47_parse_range(s, ts, te - ts), qv, idx, tlen));

fn lang_after_q(s:ints, start:int, idx:int, tlen:int) -> ints =
  (r(s, 1024) != 0) ? s :
  lang_after_trim(trim_range(s, 0, start, r(s, 1031)), r(s, 1026), idx, tlen);

fn lang_after_trim(s:ints, qv:int, idx:int, tlen:int) -> ints =
  lang_eval(s, r(s, 1055), r(s, 1056), qv, idx, tlen);

fn lang_item_step(s:ints, i:int, len:int) -> ints =
  let p = r(s, 1063) in
  let items = r(s, 1027) in
  (r(s, 1024) != 0 || p >= len) ? s :
  (items >= 16 ? w(s, 1024, 10) :
   lang_item_found(find_char(w(s, 1027, items + 1), 0, p, len, 44), p, items + 1, r(s, 1053)));

fn lang_item_found(s:ints, p:int, idx:int, tlen:int) -> ints =
  let ie = r(s, 1050) in
  lang_after_q(parse_item_q(w(s, 1063, ie + 1), 0, p, ie), p, idx, tlen);

fn negotiate_accept_lang(s:ints, len:int, tlen:int) -> ints =
  let s0 = check_header_safe(s, 0, len, 256) in
  (r(s0, 1024) != 0) ? s0 :
  iterate(lang_item_step, 17,
    w(w(w(w(w(w(s0, 1063, 0), 1027, 0), 1028, 0), 1029, 0), 1030, 0), 1053, tlen), len);

// ---------------------------------------------------------------------------
// Test fixture string writers
// ---------------------------------------------------------------------------
fn w_en_us(s:ints, b:int) -> ints = wb(wb4(s, b, 101, 110, 45, 85), b + 4, 83);
fn w_en_us_lo(s:ints, b:int) -> ints = wb(wb4(s, b, 101, 110, 45, 117), b + 4, 115);
fn w_en_us_up(s:ints, b:int) -> ints = wb(wb4(s, b, 69, 78, 45, 117), b + 4, 115);
fn w_zh_hans_cn(s:ints, b:int) -> ints =
  wb2(wb4(wb4(s, b, 122, 104, 45, 72), b + 4, 97, 110, 115, 45), b + 8, 67, 78);
fn w_zh_hans_cn_mix(s:ints, b:int) -> ints =
  wb2(wb4(wb4(s, b, 90, 72, 45, 72), b + 4, 65, 78, 83, 45), b + 8, 99, 110);
fn w_sr_latn_rs(s:ints, b:int) -> ints =
  wb2(wb4(wb4(s, b, 115, 114, 45, 76), b + 4, 97, 116, 110, 45), b + 8, 82, 83);
fn w_de_ch_1996(s:ints, b:int) -> ints =
  wb2(wb4(wb4(s, b, 100, 101, 45, 67), b + 4, 72, 45, 49, 57), b + 8, 57, 54);
fn w_x_custom(s:ints, b:int) -> ints =
  wb4(wb4(s, b, 120, 45, 99, 117), b + 4, 115, 116, 111, 109);
fn w_en_u_ca(s:ints, b:int) -> ints =
  wb4(wb4(wb4(s, b, 101, 110, 45, 117), b + 4, 45, 99, 97, 45), b + 8, 103, 114, 101, 103);
fn w_es_419(s:ints, b:int) -> ints = wb2(wb4(s, b, 101, 115, 45, 52), b + 4, 49, 57);
fn w_fr_ca(s:ints, b:int) -> ints = wb(wb4(s, b, 102, 114, 45, 67), b + 4, 65);
fn w_en_dup_u(s:ints, b:int) -> ints =
  wb4(wb4(wb4(s, b, 101, 110, 45, 117), b + 4, 45, 99, 97, 45), b + 8, 117, 45, 110, 117);
fn w_sl_rozaj(s:ints, b:int) -> ints =
  wb2(wb4(wb4(wb4(s, b, 115, 108, 45, 114), b + 4, 111, 122, 97, 106), b + 8, 45, 98, 105, 115), b + 12, 107, 101);

fn dos17_step(s:ints, i:int, dummy:int) -> ints = wb2(s, i * 2, 98, 44);

// ---------------------------------------------------------------------------
// 42 Checks (20 positive / canonical / matching + 22 fail-closed / security)
// ---------------------------------------------------------------------------
fn t01(s:ints) -> ints = let x = bcp47_parse_range(w_en_us(clear_input(s), 0), 0, 5) in rec(x, 1, (r(x, 1024) == 0 && r(x, 1025) == 5) ? 1 : 0);
fn t02(s:ints) -> ints = let x = bcp47_parse_range(w_zh_hans_cn(clear_input(s), 0), 0, 10) in rec(x, 2, (r(x, 1024) == 0 && r(x, 1025) == 10) ? 1 : 0);
fn t03(s:ints) -> ints = let x = canon_eq(w_en_us(bcp47_parse_range(w_en_us_up(clear_input(s), 0), 0, 5), 512), 768, 5, 512, 5) in rec(x, 3, (r(x, 1024) == 0 && r(x, 1061) == 1) ? 1 : 0);
fn t04(s:ints) -> ints = let x = canon_eq(w_zh_hans_cn(bcp47_parse_range(w_zh_hans_cn_mix(clear_input(s), 0), 0, 10), 512), 768, 10, 512, 10) in rec(x, 4, (r(x, 1024) == 0 && r(x, 1061) == 1) ? 1 : 0);
fn t05(s:ints) -> ints = let x = bcp47_parse_range(w_sr_latn_rs(clear_input(s), 0), 0, 10) in rec(x, 5, (r(x, 1024) == 0 && r(x, 1025) == 10 && r(x, 771) == 76) ? 1 : 0);
fn t06(s:ints) -> ints = let x = bcp47_parse_range(w_de_ch_1996(clear_input(s), 0), 0, 10) in rec(x, 6, (r(x, 1024) == 0 && r(x, 1025) == 10) ? 1 : 0);
fn t07(s:ints) -> ints = let x = bcp47_parse_range(w_x_custom(clear_input(s), 0), 0, 8) in rec(x, 7, (r(x, 1024) == 0 && r(x, 1025) == 8) ? 1 : 0);
fn t08(s:ints) -> ints = let x = bcp47_parse_range(w_en_u_ca(clear_input(s), 0), 0, 12) in rec(x, 8, (r(x, 1024) == 0 && r(x, 1025) == 12) ? 1 : 0);
fn t09(s:ints) -> ints = let x = bcp47_parse_range(w_es_419(clear_input(s), 0), 0, 6) in rec(x, 9, (r(x, 1024) == 0 && r(x, 1025) == 6) ? 1 : 0);
fn t10(s:ints) -> ints = let x = bcp47_parse_range(w_fr_ca(clear_input(s), 0), 0, 5) in rec(x, 10, (r(x, 1024) == 0 && r(x, 1025) == 5) ? 1 : 0);
fn t11(s:ints) -> ints = let x = bcp47_parse_range(wb2(clear_input(s), 0, 106, 97), 0, 2) in rec(x, 11, (r(x, 1024) == 0 && r(x, 1025) == 2) ? 1 : 0);
fn t12(s:ints) -> ints = let x = bcp47_parse_range(w_sl_rozaj(clear_input(s), 0), 0, 14) in rec(x, 12, (r(x, 1024) == 0 && r(x, 1025) == 14) ? 1 : 0);

// BCP 47 rejects 13..20
fn t13(s:ints) -> ints = rec_err(bcp47_parse_range(clear_input(s), 0, 0), 13, 2);
fn t14(s:ints) -> ints = rec_err(bcp47_parse_range(wb3(clear_input(s), 0, 45, 101, 110), 0, 3), 14, 3);
fn t15(s:ints) -> ints = rec_err(bcp47_parse_range(wb3(clear_input(s), 0, 101, 110, 45), 0, 3), 15, 3);
fn t16(s:ints) -> ints = rec_err(bcp47_parse_range(wb2(wb4(clear_input(s), 0, 101, 110, 45, 45), 4, 85, 83), 0, 6), 16, 3);
fn t17(s:ints) -> ints = rec_err(bcp47_parse_range(wb4(wb4(wb4(clear_input(s), 0, 101, 110, 45, 97), 4, 98, 99, 100, 101), 8, 102, 103, 104, 105), 0, 12), 17, 6);
fn t18(s:ints) -> ints = rec_err(bcp47_parse_range(w_en_dup_u(clear_input(s), 0), 0, 12), 18, 7);
fn t19(s:ints) -> ints = rec_err(bcp47_parse_range(wb4(clear_input(s), 0, 101, 110, 45, 117), 0, 4), 19, 8);
fn t20(s:ints) -> ints = rec_err(bcp47_parse_range(wb4(clear_input(s), 0, 101, 110, 13, 10), 0, 4), 20, 1);

// RFC 4647 matching 21..25
fn t21(s:ints) -> ints = let x = bcp47_match_score(w_en_us(wb2(clear_input(s), 0, 101, 110), 512), 0, 2, 512, 5) in rec(x, 21, r(x, 1044) == 2 ? 1 : 0);
fn t22(s:ints) -> ints = let x = bcp47_match_score(w_zh_hans_cn(w_zh_hans_cn(clear_input(s), 0), 512), 0, 7, 512, 10) in rec(x, 22, r(x, 1044) == 2 ? 1 : 0);
fn t23(s:ints) -> ints = let x = bcp47_match_score(w_fr_ca(wb(clear_input(s), 0, 42), 512), 0, 1, 512, 5) in rec(x, 23, r(x, 1044) == 1 ? 1 : 0);
fn t24(s:ints) -> ints = let x = bcp47_match_score(wb2(w_en_us(clear_input(s), 0), 512, 101, 110), 0, 5, 512, 2) in rec(x, 24, r(x, 1044) == 0 ? 1 : 0);
fn t25(s:ints) -> ints = let x = bcp47_match_score(w_en_us(w_en_us_lo(clear_input(s), 0), 512), 0, 5, 512, 5) in rec(x, 25, r(x, 1044) == 3 ? 1 : 0);

// q-value checks 26..30
fn t26(s:ints) -> ints = let x = parse_q_range(wb3(clear_input(s), 0, 48, 46, 56), 0, 0, 3) in rec(x, 26, (r(x, 1024) == 0 && r(x, 1026) == 800) ? 1 : 0);
fn t27(s:ints) -> ints = let x = parse_q_range(wb(wb4(clear_input(s), 0, 49, 46, 48, 48), 4, 48), 0, 0, 5) in rec(x, 27, (r(x, 1024) == 0 && r(x, 1026) == 1000) ? 1 : 0);
fn t28(s:ints) -> ints = let x = parse_q_range(wb(clear_input(s), 0, 48), 0, 0, 1) in rec(x, 28, (r(x, 1024) == 0 && r(x, 1026) == 0) ? 1 : 0);
fn t29(s:ints) -> ints = rec_err(parse_q_range(wb3(clear_input(s), 0, 49, 46, 53), 0, 0, 3), 29, 9);
fn t30(s:ints) -> ints = rec_err(parse_q_range(wb2(wb4(clear_input(s), 0, 48, 46, 49, 50), 4, 51, 52), 0, 0, 6), 30, 9);

// Accept-Encoding checks 31..36
fn t31(s:ints) -> ints =
  let x = negotiate_encoding(wb2(wb4(wb4(wb4(clear_input(s), 0, 103, 122, 105, 112), 4, 44, 32, 98, 114), 8, 59, 113, 61, 48), 12, 46, 57), 14) in
  rec(x, 31, (r(x, 1024) == 0 && r(x, 1028) == 1 && r(x, 1029) == 1000) ? 1 : 0);
fn t32(s:ints) -> ints =
  let x = negotiate_encoding(wb3(wb4(wb4(wb4(wb4(clear_input(s), 0, 122, 115, 116, 100), 4, 59, 113, 61, 49), 8, 46, 48, 44, 98), 12, 114, 59, 113, 61), 16, 48, 46, 56), 19) in
  rec(x, 32, (r(x, 1024) == 0 && r(x, 1028) == 3 && r(x, 1029) == 1000) ? 1 : 0);
fn t33(s:ints) -> ints =
  let x = negotiate_encoding(wb(wb4(wb4(wb4(wb4(clear_input(s), 0, 98, 114, 59, 113), 4, 61, 48, 44, 103), 8, 122, 105, 112, 59), 12, 113, 61, 48, 46), 16, 53), 17) in
  rec(x, 33, (r(x, 1024) == 0 && r(x, 1028) == 1 && r(x, 1029) == 500) ? 1 : 0);
fn t34(s:ints) -> ints =
  let x = negotiate_encoding(wb2(wb4(wb4(wb4(clear_input(s), 0, 42, 59, 113, 61), 4, 48, 44, 98, 114), 8, 59, 113, 61, 48), 12, 46, 50), 14) in
  rec(x, 34, (r(x, 1024) == 0 && r(x, 1028) == 2 && r(x, 1029) == 200) ? 1 : 0);
fn t35(s:ints) -> ints =
  rec_err(negotiate_encoding(wb2(wb4(wb4(clear_input(s), 0, 103, 122, 105, 112), 4, 59, 113, 61, 49), 8, 46, 53), 10), 35, 9);
fn t36(s:ints) -> ints =
  rec_err(negotiate_encoding(wb3(wb4(clear_input(s), 0, 103, 122, 105, 112), 4, 13, 10, 69), 7), 36, 1);

// Accept media-type, anti-DoS, and Accept-Language checks 37..42
fn t37(s:ints) -> ints =
  let x = parse_accept_media(wb(wb4(wb4(wb4(clear_input(s), 0, 97, 47, 98, 44), 4, 42, 47, 42, 59), 8, 113, 61, 48, 46), 12, 49), 13) in
  rec(x, 37, (r(x, 1024) == 0 && r(x, 1028) == 1 && r(x, 1029) == 1000 && r(x, 1030) == 3) ? 1 : 0);
fn t38(s:ints) -> ints =
  let x = parse_accept_media(wb3(wb4(wb4(wb4(wb4(clear_input(s), 0, 97, 47, 42, 59), 4, 113, 61, 48, 46), 8, 57, 44, 42, 47), 12, 42, 59, 113, 61), 16, 48, 46, 53), 19) in
  rec(x, 38, (r(x, 1024) == 0 && r(x, 1028) == 1 && r(x, 1029) == 900 && r(x, 1030) == 2) ? 1 : 0);
fn t39(s:ints) -> ints =
  rec_err(parse_accept_media(wb3(clear_input(s), 0, 42, 47, 98), 3), 39, 11);
fn t40(s:ints) -> ints =
  rec_err(negotiate_encoding(iterate(dos17_step, 17, clear_input(s), 0), 33), 40, 10);
fn t41(s:ints) -> ints =
  let h = wb4(wb4(wb4(wb4(wb4(wb4(wb4(clear_input(s),
    0, 102, 114, 59, 113),
    4, 61, 48, 46, 55),
    8, 44, 101, 110, 45),
    12, 85, 83, 59, 113),
    16, 61, 48, 46, 57),
    20, 44, 42, 59, 113),
    24, 61, 48, 46, 49) in
  let x = negotiate_accept_lang(w_en_us(h, 512), 28, 5) in
  rec(x, 41, (r(x, 1024) == 0 && r(x, 1028) == 2 && r(x, 1029) == 900 && r(x, 1030) == 3) ? 1 : 0);
fn t42(s:ints) -> ints =
  rec_err(negotiate_accept_lang(w_en_us(wb2(wb4(clear_input(s), 0, 101, 110, 45, 45), 4, 85, 83), 512), 6, 5), 42, 3);

fn run_p1(s:ints) -> ints =
  t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s))))))))))))));
fn run_p2(s:ints) -> ints =
  t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(t15(s))))))))))))));
fn run_p3(s:ints) -> ints =
  t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(s))))))))))))));

fn finalize(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1129270855);

fn main(s:ints) -> ints =
  finalize(run_p3(run_p2(run_p1(zero_range(s, 7936, 50)))));
