// Apache HTTP Server httpd.conf section framing & directive validator
// Pure-GS zero-libc ELF64 gate (geo=8192, --region-result)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn w_if(s:ints, cond:int, i:int, v:int) -> ints =
  let old = rd(s, i) in
  ints_set(s, i, (cond != 0) ? v : old);

fn set_err(s:ints, code:int) -> ints =
  let cur = rd(s, 7801) in
  w_if(s, (cur == 0 && code != 0) ? 1 : 0, 7801, code);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn __clr_b(s:ints, i:int, ctx:int) -> ints = wr(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(__clr_b, 256, s, 0);

fn __clr_st(s:ints, i:int, ctx:int) -> ints = wr(s, 7800 + i, 0);
fn __clr_stk(s:ints, i:int, ctx:int) -> ints = wr(s, 7700 + i, 0);
fn clear_state(s:ints) -> ints =
  let s1 = iterate(__clr_st, 30, s, 0) in
  iterate(__clr_stk, 20, s1, 0);

// Tag name matchers (1=VirtualHost, 2=Directory, 3=Location, 4=IfModule)
fn is_tag_vhost(s:ints, p:int, len:int) -> int =
  (len == 11 &&
   rd(s,p)==86 && rd(s,p+1)==105 && rd(s,p+2)==114 && rd(s,p+3)==116 &&
   rd(s,p+4)==117 && rd(s,p+5)==97 && rd(s,p+6)==108 && rd(s,p+7)==72 &&
   rd(s,p+8)==111 && rd(s,p+9)==115 && rd(s,p+10)==116) ? 1 : 0;

fn is_tag_dir(s:ints, p:int, len:int) -> int =
  (len == 9 &&
   rd(s,p)==68 && rd(s,p+1)==105 && rd(s,p+2)==114 && rd(s,p+3)==101 &&
   rd(s,p+4)==99 && rd(s,p+5)==116 && rd(s,p+6)==111 && rd(s,p+7)==114 &&
   rd(s,p+8)==121) ? 1 : 0;

fn is_tag_loc(s:ints, p:int, len:int) -> int =
  (len == 8 &&
   rd(s,p)==76 && rd(s,p+1)==111 && rd(s,p+2)==99 && rd(s,p+3)==97 &&
   rd(s,p+4)==116 && rd(s,p+5)==105 && rd(s,p+6)==111 && rd(s,p+7)==110) ? 1 : 0;

fn is_tag_ifmod(s:ints, p:int, len:int) -> int =
  (len == 8 &&
   rd(s,p)==73 && rd(s,p+1)==102 && rd(s,p+2)==77 && rd(s,p+3)==111 &&
   rd(s,p+4)==100 && rd(s,p+5)==117 && rd(s,p+6)==108 && rd(s,p+7)==101) ? 1 : 0;

fn classify_tag(s:ints, p:int, len:int) -> int =
  (is_tag_vhost(s, p, len) != 0) ? 1 :
  (is_tag_dir(s, p, len) != 0) ? 2 :
  (is_tag_loc(s, p, len) != 0) ? 3 :
  (is_tag_ifmod(s, p, len) != 0) ? 4 : 0;

// Directive matchers (1=Listen, 2=ServerName, 3=DocumentRoot, 4=SSLEngine)
fn is_dir_listen(s:ints, p:int, len:int) -> int =
  (len == 6 &&
   rd(s,p)==76 && rd(s,p+1)==105 && rd(s,p+2)==115 &&
   rd(s,p+3)==116 && rd(s,p+4)==101 && rd(s,p+5)==110) ? 1 : 0;

fn is_dir_ssl(s:ints, p:int, len:int) -> int =
  (len == 9 &&
   rd(s,p)==83 && rd(s,p+1)==83 && rd(s,p+2)==76 && rd(s,p+3)==69 &&
   rd(s,p+4)==110 && rd(s,p+5)==103 && rd(s,p+6)==105 && rd(s,p+7)==110 &&
   rd(s,p+8)==101) ? 1 : 0;

fn is_on_or_off(s:ints, p:int, len:int) -> int =
  let is_on = (len == 2 && rd(s,p)==111 && rd(s,p+1)==110) ? 1 : 0 in
  let is_off = (len == 3 && rd(s,p)==111 && rd(s,p+1)==102 && rd(s,p+2)==102) ? 1 : 0 in
  (is_on != 0 || is_off != 0) ? 1 : 0;

// Validate line state at end of line (LF or EOF)
// State slots:
// 7801=err, 7802=depth, 7803=mode(0=lead_ws,1=comment,2=tag_open_name,3=tag_open_arg,4=tag_close_name,5=tag_done,6=dir_key,7=dir_gap,8=dir_val,9=dir_after_val)
// 7804=name_start, 7805=name_len, 7806=tag_id, 7807=seen_non_empty
// 7808=dir_is_listen, 7809=dir_is_ssl, 7810=port_val, 7811=port_bad, 7812=port_digits
// 7813=val_start, 7814=val_len, 7815=had_gt, 7816=tag_arg_non_ws
fn finish_line(s:ints) -> ints =
  let err = rd(s, 7801) in
  let m = rd(s, 7803) in
  let depth = rd(s, 7802) in
  let np = rd(s, 7804) in
  let nl = rd(s, 7805) in
  let is_l = rd(s, 7808) in
  let is_ssl = rd(s, 7809) in
  let pv = rd(s, 7810) in
  let pb = rd(s, 7811) in
  let pd = rd(s, 7812) in
  let vp = rd(s, 7813) in
  let vl = rd(s, 7814) in
  let hgt = rd(s, 7815) in
  let tid = (m == 5) ? rd(s, 7806) : 0 in
  let top = rd(s, 7700 + depth) in
  // Bad states at EOL: tag without '>' (2,3,4), dir without value (6,7)
  let e_tag_uncl = (m == 2 || m == 3 || m == 4) ? 1 : 0 in
  let e_dir_noval = (m == 6 || m == 7) ? 1 : 0 in
  let e_listen = ((m == 8 || m == 9) && is_l != 0 && (pb != 0 || pd == 0 || pv < 1 || pv > 65535)) ? 1 : 0 in
  let e_ssl = ((m == 8 || m == 9) && is_ssl != 0 && is_on_or_off(s, vp, vl) == 0) ? 1 : 0 in
  let e_code = (err != 0) ? 0 :
               (e_tag_uncl != 0) ? 10 :
               (e_dir_noval != 0) ? 20 :
               (e_listen != 0) ? 21 :
               (e_ssl != 0) ? 22 : 0 in
  let s1 = set_err(s, e_code) in
  // Reset per-line state
  let s2 = wr(s1, 7803, 0) in
  let s3 = wr(s2, 7804, 0) in
  let s4 = wr(s3, 7805, 0) in
  let s5 = wr(s4, 7806, 0) in
  let s6 = wr(s5, 7808, 0) in
  let s7 = wr(s6, 7809, 0) in
  let s8 = wr(s7, 7810, 0) in
  let s9 = wr(s8, 7811, 0) in
  let s10 = wr(s9, 7812, 0) in
  let s11 = wr(s10, 7813, 0) in
  let s12 = wr(s11, 7814, 0) in
  let s13 = wr(s12, 7815, 0) in
  wr(s13, 7816, 0);

// Handle closing '>' for opening tag (mode 2 or 3)
fn close_open_tag(s:ints) -> ints =
  let np = rd(s, 7804) in
  let nl = rd(s, 7805) in
  let tid = classify_tag(s, np, nl) in
  let depth = rd(s, 7802) in
  let bad_unk = (tid == 0) ? 1 : 0 in
  let bad_dep = (depth >= 16) ? 1 : 0 in
  let err_c = (bad_unk != 0) ? 11 : (bad_dep != 0) ? 12 : 0 in
  let ok = (err_c == 0) ? 1 : 0 in
  let nd = depth + 1 in
  let s1 = set_err(s, err_c) in
  let s2 = w_if(s1, ok, 7802, nd) in
  let s3 = w_if(s2, ok, 7700 + nd, tid) in
  let s4 = wr(s3, 7803, 5) in
  wr(s4, 7815, 1);

// Handle closing '>' for closing tag (mode 4)
fn close_end_tag(s:ints) -> ints =
  let np = rd(s, 7804) in
  let nl = rd(s, 7805) in
  let tid = classify_tag(s, np, nl) in
  let depth = rd(s, 7802) in
  let top = rd(s, 7700 + depth) in
  let bad_unk = (tid == 0) ? 1 : 0 in
  let bad_stk = (depth <= 0 || top != tid) ? 1 : 0 in
  let err_c = (bad_unk != 0) ? 13 : (bad_stk != 0) ? 14 : 0 in
  let ok = (err_c == 0) ? 1 : 0 in
  let s1 = set_err(s, err_c) in
  let s2 = w_if(s1, ok, 7802, depth - 1) in
  let s3 = wr(s2, 7803, 5) in
  wr(s3, 7815, 1);

// Transition from dir_key (6) on whitespace
fn end_dir_key(s:ints) -> ints =
  let np = rd(s, 7804) in
  let nl = rd(s, 7805) in
  let isl = is_dir_listen(s, np, nl) in
  let iss = is_dir_ssl(s, np, nl) in
  let s1 = wr(s, 7808, isl) in
  let s2 = wr(s1, 7809, iss) in
  wr(s2, 7803, 7);

fn step_char(s:ints, i:int, c:int) -> ints =
  let m = rd(s, 7803) in
  let ws = is_ws(c) in
  let d = is_digit(c) in
  let cur_nl = rd(s, 7805) in
  let cur_vl = rd(s, 7814) in
  let cur_pv = rd(s, 7810) in
  let cur_pd = rd(s, 7812) in
  let npv = (cur_pv < 100000) ? (cur_pv * 10 + (c - 48)) : cur_pv in
  let is_l = rd(s, 7808) in
  (m == 0) ? (
    (ws != 0) ? s :
    (c == 35) ? wr(s, 7803, 1) :
    (c == 60) ? wr(wr(s, 7807, 1), 7803, 2) :
    wr(wr(wr(wr(s, 7807, 1), 7803, 6), 7804, i), 7805, 1)
  ) :
  (m == 1) ? s :
  (m == 2) ? (
    (c == 47 && cur_nl == 0) ? wr(s, 7803, 4) :
    (c == 62) ? close_open_tag(s) :
    (ws != 0) ? ((cur_nl == 0) ? set_err(s, 15) : wr(s, 7803, 3)) :
    (cur_nl == 0) ? wr(wr(s, 7804, i), 7805, 1) :
    wr(s, 7805, cur_nl + 1)
  ) :
  (m == 3) ? (
    (c == 62) ? close_open_tag(s) :
    (ws != 0) ? s :
    wr(s, 7816, 1)
  ) :
  (m == 4) ? (
    (c == 62) ? close_end_tag(s) :
    (ws != 0) ? set_err(s, 16) :
    (cur_nl == 0) ? wr(wr(s, 7804, i), 7805, 1) :
    wr(s, 7805, cur_nl + 1)
  ) :
  (m == 5) ? (
    (ws != 0) ? s :
    (c == 35) ? wr(s, 7803, 1) :
    set_err(s, 17)
  ) :
  (m == 6) ? (
    (ws != 0) ? end_dir_key(s) :
    wr(s, 7805, cur_nl + 1)
  ) :
  (m == 7) ? (
    (ws != 0) ? s :
    let s1 = wr(s, 7803, 8) in
    let s2 = wr(s1, 7813, i) in
    let s3 = wr(s2, 7814, 1) in
    let s4 = w_if(s3, (is_l != 0 && d != 0) ? 1 : 0, 7810, npv) in
    let s5 = w_if(s4, (is_l != 0 && d != 0) ? 1 : 0, 7812, cur_pd + 1) in
    w_if(s5, (is_l != 0 && d == 0) ? 1 : 0, 7811, 1)
  ) :
  (m == 8) ? (
    (ws != 0) ? wr(s, 7803, 9) :
    let s1 = wr(s, 7814, cur_vl + 1) in
    let s2 = w_if(s1, (is_l != 0 && d != 0) ? 1 : 0, 7810, npv) in
    let s3 = w_if(s2, (is_l != 0 && d != 0) ? 1 : 0, 7812, cur_pd + 1) in
    w_if(s3, (is_l != 0 && d == 0) ? 1 : 0, 7811, 1)
  ) :
  s;

fn __scan_cb(s:ints, i:int, ctx:int) -> ints =
  let err = rd(s, 7801) in
  let c = rd(s, i) in
  (err != 0) ? s :
  (is_ctrl(c) != 0) ? set_err(s, 1) :
  (c == 10) ? finish_line(s) :
  (c == 13) ? s :
  step_char(s, i, c);

fn parse_apache(s:ints, n:int) -> ints =
  let s0 = clear_state(s) in
  let s1 = (n <= 0) ? set_err(s0, 9) : iterate(__scan_cb, n, s0, 0) in
  let s2 = finish_line(s1) in
  let e2 = rd(s2, 7801) in
  let d2 = rd(s2, 7802) in
  let s3 = (e2 == 0 && d2 != 0) ? set_err(s2, 18) : s2 in
  let e3 = rd(s3, 7801) in
  let ne3 = rd(s3, 7807) in
  let s4 = (e3 == 0 && ne3 == 0) ? set_err(s3, 9) : s3 in
  let ef = rd(s4, 7801) in
  wr(s4, 7829, ef);

// Byte writers for self-tests
fn wb(s:ints, p:int, c:int) -> ints = wr(s, p, c);

// "<VirtualHost *:80>" (18)
fn put_vh_o(s:ints, p:int) -> ints =
  let s=wb(s,p,60) in let s=wb(s,p+1,86) in let s=wb(s,p+2,105) in let s=wb(s,p+3,114) in
  let s=wb(s,p+4,116) in let s=wb(s,p+5,117) in let s=wb(s,p+6,97) in let s=wb(s,p+7,108) in
  let s=wb(s,p+8,72) in let s=wb(s,p+9,111) in let s=wb(s,p+10,115) in let s=wb(s,p+11,116) in
  let s=wb(s,p+12,32) in let s=wb(s,p+13,42) in let s=wb(s,p+14,58) in let s=wb(s,p+15,56) in
  let s=wb(s,p+16,48) in wb(s,p+17,62);

// "</VirtualHost>" (14)
fn put_vh_c(s:ints, p:int) -> ints =
  let s=wb(s,p,60) in let s=wb(s,p+1,47) in let s=wb(s,p+2,86) in let s=wb(s,p+3,105) in
  let s=wb(s,p+4,114) in let s=wb(s,p+5,116) in let s=wb(s,p+6,117) in let s=wb(s,p+7,97) in
  let s=wb(s,p+8,108) in let s=wb(s,p+9,72) in let s=wb(s,p+10,111) in let s=wb(s,p+11,115) in
  let s=wb(s,p+12,116) in wb(s,p+13,62);

// "<Directory /a>" (14)
fn put_dir_o(s:ints, p:int) -> ints =
  let s=wb(s,p,60) in let s=wb(s,p+1,68) in let s=wb(s,p+2,105) in let s=wb(s,p+3,114) in
  let s=wb(s,p+4,101) in let s=wb(s,p+5,99) in let s=wb(s,p+6,116) in let s=wb(s,p+7,111) in
  let s=wb(s,p+8,114) in let s=wb(s,p+9,121) in let s=wb(s,p+10,32) in let s=wb(s,p+11,47) in
  let s=wb(s,p+12,97) in wb(s,p+13,62);

// "</Directory>" (12)
fn put_dir_c(s:ints, p:int) -> ints =
  let s=wb(s,p,60) in let s=wb(s,p+1,47) in let s=wb(s,p+2,68) in let s=wb(s,p+3,105) in
  let s=wb(s,p+4,114) in let s=wb(s,p+5,101) in let s=wb(s,p+6,99) in let s=wb(s,p+7,116) in
  let s=wb(s,p+8,111) in let s=wb(s,p+9,114) in let s=wb(s,p+10,121) in wb(s,p+11,62);

// "<Location />" (12)
fn put_loc_o(s:ints, p:int) -> ints =
  let s=wb(s,p,60) in let s=wb(s,p+1,76) in let s=wb(s,p+2,111) in let s=wb(s,p+3,99) in
  let s=wb(s,p+4,97) in let s=wb(s,p+5,116) in let s=wb(s,p+6,105) in let s=wb(s,p+7,111) in
  let s=wb(s,p+8,110) in let s=wb(s,p+9,32) in let s=wb(s,p+10,47) in wb(s,p+11,62);

// "</Location>" (11)
fn put_loc_c(s:ints, p:int) -> ints =
  let s=wb(s,p,60) in let s=wb(s,p+1,47) in let s=wb(s,p+2,76) in let s=wb(s,p+3,111) in
  let s=wb(s,p+4,99) in let s=wb(s,p+5,97) in let s=wb(s,p+6,116) in let s=wb(s,p+7,105) in
  let s=wb(s,p+8,111) in let s=wb(s,p+9,110) in wb(s,p+10,62);

// "<IfModule m>" (12)
fn put_ifm_o(s:ints, p:int) -> ints =
  let s=wb(s,p,60) in let s=wb(s,p+1,73) in let s=wb(s,p+2,102) in let s=wb(s,p+3,77) in
  let s=wb(s,p+4,111) in let s=wb(s,p+5,100) in let s=wb(s,p+6,117) in let s=wb(s,p+7,108) in
  let s=wb(s,p+8,101) in let s=wb(s,p+9,32) in let s=wb(s,p+10,109) in wb(s,p+11,62);

// "</IfModule>" (11)
fn put_ifm_c(s:ints, p:int) -> ints =
  let s=wb(s,p,60) in let s=wb(s,p+1,47) in let s=wb(s,p+2,73) in let s=wb(s,p+3,102) in
  let s=wb(s,p+4,77) in let s=wb(s,p+5,111) in let s=wb(s,p+6,100) in let s=wb(s,p+7,117) in
  let s=wb(s,p+8,108) in let s=wb(s,p+9,101) in wb(s,p+10,62);

// "Listen " (7)
fn put_lis(s:ints, p:int) -> ints =
  let s=wb(s,p,76) in let s=wb(s,p+1,105) in let s=wb(s,p+2,115) in let s=wb(s,p+3,116) in
  let s=wb(s,p+4,101) in let s=wb(s,p+5,110) in wb(s,p+6,32);

// "SSLEngine " (10)
fn put_ssl(s:ints, p:int) -> ints =
  let s=wb(s,p,83) in let s=wb(s,p+1,83) in let s=wb(s,p+2,76) in let s=wb(s,p+3,69) in
  let s=wb(s,p+4,110) in let s=wb(s,p+5,103) in let s=wb(s,p+6,105) in let s=wb(s,p+7,110) in
  let s=wb(s,p+8,101) in wb(s,p+9,32);

// "ServerName a" (12)
fn put_sn_a(s:ints, p:int) -> ints =
  let s=wb(s,p,83) in let s=wb(s,p+1,101) in let s=wb(s,p+2,114) in let s=wb(s,p+3,118) in
  let s=wb(s,p+4,101) in let s=wb(s,p+5,114) in let s=wb(s,p+6,78) in let s=wb(s,p+7,97) in
  let s=wb(s,p+8,109) in let s=wb(s,p+9,101) in let s=wb(s,p+10,32) in wb(s,p+11,97);

// "DocumentRoot /a" (15)
fn put_dr_a(s:ints, p:int) -> ints =
  let s=wb(s,p,68) in let s=wb(s,p+1,111) in let s=wb(s,p+2,99) in let s=wb(s,p+3,117) in
  let s=wb(s,p+4,109) in let s=wb(s,p+5,101) in let s=wb(s,p+6,110) in let s=wb(s,p+7,116) in
  let s=wb(s,p+8,82) in let s=wb(s,p+9,111) in let s=wb(s,p+10,111) in let s=wb(s,p+11,116) in
  let s=wb(s,p+12,32) in let s=wb(s,p+13,47) in wb(s,p+14,97);

// Repeat "<Location />\n" (13 bytes each)
fn __rep_loc_o(s:ints, i:int, ctx:int) -> ints =
  let p = ctx + i * 13 in
  let s1 = put_loc_o(s, p) in
  wb(s1, p + 12, 10);

// Repeat "</Location>\n" (12 bytes each)
fn __rep_loc_c(s:ints, i:int, ctx:int) -> ints =
  let p = ctx + i * 12 in
  let s1 = put_loc_c(s, p) in
  wb(s1, p + 11, 10);

fn rec_res(s:ints, slot:int, n:int, exp_ok:int) -> ints =
  let s1 = parse_apache(s, n) in
  let e = rd(s1, 7829) in
  let pass = ((exp_ok != 0 && e == 0) || (exp_ok == 0 && e != 0)) ? 1 : 0 in
  wr(s1, slot, pass);

// Group 1: 12 valid configs (7840..7851)
fn run_g1(s:ints) -> ints =
  // 0: <VirtualHost *:80>\n</VirtualHost> (18+1+14=33)
  let s=clear_buf(s) in let s=put_vh_o(s,0) in let s=wb(s,18,10) in let s=put_vh_c(s,19) in
  let s=rec_res(s,7840,33,1) in
  // 1: <Directory /a>\n</Directory> (14+1+12=27)
  let s=clear_buf(s) in let s=put_dir_o(s,0) in let s=wb(s,14,10) in let s=put_dir_c(s,15) in
  let s=rec_res(s,7841,27,1) in
  // 2: <Location />\n</Location> (12+1+11=24)
  let s=clear_buf(s) in let s=put_loc_o(s,0) in let s=wb(s,12,10) in let s=put_loc_c(s,13) in
  let s=rec_res(s,7842,24,1) in
  // 3: <IfModule m>\n</IfModule> (12+1+11=24)
  let s=clear_buf(s) in let s=put_ifm_o(s,0) in let s=wb(s,12,10) in let s=put_ifm_c(s,13) in
  let s=rec_res(s,7843,24,1) in
  // 4: Listen 80 (9)
  let s=clear_buf(s) in let s=put_lis(s,0) in let s=wb(s,7,56) in let s=wb(s,8,48) in
  let s=rec_res(s,7844,9,1) in
  // 5: Listen 1 (8)
  let s=clear_buf(s) in let s=put_lis(s,0) in let s=wb(s,7,49) in
  let s=rec_res(s,7845,8,1) in
  // 6: Listen 65535 (12)
  let s=clear_buf(s) in let s=put_lis(s,0) in
  let s=wb(s,7,54) in let s=wb(s,8,53) in let s=wb(s,9,53) in let s=wb(s,10,51) in let s=wb(s,11,53) in
  let s=rec_res(s,7846,12,1) in
  // 7: ServerName a (12)
  let s=clear_buf(s) in let s=put_sn_a(s,0) in
  let s=rec_res(s,7847,12,1) in
  // 8: DocumentRoot /a (15)
  let s=clear_buf(s) in let s=put_dr_a(s,0) in
  let s=rec_res(s,7848,15,1) in
  // 9: SSLEngine on (12)
  let s=clear_buf(s) in let s=put_ssl(s,0) in let s=wb(s,10,111) in let s=wb(s,11,110) in
  let s=rec_res(s,7849,12,1) in
  // 10: SSLEngine off (13)
  let s=clear_buf(s) in let s=put_ssl(s,0) in let s=wb(s,10,111) in let s=wb(s,11,102) in let s=wb(s,12,102) in
  let s=rec_res(s,7850,13,1) in
  // 11: comment + CRLF + nested VirtualHost->Location
  let s=clear_buf(s) in let s=wb(s,0,35) in let s=wb(s,1,99) in let s=wb(s,2,13) in let s=wb(s,3,10) in
  let s=put_vh_o(s,4) in let s=wb(s,22,13) in let s=wb(s,23,10) in
  let s=put_loc_o(s,24) in let s=wb(s,36,10) in let s=put_loc_c(s,37) in let s=wb(s,48,10) in
  let s=put_vh_c(s,49) in
  rec_res(s,7851,63,1);

// Group 2: 16 tag/structure/ctrl rejections (7852..7867)
fn run_g2(s:ints) -> ints =
  // 0: empty
  let s=clear_buf(s) in let s=rec_res(s,7852,0,0) in
  // 1: whitespace only
  let s=clear_buf(s) in let s=wb(s,0,32) in let s=wb(s,1,10) in let s=rec_res(s,7853,2,0) in
  // 2: comment only
  let s=clear_buf(s) in let s=wb(s,0,35) in let s=wb(s,1,97) in let s=wb(s,2,10) in let s=rec_res(s,7854,3,0) in
  // 3: unclosed <VirtualHost *:80>
  let s=clear_buf(s) in let s=put_vh_o(s,0) in let s=rec_res(s,7855,18,0) in
  // 4: unclosed <Directory /a>
  let s=clear_buf(s) in let s=put_dir_o(s,0) in let s=rec_res(s,7856,14,0) in
  // 5: extra </Location>
  let s=clear_buf(s) in let s=put_loc_c(s,0) in let s=rec_res(s,7857,11,0) in
  // 6: mismatched <VirtualHost *:80>\n</Directory>
  let s=clear_buf(s) in let s=put_vh_o(s,0) in let s=wb(s,18,10) in let s=put_dir_c(s,19) in let s=rec_res(s,7858,31,0) in
  // 7: mismatched <Location />\n</IfModule>
  let s=clear_buf(s) in let s=put_loc_o(s,0) in let s=wb(s,12,10) in let s=put_ifm_c(s,13) in let s=rec_res(s,7859,24,0) in
  // 8: unknown section <Foo>\n</Foo>
  let s=clear_buf(s) in let s=wb(s,0,60) in let s=wb(s,1,70) in let s=wb(s,2,111) in let s=wb(s,3,111) in let s=wb(s,4,62) in
  let s=rec_res(s,7860,5,0) in
  // 9: unknown closing </Foo>
  let s=clear_buf(s) in let s=wb(s,0,60) in let s=wb(s,1,47) in let s=wb(s,2,70) in let s=wb(s,3,111) in let s=wb(s,4,111) in let s=wb(s,5,62) in
  let s=rec_res(s,7861,6,0) in
  // 10: missing '>' in opening tag <Location /
  let s=clear_buf(s) in let s=put_loc_o(s,0) in let s=rec_res(s,7862,11,0) in
  // 11: missing '>' in closing tag </Location
  let s=clear_buf(s) in let s=put_loc_c(s,0) in let s=rec_res(s,7863,10,0) in
  // 12: trailing garbage after '>'
  let s=clear_buf(s) in let s=put_loc_o(s,0) in let s=wb(s,12,120) in let s=wb(s,13,10) in let s=put_loc_c(s,14) in
  let s=rec_res(s,7864,25,0) in
  // 13: control byte 0x01
  let s=clear_buf(s) in let s=put_sn_a(s,0) in let s=wb(s,1,1) in let s=rec_res(s,7865,12,0) in
  // 14: DEL byte 0x7F
  let s=clear_buf(s) in let s=put_sn_a(s,0) in let s=wb(s,1,127) in let s=rec_res(s,7866,12,0) in
  // 15: lone '<'
  let s=clear_buf(s) in let s=wb(s,0,60) in rec_res(s,7867,1,0);

// Group 3: 16 directive & depth rejections (7868..7883)
fn run_g3(s:ints) -> ints =
  // 0: Listen 0
  let s=clear_buf(s) in let s=put_lis(s,0) in let s=wb(s,7,48) in let s=rec_res(s,7868,8,0) in
  // 1: Listen 65536
  let s=clear_buf(s) in let s=put_lis(s,0) in
  let s=wb(s,7,54) in let s=wb(s,8,53) in let s=wb(s,9,53) in let s=wb(s,10,51) in let s=wb(s,11,54) in
  let s=rec_res(s,7869,12,0) in
  // 2: Listen 99999
  let s=clear_buf(s) in let s=put_lis(s,0) in
  let s=wb(s,7,57) in let s=wb(s,8,57) in let s=wb(s,9,57) in let s=wb(s,10,57) in let s=wb(s,11,57) in
  let s=rec_res(s,7870,12,0) in
  // 3: Listen -1
  let s=clear_buf(s) in let s=put_lis(s,0) in let s=wb(s,7,45) in let s=wb(s,8,49) in let s=rec_res(s,7871,9,0) in
  // 4: Listen abc
  let s=clear_buf(s) in let s=put_lis(s,0) in let s=wb(s,7,97) in let s=wb(s,8,98) in let s=wb(s,9,99) in let s=rec_res(s,7872,10,0) in
  // 5: Listen (missing value)
  let s=clear_buf(s) in let s=put_lis(s,0) in let s=rec_res(s,7873,6,0) in
  // 6: Listen 80a
  let s=clear_buf(s) in let s=put_lis(s,0) in let s=wb(s,7,56) in let s=wb(s,8,48) in let s=wb(s,9,97) in let s=rec_res(s,7874,10,0) in
  // 7: SSLEngine yes
  let s=clear_buf(s) in let s=put_ssl(s,0) in let s=wb(s,10,121) in let s=wb(s,11,101) in let s=wb(s,12,115) in let s=rec_res(s,7875,13,0) in
  // 8: SSLEngine 1
  let s=clear_buf(s) in let s=put_ssl(s,0) in let s=wb(s,10,49) in let s=rec_res(s,7876,11,0) in
  // 9: SSLEngine (missing value)
  let s=clear_buf(s) in let s=put_ssl(s,0) in let s=rec_res(s,7877,9,0) in
  // 10: SSLEngine onx
  let s=clear_buf(s) in let s=put_ssl(s,0) in let s=wb(s,10,111) in let s=wb(s,11,110) in let s=wb(s,12,120) in let s=rec_res(s,7878,13,0) in
  // 11: ServerName (missing value)
  let s=clear_buf(s) in let s=put_sn_a(s,0) in let s=rec_res(s,7879,10,0) in
  // 12: DocumentRoot (missing value)
  let s=clear_buf(s) in let s=put_dr_a(s,0) in let s=rec_res(s,7880,12,0) in
  // 13: generic directive missing value "Foo"
  let s=clear_buf(s) in let s=wb(s,0,70) in let s=wb(s,1,111) in let s=wb(s,2,111) in let s=rec_res(s,7881,3,0) in
  // 14: depth 17 (>16 limit)
  let s=clear_buf(s) in let s=iterate(__rep_loc_o,17,s,0) in let s=rec_res(s,7882,221,0) in
  // 15: space after '</' in closing tag "< /Location>"
  let s=clear_buf(s) in let s=wb(s,0,60) in let s=wb(s,1,32) in let s=wb(s,2,47) in let s=wb(s,3,62) in rec_res(s,7883,4,0);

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
  wr(s, 7943, 1095778632);
