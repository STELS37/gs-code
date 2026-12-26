// Go go.mod module manifest validator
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
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;

fn is_mod_char(c:int) -> int =
  (is_alpha(c) != 0 || is_digit(c) != 0 || c == 46 || c == 95 || c == 47 || c == 45) ? 1 : 0;

fn __clr_b(s:ints, i:int, ctx:int) -> ints = wr(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(__clr_b, 256, s, 0);

fn __clr_st(s:ints, i:int, ctx:int) -> ints = wr(s, 7800 + i, 0);
fn clear_state(s:ints) -> ints = iterate(__clr_st, 30, s, 0);

// Keyword matchers
fn is_kw_module(s:ints, p:int, len:int) -> int =
  (len == 6 && rd(s,p)==109 && rd(s,p+1)==111 && rd(s,p+2)==100 && rd(s,p+3)==117 && rd(s,p+4)==108 && rd(s,p+5)==101) ? 1 : 0;

fn is_kw_go(s:ints, p:int, len:int) -> int =
  (len == 2 && rd(s,p)==103 && rd(s,p+1)==111) ? 1 : 0;

fn is_kw_require(s:ints, p:int, len:int) -> int =
  (len == 7 && rd(s,p)==114 && rd(s,p+1)==101 && rd(s,p+2)==113 && rd(s,p+3)==117 && rd(s,p+4)==105 && rd(s,p+5)==114 && rd(s,p+6)==101) ? 1 : 0;

fn is_kw_replace(s:ints, p:int, len:int) -> int =
  (len == 7 && rd(s,p)==114 && rd(s,p+1)==101 && rd(s,p+2)==112 && rd(s,p+3)==108 && rd(s,p+4)==97 && rd(s,p+5)==99 && rd(s,p+6)==101) ? 1 : 0;

fn is_kw_exclude(s:ints, p:int, len:int) -> int =
  (len == 7 && rd(s,p)==101 && rd(s,p+1)==120 && rd(s,p+2)==99 && rd(s,p+3)==108 && rd(s,p+4)==117 && rd(s,p+5)==100 && rd(s,p+6)==101) ? 1 : 0;

fn is_kw_retract(s:ints, p:int, len:int) -> int =
  (len == 7 && rd(s,p)==114 && rd(s,p+1)==101 && rd(s,p+2)==116 && rd(s,p+3)==114 && rd(s,p+4)==97 && rd(s,p+5)==99 && rd(s,p+6)==116) ? 1 : 0;

// 1=module, 2=go, 3=require, 4=replace, 5=exclude, 6=retract
fn classify_kw(s:ints, p:int, len:int) -> int =
  (is_kw_module(s, p, len) != 0) ? 1 :
  (is_kw_go(s, p, len) != 0) ? 2 :
  (is_kw_require(s, p, len) != 0) ? 3 :
  (is_kw_replace(s, p, len) != 0) ? 4 :
  (is_kw_exclude(s, p, len) != 0) ? 5 :
  (is_kw_retract(s, p, len) != 0) ? 6 : 0;

// State slots:
// 7801=err
// 7802=blk_kind (0=top level, 3=require, 4=replace, 5=exclude, 6=retract)
// 7803=mod_count
// 7804=go_count
// 7805=seen_non_empty
// 7806=in_tok
// 7807=tok_start
// 7808=tok_len
// 7809=line_tok_cnt
// 7810=line_kind (top-level kw id or blk_kind when inside block)
// 7811=in_comment (//)
// 7812=prev_slash
// 7813=line_has_arrow (=>)
// 7814=mod_tok_bad (1 if non-mod char in current token)
// 7815=go_ver_dots, 7816=go_ver_seg_d, 7817=go_ver_bad
// 7818=sem_stage (0=expect v, 1=major, 2=minor, 3=patch), 7819=sem_seg_d, 7820=sem_bad
// 7821=line_t1_mod_ok, 7822=line_t2_sem_ok, 7823=line_go_ok
// 7824=line_opened_blk (1 if line ended with '(')
// 7825=line_closed_blk (1 if line was ')')

fn commit_tok(s:ints) -> ints =
  let in_t = rd(s, 7806) in
  let p = rd(s, 7807) in
  let len = rd(s, 7808) in
  let cnt = rd(s, 7809) in
  let blk = rd(s, 7802) in
  let lkind = rd(s, 7810) in
  let is_paren_l = (in_t != 0 && len == 1 && rd(s, p) == 40) ? 1 : 0 in
  let is_paren_r = (in_t != 0 && len == 1 && rd(s, p) == 41) ? 1 : 0 in
  let is_arrow = (in_t != 0 && len == 2 && rd(s, p) == 61 && rd(s, p + 1) == 62) ? 1 : 0 in
  let kw0 = (in_t != 0 && blk == 0 && cnt == 0) ? classify_kw(s, p, len) : lkind in
  // Check balanced parens
  let bad_lp = (is_paren_l != 0 && (blk != 0 || cnt != 1 || lkind < 3)) ? 1 : 0 in
  let bad_rp = (is_paren_r != 0 && (blk == 0 || cnt != 0)) ? 1 : 0 in
  let bad_unk = (in_t != 0 && blk == 0 && cnt == 0 && is_paren_r == 0 && kw0 == 0) ? 1 : 0 in
  // Determine if this token is a module path or version arg
  let is_mod_arg = (in_t != 0 && is_paren_l == 0 && is_paren_r == 0 &&
                    ((blk == 0 && cnt == 1 && (lkind == 1 || lkind == 3 || lkind == 5)) ||
                     (blk != 0 && cnt == 0 && (blk == 3 || blk == 5)))) ? 1 : 0 in
  let is_go_arg = (in_t != 0 && blk == 0 && cnt == 1 && lkind == 2) ? 1 : 0 in
  let is_sem_arg = (in_t != 0 &&
                    ((blk == 0 && cnt == 2 && (lkind == 3 || lkind == 5)) ||
                     (blk != 0 && cnt == 1 && (blk == 3 || blk == 5)))) ? 1 : 0 in
  let mod_bad = (is_mod_arg != 0 && (len == 0 || rd(s, 7814) != 0)) ? 1 : 0 in
  let go_bad = (is_go_arg != 0 && (rd(s, 7817) != 0 || rd(s, 7816) == 0 || rd(s, 7815) < 1 || rd(s, 7815) > 2)) ? 1 : 0 in
  let sem_bad = (is_sem_arg != 0 && (rd(s, 7820) != 0 || rd(s, 7818) != 3 || rd(s, 7819) == 0)) ? 1 : 0 in
  let err_c = (bad_lp != 0) ? 10 :
              (bad_rp != 0) ? 11 :
              (bad_unk != 0) ? 12 :
              (mod_bad != 0) ? 20 :
              (go_bad != 0) ? 21 :
              (sem_bad != 0) ? 22 : 0 in
  let s1 = set_err(s, err_c) in
  let s2 = w_if(s1, (in_t != 0 && blk == 0 && cnt == 0) ? 1 : 0, 7810, kw0) in
  let s3 = w_if(s2, (is_paren_l != 0 && err_c == 0) ? 1 : 0, 7802, lkind) in
  let s4 = w_if(s3, (is_paren_l != 0 && err_c == 0) ? 1 : 0, 7824, 1) in
  let s5 = w_if(s4, (is_paren_r != 0 && err_c == 0) ? 1 : 0, 7802, 0) in
  let s6 = w_if(s5, (is_paren_r != 0 && err_c == 0) ? 1 : 0, 7825, 1) in
  let s7 = w_if(s6, is_arrow, 7813, 1) in
  let s8 = w_if(s7, (is_mod_arg != 0 && mod_bad == 0) ? 1 : 0, 7821, 1) in
  let s9 = w_if(s8, (is_go_arg != 0 && go_bad == 0) ? 1 : 0, 7823, 1) in
  let s10 = w_if(s9, (is_sem_arg != 0 && sem_bad == 0) ? 1 : 0, 7822, 1) in
  let s11 = w_if(s10, (in_t != 0 && is_paren_l == 0 && is_paren_r == 0) ? 1 : 0, 7809, cnt + 1) in
  // Reset per-token state
  let s12 = wr(s11, 7806, 0) in
  let s13 = wr(s12, 7808, 0) in
  let s14 = wr(s13, 7814, 0) in
  let s15 = wr(s14, 7815, 0) in
  let s16 = wr(s15, 7816, 0) in
  let s17 = wr(s16, 7817, 0) in
  let s18 = wr(s17, 7818, 0) in
  let s19 = wr(s18, 7819, 0) in
  wr(s19, 7820, 0);

fn finish_line(s:ints) -> ints =
  let s0 = commit_tok(s) in
  let err = rd(s0, 7801) in
  let blk = rd(s0, 7802) in
  let cnt = rd(s0, 7809) in
  let lk = rd(s0, 7810) in
  let opened = rd(s0, 7824) in
  let closed = rd(s0, 7825) in
  let arrow = rd(s0, 7813) in
  let m_ok = rd(s0, 7821) in
  let s_ok = rd(s0, 7822) in
  let g_ok = rd(s0, 7823) in
  let mc = rd(s0, 7803) in
  let gc = rd(s0, 7804) in
  let has_stmt = (cnt > 0 && opened == 0 && closed == 0) ? 1 : 0 in
  // Top-level checks
  let e_mod_dup = (blk == 0 && has_stmt != 0 && lk == 1 && mc > 0) ? 1 : 0 in
  let e_mod_arg = (blk == 0 && has_stmt != 0 && lk == 1 && (cnt != 2 || m_ok == 0)) ? 1 : 0 in
  let e_go_dup = (blk == 0 && has_stmt != 0 && lk == 2 && gc > 0) ? 1 : 0 in
  let e_go_arg = (blk == 0 && has_stmt != 0 && lk == 2 && (cnt != 2 || g_ok == 0)) ? 1 : 0 in
  let e_top_req = (blk == 0 && has_stmt != 0 && (lk == 3 || lk == 5) && (cnt < 3 || m_ok == 0 || s_ok == 0)) ? 1 : 0 in
  let e_top_rep = (blk == 0 && has_stmt != 0 && lk == 4 && (cnt < 4 || arrow == 0)) ? 1 : 0 in
  let e_top_ret = (blk == 0 && has_stmt != 0 && lk == 6 && cnt < 2) ? 1 : 0 in
  // Inside-block checks
  let e_blk_req = (blk != 0 && has_stmt != 0 && (blk == 3 || blk == 5) && (cnt < 2 || m_ok == 0 || s_ok == 0)) ? 1 : 0 in
  let e_blk_rep = (blk != 0 && has_stmt != 0 && blk == 4 && (cnt < 3 || arrow == 0)) ? 1 : 0 in
  let e_code = (err != 0) ? 0 :
               (e_mod_dup != 0) ? 30 :
               (e_mod_arg != 0) ? 31 :
               (e_go_dup != 0) ? 32 :
               (e_go_arg != 0) ? 33 :
               (e_top_req != 0) ? 34 :
               (e_top_rep != 0) ? 35 :
               (e_top_ret != 0) ? 36 :
               (e_blk_req != 0) ? 37 :
               (e_blk_rep != 0) ? 38 : 0 in
  let s1 = set_err(s0, e_code) in
  let s2 = w_if(s1, (blk == 0 && has_stmt != 0 && lk == 1) ? 1 : 0, 7803, mc + 1) in
  let s3 = w_if(s2, (blk == 0 && has_stmt != 0 && lk == 2) ? 1 : 0, 7804, gc + 1) in
  // Reset per-line state
  let s4 = wr(s3, 7809, 0) in
  let s5 = wr(s4, 7810, 0) in
  let s6 = wr(s5, 7811, 0) in
  let s7 = wr(s6, 7812, 0) in
  let s8 = wr(s7, 7813, 0) in
  let s9 = wr(s8, 7821, 0) in
  let s10 = wr(s9, 7822, 0) in
  let s11 = wr(s10, 7823, 0) in
  let s12 = wr(s11, 7824, 0) in
  wr(s12, 7825, 0);

// Advance character in current token (strict bind-before-wr!)
fn on_tok_char(s:ints, i:int, c:int) -> ints =
  let in_t = rd(s, 7806) in
  let tlen = rd(s, 7808) in
  let d = is_digit(c) in
  let is_mc = is_mod_char(c) in
  let g_dots = rd(s, 7815) in
  let g_sd = rd(s, 7816) in
  let sem_st = rd(s, 7818) in
  let sem_sd = rd(s, 7819) in
  let s0 = w_if(s, (in_t == 0) ? 1 : 0, 7807, i) in
  let s1 = wr(s0, 7806, 1) in
  let s2 = wr(s1, 7808, tlen + 1) in
  let s3 = wr(s2, 7805, 1) in
  let s4 = w_if(s3, (is_mc == 0) ? 1 : 0, 7814, 1) in
  // Go version tracking: digits '.' digits ['.' digits]
  let g_is_dot = (c == 46) ? 1 : 0 in
  let g_bad_c = (d == 0 && (g_is_dot == 0 || g_sd == 0 || g_dots >= 2)) ? 1 : 0 in
  let s5 = w_if(s4, g_bad_c, 7817, 1) in
  let s6 = w_if(s5, (g_is_dot != 0 && g_sd != 0 && g_dots < 2) ? 1 : 0, 7815, g_dots + 1) in
  let s7 = w_if(s6, (g_is_dot != 0) ? 1 : 0, 7816, 0) in
  let s8 = w_if(s7, (d != 0) ? 1 : 0, 7816, g_sd + 1) in
  // SemVer tracking: 'v' digits '.' digits '.' digits
  let sm_bad0 = (sem_st == 0 && c != 118) ? 1 : 0 in
  let sm_is_dot = (c == 46 && (sem_st == 1 || sem_st == 2)) ? 1 : 0 in
  let sm_bad_n = (sem_st > 0 && d == 0 && (sm_is_dot == 0 || sem_sd == 0)) ? 1 : 0 in
  let s9 = w_if(s8, (sm_bad0 != 0 || sm_bad_n != 0) ? 1 : 0, 7820, 1) in
  let s10 = w_if(s9, (sem_st == 0 && c == 118) ? 1 : 0, 7818, 1) in
  let s11 = w_if(s10, (sm_is_dot != 0 && sem_sd != 0) ? 1 : 0, 7818, sem_st + 1) in
  let s12 = w_if(s11, (sm_is_dot != 0) ? 1 : 0, 7819, 0) in
  w_if(s12, (sem_st > 0 && d != 0) ? 1 : 0, 7819, sem_sd + 1);

fn on_slash(s:ints, i:int, c:int) -> ints =
  let prev = rd(s, 7812) in
  let s1 = (prev != 0) ? wr(wr(commit_tok(s), 7811, 1), 7812, 0) :
           wr(on_tok_char(s, i, c), 7812, 1) in
  s1;

fn __scan_cb(s:ints, i:int, ctx:int) -> ints =
  let err = rd(s, 7801) in
  let c = rd(s, i) in
  let cmt = rd(s, 7811) in
  let s_n = (c == 10) ? finish_line(s) :
            (c == 13) ? s :
            (cmt != 0) ? s :
            (is_ws(c) != 0) ? wr(commit_tok(s), 7812, 0) :
            (c == 47 && i > 0 && rd(s, i - 1) == 47 && rd(s, 7808) == 1) ? wr(wr(s, 7806, 0), 7811, 1) :
            on_tok_char(s, i, c) in
  (err != 0) ? s :
  (is_ctrl(c) != 0) ? set_err(s, 1) :
  s_n;

fn parse_gomod(s:ints, n:int) -> ints =
  let s0 = clear_state(s) in
  let s1 = (n <= 0) ? set_err(s0, 9) : iterate(__scan_cb, n, s0, 0) in
  let s2 = finish_line(s1) in
  let e2 = rd(s2, 7801) in
  let blk2 = rd(s2, 7802) in
  let mc2 = rd(s2, 7803) in
  let ne2 = rd(s2, 7805) in
  let s3 = (e2 == 0 && blk2 != 0) ? set_err(s2, 40) : s2 in
  let e3 = rd(s3, 7801) in
  let s4 = (e3 == 0 && ne2 == 0) ? set_err(s3, 9) : s3 in
  let e4 = rd(s4, 7801) in
  let s5 = (e4 == 0 && mc2 != 1) ? set_err(s4, 41) : s4 in
  let ef = rd(s5, 7801) in
  wr(s5, 7829, ef);

// Byte helpers for self-tests
fn wb(s:ints, p:int, c:int) -> ints = wr(s, p, c);

// "module a/b\n" (11)
fn put_mod(s:ints, p:int) -> ints =
  let s=wb(s,p,109) in let s=wb(s,p+1,111) in let s=wb(s,p+2,100) in let s=wb(s,p+3,117) in
  let s=wb(s,p+4,108) in let s=wb(s,p+5,101) in let s=wb(s,p+6,32) in let s=wb(s,p+7,97) in
  let s=wb(s,p+8,47) in let s=wb(s,p+9,98) in wb(s,p+10,10);

// "go 1.21\n" (8)
fn put_go(s:ints, p:int) -> ints =
  let s=wb(s,p,103) in let s=wb(s,p+1,111) in let s=wb(s,p+2,32) in let s=wb(s,p+3,49) in
  let s=wb(s,p+4,46) in let s=wb(s,p+5,50) in let s=wb(s,p+6,49) in wb(s,p+7,10);

// "require " (8)
fn put_req(s:ints, p:int) -> ints =
  let s=wb(s,p,114) in let s=wb(s,p+1,101) in let s=wb(s,p+2,113) in let s=wb(s,p+3,117) in
  let s=wb(s,p+4,105) in let s=wb(s,p+5,114) in let s=wb(s,p+6,101) in wb(s,p+7,32);

// "replace " (8)
fn put_rep(s:ints, p:int) -> ints =
  let s=wb(s,p,114) in let s=wb(s,p+1,101) in let s=wb(s,p+2,112) in let s=wb(s,p+3,108) in
  let s=wb(s,p+4,97) in let s=wb(s,p+5,99) in let s=wb(s,p+6,101) in wb(s,p+7,32);

// "exclude " (8)
fn put_exc(s:ints, p:int) -> ints =
  let s=wb(s,p,101) in let s=wb(s,p+1,120) in let s=wb(s,p+2,99) in let s=wb(s,p+3,108) in
  let s=wb(s,p+4,117) in let s=wb(s,p+5,100) in let s=wb(s,p+6,101) in wb(s,p+7,32);

// "retract " (8)
fn put_ret(s:ints, p:int) -> ints =
  let s=wb(s,p,114) in let s=wb(s,p+1,101) in let s=wb(s,p+2,116) in let s=wb(s,p+3,114) in
  let s=wb(s,p+4,97) in let s=wb(s,p+5,99) in let s=wb(s,p+6,116) in wb(s,p+7,32);

// "x v1.2.3" (8)
fn put_xver(s:ints, p:int) -> ints =
  let s=wb(s,p,120) in let s=wb(s,p+1,32) in let s=wb(s,p+2,118) in let s=wb(s,p+3,49) in
  let s=wb(s,p+4,46) in let s=wb(s,p+5,50) in let s=wb(s,p+6,46) in wb(s,p+7,51);

// "a => b" (6)
fn put_arr(s:ints, p:int) -> ints =
  let s=wb(s,p,97) in let s=wb(s,p+1,32) in let s=wb(s,p+2,61) in let s=wb(s,p+3,62) in
  let s=wb(s,p+4,32) in wb(s,p+5,98);

fn rec_res(s:ints, slot:int, n:int, exp_ok:int) -> ints =
  let s1 = parse_gomod(s, n) in
  let e = rd(s1, 7829) in
  let pass = ((exp_ok != 0 && e == 0) || (exp_ok == 0 && e != 0)) ? 1 : 0 in
  wr(s1, slot, pass);

// Group 1: 12 valid configs (7840..7851)
fn run_g1(s:ints) -> ints =
  // 0: module only
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=rec_res(s,7840,11,1) in
  // 1: module + go 1.21
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_go(s,11) in let s=rec_res(s,7841,19,1) in
  // 2: module + go 1.21.3
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_go(s,11) in
  let s=wb(s,18,46) in let s=wb(s,19,51) in let s=wb(s,20,10) in let s=rec_res(s,7842,21,1) in
  // 3: module + single-line require
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_req(s,11) in let s=put_xver(s,19) in let s=rec_res(s,7843,27,1) in
  // 4: module + require block
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_req(s,11) in
  let s=wb(s,19,40) in let s=wb(s,20,10) in let s=put_xver(s,21) in let s=wb(s,29,10) in let s=wb(s,30,41) in
  let s=rec_res(s,7844,31,1) in
  // 5: module + single-line replace
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_rep(s,11) in let s=put_arr(s,19) in let s=rec_res(s,7845,25,1) in
  // 6: module + replace block
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_rep(s,11) in
  let s=wb(s,19,40) in let s=wb(s,20,10) in let s=put_arr(s,21) in let s=wb(s,27,10) in let s=wb(s,28,41) in
  let s=rec_res(s,7846,29,1) in
  // 7: module + single-line exclude
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_exc(s,11) in let s=put_xver(s,19) in let s=rec_res(s,7847,27,1) in
  // 8: module + exclude block
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_exc(s,11) in
  let s=wb(s,19,40) in let s=wb(s,20,10) in let s=put_xver(s,21) in let s=wb(s,29,10) in let s=wb(s,30,41) in
  let s=rec_res(s,7848,31,1) in
  // 9: module + single-line retract
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_ret(s,11) in let s=wb(s,19,118) in let s=wb(s,20,49) in
  let s=rec_res(s,7849,21,1) in
  // 10: module + retract block
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_ret(s,11) in
  let s=wb(s,19,40) in let s=wb(s,20,10) in let s=wb(s,21,118) in let s=wb(s,22,49) in let s=wb(s,23,10) in let s=wb(s,24,41) in
  let s=rec_res(s,7850,25,1) in
  // 11: CRLF + // comment
  let s=clear_buf(s) in let s=wb(s,0,47) in let s=wb(s,1,47) in let s=wb(s,2,99) in let s=wb(s,3,13) in let s=wb(s,4,10) in
  let s=put_mod(s,5) in let s=wb(s,15,13) in let s=wb(s,16,10) in rec_res(s,7851,17,1);

// Group 2: 16 structural/module/go rejections (7852..7867)
fn run_g2(s:ints) -> ints =
  // 0: empty
  let s=clear_buf(s) in let s=rec_res(s,7852,0,0) in
  // 1: whitespace only
  let s=clear_buf(s) in let s=wb(s,0,32) in let s=wb(s,1,10) in let s=rec_res(s,7853,2,0) in
  // 2: comment only
  let s=clear_buf(s) in let s=wb(s,0,47) in let s=wb(s,1,47) in let s=wb(s,2,97) in let s=wb(s,3,10) in let s=rec_res(s,7854,4,0) in
  // 3: missing module (only go)
  let s=clear_buf(s) in let s=put_go(s,0) in let s=rec_res(s,7855,8,0) in
  // 4: duplicate module
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_mod(s,11) in let s=rec_res(s,7856,22,0) in
  // 5: module missing path
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=wb(s,6,10) in let s=rec_res(s,7857,7,0) in
  // 6: module with invalid char '@'
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=wb(s,8,64) in let s=rec_res(s,7858,11,0) in
  // 7: duplicate go directive
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_go(s,11) in let s=put_go(s,19) in let s=rec_res(s,7859,27,0) in
  // 8: go missing version
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_go(s,11) in let s=wb(s,13,10) in let s=rec_res(s,7860,14,0) in
  // 9: go invalid version "1" (no dot)
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_go(s,11) in let s=wb(s,15,10) in let s=rec_res(s,7861,16,0) in
  // 10: go invalid version "1.2.3.4" (3 dots)
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_go(s,11) in
  let s=wb(s,18,46) in let s=wb(s,19,51) in let s=wb(s,20,46) in let s=wb(s,21,52) in let s=rec_res(s,7862,22,0) in
  // 11: go invalid version "1.a"
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_go(s,11) in let s=wb(s,16,97) in let s=rec_res(s,7863,19,0) in
  // 12: unknown top-level directive "foo bar"
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=wb(s,11,102) in let s=wb(s,12,111) in let s=wb(s,13,111) in
  let s=rec_res(s,7864,14,0) in
  // 13: control byte 0x01
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=wb(s,2,1) in let s=rec_res(s,7865,11,0) in
  // 14: DEL byte 0x7F
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=wb(s,2,127) in let s=rec_res(s,7866,11,0) in
  // 15: module with extra arg "module a/b c"
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=wb(s,10,32) in let s=wb(s,11,99) in rec_res(s,7867,12,0);

// Group 3: 16 require/exclude/replace/retract/paren rejections (7868..7883)
fn run_g3(s:ints) -> ints =
  // 0: unclosed require (
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_req(s,11) in let s=wb(s,19,40) in let s=rec_res(s,7868,20,0) in
  // 1: unmatched ')' at top level
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=wb(s,11,41) in let s=rec_res(s,7869,12,0) in
  // 2: nested '(' inside block
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_req(s,11) in
  let s=wb(s,19,40) in let s=wb(s,20,10) in let s=wb(s,21,40) in let s=wb(s,22,10) in let s=wb(s,23,41) in
  let s=rec_res(s,7870,24,0) in
  // 3: module ( invalid block
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=wb(s,6,32) in let s=wb(s,7,40) in let s=rec_res(s,7871,8,0) in
  // 4: require missing version
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_req(s,11) in let s=wb(s,19,120) in let s=rec_res(s,7872,20,0) in
  // 5: require missing leading 'v' (1.2.3)
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_req(s,11) in let s=put_xver(s,19) in let s=wb(s,21,49) in
  let s=rec_res(s,7873,27,0) in
  // 6: require malformed semver v1.2 (missing patch)
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_req(s,11) in let s=put_xver(s,19) in let s=rec_res(s,7874,25,0) in
  // 7: require malformed semver v1.2.a
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_req(s,11) in let s=put_xver(s,19) in let s=wb(s,26,97) in
  let s=rec_res(s,7875,27,0) in
  // 8: require block bad semver
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_req(s,11) in
  let s=wb(s,19,40) in let s=wb(s,20,10) in let s=put_xver(s,21) in let s=wb(s,28,97) in
  let s=wb(s,29,10) in let s=wb(s,30,41) in let s=rec_res(s,7876,31,0) in
  // 9: require invalid mod char '$'
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_req(s,11) in let s=put_xver(s,19) in let s=wb(s,19,36) in
  let s=rec_res(s,7877,27,0) in
  // 10: exclude missing version
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_exc(s,11) in let s=wb(s,19,120) in let s=rec_res(s,7878,20,0) in
  // 11: exclude bad semver v1.2.x
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_exc(s,11) in let s=put_xver(s,19) in let s=wb(s,26,120) in
  let s=rec_res(s,7879,27,0) in
  // 12: replace missing '=>'
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_rep(s,11) in let s=put_arr(s,19) in let s=wb(s,21,45) in
  let s=rec_res(s,7880,25,0) in
  // 13: replace block missing '=>'
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_rep(s,11) in
  let s=wb(s,19,40) in let s=wb(s,20,10) in let s=put_arr(s,21) in let s=wb(s,23,45) in
  let s=wb(s,27,10) in let s=wb(s,28,41) in let s=rec_res(s,7881,29,0) in
  // 14: retract missing arg
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_ret(s,11) in let s=rec_res(s,7882,18,0) in
  // 15: extra ')' after block
  let s=clear_buf(s) in let s=put_mod(s,0) in let s=put_req(s,11) in
  let s=wb(s,19,40) in let s=wb(s,20,10) in let s=wb(s,21,41) in let s=wb(s,22,10) in let s=wb(s,23,41) in
  rec_res(s,7883,24,0);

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
  wr(s, 7943, 1196379460);
