// Standalone Pure-GS Zero-Libc ANSI SQL / PostgreSQL Lexer, Placeholder Validator ($1..$N),
// and Fail-Closed Query Guard (multi-statement, comment-smuggling, DDL escalation, UNION, tautology).
// Subsystem: selfhost-pure-gs/integrations/sql-guard-pure-gs/sql_guard_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion)
// and STRICT single-use linear s:ints passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

// ---------------------------------------------------------------------------
// Low-level strict-linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn w1(s:ints, p:int, a:int) -> ints = w(s, p, a);
fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, p, a), p + 1, b);
fn w3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(w(w(s, p, a), p + 1, b), p + 2, c);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, p, a), p + 1, b), p + 2, c), p + 3, d);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  let s1 = w(s, 7943 + id, pass) in
  let s2 = w(s1, 7938, total + 1) in
  let s3 = w(s2, 7937, passed + pass) in
  w(s3, 7939, pass == 1 ? last_fail : id);

// ---------------------------------------------------------------------------
// Character classification & hashing
// ---------------------------------------------------------------------------
fn is_space(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;
fn is_ident_cont(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 36) ? 1 : 0;
fn is_tag_cont(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn to_upper(c:int) -> int = (c >= 97 && c <= 122) ? (c - 32) : c;
fn hash_step(h:int, c:int) -> int = ((h * 131) + c) % 1000000007;

// ---------------------------------------------------------------------------
// State layout (7000..7159)
//   7000 q_len      7001 pos         7002 mode (0=RO, 1=DML)  7003 max_len
//   7004 max_depth  7005 max_params  7006 err                  7007 paren_depth
//   7008 tok_count  7009 first_verb  7010 saw_select           7011 param_count
//   7012 param_max  7013 comment_cnt 7014 dollar_cnt           7015 str_cnt
//   7016 ident_cnt  7017 num_cnt     7018 done                 7019 req_seq
//   7020 has_dml_kw 7021..7052 param_seen[1..32]
//   7055 tag_len    7056 tmp_idx     7057 tmp_val/need_digit   7058 depth/saw_exp
//   7059 done_tok/saw_dot
//   7060..7063 tok_kind[0..3] (3=newest), 7064..7067 tok_hash[0..3]
//   7074 cur_hash   7075 kw_len      7076..7107 kw_buf[0..31]
//   7108..7139 tag_buf[0..31]
//
// Error codes:
//   0 OK   1 EMPTY   2 TOO_LONG   3 NUL_BYTE   4 UNCLOSED_STR   5 UNCLOSED_IDENT
//   6 UNCLOSED_COMMENT  7 UNCLOSED_DOLLAR  8 NEST_DEPTH  9 MULTI_STMT  10 BAD_PARAM
//   11 FORBIDDEN_DDL  12 UNION_SMUGGLE  13 TAUTOLOGY  14 BAD_VERB  15 BAD_CHAR
//   16 UNBALANCED_PAREN  17 PARAM_GAP  18 WITH_NO_SELECT  19 BAD_NUMBER
// ---------------------------------------------------------------------------
fn clear_state(s:ints) -> ints = zero_range(s, 7000, 160);

fn push_tok(s:ints, kind:int, h:int) -> ints =
  let k0 = r(s, 7061) in
  let k1 = r(s, 7062) in
  let k2 = r(s, 7063) in
  let h0 = r(s, 7065) in
  let h1 = r(s, 7066) in
  let h2 = r(s, 7067) in
  let cur_err = r(s, 7006) in
  let is_or_true = (k2 == 1 && kind == 3) ? 1 : 0 in
  let is_or_eq_same = (k0 == 1 && k2 == 2 && (k1 == 4 || k1 == 5 || k1 == 6) && k1 == kind && h1 == h) ? 1 : 0 in
  let new_err = (cur_err != 0) ? cur_err : ((is_or_true == 1 || is_or_eq_same == 1) ? 13 : 0) in
  w(w(w(w(w(w(w(w(w(s, 7060, k0), 7061, k1), 7062, k2), 7063, kind),
    7064, h0), 7065, h1), 7066, h2), 7067, h), 7006, new_err);

fn emit_op(s:ints, next_pos:int, kind:int, h:int) -> ints =
  let tc = r(s, 7008) in
  push_tok(w(w(s, 7001, next_pos), 7008, tc + 1), kind, h);

// ---------------------------------------------------------------------------
// Keyword matching (reads uppercased kw_buf at 7076..7107)
// ---------------------------------------------------------------------------
fn kw_eq(s:ints, n:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  (r(s, 7075) != n) ? 0 :
  (n >= 1 && r(s, 7076) != c0) ? 0 :
  (n >= 2 && r(s, 7077) != c1) ? 0 :
  (n >= 3 && r(s, 7078) != c2) ? 0 :
  (n >= 4 && r(s, 7079) != c3) ? 0 :
  (n >= 5 && r(s, 7080) != c4) ? 0 :
  (n >= 6 && r(s, 7081) != c5) ? 0 :
  (n >= 7 && r(s, 7082) != c6) ? 0 :
  (n >= 8 && r(s, 7083) != c7) ? 0 : 1;

fn classify_kw(s:ints) -> ints =
  let tc = r(s, 7008) in
  let first = (tc == 0) ? 1 : 0 in
  let mode = r(s, 7002) in
  let h = r(s, 7074) in
  let ic = r(s, 7016) in
  let old_verb = r(s, 7009) in
  let old_sel = r(s, 7010) in
  let old_dml = r(s, 7020) in
  let err0 = r(s, 7006) in
  let is_select = kw_eq(s, 6, 83, 69, 76, 69, 67, 84, 0, 0) in
  let is_with = kw_eq(s, 4, 87, 73, 84, 72, 0, 0, 0, 0) in
  let is_insert = kw_eq(s, 6, 73, 78, 83, 69, 82, 84, 0, 0) in
  let is_update = kw_eq(s, 6, 85, 80, 68, 65, 84, 69, 0, 0) in
  let is_delete = kw_eq(s, 6, 68, 69, 76, 69, 84, 69, 0, 0) in
  let is_drop = kw_eq(s, 4, 68, 82, 79, 80, 0, 0, 0, 0) in
  let is_alter = kw_eq(s, 5, 65, 76, 84, 69, 82, 0, 0, 0) in
  let is_truncate = kw_eq(s, 8, 84, 82, 85, 78, 67, 65, 84, 69) in
  let is_grant = kw_eq(s, 5, 71, 82, 65, 78, 84, 0, 0, 0) in
  let is_revoke = kw_eq(s, 6, 82, 69, 86, 79, 75, 69, 0, 0) in
  let is_copy = kw_eq(s, 4, 67, 79, 80, 89, 0, 0, 0, 0) in
  let is_do = kw_eq(s, 2, 68, 79, 0, 0, 0, 0, 0, 0) in
  let is_execute = kw_eq(s, 7, 69, 88, 69, 67, 85, 84, 69, 0) in
  let is_create = kw_eq(s, 6, 67, 82, 69, 65, 84, 69, 0, 0) in
  let is_union = kw_eq(s, 5, 85, 78, 73, 79, 78, 0, 0, 0) in
  let is_or = kw_eq(s, 2, 79, 82, 0, 0, 0, 0, 0, 0) in
  let is_true = kw_eq(s, 4, 84, 82, 85, 69, 0, 0, 0, 0) in
  let is_ddl = (is_drop == 1 || is_alter == 1 || is_truncate == 1 || is_grant == 1 ||
                is_revoke == 1 || is_copy == 1 || is_do == 1 || is_execute == 1 || is_create == 1) ? 1 : 0 in
  let is_dml = (is_insert == 1 || is_update == 1 || is_delete == 1) ? 1 : 0 in
  let verb = (first == 1) ? (
      is_select == 1 ? 1 :
      is_with == 1 ? 2 :
      is_insert == 1 ? 3 :
      is_update == 1 ? 4 :
      is_delete == 1 ? 5 : 9
    ) : old_verb in
  let err1 = (err0 != 0) ? err0 :
             (is_ddl == 1) ? 11 :
             (is_union == 1) ? 12 :
             (first == 1 && mode == 0 && verb != 1 && verb != 2) ? 14 :
             (first == 1 && mode == 1 && (verb < 1 || verb > 5)) ? 14 :
             (mode == 0 && is_dml == 1) ? 14 : 0 in
  let saw_sel = (is_select == 1) ? 1 : old_sel in
  let has_dml = (is_dml == 1) ? 1 : old_dml in
  let tkind = (is_or == 1) ? 1 : (is_true == 1 ? 3 : 6) in
  let s1 = w(w(w(w(w(w(s, 7006, err1), 7008, tc + 1), 7009, verb), 7010, saw_sel), 7020, has_dml), 7016, ic + 1) in
  push_tok(s1, tkind, h);

// ---------------------------------------------------------------------------
// Line comment: -- ... \n
// ---------------------------------------------------------------------------
fn line_cmt_step(s:ints, i:int) -> ints =
  let done = r(s, 7059) in
  let err = r(s, 7006) in
  let qlen = r(s, 7000) in
  let p = r(s, 7001) in
  (done == 1 || err != 0 || p >= qlen) ? s :
  let c = r(s, p) in
  (c == 0) ? w(s, 7006, 3) :
  (c == 10) ? w(w(s, 7001, p + 1), 7059, 1) :
  w(s, 7001, p + 1);

fn scan_line_comment(s:ints) -> ints =
  let cc = r(s, 7013) in
  let p = r(s, 7001) in
  w(iterate(line_cmt_step, 2048, w(w(s, 7001, p + 2), 7059, 0)), 7013, cc + 1);

// ---------------------------------------------------------------------------
// Nested block comment: /* ... /* ... */ ... */
// ---------------------------------------------------------------------------
fn blk_cmt_step(s:ints, i:int) -> ints =
  let d = r(s, 7058) in
  let err = r(s, 7006) in
  (err != 0 || d == 0) ? s :
  let p = r(s, 7001) in
  let qlen = r(s, 7000) in
  let maxd = r(s, 7004) in
  (p >= qlen) ? w(s, 7006, 6) :
  let c = r(s, p) in
  let n = (p + 1 < qlen) ? r(s, p + 1) : -1 in
  (c == 0) ? w(s, 7006, 3) :
  (c == 47 && n == 42) ? (
    (d + 1 > maxd) ? w(s, 7006, 8) : w(w(s, 7001, p + 2), 7058, d + 1)
  ) :
  (c == 42 && n == 47) ? w(w(s, 7001, p + 2), 7058, d - 1) :
  w(s, 7001, p + 1);

fn blk_cmt_fin(s:ints, cc:int) -> ints =
  let err = r(s, 7006) in
  let d = r(s, 7058) in
  (err == 0 && d != 0) ? w(s, 7006, 6) : w(s, 7013, cc + 1);

fn scan_block_comment(s:ints) -> ints =
  let cc = r(s, 7013) in
  let p = r(s, 7001) in
  blk_cmt_fin(iterate(blk_cmt_step, 2048, w(w(s, 7001, p + 2), 7058, 1)), cc);

// ---------------------------------------------------------------------------
// Single-quoted string ('...' with '' escape)
// ---------------------------------------------------------------------------
fn sq_step(s:ints, i:int) -> ints =
  let err = r(s, 7006) in
  let done = r(s, 7059) in
  (err != 0 || done == 1) ? s :
  let p = r(s, 7001) in
  let qlen = r(s, 7000) in
  let h = r(s, 7074) in
  (p >= qlen) ? w(s, 7006, 4) :
  let c = r(s, p) in
  let n = (p + 1 < qlen) ? r(s, p + 1) : -1 in
  (c == 0) ? w(s, 7006, 3) :
  (c == 39) ? (
    (n == 39) ? w(w(s, 7001, p + 2), 7074, hash_step(h, 39)) :
    w(w(s, 7001, p + 1), 7059, 1)
  ) :
  w(w(s, 7001, p + 1), 7074, hash_step(h, c));

fn sq_fin(s:ints, sc:int, tc:int) -> ints =
  let err = r(s, 7006) in
  let done = r(s, 7059) in
  let h = r(s, 7074) in
  (err != 0) ? s :
  (done == 0) ? w(s, 7006, 4) :
  push_tok(w(w(s, 7015, sc + 1), 7008, tc + 1), 5, h);

fn scan_sq_string(s:ints) -> ints =
  let sc = r(s, 7015) in
  let tc = r(s, 7008) in
  let p = r(s, 7001) in
  sq_fin(iterate(sq_step, 2048, w(w(w(s, 7001, p + 1), 7059, 0), 7074, 17)), sc, tc);

// ---------------------------------------------------------------------------
// Double-quoted identifier ("..." with "" escape)
// ---------------------------------------------------------------------------
fn dq_step(s:ints, i:int) -> ints =
  let err = r(s, 7006) in
  let done = r(s, 7059) in
  (err != 0 || done == 1) ? s :
  let p = r(s, 7001) in
  let qlen = r(s, 7000) in
  let h = r(s, 7074) in
  (p >= qlen) ? w(s, 7006, 5) :
  let c = r(s, p) in
  let n = (p + 1 < qlen) ? r(s, p + 1) : -1 in
  (c == 0) ? w(s, 7006, 3) :
  (c == 34) ? (
    (n == 34) ? w(w(s, 7001, p + 2), 7074, hash_step(h, 34)) :
    w(w(s, 7001, p + 1), 7059, 1)
  ) :
  w(w(s, 7001, p + 1), 7074, hash_step(h, c));

fn dq_fin(s:ints, ic:int, tc:int) -> ints =
  let err = r(s, 7006) in
  let done = r(s, 7059) in
  let h = r(s, 7074) in
  (err != 0) ? s :
  (done == 0) ? w(s, 7006, 5) :
  push_tok(w(w(s, 7016, ic + 1), 7008, tc + 1), 6, h);

fn scan_dq_ident(s:ints) -> ints =
  let ic = r(s, 7016) in
  let tc = r(s, 7008) in
  let p = r(s, 7001) in
  dq_fin(iterate(dq_step, 2048, w(w(w(s, 7001, p + 1), 7059, 0), 7074, 23)), ic, tc);

// ---------------------------------------------------------------------------
// Dollar-quoted strings: $$...$$ and $tag$...$tag$
// ---------------------------------------------------------------------------
fn tag_cmp_step(s:ints, i:int, p:int) -> ints =
  let ok = r(s, 7054) in
  let a = r(s, p + 1 + i) in
  let b = r(s, 7108 + i) in
  w(s, 7054, (ok == 1 && a == b) ? 1 : 0);

fn tag_match_into(s:ints, p:int, tlen:int) -> ints =
  let qlen = r(s, 7000) in
  let bounds_ok = (p + tlen + 1 < qlen && r(s, p) == 36 && r(s, p + tlen + 1) == 36) ? 1 : 0 in
  (bounds_ok == 0) ? w(s, 7054, 0) :
  (tlen == 0) ? w(s, 7054, 1) :
  iterate(tag_cmp_step, tlen, w(s, 7054, 1), p);

fn dquote_step_after(s:ints, p:int, tlen:int, h:int) -> ints =
  (r(s, 7054) == 1) ? w(w(s, 7001, p + tlen + 2), 7059, 1) :
  w(w(s, 7001, p + 1), 7074, hash_step(h, 36));

fn dquote_step(s:ints, i:int, tlen:int) -> ints =
  let err = r(s, 7006) in
  let done = r(s, 7059) in
  (err != 0 || done == 1) ? s :
  let p = r(s, 7001) in
  let qlen = r(s, 7000) in
  let h = r(s, 7074) in
  (p >= qlen) ? w(s, 7006, 7) :
  let c = r(s, p) in
  (c == 0) ? w(s, 7006, 3) :
  (c == 36) ? dquote_step_after(tag_match_into(s, p, tlen), p, tlen, h) :
  w(w(s, 7001, p + 1), 7074, hash_step(h, c));

fn dquote_fin(s:ints, dc:int, tc:int) -> ints =
  let err = r(s, 7006) in
  let done = r(s, 7059) in
  let h = r(s, 7074) in
  (err != 0) ? s :
  (done == 0) ? w(s, 7006, 7) :
  push_tok(w(w(s, 7014, dc + 1), 7008, tc + 1), 5, h);

fn scan_dollar_quote(s:ints, tlen:int, body_start:int) -> ints =
  let dc = r(s, 7014) in
  let tc = r(s, 7008) in
  dquote_fin(iterate(dquote_step, 2048, w(w(w(s, 7001, body_start), 7059, 0), 7074, 31), tlen), dc, tc);

// ---------------------------------------------------------------------------
// Positional parameter $1..$N
// ---------------------------------------------------------------------------
fn param_step(s:ints, i:int) -> ints =
  let err = r(s, 7006) in
  let p = r(s, 7001) in
  let qlen = r(s, 7000) in
  (err != 0 || p >= qlen) ? s :
  let c = r(s, p) in
  let v = r(s, 7057) in
  (is_digit(c) == 1) ? (
    let nv = (v * 10) + (c - 48) in
    (nv > 100000) ? w(s, 7006, 10) : w(w(s, 7001, p + 1), 7057, nv)
  ) : s;

fn param_fin(s:ints, maxp:int) -> ints =
  let err = r(s, 7006) in
  let val = r(s, 7057) in
  let np = r(s, 7001) in
  let qlen = r(s, 7000) in
  let trail_bad = (np < qlen && is_alpha(r(s, np)) == 1) ? 1 : 0 in
  (err != 0 || trail_bad == 1 || val < 1 || val > maxp) ? w(s, 7006, 10) :
  let old_max = r(s, 7012) in
  let nmax = (val > old_max) ? val : old_max in
  let pc = r(s, 7011) in
  let tc = r(s, 7008) in
  let s1 = w(w(w(s, 7011, pc + 1), 7012, nmax), 7008, tc + 1) in
  let s2 = (val <= 32) ? w(s1, 7020 + val, 1) : s1 in
  push_tok(s2, 6, val + 50000);

fn scan_param(s:ints) -> ints =
  let p0 = r(s, 7001) + 1 in
  let qlen = r(s, 7000) in
  let maxp = r(s, 7005) in
  let d0 = (p0 < qlen) ? r(s, p0) : -1 in
  (is_digit(d0) == 0 || d0 == 48) ? w(s, 7006, 10) :
  param_fin(iterate(param_step, 16, w(w(s, 7001, p0), 7057, 0)), maxp);

fn tag_read_step(s:ints, i:int) -> ints =
  let idx = r(s, 7056) in
  let tl = r(s, 7055) in
  let qlen = r(s, 7000) in
  (idx >= qlen || tl >= 32) ? s :
  let c = r(s, idx) in
  (is_tag_cont(c) == 1) ? w(w(w(s, 7108 + tl, c), 7055, tl + 1), 7056, idx + 1) : s;

fn dollar_tag_fin(s:ints) -> ints =
  let tl = r(s, 7055) in
  let end_idx = r(s, 7056) in
  let qlen = r(s, 7000) in
  let end_c = (end_idx < qlen) ? r(s, end_idx) : -1 in
  (end_c == 36) ? scan_dollar_quote(s, tl, end_idx + 1) : w(s, 7006, 10);

fn scan_dollar(s:ints) -> ints =
  let p = r(s, 7001) in
  let qlen = r(s, 7000) in
  let n = (p + 1 < qlen) ? r(s, p + 1) : -1 in
  (n == 36) ? scan_dollar_quote(s, 0, p + 2) :
  (is_digit(n) == 1) ? scan_param(s) :
  (is_alpha(n) == 1) ? dollar_tag_fin(iterate(tag_read_step, 32, w(w(s, 7056, p + 1), 7055, 0))) :
  w(s, 7006, 10);

// ---------------------------------------------------------------------------
// Numbers (int, decimal, exponent)
// ---------------------------------------------------------------------------
fn num_step(s:ints, i:int) -> ints =
  let err = r(s, 7006) in
  let p = r(s, 7001) in
  let qlen = r(s, 7000) in
  (err != 0 || p >= qlen) ? s :
  let c = r(s, p) in
  let h = r(s, 7074) in
  let saw_dot = r(s, 7059) in
  let saw_exp = r(s, 7058) in
  let n = (p + 1 < qlen) ? r(s, p + 1) : -1 in
  (is_digit(c) == 1) ? w(w(w(s, 7001, p + 1), 7074, hash_step(h, c)), 7057, 0) :
  (c == 46 && saw_dot == 0 && saw_exp == 0) ? (
    (n == 46) ? w(s, 7006, 19) : w(w(w(s, 7001, p + 1), 7059, 1), 7074, hash_step(h, c))
  ) :
  ((c == 101 || c == 69) && saw_exp == 0) ? (
    (n == 43 || n == 45) ?
      w(w(w(w(s, 7001, p + 2), 7058, 1), 7057, 1), 7074, hash_step(h, c)) :
      w(w(w(w(s, 7001, p + 1), 7058, 1), 7057, 1), 7074, hash_step(h, c))
  ) : s;

fn num_fin(s:ints, nc:int, tc:int) -> ints =
  let err = r(s, 7006) in
  let need_d = r(s, 7057) in
  let h = r(s, 7074) in
  (err != 0) ? s :
  (need_d == 1) ? w(s, 7006, 19) :
  push_tok(w(w(s, 7017, nc + 1), 7008, tc + 1), 4, h);

fn scan_number(s:ints) -> ints =
  let nc = r(s, 7017) in
  let tc = r(s, 7008) in
  num_fin(iterate(num_step, 64, w(w(w(w(s, 7074, 41), 7059, 0), 7058, 0), 7057, 0)), nc, tc);

// ---------------------------------------------------------------------------
// Unquoted identifiers & keywords
// ---------------------------------------------------------------------------
fn ident_step(s:ints, i:int) -> ints =
  let p = r(s, 7001) in
  let qlen = r(s, 7000) in
  (p >= qlen) ? s :
  let c = r(s, p) in
  (is_ident_cont(c) == 1) ? (
    let u = to_upper(c) in
    let kl = r(s, 7075) in
    let h = r(s, 7074) in
    let s1 = (kl < 32) ? w(s, 7076 + kl, u) : s in
    w(w(w(s1, 7075, kl + 1), 7074, hash_step(h, u)), 7001, p + 1)
  ) : s;

fn scan_ident(s:ints) -> ints =
  classify_kw(iterate(ident_step, 128, w(w(s, 7075, 0), 7074, 53)));

// ---------------------------------------------------------------------------
// Main lexer step
// ---------------------------------------------------------------------------
fn lex_step(s:ints, i:int) -> ints =
  let err = r(s, 7006) in
  let done = r(s, 7018) in
  (err != 0 || done == 1) ? s :
  let p = r(s, 7001) in
  let qlen = r(s, 7000) in
  let maxd = r(s, 7004) in
  let pd = r(s, 7007) in
  (p >= qlen) ? w(s, 7018, 1) :
  let c = r(s, p) in
  let n = (p + 1 < qlen) ? r(s, p + 1) : -1 in
  (c == 0) ? w(s, 7006, 3) :
  (is_space(c) == 1) ? w(s, 7001, p + 1) :
  (c == 45 && n == 45) ? scan_line_comment(s) :
  (c == 47 && n == 42) ? scan_block_comment(s) :
  (c == 39) ? scan_sq_string(s) :
  (c == 34) ? scan_dq_ident(s) :
  (c == 36) ? scan_dollar(s) :
  (is_digit(c) == 1) ? scan_number(s) :
  (is_alpha(c) == 1) ? scan_ident(s) :
  (c == 59) ? w(s, 7006, 9) :
  (c == 40) ? ((pd + 1 > maxd) ? w(s, 7006, 8) : emit_op(w(s, 7007, pd + 1), p + 1, 7, 40)) :
  (c == 41) ? ((pd - 1 < 0) ? w(s, 7006, 16) : emit_op(w(s, 7007, pd - 1), p + 1, 7, 41)) :
  (c == 61) ? emit_op(s, p + 1, 2, 61) :
  (c == 33 && n == 61) ? emit_op(s, p + 2, 7, 3361) :
  (c == 60 && (n == 62 || n == 61)) ? emit_op(s, p + 2, 7, (60 * 100) + n) :
  (c == 62 && n == 61) ? emit_op(s, p + 2, 7, 6261) :
  (c == 58 && n == 58) ? emit_op(s, p + 2, 7, 5858) :
  (c == 124 && n == 124) ? emit_op(s, p + 2, 7, 124124) :
  (c == 44 || c == 46 || c == 43 || c == 45 || c == 42 || c == 47 || c == 37 || c == 60 || c == 62 || c == 58) ?
    emit_op(s, p + 1, 7, c) :
  w(s, 7006, 15);

fn pseq_step(s:ints, i:int) -> ints =
  let ok = r(s, 7054) in
  let seen = r(s, 7021 + i) in
  w(s, 7054, (ok == 1 && seen == 1) ? 1 : 0);

fn pseq_into(s:ints) -> ints =
  let mx = r(s, 7012) in
  (mx > 32) ? w(s, 7054, 0) :
  (mx <= 0) ? w(s, 7054, 1) :
  iterate(pseq_step, mx, w(s, 7054, 1));

fn guard_fin_after(s:ints) -> ints =
  let err0 = r(s, 7006) in
  let tc = r(s, 7008) in
  let pd = r(s, 7007) in
  let mode = r(s, 7002) in
  let verb = r(s, 7009) in
  let saw_sel = r(s, 7010) in
  let has_dml = r(s, 7020) in
  let seq_ok = r(s, 7054) in
  let err1 = (err0 != 0) ? err0 :
             (tc == 0) ? 1 :
             (pd != 0) ? 16 :
             (mode == 0 && verb == 2 && saw_sel == 0) ? 18 :
             (mode == 0 && has_dml == 1) ? 14 :
             (seq_ok == 0) ? 17 : 0 in
  w(s, 7006, err1);

fn guard_fin(s:ints) -> ints =
  let req_seq = r(s, 7019) in
  let pmax = r(s, 7012) in
  guard_fin_after((req_seq == 1 && pmax > 0) ? pseq_into(s) : w(s, 7054, 1));

fn guard_run(s:ints, qlen:int, mode:int, max_len:int, max_depth:int, max_params:int, req_seq:int) -> ints =
  let s1 = w(w(w(w(w(w(clear_state(s), 7000, qlen), 7002, mode), 7003, max_len), 7004, max_depth), 7005, max_params), 7019, req_seq) in
  let s2 = (qlen <= 0) ? w(s1, 7006, 1) : ((qlen > max_len) ? w(s1, 7006, 2) : s1) in
  guard_fin(iterate(lex_step, 2048, s2));

// ---------------------------------------------------------------------------
// Test-vector builders (ASCII)
// ---------------------------------------------------------------------------
fn put_select(s:ints, p:int) -> ints =
  w3(w4(s, p, 83, 69, 76, 69), p + 4, 67, 84, 32);

fn put_from_id1(s:ints, p:int) -> ints =
  w4(w4(w4(w4(w4(w4(s, p, 70, 82, 79, 77), p + 4, 32, 117, 115, 101), p + 8, 114, 115, 32, 87),
     p + 12, 72, 69, 82, 69), p + 16, 32, 105, 100, 32), p + 20, 61, 32, 36, 49);

fn run_g(s:ints, qlen:int, mode:int, max_len:int, max_depth:int, max_params:int, req_seq:int, id:int, want_err:int) -> ints =
  let s1 = guard_run(s, qlen, mode, max_len, max_depth, max_params, req_seq) in
  let err = r(s1, 7006) in
  rec(s1, id, err == want_err ? 1 : 0);

// ---------------------------------------------------------------------------
// 40 deterministic positive, negative, tamper, and smuggling checks
// ---------------------------------------------------------------------------
fn t1_fin(s:ints) -> ints =
  let ok = (r(s, 7006) == 0 && r(s, 7009) == 1 && r(s, 7011) == 1 && r(s, 7012) == 1) ? 1 : 0 in
  rec(s, 1, ok);

fn t2_fin(s:ints) -> ints =
  let ok = (r(s, 7006) == 0 && r(s, 7011) == 2 && r(s, 7012) == 2) ? 1 : 0 in
  rec(s, 2, ok);

fn t3_fin(s:ints) -> ints =
  let ok = (r(s, 7006) == 0 && r(s, 7016) == 4) ? 1 : 0 in
  rec(s, 3, ok);

fn t4_fin(s:ints) -> ints =
  let ok = (r(s, 7006) == 0 && r(s, 7015) == 1) ? 1 : 0 in
  rec(s, 4, ok);

fn t5_fin(s:ints) -> ints =
  let ok = (r(s, 7006) == 0 && r(s, 7014) == 1) ? 1 : 0 in
  rec(s, 5, ok);

fn t6_fin(s:ints) -> ints =
  let ok = (r(s, 7006) == 0 && r(s, 7014) == 1) ? 1 : 0 in
  rec(s, 6, ok);

fn t7_fin(s:ints) -> ints =
  let ok = (r(s, 7006) == 0 && r(s, 7013) == 1 && r(s, 7017) == 1) ? 1 : 0 in
  rec(s, 7, ok);

fn t8_fin(s:ints) -> ints =
  let ok = (r(s, 7006) == 0 && r(s, 7013) == 1) ? 1 : 0 in
  rec(s, 8, ok);

fn t9_fin(s:ints) -> ints =
  let ok = (r(s, 7006) == 0 && r(s, 7017) == 3) ? 1 : 0 in
  rec(s, 9, ok);

fn t10_fin(s:ints) -> ints =
  let ok = (r(s, 7006) == 0 && r(s, 7009) == 2 && r(s, 7010) == 1) ? 1 : 0 in
  rec(s, 10, ok);

fn tests_1_10(s:ints) -> ints =
  // T1: SELECT id FROM users WHERE id = $1
  let s1 = t1_fin(guard_run(put_from_id1(w3(put_select(s, 0), 7, 105, 100, 32), 10), 34, 0, 512, 16, 32, 1)) in
  // T2: select * from t where a=$1 and b=$2
  let s2 = t2_fin(guard_run(w3(w4(w4(w4(w4(w4(w4(w4(w4(s1,
    0, 115, 101, 108, 101), 4, 99, 116, 32, 42), 8, 32, 102, 114, 111), 12, 109, 32, 116, 32),
    16, 119, 104, 101, 114), 20, 101, 32, 97, 61), 24, 36, 49, 32, 97), 28, 110, 100, 32, 98),
    32, 61, 36, 50), 35, 0, 512, 16, 32, 1)) in
  // T3: SELECT "a""b" FROM "t"
  let s3 = t3_fin(guard_run(w3(w4(w4(w4(put_select(s2, 0),
    7, 34, 97, 34, 34), 11, 98, 34, 32, 70), 15, 82, 79, 77, 32), 19, 34, 116, 34),
    22, 0, 512, 16, 32, 0)) in
  // T4: SELECT 'it''s'
  let s4 = t4_fin(guard_run(w3(w4(put_select(s3, 0), 7, 39, 105, 116, 39), 11, 39, 115, 39),
    14, 0, 512, 16, 32, 0)) in
  // T5: SELECT $$hi;DROP$$
  let s5 = t5_fin(guard_run(w3(w4(w4(put_select(s4, 0), 7, 36, 36, 104, 105), 11, 59, 68, 82, 79),
    15, 80, 36, 36), 18, 0, 512, 16, 32, 0)) in
  // T6: SELECT $tag$a;b$tag$
  let s6 = t6_fin(guard_run(w1(w4(w4(w4(put_select(s5, 0),
    7, 36, 116, 97, 103), 11, 36, 97, 59, 98), 15, 36, 116, 97, 103), 19, 36),
    20, 0, 512, 16, 32, 0)) in
  // T7: /* a /* b */ c */ SELECT 1
  let s7 = t7_fin(guard_run(w1(put_select(w2(w4(w4(w4(w4(s6,
    0, 47, 42, 32, 97), 4, 32, 47, 42, 32), 8, 98, 32, 42, 47), 12, 32, 99, 32, 42),
    16, 47, 32), 18), 25, 49), 26, 0, 512, 16, 32, 0)) in
  // T8: -- ok\nSELECT 1
  let s8 = t8_fin(guard_run(w1(put_select(w2(w4(s7, 0, 45, 45, 32, 111), 4, 107, 10), 6), 13, 49),
    14, 0, 512, 16, 32, 0)) in
  // T9: SELECT 1,2.5,1e-2
  let s9 = t9_fin(guard_run(w2(w4(w4(put_select(s8, 0), 7, 49, 44, 50, 46), 11, 53, 44, 49, 101),
    15, 45, 50), 17, 0, 512, 16, 32, 0)) in
  // T10: WITH c AS (SELECT 1) SELECT * FROM c
  t10_fin(guard_run(w4(w4(put_select(w1(w4(w4(w4(w4(w4(s9,
    0, 87, 73, 84, 72), 4, 32, 99, 32, 65), 8, 83, 32, 40, 83), 12, 69, 76, 69, 67),
    16, 84, 32, 49, 41), 20, 32), 21), 28, 42, 32, 70, 82), 32, 79, 77, 32, 99),
    36, 0, 512, 16, 32, 0));

fn t11_fin(s:ints) -> ints = rec(s, 11, (r(s, 7006) == 0 && r(s, 7009) == 3) ? 1 : 0);
fn t13_fin(s:ints) -> ints = rec(s, 13, (r(s, 7006) == 0 && r(s, 7009) == 4) ? 1 : 0);
fn t15_fin(s:ints) -> ints = rec(s, 15, (r(s, 7006) == 0 && r(s, 7009) == 5) ? 1 : 0);
fn t16_fin(s:ints) -> ints = rec(s, 16, (r(s, 7006) == 0 && r(s, 7011) == 2) ? 1 : 0);

fn tests_11_20(s:ints) -> ints =
  // T11: INSERT INTO t(a) VALUES($1) (mode 1 PASS)
  let s11 = t11_fin(guard_run(w3(w4(w4(w4(w4(w4(w4(s,
    0, 73, 78, 83, 69), 4, 82, 84, 32, 73), 8, 78, 84, 79, 32), 12, 116, 40, 97, 41),
    16, 32, 86, 65, 76), 20, 85, 69, 83, 40), 24, 36, 49, 41), 27, 1, 512, 16, 32, 1)) in
  // T12: INSERT in RO mode (mode 0 REJECT 14)
  let s12 = run_g(s11, 27, 0, 512, 16, 32, 1, 12, 14) in
  // T13: UPDATE t SET a=$1 (mode 1 PASS)
  let s13 = t13_fin(guard_run(w1(w4(w4(w4(w4(s12,
    0, 85, 80, 68, 65), 4, 84, 69, 32, 116), 8, 32, 83, 69, 84), 12, 32, 97, 61, 36), 16, 49),
    17, 1, 512, 16, 32, 1)) in
  // T14: UPDATE in RO mode (REJECT 14)
  let s14 = run_g(s13, 17, 0, 512, 16, 32, 1, 14, 14) in
  // T15: DELETE FROM t (mode 1 PASS)
  let s15 = t15_fin(guard_run(w1(w4(w4(w4(s14,
    0, 68, 69, 76, 69), 4, 84, 69, 32, 70), 8, 82, 79, 77, 32), 12, 116),
    13, 1, 512, 16, 32, 0)) in
  // T16: SELECT $1::int || $2
  let s16 = t16_fin(guard_run(w1(w4(w4(w4(put_select(s15, 0),
    7, 36, 49, 58, 58), 11, 105, 110, 116, 32), 15, 124, 124, 32, 36), 19, 50),
    20, 0, 512, 16, 32, 1)) in
  // T17: Empty query (REJECT 1)
  let s17 = run_g(s16, 0, 0, 512, 16, 32, 0, 17, 1) in
  // T18: Comment-only query -- x\n (REJECT 1)
  let s18 = run_g(w2(w4(s17, 0, 32, 45, 45, 32), 4, 120, 10), 6, 0, 512, 16, 32, 0, 18, 1) in
  // T19: Max query length overflow (max=4, len=8 -> REJECT 2)
  let s19 = run_g(w1(put_select(s18, 0), 7, 49), 8, 0, 4, 16, 32, 0, 19, 2) in
  // T20: NUL byte smuggling (REJECT 3)
  run_g(w2(put_select(s19, 0), 7, 49, 0), 9, 0, 512, 16, 32, 0, 20, 3);

fn tests_21_30(s:ints) -> ints =
  // T21: Multi-statement semicolon (REJECT 9)
  let s21 = run_g(w2(put_select(s, 0), 7, 49, 59), 9, 0, 512, 16, 32, 0, 21, 9) in
  // T22: Unclosed single-quoted string (REJECT 4)
  let s22 = run_g(w4(put_select(s21, 0), 7, 39, 97, 98, 99), 11, 0, 512, 16, 32, 0, 22, 4) in
  // T23: Unclosed double-quoted identifier (REJECT 5)
  let s23 = run_g(w4(put_select(s22, 0), 7, 34, 97, 98, 99), 11, 0, 512, 16, 32, 0, 23, 5) in
  // T24: Unclosed nested block comment /* /* */ (REJECT 6)
  let s24 = run_g(w4(w4(s23, 0, 47, 42, 32, 47), 4, 42, 32, 42, 47), 8, 0, 512, 16, 32, 0, 24, 6) in
  // T25: Unclosed dollar-quoted string $$ab (REJECT 7)
  let s25 = run_g(w4(put_select(s24, 0), 7, 36, 36, 97, 98), 11, 0, 512, 16, 32, 0, 25, 7) in
  // T26: Paren depth overflow (((1))) max_depth=2 (REJECT 8)
  let s26 = run_g(w3(w4(put_select(s25, 0), 7, 40, 40, 40, 49), 11, 41, 41, 41), 14, 0, 512, 2, 32, 0, 26, 8) in
  // T27: Unbalanced paren SELECT (1 (REJECT 16)
  let s27 = run_g(w2(put_select(s26, 0), 7, 40, 49), 9, 0, 512, 16, 32, 0, 27, 16) in
  // T28: DROP TABLE u (REJECT 11)
  let s28 = run_g(w4(w4(w4(s27, 0, 68, 82, 79, 80), 4, 32, 84, 65, 66), 8, 76, 69, 32, 117),
    12, 1, 512, 16, 32, 0, 28, 11) in
  // T29: ALTER t (REJECT 11)
  let s29 = run_g(w3(w4(s28, 0, 65, 76, 84, 69), 4, 82, 32, 116), 7, 1, 512, 16, 32, 0, 29, 11) in
  // T30: TRUNCATE t (REJECT 11)
  run_g(w2(w4(w4(s29, 0, 84, 82, 85, 78), 4, 67, 65, 84, 69), 8, 32, 116), 10, 1, 512, 16, 32, 0, 30, 11);

fn tests_31_40(s:ints) -> ints =
  // T31: GRANT a (REJECT 11)
  let s31 = run_g(w3(w4(s, 0, 71, 82, 65, 78), 4, 84, 32, 97), 7, 1, 512, 16, 32, 0, 31, 11) in
  // T32: COPY t (REJECT 11)
  let s32 = run_g(w2(w4(s31, 0, 67, 79, 80, 89), 4, 32, 116), 6, 1, 512, 16, 32, 0, 32, 11) in
  // T33: DO $$a$$ (REJECT 11)
  let s33 = run_g(w4(w4(s32, 0, 68, 79, 32, 36), 4, 36, 97, 36, 36), 8, 1, 512, 16, 32, 0, 33, 11) in
  // T34: EXECUTE p (REJECT 11)
  let s34 = run_g(w1(w4(w4(s33, 0, 69, 88, 69, 67), 4, 85, 84, 69, 32), 8, 112), 9, 1, 512, 16, 32, 0, 34, 11) in
  // T35: SELECT 1 UNION SELECT 2 (REJECT 12)
  let s35 = run_g(w1(put_select(w4(w4(put_select(s34, 0), 7, 49, 32, 85, 78), 11, 73, 79, 78, 32), 15), 22, 50),
    23, 0, 512, 16, 32, 0, 35, 12) in
  // T36: SELECT 1 OR 1=1 (REJECT 13)
  let s36 = run_g(w4(w4(put_select(s35, 0), 7, 49, 32, 79, 82), 11, 32, 49, 61, 49),
    15, 0, 512, 16, 32, 0, 36, 13) in
  // T37: SELECT 1 OR TRUE (REJECT 13)
  let s37 = run_g(w1(w4(w4(put_select(s36, 0), 7, 49, 32, 79, 82), 11, 32, 84, 82, 85), 15, 69),
    16, 0, 512, 16, 32, 0, 37, 13) in
  // T38: SELECT $0 (REJECT 10)
  let s38 = run_g(w2(put_select(s37, 0), 7, 36, 48), 9, 0, 512, 16, 32, 0, 38, 10) in
  // T39: SELECT $1,$3 req_seq=1 (REJECT 17)
  let s39 = run_g(w1(w4(put_select(s38, 0), 7, 36, 49, 44, 36), 11, 51), 12, 0, 512, 16, 32, 1, 39, 17) in
  // T40: Comment-smuggled SELECT 1/* */DROP (REJECT 11)
  run_g(w2(w4(w4(put_select(s39, 0), 7, 49, 47, 42, 32), 11, 42, 47, 68, 82), 15, 79, 80),
    17, 0, 512, 16, 32, 0, 40, 11);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 40 && total == 40) ? 1 : 0 in
  // 0x53514C47 = "SQLG" = 1397836871
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1397836871);

fn main(s:ints) -> ints =
  finalize(tests_31_40(tests_21_30(tests_11_20(tests_1_10(zero_range(s, 7936, 64))))));
