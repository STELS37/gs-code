// Nginx nginx.conf block & directive framing validator
// Pure-GS zero-libc ELF64 gate (geo=8192, --region-result)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn w_if(s:ints, cond:int, i:int, v:int) -> ints =
  let old = rd(s, i) in
  ints_set(s, i, (cond != 0) ? v : old);

fn set_err(s:ints, code:int) -> ints =
  let cur = rd(s, 7801) in
  w_if(s, (cur == 0 && code != 0) ? 1 : 0, 7801, code);

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn is_ctrl(c:int) -> int =
  ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn is_digit(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

fn __clr_b(s:ints, i:int, ctx:int) -> ints = wr(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(__clr_b, 256, s, 0);

fn __clr_st(s:ints, i:int, ctx:int) -> ints = wr(s, 7800 + i, 0);
fn __clr_stk(s:ints, i:int, ctx:int) -> ints = wr(s, 7700 + i, 0);
fn clear_state(s:ints) -> ints =
  let s1 = iterate(__clr_st, 30, s, 0) in
  iterate(__clr_stk, 20, s1, 0);

// Keyword matchers
fn is_kw_events(s:ints, p:int, len:int) -> int =
  (len == 6 &&
   rd(s,p)==101 && rd(s,p+1)==118 && rd(s,p+2)==101 &&
   rd(s,p+3)==110 && rd(s,p+4)==116 && rd(s,p+5)==115) ? 1 : 0;

fn is_kw_http(s:ints, p:int, len:int) -> int =
  (len == 4 &&
   rd(s,p)==104 && rd(s,p+1)==116 && rd(s,p+2)==116 && rd(s,p+3)==112) ? 1 : 0;

fn is_kw_server(s:ints, p:int, len:int) -> int =
  (len == 6 &&
   rd(s,p)==115 && rd(s,p+1)==101 && rd(s,p+2)==114 &&
   rd(s,p+3)==118 && rd(s,p+4)==101 && rd(s,p+5)==114) ? 1 : 0;

fn is_kw_location(s:ints, p:int, len:int) -> int =
  (len == 8 &&
   rd(s,p)==108 && rd(s,p+1)==111 && rd(s,p+2)==99 && rd(s,p+3)==97 &&
   rd(s,p+4)==116 && rd(s,p+5)==105 && rd(s,p+6)==111 && rd(s,p+7)==110) ? 1 : 0;

fn is_kw_upstream(s:ints, p:int, len:int) -> int =
  (len == 8 &&
   rd(s,p)==117 && rd(s,p+1)==112 && rd(s,p+2)==115 && rd(s,p+3)==116 &&
   rd(s,p+4)==114 && rd(s,p+5)==101 && rd(s,p+6)==97 && rd(s,p+7)==109) ? 1 : 0;

fn is_kw_listen(s:ints, p:int, len:int) -> int =
  (len == 6 &&
   rd(s,p)==108 && rd(s,p+1)==105 && rd(s,p+2)==115 &&
   rd(s,p+3)==116 && rd(s,p+4)==101 && rd(s,p+5)==110) ? 1 : 0;

fn classify_kw(s:ints, p:int, len:int) -> int =
  (is_kw_events(s, p, len) != 0) ? 1 :
  (is_kw_http(s, p, len) != 0) ? 2 :
  (is_kw_server(s, p, len) != 0) ? 3 :
  (is_kw_location(s, p, len) != 0) ? 4 :
  (is_kw_upstream(s, p, len) != 0) ? 5 :
  (is_kw_listen(s, p, len) != 0) ? 6 : 0;

// TOP=0, EVENTS=1, HTTP=2, SERVER=3, LOCATION=4, UPSTREAM=5, OTHER=6
fn block_allowed(kw:int, pctx:int) -> int =
  (kw == 1) ? ((pctx == 0) ? 1 : 0) :
  (kw == 2) ? ((pctx == 0) ? 1 : 0) :
  (kw == 3) ? ((pctx == 2) ? 1 : 0) :
  (kw == 5) ? ((pctx == 2) ? 1 : 0) :
  (kw == 4) ? ((pctx == 3 || pctx == 4) ? 1 : 0) : 1;

// Commit current token when delimiter/whitespace ends it
fn commit_tok(s:ints) -> ints =
  let in_t = rd(s, 7805) in
  let p = rd(s, 7806) in
  let len = rd(s, 7807) in
  let cnt = rd(s, 7808) in
  let skw = rd(s, 7809) in
  let kw_id = (in_t != 0 && cnt == 0) ? classify_kw(s, p, len) : skw in
  let is_l_arg = (in_t != 0 && cnt == 1 && skw == 6) ? 1 : 0 in
  let pv = rd(s, 7813) in
  let pb = rd(s, 7814) in
  let pd = rd(s, 7815) in
  let l_bad = (is_l_arg != 0 && (pb != 0 || pd == 0 || pv < 1 || pv > 65535)) ? 1 : 0 in
  let l_good = (is_l_arg != 0 && l_bad == 0) ? 1 : 0 in
  let s1 = w_if(s, l_bad, 7801, 30) in
  let s2 = w_if(s1, l_good, 7812, 1) in
  let s3 = w_if(s2, (in_t != 0 && cnt == 0) ? 1 : 0, 7809, kw_id) in
  let s4 = w_if(s3, in_t, 7808, cnt + 1) in
  let s5 = wr(s4, 7805, 0) in
  let s6 = wr(s5, 7807, 0) in
  let s7 = wr(s6, 7813, 0) in
  let s8 = wr(s7, 7814, 0) in
  wr(s8, 7815, 0);

// Handle '{' (block open)
fn on_lbrace(s:ints) -> ints =
  let s1 = commit_tok(s) in
  let cnt = rd(s1, 7808) in
  let kw = rd(s1, 7809) in
  let depth = rd(s1, 7802) in
  let pctx = rd(s1, 7700 + depth) in
  let bad_hdr = (cnt == 0) ? 1 : 0 in
  let bad_depth = (depth >= 16) ? 1 : 0 in
  let bad_nest = (block_allowed(kw, pctx) == 0) ? 1 : 0 in
  let bad_listen = (kw == 6) ? 1 : 0 in
  let err_c = (bad_hdr != 0) ? 11 :
              (bad_depth != 0) ? 12 :
              (bad_nest != 0) ? 20 :
              (bad_listen != 0) ? 21 : 0 in
  let s2 = set_err(s1, err_c) in
  let ok = (err_c == 0) ? 1 : 0 in
  let nd = depth + 1 in
  let nctx = (kw >= 1 && kw <= 5) ? kw : 6 in
  let s3 = w_if(s2, ok, 7802, nd) in
  let s4 = w_if(s3, ok, 7700 + nd, nctx) in
  let s5 = wr(s4, 7808, 0) in
  let s6 = wr(s5, 7809, 0) in
  wr(s6, 7812, 0);

// Handle '}' (block close)
fn on_rbrace(s:ints) -> ints =
  let s1 = commit_tok(s) in
  let cnt = rd(s1, 7808) in
  let depth = rd(s1, 7802) in
  let err_c = (cnt != 0) ? 13 : (depth <= 0) ? 14 : 0 in
  let s2 = set_err(s1, err_c) in
  let s3 = w_if(s2, (err_c == 0) ? 1 : 0, 7802, depth - 1) in
  let s4 = wr(s3, 7808, 0) in
  let s5 = wr(s4, 7809, 0) in
  wr(s5, 7812, 0);

// Handle ';' (simple directive terminator)
fn on_semi(s:ints) -> ints =
  let s1 = commit_tok(s) in
  let cnt = rd(s1, 7808) in
  let kw = rd(s1, 7809) in
  let lok = rd(s1, 7812) in
  let bad_empty = (cnt == 0) ? 1 : 0 in
  let bad_listen = (kw == 6 && (cnt < 2 || lok == 0)) ? 1 : 0 in
  let err_c = (bad_empty != 0) ? 15 : (bad_listen != 0) ? 31 : 0 in
  let s2 = set_err(s1, err_c) in
  let s3 = wr(s2, 7808, 0) in
  let s4 = wr(s3, 7809, 0) in
  wr(s4, 7812, 0);

// Append normal char to current token (bind rd BEFORE wr to avoid aliasing quirk)
fn on_tok_char(s:ints, i:int, c:int) -> ints =
  let in_t = rd(s, 7805) in
  let cur_len = rd(s, 7807) in
  let cnt = rd(s, 7808) in
  let skw = rd(s, 7809) in
  let pv = rd(s, 7813) in
  let pd = rd(s, 7815) in
  let is_l_arg = (cnt == 1 && skw == 6) ? 1 : 0 in
  let d = is_digit(c) in
  let npv = (pv < 100000) ? (pv * 10 + (c - 48)) : pv in
  let s0 = w_if(s, (in_t == 0) ? 1 : 0, 7806, i) in
  let s1 = wr(s0, 7805, 1) in
  let s2 = wr(s1, 7807, cur_len + 1) in
  let s3 = wr(s2, 7810, 1) in
  let s4 = w_if(s3, (is_l_arg != 0 && d != 0) ? 1 : 0, 7813, npv) in
  let s5 = w_if(s4, (is_l_arg != 0 && d != 0) ? 1 : 0, 7815, pd + 1) in
  w_if(s5, (is_l_arg != 0 && d == 0) ? 1 : 0, 7814, 1);

fn on_quote_open(s:ints, i:int, c:int) -> ints =
  let in_t = rd(s, 7805) in
  let cur_len = rd(s, 7807) in
  let s0 = w_if(s, (in_t == 0) ? 1 : 0, 7806, i) in
  let s1 = wr(s0, 7804, c) in
  let s2 = wr(s1, 7805, 1) in
  let s3 = wr(s2, 7807, cur_len + 1) in
  wr(s3, 7810, 1);

fn on_comment_open(s:ints) -> ints =
  let s1 = commit_tok(s) in
  wr(s1, 7803, 1);

fn __scan_cb(s:ints, i:int, ctx:int) -> ints =
  let err = rd(s, 7801) in
  let c = rd(s, i) in
  let in_cmt = rd(s, 7803) in
  let qch = rd(s, 7804) in
  (err != 0) ? s :
  (is_ctrl(c) != 0) ? set_err(s, 1) :
  (in_cmt != 0) ? w_if(s, (c == 10) ? 1 : 0, 7803, 0) :
  (qch != 0) ? ((c == qch) ? wr(s, 7804, 0) : wr(s, 7810, 1)) :
  (c == 34 || c == 39) ? on_quote_open(s, i, c) :
  (c == 35) ? on_comment_open(s) :
  (is_ws(c) != 0) ? commit_tok(s) :
  (c == 123) ? on_lbrace(s) :
  (c == 125) ? on_rbrace(s) :
  (c == 59) ? on_semi(s) :
  on_tok_char(s, i, c);

fn parse_nginx(s:ints, n:int) -> ints =
  let s0 = clear_state(s) in
  let s1 = (n <= 0) ? set_err(s0, 9) : iterate(__scan_cb, n, s0, 0) in
  let e1 = rd(s1, 7801) in
  let q1 = rd(s1, 7804) in
  let s2 = (e1 == 0 && q1 != 0) ? set_err(s1, 2) : s1 in
  let e2 = rd(s2, 7801) in
  let it2 = rd(s2, 7805) in
  let cnt2 = rd(s2, 7808) in
  let s3 = (e2 == 0 && (it2 != 0 || cnt2 != 0)) ? set_err(s2, 16) : s2 in
  let e3 = rd(s3, 7801) in
  let d3 = rd(s3, 7802) in
  let s4 = (e3 == 0 && d3 != 0) ? set_err(s3, 17) : s3 in
  let e4 = rd(s4, 7801) in
  let nw4 = rd(s4, 7810) in
  let s5 = (e4 == 0 && nw4 == 0) ? set_err(s4, 9) : s4 in
  let ef = rd(s5, 7801) in
  wr(s5, 7829, ef);

// Byte writers for self-tests
fn wb(s:ints, p:int, c:int) -> ints = wr(s, p, c);

fn put_ev(s:ints, p:int) -> ints =
  let s=wb(s,p,101) in let s=wb(s,p+1,118) in let s=wb(s,p+2,101) in let s=wb(s,p+3,110) in
  let s=wb(s,p+4,116) in let s=wb(s,p+5,115) in let s=wb(s,p+6,123) in wb(s,p+7,125);

fn put_http_o(s:ints, p:int) -> ints =
  let s=wb(s,p,104) in let s=wb(s,p+1,116) in let s=wb(s,p+2,116) in let s=wb(s,p+3,112) in wb(s,p+4,123);

fn put_srv_o(s:ints, p:int) -> ints =
  let s=wb(s,p,115) in let s=wb(s,p+1,101) in let s=wb(s,p+2,114) in let s=wb(s,p+3,118) in
  let s=wb(s,p+4,101) in let s=wb(s,p+5,114) in wb(s,p+6,123);

fn put_loc_o(s:ints, p:int) -> ints =
  let s=wb(s,p,108) in let s=wb(s,p+1,111) in let s=wb(s,p+2,99) in let s=wb(s,p+3,97) in
  let s=wb(s,p+4,116) in let s=wb(s,p+5,105) in let s=wb(s,p+6,111) in let s=wb(s,p+7,110) in
  let s=wb(s,p+8,32) in let s=wb(s,p+9,47) in wb(s,p+10,123);

fn put_up_o(s:ints, p:int) -> ints =
  let s=wb(s,p,117) in let s=wb(s,p+1,112) in let s=wb(s,p+2,115) in let s=wb(s,p+3,116) in
  let s=wb(s,p+4,114) in let s=wb(s,p+5,101) in let s=wb(s,p+6,97) in let s=wb(s,p+7,109) in
  let s=wb(s,p+8,32) in let s=wb(s,p+9,97) in let s=wb(s,p+10,123) in wb(s,p+11,125);

fn put_lis(s:ints, p:int) -> ints =
  let s=wb(s,p,108) in let s=wb(s,p+1,105) in let s=wb(s,p+2,115) in let s=wb(s,p+3,116) in
  let s=wb(s,p+4,101) in let s=wb(s,p+5,110) in wb(s,p+6,32);

fn put_lis80(s:ints, p:int) -> ints =
  let s=put_lis(s,p) in let s=wb(s,p+7,56) in let s=wb(s,p+8,48) in wb(s,p+9,59);

fn put_ab(s:ints, p:int) -> ints =
  let s=wb(s,p,97) in let s=wb(s,p+1,32) in let s=wb(s,p+2,98) in wb(s,p+3,59);

fn __rep_lb(s:ints, i:int, ctx:int) -> ints =
  let s1=wb(s, ctx+i*2, 107) in wb(s1, ctx+i*2+1, 123);
fn __rep_rb(s:ints, i:int, ctx:int) -> ints = wb(s, ctx+i, 125);

fn rec_res(s:ints, slot:int, n:int, exp_ok:int) -> ints =
  let s1 = parse_nginx(s, n) in
  let e = rd(s1, 7829) in
  let pass = ((exp_ok != 0 && e == 0) || (exp_ok == 0 && e != 0)) ? 1 : 0 in
  wr(s1, slot, pass);

// Group 1: 12 valid configs (7840..7851)
fn run_g1(s:ints) -> ints =
  let s=clear_buf(s) in let s=put_ev(s,0) in
  let s=rec_res(s,7840,8,1) in
  let s=clear_buf(s) in let s=put_http_o(s,0) in let s=put_srv_o(s,5) in
  let s=put_lis80(s,12) in let s=wb(s,22,125) in let s=wb(s,23,125) in
  let s=rec_res(s,7841,24,1) in
  let s=clear_buf(s) in let s=put_http_o(s,0) in let s=put_srv_o(s,5) in
  let s=put_loc_o(s,12) in let s=wb(s,23,125) in let s=wb(s,24,125) in let s=wb(s,25,125) in
  let s=rec_res(s,7842,26,1) in
  let s=clear_buf(s) in let s=put_http_o(s,0) in let s=put_srv_o(s,5) in
  let s=put_loc_o(s,12) in let s=put_loc_o(s,23) in
  let s=iterate(__rep_rb,4,s,34) in
  let s=rec_res(s,7843,38,1) in
  let s=clear_buf(s) in let s=put_http_o(s,0) in let s=put_up_o(s,5) in let s=wb(s,17,125) in
  let s=rec_res(s,7844,18,1) in
  let s=clear_buf(s) in let s=put_lis(s,0) in let s=wb(s,7,49) in let s=wb(s,8,59) in
  let s=rec_res(s,7845,9,1) in
  let s=clear_buf(s) in let s=put_lis(s,0) in
  let s=wb(s,7,54) in let s=wb(s,8,53) in let s=wb(s,9,53) in let s=wb(s,10,51) in let s=wb(s,11,53) in let s=wb(s,12,59) in
  let s=rec_res(s,7846,13,1) in
  let s=clear_buf(s) in let s=wb(s,0,35) in let s=wb(s,1,32) in let s=wb(s,2,99) in let s=wb(s,3,10) in
  let s=put_ab(s,4) in let s=wb(s,8,10) in
  let s=rec_res(s,7847,9,1) in
  let s=clear_buf(s) in let s=wb(s,0,97) in let s=wb(s,1,32) in let s=wb(s,2,34) in
  let s=wb(s,3,98) in let s=wb(s,4,125) in let s=wb(s,5,34) in let s=wb(s,6,59) in
  let s=rec_res(s,7848,7,1) in
  let s=clear_buf(s) in let s=wb(s,0,97) in let s=wb(s,1,32) in let s=wb(s,2,39) in
  let s=wb(s,3,98) in let s=wb(s,4,59) in let s=wb(s,5,39) in let s=wb(s,6,59) in
  let s=rec_res(s,7849,7,1) in
  let s=clear_buf(s) in let s=put_ab(s,0) in let s=wb(s,4,13) in let s=wb(s,5,10) in
  let s=rec_res(s,7850,6,1) in
  let s=clear_buf(s) in let s=iterate(__rep_lb,16,s,0) in let s=iterate(__rep_rb,16,s,32) in
  rec_res(s,7851,48,1);

// Group 2: 16 structural/syntax/lexical rejections (7852..7867)
fn run_g2(s:ints) -> ints =
  let s=clear_buf(s) in
  let s=rec_res(s,7852,0,0) in
  let s=clear_buf(s) in let s=wb(s,0,32) in let s=wb(s,1,32) in let s=wb(s,2,10) in
  let s=rec_res(s,7853,3,0) in
  let s=clear_buf(s) in let s=wb(s,0,35) in let s=wb(s,1,32) in let s=wb(s,2,104) in let s=wb(s,3,105) in let s=wb(s,4,10) in
  let s=rec_res(s,7854,5,0) in
  let s=clear_buf(s) in let s=put_http_o(s,0) in
  let s=rec_res(s,7855,5,0) in
  let s=clear_buf(s) in let s=put_ev(s,0) in let s=wb(s,8,125) in
  let s=rec_res(s,7856,9,0) in
  let s=clear_buf(s) in let s=wb(s,0,125) in
  let s=rec_res(s,7857,1,0) in
  let s=clear_buf(s) in let s=wb(s,0,123) in
  let s=rec_res(s,7858,1,0) in
  let s=clear_buf(s) in let s=wb(s,0,59) in
  let s=rec_res(s,7859,1,0) in
  let s=clear_buf(s) in let s=put_ab(s,0) in
  let s=rec_res(s,7860,3,0) in
  let s=clear_buf(s) in let s=put_http_o(s,0) in let s=put_ab(s,5) in let s=wb(s,8,125) in
  let s=rec_res(s,7861,9,0) in
  let s=clear_buf(s) in let s=wb(s,0,97) in let s=wb(s,1,32) in let s=wb(s,2,34) in let s=wb(s,3,98) in let s=wb(s,4,59) in
  let s=rec_res(s,7862,5,0) in
  let s=clear_buf(s) in let s=wb(s,0,97) in let s=wb(s,1,32) in let s=wb(s,2,39) in let s=wb(s,3,98) in let s=wb(s,4,59) in
  let s=rec_res(s,7863,5,0) in
  let s=clear_buf(s) in let s=iterate(__rep_lb,17,s,0) in let s=iterate(__rep_rb,17,s,34) in
  let s=rec_res(s,7864,51,0) in
  let s=clear_buf(s) in let s=put_ab(s,0) in let s=wb(s,1,1) in
  let s=rec_res(s,7865,4,0) in
  let s=clear_buf(s) in let s=put_ab(s,0) in let s=wb(s,1,127) in
  let s=rec_res(s,7866,4,0) in
  let s=clear_buf(s) in let s=put_lis(s,0) in let s=wb(s,6,123) in let s=wb(s,7,125) in
  rec_res(s,7867,8,0);

// Group 3: 16 context nesting & listen port rejections (7868..7883)
fn run_g3(s:ints) -> ints =
  let s=clear_buf(s) in let s=put_loc_o(s,0) in let s=wb(s,11,125) in
  let s=rec_res(s,7868,12,0) in
  let s=clear_buf(s) in let s=put_srv_o(s,0) in let s=wb(s,7,125) in
  let s=rec_res(s,7869,8,0) in
  let s=clear_buf(s) in let s=put_up_o(s,0) in
  let s=rec_res(s,7870,12,0) in
  let s=clear_buf(s) in let s=put_http_o(s,0) in let s=put_http_o(s,5) in let s=wb(s,10,125) in let s=wb(s,11,125) in
  let s=rec_res(s,7871,12,0) in
  let s=clear_buf(s) in let s=put_http_o(s,0) in let s=put_ev(s,5) in let s=wb(s,13,125) in
  let s=rec_res(s,7872,14,0) in
  let s=clear_buf(s) in let s=put_http_o(s,0) in let s=put_srv_o(s,5) in let s=put_http_o(s,12) in let s=iterate(__rep_rb,3,s,17) in
  let s=rec_res(s,7873,20,0) in
  let s=clear_buf(s) in let s=put_http_o(s,0) in let s=put_loc_o(s,5) in let s=wb(s,16,125) in let s=wb(s,17,125) in
  let s=rec_res(s,7874,18,0) in
  let s=clear_buf(s) in let s=put_ev(s,0) in let s=put_srv_o(s,7) in let s=wb(s,14,125) in let s=wb(s,15,125) in
  let s=rec_res(s,7875,16,0) in
  let s=clear_buf(s) in let s=put_http_o(s,0) in let s=put_up_o(s,5) in let s=put_loc_o(s,16) in let s=iterate(__rep_rb,3,s,27) in
  let s=rec_res(s,7876,30,0) in
  let s=clear_buf(s) in let s=put_lis(s,0) in let s=wb(s,7,48) in let s=wb(s,8,59) in
  let s=rec_res(s,7877,9,0) in
  let s=clear_buf(s) in let s=put_lis(s,0) in
  let s=wb(s,7,54) in let s=wb(s,8,53) in let s=wb(s,9,53) in let s=wb(s,10,51) in let s=wb(s,11,54) in let s=wb(s,12,59) in
  let s=rec_res(s,7878,13,0) in
  let s=clear_buf(s) in let s=put_lis(s,0) in
  let s=wb(s,7,57) in let s=wb(s,8,57) in let s=wb(s,9,57) in let s=wb(s,10,57) in let s=wb(s,11,57) in let s=wb(s,12,59) in
  let s=rec_res(s,7879,13,0) in
  let s=clear_buf(s) in let s=put_lis(s,0) in let s=wb(s,7,45) in let s=wb(s,8,49) in let s=wb(s,9,59) in
  let s=rec_res(s,7880,10,0) in
  let s=clear_buf(s) in let s=put_lis(s,0) in let s=wb(s,7,97) in let s=wb(s,8,98) in let s=wb(s,9,99) in let s=wb(s,10,59) in
  let s=rec_res(s,7881,11,0) in
  let s=clear_buf(s) in let s=put_lis(s,0) in let s=wb(s,6,59) in
  let s=rec_res(s,7882,7,0) in
  let s=clear_buf(s) in let s=put_lis(s,0) in let s=wb(s,7,56) in let s=wb(s,8,48) in let s=wb(s,9,97) in let s=wb(s,10,59) in
  rec_res(s,7883,11,0);

fn __sum_cb(s:ints, i:int, ctx:int) -> ints =
  let base = ctx / 10000 in
  let out_slot = ctx % 10000 in
  let cur = rd(s, out_slot) in
  let v = rd(s, base + i) in
  wr(s, out_slot, cur + v);

fn sum_range(s:ints, base:int, count:int, out_slot:int) -> ints =
  let s0 = wr(s, out_slot, 0) in
  iterate(__sum_cb, count, s0, base * 10000 + out_slot);

fn __ff_cb(s:ints, i:int, ctx:int) -> ints =
  let cur = rd(s, 7939) in
  let ok = rd(s, 7840 + i) in
  w_if(s, (cur == 0 && ok == 0) ? 1 : 0, 7939, i + 1);

fn main(s:ints) -> ints =
  let s = run_g1(s) in
  let s = run_g2(s) in
  let s = run_g3(s) in
  let s = sum_range(s, 7840, 12, 7930) in
  let s = sum_range(s, 7852, 16, 7931) in
  let s = sum_range(s, 7868, 16, 7932) in
  let p1 = rd(s, 7930) in
  let p2 = rd(s, 7931) in
  let p3 = rd(s, 7932) in
  let passed = p1 + p2 + p3 in
  let total = 44 in
  let g1 = (p1 == 12) ? 1 : 0 in
  let g2 = (p2 == 16) ? 1 : 0 in
  let g3 = (p3 == 16) ? 1 : 0 in
  let overall = (passed == total) ? 1 : 0 in
  let s = wr(s, 7939, 0) in
  let s = iterate(__ff_cb, 44, s, 0) in
  let s = wr(s, 7936, overall) in
  let s = wr(s, 7937, passed) in
  let s = wr(s, 7938, total) in
  let s = wr(s, 7940, g1) in
  let s = wr(s, 7941, g2) in
  let s = wr(s, 7942, g3) in
  wr(s, 7943, 1313294680);
