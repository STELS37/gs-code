// Linux Netfilter iptables-save table, chain policy & rule syntax validator
// Pure-GS zero-libc ELF64 gate (geo=8192, --region-result)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn w_if(s:ints, cond:int, i:int, v:int) -> ints =
  let old = rd(s, i) in
  ints_set(s, i, (cond != 0) ? v : old);

fn is_alpha_u(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_name_ch(c:int) -> int =
  (is_alpha_u(c) == 1 || is_digit(c) == 1 || c == 45) ? 1 : 0;

fn is_allowed_byte(c:int) -> int =
  (c == 9 || c == 10 || c == 13 || (c >= 32 && c <= 126)) ? 1 : 0;

fn ctr_step(st:int, c:int) -> int =
  (st == 0) ? ((c == 91) ? 1 : 99) :
  (st == 1) ? ((is_digit(c) == 1) ? 2 : 99) :
  (st == 2) ? ((is_digit(c) == 1) ? 2 : ((c == 58) ? 3 : 99)) :
  (st == 3) ? ((is_digit(c) == 1) ? 4 : 99) :
  (st == 4) ? ((is_digit(c) == 1) ? 4 : ((c == 93) ? 5 : 99)) :
  99;

fn match_table_name(s:ints, ts:int, tl:int) -> int =
  (tl == 7) ? (
    ((rd(s,ts)==42 && rd(s,ts+1)==102 && rd(s,ts+2)==105 && rd(s,ts+3)==108 && rd(s,ts+4)==116 && rd(s,ts+5)==101 && rd(s,ts+6)==114) ||
     (rd(s,ts)==42 && rd(s,ts+1)==109 && rd(s,ts+2)==97  && rd(s,ts+3)==110 && rd(s,ts+4)==103 && rd(s,ts+5)==108 && rd(s,ts+6)==101)) ? 1 : 0
  ) :
  (tl == 4) ? (
    ((rd(s,ts)==42 && rd(s,ts+1)==110 && rd(s,ts+2)==97 && rd(s,ts+3)==116) ||
     (rd(s,ts)==42 && rd(s,ts+1)==114 && rd(s,ts+2)==97 && rd(s,ts+3)==119)) ? 1 : 0
  ) : 0;

fn match_commit(s:ints, ts:int, tl:int) -> int =
  (tl == 6 && rd(s,ts)==67 && rd(s,ts+1)==79 && rd(s,ts+2)==77 && rd(s,ts+3)==77 && rd(s,ts+4)==73 && rd(s,ts+5)==84) ? 1 : 0;

fn match_policy(s:ints, ts:int, tl:int) -> int =
  (tl == 1 && rd(s,ts)==45) ? 1 :
  (tl == 4 && rd(s,ts)==68 && rd(s,ts+1)==82 && rd(s,ts+2)==79 && rd(s,ts+3)==80) ? 1 :
  (tl == 6 && (
    (rd(s,ts)==65 && rd(s,ts+1)==67 && rd(s,ts+2)==67 && rd(s,ts+3)==69 && rd(s,ts+4)==80 && rd(s,ts+5)==84) ||
    (rd(s,ts)==82 && rd(s,ts+1)==69 && rd(s,ts+2)==84 && rd(s,ts+3)==85 && rd(s,ts+4)==82 && rd(s,ts+5)==78)
  )) ? 1 : 0;

fn match_flag_A(s:ints, ts:int, tl:int) -> int =
  (tl == 2 && rd(s,ts)==45 && rd(s,ts+1)==65) ? 1 : 0;

fn match_flag_j(s:ints, ts:int, tl:int) -> int =
  (tl == 2 && rd(s,ts)==45 && rd(s,ts+1)==106) ? 1 : 0;

fn set_err(s:ints, cond:int) -> ints =
  w_if(s, (cond != 0) ? 1 : 0, 7800, 1);

fn fin_token(s:ints) -> ints =
  let err = rd(s, 7800) in
  let in_tbl = rd(s, 7801) in
  let tbl_cnt = rd(s, 7802) in
  let lkind = rd(s, 7804) in
  let ts = rd(s, 7805) in
  let tl = rd(s, 7806) in
  let tidx = rd(s, 7807) in
  let saw_j = rd(s, 7810) in
  let tfok = rd(s, 7812) in
  let tnok = rd(s, 7813) in
  let cfok = rd(s, 7814) in
  let cnok = rd(s, 7815) in
  let cst = rd(s, 7816) in
  let b0 = rd(s, ts) in
  let is_tbl = (err == 0 && tidx == 0 && b0 == 42) ? 1 : 0 in
  let ok_tbl = (is_tbl == 1 && in_tbl == 0 && match_table_name(s, ts, tl) == 1) ? 1 : 0 in
  let is_cmt = (err == 0 && tidx == 0 && is_tbl == 0 && match_commit(s, ts, tl) == 1) ? 1 : 0 in
  let ok_cmt = (is_cmt == 1 && in_tbl == 1) ? 1 : 0 in
  let is_chn = (err == 0 && tidx == 0 && is_tbl == 0 && is_cmt == 0 && b0 == 58) ? 1 : 0 in
  let ok_chn = (is_chn == 1 && in_tbl == 1 && tl >= 2 && cfok == 1 && cnok == 1) ? 1 : 0 in
  let is_rl = (err == 0 && tidx == 0 && is_tbl == 0 && is_cmt == 0 && is_chn == 0 && match_flag_A(s, ts, tl) == 1) ? 1 : 0 in
  let ok_rl = (is_rl == 1 && in_tbl == 1) ? 1 : 0 in
  let bad_t0 = (err == 0 && tidx == 0 && ok_tbl == 0 && ok_cmt == 0 && ok_chn == 0 && ok_rl == 0) ? 1 : 0 in
  let bad_t1 = (err == 0 && tidx == 1 && (
    (lkind == 2 && match_policy(s, ts, tl) == 0) ||
    (lkind == 3 && (tl < 1 || tfok == 0 || tnok == 0)) ||
    (lkind != 2 && lkind != 3)
  )) ? 1 : 0 in
  let bad_t2 = (err == 0 && tidx == 2 && ((lkind == 2 && cst != 5) || (lkind != 2 && lkind != 3))) ? 1 : 0 in
  let bad_t3 = (err == 0 && tidx >= 3 && lkind != 3) ? 1 : 0 in
  let rl_tgt = (err == 0 && tidx >= 2 && lkind == 3 && saw_j == 1) ? 1 : 0 in
  let ok_tgt = (rl_tgt == 1 && tl >= 1 && tfok == 1 && tnok == 1) ? 1 : 0 in
  let bad_tgt = (rl_tgt == 1 && ok_tgt == 0) ? 1 : 0 in
  let rl_j = (err == 0 && tidx >= 2 && lkind == 3 && saw_j == 0 && match_flag_j(s, ts, tl) == 1) ? 1 : 0 in
  let s1 = w_if(s, ok_tbl, 7804, 1) in
  let s2 = w_if(s1, ok_tbl, 7801, 1) in
  let s3 = w_if(s2, ok_tbl, 7802, tbl_cnt + 1) in
  let s4 = w_if(s3, ok_cmt, 7804, 4) in
  let s5 = w_if(s4, ok_cmt, 7801, 0) in
  let s6 = w_if(s5, ok_chn, 7804, 2) in
  let s7 = w_if(s6, ok_rl, 7804, 3) in
  let s8 = w_if(s7, ok_rl, 7810, 0) in
  let s9 = w_if(s8, ok_rl, 7811, 0) in
  let s10 = w_if(s9, ok_tgt, 7810, 0) in
  let s11 = w_if(s10, ok_tgt, 7811, 1) in
  let s12 = w_if(s11, rl_j, 7810, 1) in
  let any_bad = (bad_t0 == 1 || bad_t1 == 1 || bad_t2 == 1 || bad_t3 == 1 || bad_tgt == 1) ? 1 : 0 in
  let s13 = set_err(s12, any_bad) in
  let s14 = wr(s13, 7807, tidx + 1) in
  let s15 = wr(s14, 7808, 0) in
  wr(s15, 7806, 0);

fn fin_line(s:ints) -> ints =
  let s1 = (rd(s, 7808) == 1) ? fin_token(s) : s in
  let err = rd(s1, 7800) in
  let lkind = rd(s1, 7804) in
  let tidx = rd(s1, 7807) in
  let saw_j = rd(s1, 7810) in
  let has_tgt = rd(s1, 7811) in
  let bad_ln = (err == 0 && (
    (lkind == 1 && tidx != 1) ||
    (lkind == 4 && tidx != 1) ||
    (lkind == 2 && tidx != 3) ||
    (lkind == 3 && (tidx < 4 || saw_j != 0 || has_tgt != 1))
  )) ? 1 : 0 in
  let s2 = set_err(s1, bad_ln) in
  let s3 = wr(s2, 7804, 0) in
  let s4 = wr(s3, 7806, 0) in
  let s5 = wr(s4, 7807, 0) in
  let s6 = wr(s5, 7808, 0) in
  let s7 = wr(s6, 7809, 0) in
  let s8 = wr(s7, 7810, 0) in
  wr(s8, 7811, 0);

fn start_tok(s:ints, pos:int, b:int) -> ints =
  let s1 = wr(s, 7805, pos) in
  let s2 = wr(s1, 7806, 1) in
  let s3 = wr(s2, 7808, 1) in
  let s4 = wr(s3, 7812, is_alpha_u(b)) in
  let s5 = wr(s4, 7813, is_name_ch(b)) in
  let s6 = wr(s5, 7814, 0) in
  let s7 = wr(s6, 7815, 1) in
  wr(s7, 7816, ctr_step(0, b));

fn cont_tok(s:ints, b:int) -> ints =
  let tl = rd(s, 7806) in
  let tn = rd(s, 7813) in
  let cf = rd(s, 7814) in
  let cn = rd(s, 7815) in
  let cs = rd(s, 7816) in
  let n_tn = (tn == 1 && is_name_ch(b) == 1) ? 1 : 0 in
  let n_cf = (tl == 1) ? is_alpha_u(b) : cf in
  let n_cn = (cn == 1 && is_name_ch(b) == 1) ? 1 : 0 in
  let n_cs = ctr_step(cs, b) in
  let s1 = wr(s, 7806, tl + 1) in
  let s2 = wr(s1, 7813, n_tn) in
  let s3 = wr(s2, 7814, n_cf) in
  let s4 = wr(s3, 7815, n_cn) in
  wr(s4, 7816, n_cs);

fn scan_byte(s:ints, pos:int, ctx:int) -> ints =
  let b = rd(s, pos) in
  let err = rd(s, 7800) in
  let in_tok = rd(s, 7808) in
  let in_cmt = rd(s, 7809) in
  let tidx = rd(s, 7807) in
  (err != 0) ? s :
  (is_allowed_byte(b) == 0) ? wr(s, 7800, 1) :
  (b == 10) ? fin_line(s) :
  (b == 13) ? s :
  (in_cmt == 1) ? s :
  (b == 32 || b == 9) ? ((in_tok == 1) ? fin_token(s) : s) :
  (in_tok == 0 && tidx == 0 && b == 35) ? wr(s, 7809, 1) :
  (in_tok == 0) ? start_tok(s, pos, b) :
  cont_tok(s, b);

fn validate_buf(s:ints, len:int) -> ints =
  (len <= 0) ? wr(s, 7898, 0) :
  let s1 = wr(s, 7800, 0) in
  let s2 = wr(s1, 7801, 0) in
  let s3 = wr(s2, 7802, 0) in
  let s4 = wr(s3, 7803, len) in
  let s5 = wr(s4, 7804, 0) in
  let s6 = wr(s5, 7805, 0) in
  let s7 = wr(s6, 7806, 0) in
  let s8 = wr(s7, 7807, 0) in
  let s9 = wr(s8, 7808, 0) in
  let s10 = wr(s9, 7809, 0) in
  let s11 = wr(s10, 7810, 0) in
  let s12 = wr(s11, 7811, 0) in
  let s13 = iterate(scan_byte, len, s12, 0) in
  let s14 = fin_line(s13) in
  let err = rd(s14, 7800) in
  let in_tbl = rd(s14, 7801) in
  let tbl_cnt = rd(s14, 7802) in
  let res = (err == 0 && in_tbl == 0 && tbl_cnt >= 1) ? 1 : 0 in
  wr(s14, 7898, res);

fn pb(s:ints, b:int) -> ints =
  let p = rd(s, 7899) in
  let s1 = wr(s, p, b) in
  wr(s1, 7899, p + 1);

fn w_nl(s:ints) -> ints = pb(s, 10);
fn w_crlf(s:ints) -> ints = let s1 = pb(s, 13) in pb(s1, 10);
fn w_sp(s:ints) -> ints = pb(s, 32);
fn w_filter(s:ints) -> ints = let s1 = pb(s, 42) in let s2 = pb(s1, 102) in let s3 = pb(s2, 105) in let s4 = pb(s3, 108) in let s5 = pb(s4, 116) in let s6 = pb(s5, 101) in pb(s6, 114);
fn w_nat(s:ints) -> ints = let s1 = pb(s, 42) in let s2 = pb(s1, 110) in let s3 = pb(s2, 97) in pb(s3, 116);
fn w_mangle(s:ints) -> ints = let s1 = pb(s, 42) in let s2 = pb(s1, 109) in let s3 = pb(s2, 97) in let s4 = pb(s3, 110) in let s5 = pb(s4, 103) in let s6 = pb(s5, 108) in pb(s6, 101);
fn w_raw(s:ints) -> ints = let s1 = pb(s, 42) in let s2 = pb(s1, 114) in let s3 = pb(s2, 97) in pb(s3, 119);
fn w_commit(s:ints) -> ints = let s1 = pb(s, 67) in let s2 = pb(s1, 79) in let s3 = pb(s2, 77) in let s4 = pb(s3, 77) in let s5 = pb(s4, 73) in pb(s5, 84);
fn w_INPUT(s:ints) -> ints = let s1 = pb(s, 73) in let s2 = pb(s1, 78) in let s3 = pb(s2, 80) in let s4 = pb(s3, 85) in pb(s4, 84);
fn w_OUTPUT(s:ints) -> ints = let s1 = pb(s, 79) in let s2 = pb(s1, 85) in let s3 = pb(s2, 84) in let s4 = pb(s3, 80) in let s5 = pb(s4, 85) in pb(s5, 84);
fn w_FORWARD(s:ints) -> ints = let s1 = pb(s, 70) in let s2 = pb(s1, 79) in let s3 = pb(s2, 82) in let s4 = pb(s3, 87) in let s5 = pb(s4, 65) in let s6 = pb(s5, 82) in pb(s6, 68);
fn w_ACCEPT(s:ints) -> ints = let s1 = pb(s, 65) in let s2 = pb(s1, 67) in let s3 = pb(s2, 67) in let s4 = pb(s3, 69) in let s5 = pb(s4, 80) in pb(s5, 84);
fn w_DROP(s:ints) -> ints = let s1 = pb(s, 68) in let s2 = pb(s1, 82) in let s3 = pb(s2, 79) in pb(s3, 80);
fn w_RETURN(s:ints) -> ints = let s1 = pb(s, 82) in let s2 = pb(s1, 69) in let s3 = pb(s2, 84) in let s4 = pb(s3, 85) in let s5 = pb(s4, 82) in pb(s5, 78);
fn w_ctr0(s:ints) -> ints = let s1 = pb(s, 91) in let s2 = pb(s1, 48) in let s3 = pb(s2, 58) in let s4 = pb(s3, 48) in pb(s4, 93);
fn w_ctr12(s:ints) -> ints = let s1 = pb(s, 91) in let s2 = pb(s1, 49) in let s3 = pb(s2, 50) in let s4 = pb(s3, 58) in let s5 = pb(s4, 51) in let s6 = pb(s5, 52) in let s7 = pb(s6, 53) in pb(s7, 93);
fn w_dash_A(s:ints) -> ints = let s1 = pb(s, 45) in pb(s1, 65);
fn w_dash_j(s:ints) -> ints = let s1 = pb(s, 45) in pb(s1, 106);
fn w_cmt(s:ints) -> ints = let s1 = pb(s, 35) in let s2 = pb(s1, 32) in let s3 = pb(s2, 111) in pb(s3, 107);
fn w_MY_CH(s:ints) -> ints = let s1 = pb(s, 77) in let s2 = pb(s1, 89) in let s3 = pb(s2, 95) in let s4 = pb(s3, 67) in pb(s4, 72);
fn w_chain_line(s:ints) -> ints = let s1 = pb(s, 58) in let s2 = w_INPUT(s1) in let s3 = w_sp(s2) in let s4 = w_ACCEPT(s3) in let s5 = w_sp(s4) in w_ctr0(s5);
fn w_rule_line(s:ints) -> ints = let s1 = w_dash_A(s) in let s2 = w_sp(s1) in let s3 = w_INPUT(s2) in let s4 = w_sp(s3) in let s5 = w_dash_j(s4) in let s6 = w_sp(s5) in w_ACCEPT(s6);
fn w_tbl_min(s:ints) -> ints = let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = w_commit(s2) in w_nl(s3);

fn build_g1(s:ints, id:int) -> ints =
  (id == 0) ? w_tbl_min(s) :
  (id == 1) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = w_chain_line(s2) in let s4 = w_nl(s3) in let s5 = w_commit(s4) in w_nl(s5)) :
  (id == 2) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = w_chain_line(s2) in let s4 = w_nl(s3) in let s5 = w_rule_line(s4) in let s6 = w_nl(s5) in let s7 = w_commit(s6) in w_nl(s7)) :
  (id == 3) ? (let s1 = w_nat(s) in let s2 = w_nl(s1) in let s3 = pb(s2, 58) in let s4 = w_OUTPUT(s3) in let s5 = w_sp(s4) in let s6 = w_DROP(s5) in let s7 = w_sp(s6) in let s8 = w_ctr12(s7) in let s9 = w_nl(s8) in let s10 = w_commit(s9) in w_nl(s10)) :
  (id == 4) ? (let s1 = w_mangle(s) in let s2 = w_nl(s1) in let s3 = pb(s2, 58) in let s4 = w_FORWARD(s3) in let s5 = w_sp(s4) in let s6 = w_RETURN(s5) in let s7 = w_sp(s6) in let s8 = w_ctr0(s7) in let s9 = w_nl(s8) in let s10 = w_commit(s9) in w_nl(s10)) :
  (id == 5) ? (let s1 = w_raw(s) in let s2 = w_nl(s1) in let s3 = pb(s2, 58) in let s4 = w_MY_CH(s3) in let s5 = w_sp(s4) in let s6 = pb(s5, 45) in let s7 = w_sp(s6) in let s8 = w_ctr0(s7) in let s9 = w_nl(s8) in let s10 = w_commit(s9) in w_nl(s10)) :
  (id == 6) ? (let s1 = w_filter(s) in let s2 = w_crlf(s1) in let s3 = w_chain_line(s2) in let s4 = w_crlf(s3) in let s5 = w_commit(s4) in w_crlf(s5)) :
  (id == 7) ? (let s1 = w_cmt(s) in let s2 = w_nl(s1) in let s3 = w_nl(s2) in let s4 = w_filter(s3) in let s5 = w_nl(s4) in let s6 = w_cmt(s5) in let s7 = w_nl(s6) in let s8 = w_commit(s7) in w_nl(s8)) :
  (id == 8) ? (let s1 = w_tbl_min(s) in let s2 = w_nat(s1) in let s3 = w_nl(s2) in let s4 = w_commit(s3) in w_nl(s4)) :
  (id == 9) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in w_commit(s2)) :
  (id == 10) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = w_dash_A(s2) in let s4 = w_sp(s3) in let s5 = w_INPUT(s4) in let s6 = w_sp(s5) in let s7 = pb(s6, 45) in let s8 = pb(s7, 112) in let s9 = w_sp(s8) in let s10 = pb(s9, 116) in let s11 = pb(s10, 99) in let s12 = pb(s11, 112) in let s13 = w_sp(s12) in let s14 = w_dash_j(s13) in let s15 = w_sp(s14) in let s16 = w_ACCEPT(s15) in let s17 = w_nl(s16) in let s18 = w_commit(s17) in w_nl(s18)) :
  (let s1 = pb(s, 9) in let s2 = w_filter(s1) in let s3 = w_nl(s2) in let s4 = pb(s3, 58) in let s5 = pb(s4, 97) in let s6 = pb(s5, 45) in let s7 = pb(s6, 49) in let s8 = w_sp(s7) in let s9 = pb(s8, 45) in let s10 = w_sp(s9) in let s11 = w_ctr0(s10) in let s12 = w_nl(s11) in let s13 = w_commit(s12) in w_nl(s13));

fn build_g2(s:ints, id:int) -> ints =
  (id == 12) ? s :
  (id == 13) ? (let s1 = w_cmt(s) in w_nl(s1)) :
  (id == 14) ? (let s1 = w_filter(s) in w_nl(s1)) :
  (id == 15) ? (let s1 = w_commit(s) in w_nl(s1)) :
  (id == 16) ? (let s1 = w_tbl_min(s) in let s2 = w_commit(s1) in w_nl(s2)) :
  (id == 17) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = w_nat(s2) in let s4 = w_nl(s3) in let s5 = w_commit(s4) in w_nl(s5)) :
  (id == 18) ? (let s1 = pb(s, 42) in let s2 = pb(s1, 102) in let s3 = pb(s2, 111) in let s4 = pb(s3, 111) in let s5 = w_nl(s4) in let s6 = w_commit(s5) in w_nl(s6)) :
  (id == 19) ? (let s1 = pb(s, 42) in let s2 = pb(s1, 115) in let s3 = pb(s2, 101) in let s4 = pb(s3, 99) in let s5 = w_nl(s4) in let s6 = w_commit(s5) in w_nl(s6)) :
  (id == 20) ? (let s1 = pb(s, 42) in let s2 = pb(s1, 70) in let s3 = pb(s2, 73) in let s4 = pb(s3, 76) in let s5 = pb(s4, 84) in let s6 = pb(s5, 69) in let s7 = pb(s6, 82) in let s8 = w_nl(s7) in let s9 = w_commit(s8) in w_nl(s9)) :
  (id == 21) ? (let s1 = w_filter(s) in let s2 = w_sp(s1) in let s3 = pb(s2, 120) in let s4 = w_nl(s3) in let s5 = w_commit(s4) in w_nl(s5)) :
  (id == 22) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = w_commit(s2) in let s4 = w_sp(s3) in let s5 = pb(s4, 120) in w_nl(s5)) :
  (id == 23) ? (let s1 = w_chain_line(s) in let s2 = w_nl(s1) in w_tbl_min(s2)) :
  (id == 24) ? (let s1 = w_rule_line(s) in let s2 = w_nl(s1) in w_tbl_min(s2)) :
  (id == 25) ? (let s1 = w_filter(s) in let s2 = pb(s1, 0) in let s3 = w_nl(s2) in let s4 = w_commit(s3) in w_nl(s4)) :
  (id == 26) ? (let s1 = w_filter(s) in let s2 = pb(s1, 7) in let s3 = w_nl(s2) in let s4 = w_commit(s3) in w_nl(s4)) :
  (let s1 = w_filter(s) in let s2 = pb(s1, 128) in let s3 = w_nl(s2) in let s4 = w_commit(s3) in w_nl(s4));

fn build_g3(s:ints, id:int) -> ints =
  (id == 28) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = pb(s2, 58) in let s4 = w_sp(s3) in let s5 = w_ACCEPT(s4) in let s6 = w_sp(s5) in let s7 = w_ctr0(s6) in let s8 = w_nl(s7) in let s9 = w_commit(s8) in w_nl(s9)) :
  (id == 29) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = pb(s2, 58) in let s4 = pb(s3, 49) in let s5 = pb(s4, 65) in let s6 = w_sp(s5) in let s7 = w_ACCEPT(s6) in let s8 = w_sp(s7) in let s9 = w_ctr0(s8) in let s10 = w_nl(s9) in let s11 = w_commit(s10) in w_nl(s11)) :
  (id == 30) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = pb(s2, 58) in let s4 = w_INPUT(s3) in let s5 = w_sp(s4) in let s6 = pb(s5, 82) in let s7 = pb(s6, 69) in let s8 = pb(s7, 74) in let s9 = pb(s8, 69) in let s10 = pb(s9, 67) in let s11 = pb(s10, 84) in let s12 = w_sp(s11) in let s13 = w_ctr0(s12) in let s14 = w_nl(s13) in let s15 = w_commit(s14) in w_nl(s15)) :
  (id == 31) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = pb(s2, 58) in let s4 = w_INPUT(s3) in let s5 = w_sp(s4) in let s6 = w_ACCEPT(s5) in let s7 = w_nl(s6) in let s8 = w_commit(s7) in w_nl(s8)) :
  (id == 32) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = pb(s2, 58) in let s4 = w_INPUT(s3) in let s5 = w_sp(s4) in let s6 = w_ACCEPT(s5) in let s7 = w_sp(s6) in let s8 = pb(s7, 48) in let s9 = pb(s8, 58) in let s10 = pb(s9, 48) in let s11 = w_nl(s10) in let s12 = w_commit(s11) in w_nl(s12)) :
  (id == 33) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = pb(s2, 58) in let s4 = w_INPUT(s3) in let s5 = w_sp(s4) in let s6 = w_ACCEPT(s5) in let s7 = w_sp(s6) in let s8 = pb(s7, 91) in let s9 = pb(s8, 45) in let s10 = pb(s9, 49) in let s11 = pb(s10, 58) in let s12 = pb(s11, 48) in let s13 = pb(s12, 93) in let s14 = w_nl(s13) in let s15 = w_commit(s14) in w_nl(s15)) :
  (id == 34) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = pb(s2, 58) in let s4 = w_INPUT(s3) in let s5 = w_sp(s4) in let s6 = w_ACCEPT(s5) in let s7 = w_sp(s6) in let s8 = pb(s7, 91) in let s9 = pb(s8, 48) in let s10 = pb(s9, 48) in let s11 = pb(s10, 93) in let s12 = w_nl(s11) in let s13 = w_commit(s12) in w_nl(s13)) :
  (id == 35) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = pb(s2, 58) in let s4 = w_INPUT(s3) in let s5 = w_sp(s4) in let s6 = w_ACCEPT(s5) in let s7 = w_sp(s6) in let s8 = pb(s7, 91) in let s9 = pb(s8, 97) in let s10 = pb(s9, 58) in let s11 = pb(s10, 48) in let s12 = pb(s11, 93) in let s13 = w_nl(s12) in let s14 = w_commit(s13) in w_nl(s14)) :
  (id == 36) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = pb(s2, 58) in let s4 = w_INPUT(s3) in let s5 = w_sp(s4) in let s6 = w_ACCEPT(s5) in let s7 = w_sp(s6) in let s8 = w_ctr0(s7) in let s9 = pb(s8, 120) in let s10 = w_nl(s9) in let s11 = w_commit(s10) in w_nl(s11)) :
  (id == 37) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = w_chain_line(s2) in let s4 = w_sp(s3) in let s5 = pb(s4, 120) in let s6 = w_nl(s5) in let s7 = w_commit(s6) in w_nl(s7)) :
  (id == 38) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = w_dash_A(s2) in let s4 = w_sp(s3) in let s5 = w_INPUT(s4) in let s6 = w_nl(s5) in let s7 = w_commit(s6) in w_nl(s7)) :
  (id == 39) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = w_dash_A(s2) in let s4 = w_sp(s3) in let s5 = w_INPUT(s4) in let s6 = w_sp(s5) in let s7 = w_dash_j(s6) in let s8 = w_nl(s7) in let s9 = w_commit(s8) in w_nl(s9)) :
  (id == 40) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = w_dash_A(s2) in let s4 = w_sp(s3) in let s5 = pb(s4, 49) in let s6 = w_sp(s5) in let s7 = w_dash_j(s6) in let s8 = w_sp(s7) in let s9 = w_ACCEPT(s8) in let s10 = w_nl(s9) in let s11 = w_commit(s10) in w_nl(s11)) :
  (id == 41) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = w_dash_A(s2) in let s4 = w_sp(s3) in let s5 = w_INPUT(s4) in let s6 = w_sp(s5) in let s7 = w_dash_j(s6) in let s8 = w_sp(s7) in let s9 = pb(s8, 45) in let s10 = w_nl(s9) in let s11 = w_commit(s10) in w_nl(s11)) :
  (id == 42) ? (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = pb(s2, 45) in let s4 = pb(s3, 73) in let s5 = w_sp(s4) in let s6 = w_INPUT(s5) in let s7 = w_sp(s6) in let s8 = w_dash_j(s7) in let s9 = w_sp(s8) in let s10 = w_ACCEPT(s9) in let s11 = w_nl(s10) in let s12 = w_commit(s11) in w_nl(s12)) :
  (let s1 = w_filter(s) in let s2 = w_nl(s1) in let s3 = pb(s2, 102) in let s4 = pb(s3, 111) in let s5 = pb(s4, 111) in let s6 = w_nl(s5) in let s7 = w_commit(s6) in w_nl(s7));

fn build_vec(s:ints, id:int) -> ints =
  let s0 = wr(s, 7899, 0) in
  (id < 12) ? build_g1(s0, id) :
  (id < 28) ? build_g2(s0, id) :
  build_g3(s0, id);

fn run_test(s:ints, id:int, ctx:int) -> ints =
  let expected = (id < 12) ? 1 : 0 in
  let s1 = build_vec(s, id) in
  let len = rd(s1, 7899) in
  let s2 = validate_buf(s1, len) in
  let got = rd(s2, 7898) in
  let ok = (got == expected) ? 1 : 0 in
  let s3 = wr(s2, 7944 + id, ok) in
  let passed = rd(s3, 7937) in
  let ffail = rd(s3, 7939) in
  let s4 = w_if(s3, ok, 7937, passed + 1) in
  let s5 = w_if(s4, (ok == 0 && ffail == 0) ? 1 : 0, 7939, id + 1) in
  let s6 = w_if(s5, (id < 12 && ok == 0) ? 1 : 0, 7940, 0) in
  let s7 = w_if(s6, (id >= 12 && id < 28 && ok == 0) ? 1 : 0, 7941, 0) in
  w_if(s7, (id >= 28 && ok == 0) ? 1 : 0, 7942, 0);

fn main(s:ints) -> ints =
  let s1 = wr(s, 7936, 0) in
  let s2 = wr(s1, 7937, 0) in
  let s3 = wr(s2, 7938, 44) in
  let s4 = wr(s3, 7939, 0) in
  let s5 = wr(s4, 7940, 1) in
  let s6 = wr(s5, 7941, 1) in
  let s7 = wr(s6, 7942, 1) in
  let s8 = wr(s7, 7943, 1229997140) in
  let s9 = iterate(run_test, 44, s8, 0) in
  let passed = rd(s9, 7937) in
  w_if(s9, (passed == 44) ? 1 : 0, 7936, 1);
