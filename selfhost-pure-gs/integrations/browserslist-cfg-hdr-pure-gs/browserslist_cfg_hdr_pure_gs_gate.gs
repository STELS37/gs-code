// .browserslistrc Configuration Validator
// Pure-GS zero-libc static ELF64 | Strict linear s:ints | Flat iterate | Branchless set_slot_if/set_err_if
// Output HDR (s[0..7]): (magic=1112298324 "BLST", ver=1, err, total=44, passed, exp_pass=44, hdr_len=4, flags=16)
// Buffer: s[400..655] (max 256B) | Dup sections: s[120..127]/[130..137] | Status: s[300..343]

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wr8(s:ints, p:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> ints =
  let s0 = w(s, p, b0) in let s1 = w(s0, p + 1, b1) in let s2 = w(s1, p + 2, b2) in let s3 = w(s2, p + 3, b3) in
  let s4 = w(s3, p + 4, b4) in let s5 = w(s4, p + 5, b5) in let s6 = w(s5, p + 6, b6) in w(s6, p + 7, b7);

fn tol(b:int) -> int = (b >= 65 && b <= 90) ? (b + 32) : b;
fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_dig(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_alpha(b:int) -> int = ((b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;
fn is_ident(b:int) -> int = (is_alpha(b) == 1 || is_dig(b) == 1 || b == 95 || b == 45) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b >= 0 && b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;
fn at(s:ints, pos:int) -> int = r(s, 400 + pos);
fn atl(s:ints, pos:int) -> int = tol(at(s, pos));

fn set_err_if(s:ints, cond:int, code:int) -> ints =
  let e0 = r(s, 18) in let f0 = r(s, 19) in
  let do_s = (cond == 1 && f0 == 0) ? 1 : 0 in
  let s1 = w(s, 18, do_s == 1 ? code : e0) in
  w(s1, 19, do_s == 1 ? 1 : f0);
fn set_slot_if(s:ints, cond:int, idx:int, val:int) -> ints =
  let old = r(s, idx) in w(s, idx, cond == 1 ? val : old);

// Pass 1: control bytes check
fn sec_step(s:ints, i:int) -> ints =
  let n = r(s, 16) in
  (i < n && is_ctrl(at(s, i)) == 1) ? w(s, 20, 1) : s;

// Exact byte-range equality for duplicate [env] sections
fn neq_at(s:ints, a:int, b:int, idx:int, len:int) -> int =
  let va = atl(s, a + idx) in let vb = atl(s, b + idx) in
  idx < len ? (va == vb ? 0 : 1) : 0;
fn eq_range4(s:ints, a:int, b:int, len:int, k:int) -> int =
  let c0 = neq_at(s, a, b, k, len) in
  let c1 = neq_at(s, a, b, k+1, len) in
  let c2 = neq_at(s, a, b, k+2, len) in
  let c3 = neq_at(s, a, b, k+3, len) in
  (c0 + c1 + c2 + c3) == 0 ? 1 : 0;
fn eq_range(s:ints, a:int, la:int, b:int, lb:int) -> int =
  let bad = (la != lb || la > 24) ? 1 : 0 in
  let q0 = eq_range4(s, a, b, la, 0) in
  let q1 = eq_range4(s, a, b, la, 4) in
  let q2 = eq_range4(s, a, b, la, 8) in
  let q3 = eq_range4(s, a, b, la, 12) in
  let q4 = eq_range4(s, a, b, la, 16) in
  let q5 = eq_range4(s, a, b, la, 20) in
  let sum = q0 + q1 + q2 + q3 + q4 + q5 in
  bad == 1 ? 0 : (sum == 6 ? 1 : 0);
fn match_slot(s:ints, slot:int, cnt:int, ks:int, kl:int) -> int =
  let sa = r(s, 120 + slot) in let la = r(s, 130 + slot) in
  let eq = eq_range(s, sa, la, ks, kl) in
  slot < cnt ? eq : 0;
fn has_dup_sec(s:ints, cnt:int, ks:int, kl:int) -> int =
  let d0 = match_slot(s, 0, cnt, ks, kl) in let d1 = match_slot(s, 1, cnt, ks, kl) in
  let d2 = match_slot(s, 2, cnt, ks, kl) in let d3 = match_slot(s, 3, cnt, ks, kl) in
  let d4 = match_slot(s, 4, cnt, ks, kl) in let d5 = match_slot(s, 5, cnt, ks, kl) in
  let d6 = match_slot(s, 6, cnt, ks, kl) in let d7 = match_slot(s, 7, cnt, ks, kl) in
  (d0 + d1 + d2 + d3 + d4 + d5 + d6 + d7) > 0 ? 1 : 0;
fn rec_section(s:ints, ks:int, kl:int, act:int) -> ints =
  let cnt = r(s, 30) in
  let dup = (act == 1 && has_dup_sec(s, cnt, ks, kl) == 1) ? 1 : 0 in
  let keep = (act == 1 && dup == 0 && cnt < 8) ? 1 : 0 in
  let s1 = set_err_if(s, dup, 5) in
  let s2 = set_slot_if(s1, keep, 120 + cnt, ks) in
  let s3 = set_slot_if(s2, keep, 130 + cnt, kl) in
  set_slot_if(s3, keep, 30, cnt + 1);

fn ci_defaults_c0(s:ints, p:int) -> int = (atl(s, p+0)==100 && atl(s, p+1)==101 && atl(s, p+2)==102 && atl(s, p+3)==97) ? 1 : 0;
fn ci_defaults_c1(s:ints, p:int) -> int = (atl(s, p+4)==117 && atl(s, p+5)==108 && atl(s, p+6)==116 && atl(s, p+7)==115) ? 1 : 0;
fn ci_defaults(s:ints, p:int, ln:int) -> int =
  ln != 8 ? 0 : (let v0 = ci_defaults_c0(s, p) in let v1 = ci_defaults_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn ci_dead_c0(s:ints, p:int) -> int = (atl(s, p+0)==100 && atl(s, p+1)==101 && atl(s, p+2)==97 && atl(s, p+3)==100) ? 1 : 0;
fn ci_dead(s:ints, p:int, ln:int) -> int =
  ln != 4 ? 0 : (let v0 = ci_dead_c0(s, p) in (v0) == 1 ? 1 : 0);
fn ci_ffesr_c0(s:ints, p:int) -> int = (atl(s, p+0)==102 && atl(s, p+1)==105 && atl(s, p+2)==114 && atl(s, p+3)==101) ? 1 : 0;
fn ci_ffesr_c1(s:ints, p:int) -> int = (atl(s, p+4)==102 && atl(s, p+5)==111 && atl(s, p+6)==120 && atl(s, p+7)==32) ? 1 : 0;
fn ci_ffesr_c2(s:ints, p:int) -> int = (atl(s, p+8)==101 && atl(s, p+9)==115 && atl(s, p+10)==114) ? 1 : 0;
fn ci_ffesr(s:ints, p:int, ln:int) -> int =
  ln != 11 ? 0 : (let v0 = ci_ffesr_c0(s, p) in let v1 = ci_ffesr_c1(s, p) in let v2 = ci_ffesr_c2(s, p) in (v0 + v1 + v2) == 3 ? 1 : 0);
fn ci_not_pfx(s:ints, p:int, ln:int) -> int = (ln >= 3 && atl(s, p+0)==110 && atl(s, p+1)==111 && atl(s, p+2)==116) ? 1 : 0;
fn ci_last_pfx(s:ints, p:int, ln:int) -> int = (ln >= 4 && atl(s, p+0)==108 && atl(s, p+1)==97 && atl(s, p+2)==115 && atl(s, p+3)==116) ? 1 : 0;

fn id_ok_ch(s:ints, p:int, idx:int, ln:int) -> int =
  let c = at(s, p + idx) in idx < ln ? is_ident(c) : 1;
fn all_ident_12(s:ints, p:int, ln:int) -> int =
  let a0 = id_ok_ch(s, p, 0, ln) in let a1 = id_ok_ch(s, p, 1, ln) in
  let a2 = id_ok_ch(s, p, 2, ln) in let a3 = id_ok_ch(s, p, 3, ln) in
  let a4 = id_ok_ch(s, p, 4, ln) in let a5 = id_ok_ch(s, p, 5, ln) in
  let a6 = id_ok_ch(s, p, 6, ln) in let a7 = id_ok_ch(s, p, 7, ln) in
  let a8 = id_ok_ch(s, p, 8, ln) in let a9 = id_ok_ch(s, p, 9, ln) in
  let a10 = id_ok_ch(s, p, 10, ln) in let a11 = id_ok_ch(s, p, 11, ln) in
  (a0+a1+a2+a3+a4+a5+a6+a7+a8+a9+a10+a11) == 12 ? 1 : 0;
fn check_section(s:ints, p:int, e:int) -> ints =
  let ln = e - p in
  let closed = (ln >= 3 && at(s, e - 1) == 93) ? 1 : 0 in
  let ilen = ln - 2 in
  let id_ok = (ilen >= 1 && ilen <= 12 && all_ident_12(s, p + 1, ilen) == 1) ? 1 : 0 in
  let ok = (closed == 1 && id_ok == 1) ? 1 : 0 in
  let s1 = set_err_if(s, ok == 0 ? 1 : 0, 4) in
  rec_section(s1, p + 1, ilen, ok);

fn parse_pct_num(s:ints, p:int, e:int) -> int =
  let ln = e - p in
  let d0 = at(s, p) in let d1 = at(s, p+1) in let d2 = at(s, p+2) in let d3 = at(s, p+3) in
  let ok1 = (ln == 1 && is_dig(d0) == 1) ? 1 : 0 in
  let ok2 = (ln == 2 && is_dig(d0) == 1 && is_dig(d1) == 1) ? 1 : 0 in
  let ok3 = (ln == 3 && d0 == 49 && d1 == 48 && d2 == 48) ? 1 : 0 in
  let ok1d1 = (ln == 3 && is_dig(d0) == 1 && d1 == 46 && is_dig(d2) == 1) ? 1 : 0 in
  let ok1d2 = (ln == 4 && is_dig(d0) == 1 && d1 == 46 && is_dig(d2) == 1 && is_dig(d3) == 1) ? 1 : 0 in
  let ok2d1 = (ln == 4 && is_dig(d0) == 1 && is_dig(d1) == 1 && d2 == 46 && is_dig(d3) == 1) ? 1 : 0 in
  (ok1 + ok2 + ok3 + ok1d1 + ok1d2 + ok2d1) > 0 ? 1 : 0;
fn check_pct_query(s:ints, p:int, e:int) -> int =
  let c0 = at(s, p) in let c1 = at(s, p+1) in
  let op_len = c1 == 61 ? 2 : 1 in
  let q0 = p + op_len in
  let q1 = (q0 < e && is_ws(at(s, q0)) == 1) ? (q0 + 1) : q0 in
  let q2 = (q1 < e && is_ws(at(s, q1)) == 1) ? (q1 + 1) : q1 in
  let pe = e - 1 in
  (at(s, pe) == 37 && q2 < pe && parse_pct_num(s, q2, pe) == 1) ? 1 : 0;

fn check_last_query(s:ints, p:int, e:int) -> int =
  let q0 = p + 4 in
  let q1 = (q0 < e && is_ws(at(s, q0)) == 1) ? (q0 + 1) : q0 in
  let q2 = (q1 < e && is_ws(at(s, q1)) == 1) ? (q1 + 1) : q1 in
  let d0 = at(s, q2) in let d1 = at(s, q2+1) in
  let n1 = (q2 < e && is_dig(d0) == 1 && d0 >= 49) ? 1 : 0 in
  let n2 = (q2 + 1 < e && is_dig(d0) == 1 && is_dig(d1) == 1 && (d0 > 48 || d1 > 48)) ? 1 : 0 in
  let after = n2 == 1 ? (q2 + 2) : (q2 + 1) in
  ((n1 + n2) > 0 && after + 1 < e && is_ws(at(s, after)) == 1) ? 1 : 0;

fn has_cmp_and_dig(s:ints, p:int, e:int) -> int =
  let c0 = at(s, p) in let c1 = at(s, p+1) in
  let op2 = ((c0 == 62 || c0 == 60) && c1 == 61) ? 2 : ((c0 == 62 || c0 == 60) ? 1 : 0) in
  let q0 = p + op2 in
  let q1 = (q0 < e && is_ws(at(s, q0)) == 1) ? (q0 + 1) : q0 in
  (op2 > 0 && q1 < e && is_dig(at(s, q1)) == 1) ? 1 : 0;
fn check_browser_ver(s:ints, p:int, e:int) -> int =
  let ln = e - p in
  let f0 = is_alpha(at(s, p)) in
  let last_dig = (ln >= 3 && is_dig(at(s, e - 1)) == 1) ? 1 : 0 in
  let has_sp = (at(s, p+1)==32 || at(s, p+2)==32 || at(s, p+3)==32 || at(s, p+4)==32 || at(s, p+5)==32 || at(s, p+6)==32 || at(s, p+7)==32) ? 1 : 0 in
  let sp_pos = at(s,p+1)==32 ? p+1 : (at(s,p+2)==32 ? p+2 : (at(s,p+3)==32 ? p+3 : (at(s,p+4)==32 ? p+4 : (at(s,p+5)==32 ? p+5 : (at(s,p+6)==32 ? p+6 : p+7))))) in
  let bad_eq = (has_sp == 1 && sp_pos + 2 < e && at(s, sp_pos+1)==61 && at(s, sp_pos+2)==61) ? 1 : 0 in
  (f0 == 1 && has_sp == 1 && last_dig == 1 && bad_eq == 0) ? 1 : 0;

fn check_query_body(s:ints, p:int, e:int) -> int =
  let ln = e - p in
  let c0 = at(s, p) in
  let is_pct = (c0 == 62 || c0 == 60) ? 1 : 0 in
  let is_last = (ci_last_pfx(s, p, ln) == 1 && (ln == 4 || is_ws(at(s, p+4)) == 1)) ? 1 : 0 in
  let ok_pct = is_pct == 1 ? check_pct_query(s, p, e) : 0 in
  let ok_last = is_last == 1 ? check_last_query(s, p, e) : 0 in
  let ok_kw = (ci_defaults(s, p, ln) + ci_dead(s, p, ln) + ci_ffesr(s, p, ln)) > 0 ? 1 : 0 in
  let ok_br = (is_pct == 0 && is_last == 0 && ok_kw == 0) ? check_browser_ver(s, p, e) : 0 in
  is_pct == 1 ? (ok_pct == 1 ? 0 : 6) :
  (is_last == 1 ? (ok_last == 1 ? 0 : 8) :
   ((ok_kw + ok_br) > 0 ? 0 : 9));

fn check_query_line(s:ints, p:int, e:int) -> ints =
  let ln = e - p in
  let is_not = (ci_not_pfx(s, p, ln) == 1 && (ln == 3 || is_ws(at(s, p+3)) == 1)) ? 1 : 0 in
  let p1 = is_not == 1 ? (p + 3) : p in
  let p2 = (is_not == 1 && p1 < e && is_ws(at(s, p1)) == 1) ? (p1 + 1) : p1 in
  let p3 = (is_not == 1 && p2 < e && is_ws(at(s, p2)) == 1) ? (p2 + 1) : p2 in
  let not_empty = (is_not == 1 && p3 >= e) ? 1 : 0 in
  let qerr = not_empty == 1 ? 7 : check_query_body(s, p3, e) in
  let s1 = set_err_if(s, qerr != 0 ? 1 : 0, qerr) in
  let prev_q = r(s1, 25) in
  set_slot_if(s1, qerr == 0 ? 1 : 0, 25, prev_q + 1);

// Trim line [ls..le) ignoring trailing # comment and spaces, then validate
fn trim_start_once(s:ints, ls:int, le:int) -> int =
  (ls < le && is_ws(at(s, ls)) == 1) ? (ls + 1) : ls;
fn trim_end_once(s:ints, ls:int, le:int) -> int =
  (le > ls && (is_ws(at(s, le - 1)) == 1 || at(s, le - 1) == 13)) ? (le - 1) : le;
fn process_line(s:ints, ls:int, le:int) -> ints =
  let a0 = trim_start_once(s, ls, le) in let a1 = trim_start_once(s, a0, le) in
  let a2 = trim_start_once(s, a1, le) in let a3 = trim_start_once(s, a2, le) in
  let b0 = trim_end_once(s, a3, le) in let b1 = trim_end_once(s, a3, b0) in
  let b2 = trim_end_once(s, a3, b1) in let b3 = trim_end_once(s, a3, b2) in
  let empty = b3 <= a3 ? 1 : 0 in
  let is_cmt = (empty == 0 && at(s, a3) == 35) ? 1 : 0 in
  let is_sec = (empty == 0 && is_cmt == 0 && at(s, a3) == 91) ? 1 : 0 in
  let is_q = (empty == 0 && is_cmt == 0 && is_sec == 0) ? 1 : 0 in
  let s1 = is_sec == 1 ? check_section(s, a3, b3) : s in
  is_q == 1 ? check_query_line(s1, a3, b3) : s1;

fn line_step(s:ints, i:int) -> ints =
  let n = r(s, 16) in
  let done = r(s, 19) in
  let active = (done == 0 && i <= n) ? 1 : 0 in
  let is_nl = (i == n || at(s, i) == 10) ? 1 : 0 in
  let ls = r(s, 32) in
  let s1 = (active == 1 && is_nl == 1) ? process_line(s, ls, i) : s in
  set_slot_if(s1, (active == 1 && is_nl == 1) ? 1 : 0, 32, i + 1);

fn bl_validate(s:ints, blen:int) -> ints =
  let s0 = w(w(w(w(w(w(w(s, 16, blen), 18, 0), 19, 0), 20, 0), 25, 0), 30, 0), 32, 0) in
  let s1 = set_err_if(s0, (blen < 1 || blen > 256) ? 1 : 0, 1) in
  let s2 = r(s1, 19) == 0 ? iterate(sec_step, 256, s1) : s1 in
  let s3 = set_err_if(s2, r(s2, 20), 2) in
  let s4 = r(s3, 19) == 0 ? iterate(line_step, 257, s3) : s3 in
  set_err_if(s4, (r(s4, 19) == 0 && r(s4, 25) == 0) ? 1 : 0, 3);

fn rec_vec(s:ints, idx:int, got:int, exp:int) -> ints =
  let ok = got == exp ? 1 : 0 in
  let s1 = w(s, 300 + idx, ok == 1 ? 0 : (got * 100 + exp + 1)) in
  let prev = r(s1, 4) in
  w(s1, 4, prev + ok);
fn run_vec(s:ints, idx:int, blen:int, exp:int) -> ints =
  let sr = bl_validate(s, blen) in rec_vec(sr, idx, r(sr, 18), exp);

fn t0(s:ints) -> ints =
  let r0_0 = wr8(s, 400, 100, 101, 102, 97, 117, 108, 116, 115) in
  run_vec(r0_0, 0, 8, 0);
fn t1(s:ints) -> ints =
  let r1_0 = w(s, 400, 62) in
  let r1_1 = w(r1_0, 401, 32) in
  let r1_2 = w(r1_1, 402, 48) in
  let r1_3 = w(r1_2, 403, 46) in
  let r1_4 = w(r1_3, 404, 53) in
  let r1_5 = w(r1_4, 405, 37) in
  run_vec(r1_5, 1, 6, 0);
fn t2(s:ints) -> ints =
  let r2_0 = wr8(s, 400, 108, 97, 115, 116, 32, 50, 32, 118) in
  let r2_8 = w(r2_0, 408, 101) in
  let r2_9 = w(r2_8, 409, 114) in
  let r2_10 = w(r2_9, 410, 115) in
  let r2_11 = w(r2_10, 411, 105) in
  let r2_12 = w(r2_11, 412, 111) in
  let r2_13 = w(r2_12, 413, 110) in
  let r2_14 = w(r2_13, 414, 115) in
  run_vec(r2_14, 2, 15, 0);
fn t3(s:ints) -> ints =
  let r3_0 = wr8(s, 400, 110, 111, 116, 32, 100, 101, 97, 100) in
  run_vec(r3_0, 3, 8, 0);
fn t4(s:ints) -> ints =
  let r4_0 = wr8(s, 400, 70, 105, 114, 101, 102, 111, 120, 32) in
  let r4_8 = w(r4_0, 408, 69) in
  let r4_9 = w(r4_8, 409, 83) in
  let r4_10 = w(r4_9, 410, 82) in
  run_vec(r4_10, 4, 11, 0);
fn t5(s:ints) -> ints =
  let r5_0 = wr8(s, 400, 110, 111, 100, 101, 32, 62, 61, 32) in
  let r5_8 = w(r5_0, 408, 49) in
  let r5_9 = w(r5_8, 409, 56) in
  run_vec(r5_9, 5, 10, 0);
fn t6(s:ints) -> ints =
  let r6_0 = wr8(s, 400, 35, 32, 99, 111, 109, 109, 101, 110) in
  let r6_8 = wr8(r6_0, 408, 116, 10, 10, 100, 101, 102, 97, 117) in
  let r6_16 = wr8(r6_8, 416, 108, 116, 115, 10, 110, 111, 116, 32) in
  let r6_24 = wr8(r6_16, 424, 100, 101, 97, 100, 10, 62, 32, 48) in
  let r6_32 = w(r6_24, 432, 46) in
  let r6_33 = w(r6_32, 433, 50) in
  let r6_34 = w(r6_33, 434, 53) in
  let r6_35 = w(r6_34, 435, 37) in
  let r6_36 = w(r6_35, 436, 10) in
  run_vec(r6_36, 6, 37, 0);
fn t7(s:ints) -> ints =
  let r7_0 = wr8(s, 400, 91, 112, 114, 111, 100, 117, 99, 116) in
  let r7_8 = wr8(r7_0, 408, 105, 111, 110, 93, 10, 62, 32, 48) in
  let r7_16 = wr8(r7_8, 416, 46, 53, 37, 10, 110, 111, 116, 32) in
  let r7_24 = wr8(r7_16, 424, 100, 101, 97, 100, 10, 91, 100, 101) in
  let r7_32 = wr8(r7_24, 432, 118, 101, 108, 111, 112, 109, 101, 110) in
  let r7_40 = wr8(r7_32, 440, 116, 93, 10, 108, 97, 115, 116, 32) in
  let r7_48 = wr8(r7_40, 448, 49, 32, 99, 104, 114, 111, 109, 101) in
  let r7_56 = wr8(r7_48, 456, 32, 118, 101, 114, 115, 105, 111, 110) in
  let r7_64 = w(r7_56, 464, 10) in
  run_vec(r7_64, 7, 65, 0);
fn t8(s:ints) -> ints =
  let r8_0 = wr8(s, 400, 100, 101, 102, 97, 117, 108, 116, 115) in
  let r8_8 = wr8(r8_0, 408, 13, 10, 62, 32, 49, 37, 13, 10) in
  let r8_16 = wr8(r8_8, 416, 110, 111, 116, 32, 105, 101, 32, 49) in
  let r8_24 = w(r8_16, 424, 49) in
  let r8_25 = w(r8_24, 425, 13) in
  let r8_26 = w(r8_25, 426, 10) in
  run_vec(r8_26, 8, 27, 0);
fn t9(s:ints) -> ints =
  let r9_0 = w(s, 400, 62) in
  let r9_1 = w(r9_0, 401, 61) in
  let r9_2 = w(r9_1, 402, 32) in
  let r9_3 = w(r9_2, 403, 49) in
  let r9_4 = w(r9_3, 404, 37) in
  run_vec(r9_4, 9, 5, 0);
fn t10(s:ints) -> ints =
  let r10_0 = w(s, 400, 60) in
  let r10_1 = w(r10_0, 401, 61) in
  let r10_2 = w(r10_1, 402, 32) in
  let r10_3 = w(r10_2, 403, 49) in
  let r10_4 = w(r10_3, 404, 48) in
  let r10_5 = w(r10_4, 405, 48) in
  let r10_6 = w(r10_5, 406, 37) in
  run_vec(r10_6, 10, 7, 0);
fn t11(s:ints) -> ints =
  let r11_0 = wr8(s, 400, 110, 111, 116, 32, 105, 101, 32, 49) in
  let r11_8 = w(r11_0, 408, 49) in
  run_vec(r11_8, 11, 9, 0);
fn t12(s:ints) -> ints =
  let r12_0 = wr8(s, 400, 108, 97, 115, 116, 32, 49, 50, 32) in
  let r12_8 = wr8(r12_0, 408, 99, 104, 114, 111, 109, 101, 32, 118) in
  let r12_16 = w(r12_8, 416, 101) in
  let r12_17 = w(r12_16, 417, 114) in
  let r12_18 = w(r12_17, 418, 115) in
  let r12_19 = w(r12_18, 419, 105) in
  let r12_20 = w(r12_19, 420, 111) in
  let r12_21 = w(r12_20, 421, 110) in
  let r12_22 = w(r12_21, 422, 115) in
  run_vec(r12_22, 12, 23, 0);
fn t13(s:ints) -> ints =
  let r13_0 = wr8(s, 400, 32, 32, 100, 101, 102, 97, 117, 108) in
  let r13_8 = wr8(r13_0, 408, 116, 115, 32, 32, 10, 32, 32, 115) in
  let r13_16 = wr8(r13_8, 416, 97, 102, 97, 114, 105, 32, 62, 61) in
  let r13_24 = w(r13_16, 424, 32) in
  let r13_25 = w(r13_24, 425, 49) in
  let r13_26 = w(r13_25, 426, 54) in
  let r13_27 = w(r13_26, 427, 32) in
  let r13_28 = w(r13_27, 428, 32) in
  run_vec(r13_28, 13, 29, 0);
fn t14(s:ints) -> ints =
  run_vec(s, 14, 0, 1);
fn t15(s:ints) -> ints =
  let r15_0 = wr8(s, 400, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_8 = wr8(r15_0, 408, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_16 = wr8(r15_8, 416, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_24 = wr8(r15_16, 424, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_32 = wr8(r15_24, 432, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_40 = wr8(r15_32, 440, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_48 = wr8(r15_40, 448, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_56 = wr8(r15_48, 456, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_64 = wr8(r15_56, 464, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_72 = wr8(r15_64, 472, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_80 = wr8(r15_72, 480, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_88 = wr8(r15_80, 488, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_96 = wr8(r15_88, 496, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_104 = wr8(r15_96, 504, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_112 = wr8(r15_104, 512, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_120 = wr8(r15_112, 520, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_128 = wr8(r15_120, 528, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_136 = wr8(r15_128, 536, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_144 = wr8(r15_136, 544, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_152 = wr8(r15_144, 552, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_160 = wr8(r15_152, 560, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_168 = wr8(r15_160, 568, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_176 = wr8(r15_168, 576, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_184 = wr8(r15_176, 584, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_192 = wr8(r15_184, 592, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_200 = wr8(r15_192, 600, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_208 = wr8(r15_200, 608, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_216 = wr8(r15_208, 616, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_224 = wr8(r15_216, 624, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_232 = wr8(r15_224, 632, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_240 = wr8(r15_232, 640, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_248 = wr8(r15_240, 648, 97, 97, 97, 97, 97, 97, 97, 97) in
  let r15_256 = w(r15_248, 656, 97) in
  run_vec(r15_256, 15, 257, 1);
fn t16(s:ints) -> ints =
  let r16_0 = wr8(s, 400, 100, 101, 102, 97, 117, 108, 116, 115) in
  let r16_8 = w(r16_0, 408, 0) in
  run_vec(r16_8, 16, 9, 2);
fn t17(s:ints) -> ints =
  let r17_0 = wr8(s, 400, 100, 101, 102, 97, 117, 108, 116, 115) in
  let r17_8 = w(r17_0, 408, 7) in
  run_vec(r17_8, 17, 9, 2);
fn t18(s:ints) -> ints =
  let r18_0 = wr8(s, 400, 100, 101, 102, 97, 117, 108, 116, 115) in
  let r18_8 = w(r18_0, 408, 127) in
  run_vec(r18_8, 18, 9, 2);
fn t19(s:ints) -> ints =
  let r19_0 = wr8(s, 400, 35, 32, 111, 110, 108, 121, 32, 99) in
  let r19_8 = w(r19_0, 408, 111) in
  let r19_9 = w(r19_8, 409, 109) in
  let r19_10 = w(r19_9, 410, 109) in
  let r19_11 = w(r19_10, 411, 101) in
  let r19_12 = w(r19_11, 412, 110) in
  let r19_13 = w(r19_12, 413, 116) in
  let r19_14 = w(r19_13, 414, 10) in
  run_vec(r19_14, 19, 15, 3);
fn t20(s:ints) -> ints =
  let r20_0 = w(s, 400, 32) in
  let r20_1 = w(r20_0, 401, 32) in
  let r20_2 = w(r20_1, 402, 32) in
  let r20_3 = w(r20_2, 403, 10) in
  let r20_4 = w(r20_3, 404, 9) in
  let r20_5 = w(r20_4, 405, 10) in
  run_vec(r20_5, 20, 6, 3);
fn t21(s:ints) -> ints =
  let r21_0 = wr8(s, 400, 91, 112, 114, 111, 100, 117, 99, 116) in
  let r21_8 = w(r21_0, 408, 105) in
  let r21_9 = w(r21_8, 409, 111) in
  let r21_10 = w(r21_9, 410, 110) in
  let r21_11 = w(r21_10, 411, 93) in
  let r21_12 = w(r21_11, 412, 10) in
  run_vec(r21_12, 21, 13, 3);
fn t22(s:ints) -> ints =
  let r22_0 = wr8(s, 400, 91, 112, 114, 111, 100, 10, 100, 101) in
  let r22_8 = w(r22_0, 408, 102) in
  let r22_9 = w(r22_8, 409, 97) in
  let r22_10 = w(r22_9, 410, 117) in
  let r22_11 = w(r22_10, 411, 108) in
  let r22_12 = w(r22_11, 412, 116) in
  let r22_13 = w(r22_12, 413, 115) in
  run_vec(r22_13, 22, 14, 4);
fn t23(s:ints) -> ints =
  let r23_0 = wr8(s, 400, 91, 93, 10, 100, 101, 102, 97, 117) in
  let r23_8 = w(r23_0, 408, 108) in
  let r23_9 = w(r23_8, 409, 116) in
  let r23_10 = w(r23_9, 410, 115) in
  run_vec(r23_10, 23, 11, 4);
fn t24(s:ints) -> ints =
  let r24_0 = wr8(s, 400, 91, 112, 114, 111, 100, 93, 32, 101) in
  let r24_8 = wr8(r24_0, 408, 120, 116, 114, 97, 10, 100, 101, 102) in
  let r24_16 = w(r24_8, 416, 97) in
  let r24_17 = w(r24_16, 417, 117) in
  let r24_18 = w(r24_17, 418, 108) in
  let r24_19 = w(r24_18, 419, 116) in
  let r24_20 = w(r24_19, 420, 115) in
  run_vec(r24_20, 24, 21, 4);
fn t25(s:ints) -> ints =
  let r25_0 = wr8(s, 400, 91, 112, 114, 111, 100, 33, 93, 10) in
  let r25_8 = wr8(r25_0, 408, 100, 101, 102, 97, 117, 108, 116, 115) in
  run_vec(r25_8, 25, 16, 4);
fn t26(s:ints) -> ints =
  let r26_0 = wr8(s, 400, 91, 112, 114, 111, 100, 117, 99, 116) in
  let r26_8 = wr8(r26_0, 408, 105, 111, 110, 93, 10, 100, 101, 102) in
  let r26_16 = wr8(r26_8, 416, 97, 117, 108, 116, 115, 10, 91, 112) in
  let r26_24 = wr8(r26_16, 424, 114, 111, 100, 117, 99, 116, 105, 111) in
  let r26_32 = wr8(r26_24, 432, 110, 93, 10, 110, 111, 116, 32, 100) in
  let r26_40 = w(r26_32, 440, 101) in
  let r26_41 = w(r26_40, 441, 97) in
  let r26_42 = w(r26_41, 442, 100) in
  run_vec(r26_42, 26, 43, 5);
fn t27(s:ints) -> ints =
  let r27_0 = wr8(s, 400, 91, 100, 101, 118, 93, 10, 100, 101) in
  let r27_8 = wr8(r27_0, 408, 102, 97, 117, 108, 116, 115, 10, 91) in
  let r27_16 = wr8(r27_8, 416, 68, 69, 86, 93, 10, 110, 111, 116) in
  let r27_24 = w(r27_16, 424, 32) in
  let r27_25 = w(r27_24, 425, 100) in
  let r27_26 = w(r27_25, 426, 101) in
  let r27_27 = w(r27_26, 427, 97) in
  let r27_28 = w(r27_27, 428, 100) in
  run_vec(r27_28, 27, 29, 5);
fn t28(s:ints) -> ints =
  let r28_0 = w(s, 400, 62) in
  let r28_1 = w(r28_0, 401, 32) in
  let r28_2 = w(r28_1, 402, 49) in
  let r28_3 = w(r28_2, 403, 48) in
  let r28_4 = w(r28_3, 404, 49) in
  let r28_5 = w(r28_4, 405, 37) in
  run_vec(r28_5, 28, 6, 6);
fn t29(s:ints) -> ints =
  let r29_0 = w(s, 400, 62) in
  let r29_1 = w(r29_0, 401, 32) in
  let r29_2 = w(r29_1, 402, 49) in
  let r29_3 = w(r29_2, 403, 53) in
  let r29_4 = w(r29_3, 404, 48) in
  let r29_5 = w(r29_4, 405, 37) in
  run_vec(r29_5, 29, 6, 6);
fn t30(s:ints) -> ints =
  let r30_0 = w(s, 400, 62) in
  let r30_1 = w(r30_0, 401, 32) in
  let r30_2 = w(r30_1, 402, 97) in
  let r30_3 = w(r30_2, 403, 98) in
  let r30_4 = w(r30_3, 404, 99) in
  let r30_5 = w(r30_4, 405, 37) in
  run_vec(r30_5, 30, 6, 6);
fn t31(s:ints) -> ints =
  let r31_0 = w(s, 400, 62) in
  let r31_1 = w(r31_0, 401, 32) in
  let r31_2 = w(r31_1, 402, 37) in
  run_vec(r31_2, 31, 3, 6);
fn t32(s:ints) -> ints =
  let r32_0 = wr8(s, 400, 62, 32, 48, 46, 53, 46, 49, 37) in
  run_vec(r32_0, 32, 8, 6);
fn t33(s:ints) -> ints =
  let r33_0 = w(s, 400, 62) in
  let r33_1 = w(r33_0, 401, 61) in
  let r33_2 = w(r33_1, 402, 32) in
  let r33_3 = w(r33_2, 403, 57) in
  let r33_4 = w(r33_3, 404, 57) in
  let r33_5 = w(r33_4, 405, 57) in
  let r33_6 = w(r33_5, 406, 37) in
  run_vec(r33_6, 33, 7, 6);
fn t34(s:ints) -> ints =
  let r34_0 = w(s, 400, 62) in
  let r34_1 = w(r34_0, 401, 32) in
  let r34_2 = w(r34_1, 402, 45) in
  let r34_3 = w(r34_2, 403, 49) in
  let r34_4 = w(r34_3, 404, 37) in
  run_vec(r34_4, 34, 5, 6);
fn t35(s:ints) -> ints =
  let r35_0 = w(s, 400, 110) in
  let r35_1 = w(r35_0, 401, 111) in
  let r35_2 = w(r35_1, 402, 116) in
  run_vec(r35_2, 35, 3, 7);
fn t36(s:ints) -> ints =
  let r36_0 = w(s, 400, 110) in
  let r36_1 = w(r36_0, 401, 111) in
  let r36_2 = w(r36_1, 402, 116) in
  let r36_3 = w(r36_2, 403, 32) in
  let r36_4 = w(r36_3, 404, 32) in
  run_vec(r36_4, 36, 5, 7);
fn t37(s:ints) -> ints =
  let r37_0 = wr8(s, 400, 108, 97, 115, 116, 32, 48, 32, 118) in
  let r37_8 = w(r37_0, 408, 101) in
  let r37_9 = w(r37_8, 409, 114) in
  let r37_10 = w(r37_9, 410, 115) in
  let r37_11 = w(r37_10, 411, 105) in
  let r37_12 = w(r37_11, 412, 111) in
  let r37_13 = w(r37_12, 413, 110) in
  let r37_14 = w(r37_13, 414, 115) in
  run_vec(r37_14, 37, 15, 8);
fn t38(s:ints) -> ints =
  let r38_0 = wr8(s, 400, 108, 97, 115, 116, 32, 97, 98, 99) in
  let r38_8 = wr8(r38_0, 408, 32, 118, 101, 114, 115, 105, 111, 110) in
  let r38_16 = w(r38_8, 416, 115) in
  run_vec(r38_16, 38, 17, 8);
fn t39(s:ints) -> ints =
  let r39_0 = w(s, 400, 108) in
  let r39_1 = w(r39_0, 401, 97) in
  let r39_2 = w(r39_1, 402, 115) in
  let r39_3 = w(r39_2, 403, 116) in
  run_vec(r39_3, 39, 4, 8);
fn t40(s:ints) -> ints =
  let r40_0 = w(s, 400, 108) in
  let r40_1 = w(r40_0, 401, 97) in
  let r40_2 = w(r40_1, 402, 115) in
  let r40_3 = w(r40_2, 403, 116) in
  let r40_4 = w(r40_3, 404, 32) in
  let r40_5 = w(r40_4, 405, 50) in
  run_vec(r40_5, 40, 6, 8);
fn t41(s:ints) -> ints =
  let r41_0 = w(s, 400, 63) in
  let r41_1 = w(r41_0, 401, 63) in
  let r41_2 = w(r41_1, 402, 63) in
  run_vec(r41_2, 41, 3, 9);
fn t42(s:ints) -> ints =
  let r42_0 = wr8(s, 400, 110, 111, 100, 101, 32, 62, 61, 32) in
  run_vec(r42_0, 42, 8, 9);
fn t43(s:ints) -> ints =
  let r43_0 = wr8(s, 400, 110, 111, 100, 101, 32, 61, 61, 32) in
  let r43_8 = w(r43_0, 408, 49) in
  let r43_9 = w(r43_8, 409, 56) in
  run_vec(r43_9, 43, 10, 9);

fn main(s:ints) -> ints =
  let s0 = w(s, 0, 1112298324) in let s1 = w(s0, 1, 1) in let s2 = w(s1, 2, 0) in let s3 = w(s2, 3, 44) in
  let s4 = w(s3, 4, 0) in let s5 = w(s4, 5, 44) in let s6 = w(s5, 6, 4) in let s7 = w(s6, 7, 16) in
  let k0 = t0(s7) in
  let k1 = t1(k0) in
  let k2 = t2(k1) in
  let k3 = t3(k2) in
  let k4 = t4(k3) in
  let k5 = t5(k4) in
  let k6 = t6(k5) in
  let k7 = t7(k6) in
  let k8 = t8(k7) in
  let k9 = t9(k8) in
  let k10 = t10(k9) in
  let k11 = t11(k10) in
  let k12 = t12(k11) in
  let k13 = t13(k12) in
  let k14 = t14(k13) in
  let k15 = t15(k14) in
  let k16 = t16(k15) in
  let k17 = t17(k16) in
  let k18 = t18(k17) in
  let k19 = t19(k18) in
  let k20 = t20(k19) in
  let k21 = t21(k20) in
  let k22 = t22(k21) in
  let k23 = t23(k22) in
  let k24 = t24(k23) in
  let k25 = t25(k24) in
  let k26 = t26(k25) in
  let k27 = t27(k26) in
  let k28 = t28(k27) in
  let k29 = t29(k28) in
  let k30 = t30(k29) in
  let k31 = t31(k30) in
  let k32 = t32(k31) in
  let k33 = t33(k32) in
  let k34 = t34(k33) in
  let k35 = t35(k34) in
  let k36 = t36(k35) in
  let k37 = t37(k36) in
  let k38 = t38(k37) in
  let k39 = t39(k38) in
  let k40 = t40(k39) in
  let k41 = t41(k40) in
  let k42 = t42(k41) in
  let k43 = t43(k42) in
  r(k43, 4) == 44 ? k43 : w(k43, 2, 1);
