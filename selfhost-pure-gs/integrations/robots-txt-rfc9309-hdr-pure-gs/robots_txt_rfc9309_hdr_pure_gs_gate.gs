// RFC 9309 robots.txt parser & validator
// Pure-GS zero-libc ELF64 gate (geo=8192, --region-result)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn w_if(s:ints, cond:int, i:int, v:int) -> ints =
  let old = rd(s, i) in
  ints_set(s, i, (cond != 0) ? v : old);

fn set_err(s:ints, code:int) -> ints =
  let cur = rd(s, 7801) in
  w_if(s, (cur == 0 && code != 0) ? 1 : 0, 7801, code);

fn lc(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn __clr_b(s:ints, i:int, ctx:int) -> ints = wr(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(__clr_b, 256, s, 0);

fn __clr_st(s:ints, i:int, ctx:int) -> ints = wr(s, 7800 + i, 0);
fn clear_state(s:ints) -> ints = iterate(__clr_st, 30, s, 0);

// Case-insensitive directive name matchers
// 1: user-agent (10)
fn is_dir_ua(s:ints, p:int, len:int) -> int =
  (len == 10 &&
   lc(rd(s,p))==117 && lc(rd(s,p+1))==115 && lc(rd(s,p+2))==101 && lc(rd(s,p+3))==114 &&
   rd(s,p+4)==45 &&
   lc(rd(s,p+5))==97 && lc(rd(s,p+6))==103 && lc(rd(s,p+7))==101 && lc(rd(s,p+8))==110 && lc(rd(s,p+9))==116) ? 1 : 0;

// 2: allow (5)
fn is_dir_allow(s:ints, p:int, len:int) -> int =
  (len == 5 &&
   lc(rd(s,p))==97 && lc(rd(s,p+1))==108 && lc(rd(s,p+2))==108 && lc(rd(s,p+3))==111 && lc(rd(s,p+4))==119) ? 1 : 0;

// 3: disallow (8)
fn is_dir_disallow(s:ints, p:int, len:int) -> int =
  (len == 8 &&
   lc(rd(s,p))==100 && lc(rd(s,p+1))==105 && lc(rd(s,p+2))==115 && lc(rd(s,p+3))==97 &&
   lc(rd(s,p+4))==108 && lc(rd(s,p+5))==108 && lc(rd(s,p+6))==111 && lc(rd(s,p+7))==119) ? 1 : 0;

// 4: sitemap (7)
fn is_dir_sitemap(s:ints, p:int, len:int) -> int =
  (len == 7 &&
   lc(rd(s,p))==115 && lc(rd(s,p+1))==105 && lc(rd(s,p+2))==116 && lc(rd(s,p+3))==101 &&
   lc(rd(s,p+4))==109 && lc(rd(s,p+5))==97 && lc(rd(s,p+6))==112) ? 1 : 0;

// 5: crawl-delay (11)
fn is_dir_cdelay(s:ints, p:int, len:int) -> int =
  (len == 11 &&
   lc(rd(s,p))==99 && lc(rd(s,p+1))==114 && lc(rd(s,p+2))==97 && lc(rd(s,p+3))==119 && lc(rd(s,p+4))==108 &&
   rd(s,p+5)==45 &&
   lc(rd(s,p+6))==100 && lc(rd(s,p+7))==101 && lc(rd(s,p+8))==108 && lc(rd(s,p+9))==97 && lc(rd(s,p+10))==121) ? 1 : 0;

fn classify_dir(s:ints, p:int, len:int) -> int =
  (is_dir_ua(s, p, len) != 0) ? 1 :
  (is_dir_allow(s, p, len) != 0) ? 2 :
  (is_dir_disallow(s, p, len) != 0) ? 3 :
  (is_dir_sitemap(s, p, len) != 0) ? 4 :
  (is_dir_cdelay(s, p, len) != 0) ? 5 : 0;

// Check http:// or https:// prefix with >=1 host char
fn is_http_url(s:ints, p:int, len:int) -> int =
  let h4 = (len >= 8 &&
            lc(rd(s,p))==104 && lc(rd(s,p+1))==116 && lc(rd(s,p+2))==116 && lc(rd(s,p+3))==112 &&
            rd(s,p+4)==58 && rd(s,p+5)==47 && rd(s,p+6)==47) ? 1 : 0 in
  let h5 = (len >= 9 &&
            lc(rd(s,p))==104 && lc(rd(s,p+1))==116 && lc(rd(s,p+2))==116 && lc(rd(s,p+3))==112 &&
            lc(rd(s,p+4))==115 && rd(s,p+5)==58 && rd(s,p+6)==47 && rd(s,p+7)==47) ? 1 : 0 in
  (h4 != 0 || h5 != 0) ? 1 : 0;

// State slots:
// 7801=err, 7802=in_group, 7803=group_count
// 7804=mode(0=lead_ws, 1=key, 2=key_trail_ws, 3=val_lead_ws, 4=val, 5=comment)
// 7805=key_start, 7806=key_len, 7807=dir_id
// 7808=val_start, 7809=val_len, 7810=cd_val, 7811=cd_bad, 7812=cd_digits
// 7813=val_has_trail_ws_len (last non-ws offset + 1)

fn finish_line(s:ints) -> ints =
  let err = rd(s, 7801) in
  let m = rd(s, 7804) in
  let did = rd(s, 7807) in
  let in_g = rd(s, 7802) in
  let gc = rd(s, 7803) in
  let vp = rd(s, 7808) in
  let vl = rd(s, 7809) in
  let cdv = rd(s, 7810) in
  let cdb = rd(s, 7811) in
  let cdd = rd(s, 7812) in
  let has_kv = (m == 3 || m == 4 || (m == 5 && did != 0)) ? 1 : 0 in
  let bad_no_colon = (m == 1 || m == 2) ? 1 : 0 in
  let bad_ua = (has_kv != 0 && did == 1 && vl == 0) ? 1 : 0 in
  let bad_need_grp = (has_kv != 0 && (did == 2 || did == 3 || did == 5) && in_g == 0) ? 1 : 0 in
  let bad_path = (has_kv != 0 && (did == 2 || did == 3) && vl > 0 && rd(s, vp) != 47) ? 1 : 0 in
  let bad_sm = (has_kv != 0 && did == 4 && is_http_url(s, vp, vl) == 0) ? 1 : 0 in
  let bad_cd = (has_kv != 0 && did == 5 && (cdb != 0 || cdd == 0 || cdv < 0 || cdv > 3600)) ? 1 : 0 in
  let e_code = (err != 0) ? 0 :
               (bad_no_colon != 0) ? 10 :
               (bad_ua != 0) ? 20 :
               (bad_need_grp != 0) ? 21 :
               (bad_path != 0) ? 22 :
               (bad_sm != 0) ? 23 :
               (bad_cd != 0) ? 24 : 0 in
  let s1 = set_err(s, e_code) in
  let s2 = w_if(s1, (e_code == 0 && has_kv != 0 && did == 1) ? 1 : 0, 7802, 1) in
  let s3 = w_if(s2, (e_code == 0 && has_kv != 0 && did == 1) ? 1 : 0, 7803, gc + 1) in
  // Reset per-line state
  let s4 = wr(s3, 7804, 0) in
  let s5 = wr(s4, 7805, 0) in
  let s6 = wr(s5, 7806, 0) in
  let s7 = wr(s6, 7807, 0) in
  let s8 = wr(s7, 7808, 0) in
  let s9 = wr(s8, 7809, 0) in
  let s10 = wr(s9, 7810, 0) in
  let s11 = wr(s10, 7811, 0) in
  wr(s11, 7812, 0);

fn on_colon(s:ints) -> ints =
  let kp = rd(s, 7805) in
  let kl = rd(s, 7806) in
  let did = classify_dir(s, kp, kl) in
  let s1 = set_err(s, (did == 0) ? 11 : 0) in
  let s2 = wr(s1, 7807, did) in
  wr(s2, 7804, 3);

fn step_char(s:ints, i:int, c:int) -> ints =
  let m = rd(s, 7804) in
  let ws = is_ws(c) in
  let d = is_digit(c) in
  let cur_kl = rd(s, 7806) in
  let cur_vp = rd(s, 7808) in
  let cur_cdv = rd(s, 7810) in
  let cur_cdd = rd(s, 7812) in
  let ncdv = (cur_cdv < 100000) ? (cur_cdv * 10 + (c - 48)) : cur_cdv in
  (m == 0) ? (
    (ws != 0) ? s :
    (c == 35) ? wr(s, 7804, 5) :
    (c == 58) ? set_err(s, 11) :
    let s1 = wr(s, 7804, 1) in
    let s2 = wr(s1, 7805, i) in
    wr(s2, 7806, 1)
  ) :
  (m == 1) ? (
    (c == 58) ? on_colon(s) :
    (ws != 0) ? wr(s, 7804, 2) :
    (c == 35) ? set_err(s, 10) :
    wr(s, 7806, cur_kl + 1)
  ) :
  (m == 2) ? (
    (c == 58) ? on_colon(s) :
    (ws != 0) ? s :
    set_err(s, 10)
  ) :
  (m == 3) ? (
    (ws != 0) ? s :
    (c == 35) ? wr(s, 7804, 5) :
    let s1 = wr(s, 7804, 4) in
    let s2 = wr(s1, 7808, i) in
    let s3 = wr(s2, 7809, 1) in
    let s4 = w_if(s3, d, 7810, ncdv) in
    let s5 = w_if(s4, d, 7812, cur_cdd + 1) in
    w_if(s5, (d == 0) ? 1 : 0, 7811, 1)
  ) :
  (m == 4) ? (
    (c == 35) ? wr(s, 7804, 5) :
    (ws != 0) ? s :
    let s1 = wr(s, 7809, i - cur_vp + 1) in
    let s2 = w_if(s1, d, 7810, ncdv) in
    let s3 = w_if(s2, d, 7812, cur_cdd + 1) in
    w_if(s3, (d == 0) ? 1 : 0, 7811, 1)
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

fn parse_robots(s:ints, n:int) -> ints =
  let s0 = clear_state(s) in
  let s1 = (n <= 0) ? set_err(s0, 9) : iterate(__scan_cb, n, s0, 0) in
  let s2 = finish_line(s1) in
  let e2 = rd(s2, 7801) in
  let gc2 = rd(s2, 7803) in
  let s3 = (e2 == 0 && gc2 < 1) ? set_err(s2, 40) : s2 in
  let ef = rd(s3, 7801) in
  wr(s3, 7829, ef);

// Byte helpers for self-tests
fn wb(s:ints, p:int, c:int) -> ints = wr(s, p, c);

// "User-agent: *\n" (14)
fn put_ua(s:ints, p:int) -> ints =
  let s=wb(s,p,85) in let s=wb(s,p+1,115) in let s=wb(s,p+2,101) in let s=wb(s,p+3,114) in
  let s=wb(s,p+4,45) in let s=wb(s,p+5,97) in let s=wb(s,p+6,103) in let s=wb(s,p+7,101) in
  let s=wb(s,p+8,110) in let s=wb(s,p+9,116) in let s=wb(s,p+10,58) in let s=wb(s,p+11,32) in
  let s=wb(s,p+12,42) in wb(s,p+13,10);

// "Allow: /a\n" (10)
fn put_allow(s:ints, p:int) -> ints =
  let s=wb(s,p,65) in let s=wb(s,p+1,108) in let s=wb(s,p+2,108) in let s=wb(s,p+3,111) in
  let s=wb(s,p+4,119) in let s=wb(s,p+5,58) in let s=wb(s,p+6,32) in let s=wb(s,p+7,47) in
  let s=wb(s,p+8,97) in wb(s,p+9,10);

// "Disallow: /\n" (12)
fn put_dis(s:ints, p:int) -> ints =
  let s=wb(s,p,68) in let s=wb(s,p+1,105) in let s=wb(s,p+2,115) in let s=wb(s,p+3,97) in
  let s=wb(s,p+4,108) in let s=wb(s,p+5,108) in let s=wb(s,p+6,111) in let s=wb(s,p+7,119) in
  let s=wb(s,p+8,58) in let s=wb(s,p+9,32) in let s=wb(s,p+10,47) in wb(s,p+11,10);

// "Sitemap: http://a\n" (18)
fn put_sm_http(s:ints, p:int) -> ints =
  let s=wb(s,p,83) in let s=wb(s,p+1,105) in let s=wb(s,p+2,116) in let s=wb(s,p+3,101) in
  let s=wb(s,p+4,109) in let s=wb(s,p+5,97) in let s=wb(s,p+6,112) in let s=wb(s,p+7,58) in
  let s=wb(s,p+8,32) in let s=wb(s,p+9,104) in let s=wb(s,p+10,116) in let s=wb(s,p+11,116) in
  let s=wb(s,p+12,112) in let s=wb(s,p+13,58) in let s=wb(s,p+14,47) in let s=wb(s,p+15,47) in
  let s=wb(s,p+16,97) in wb(s,p+17,10);

// "Sitemap: https://a\n" (19)
fn put_sm_https(s:ints, p:int) -> ints =
  let s=wb(s,p,83) in let s=wb(s,p+1,105) in let s=wb(s,p+2,116) in let s=wb(s,p+3,101) in
  let s=wb(s,p+4,109) in let s=wb(s,p+5,97) in let s=wb(s,p+6,112) in let s=wb(s,p+7,58) in
  let s=wb(s,p+8,32) in let s=wb(s,p+9,104) in let s=wb(s,p+10,116) in let s=wb(s,p+11,116) in
  let s=wb(s,p+12,112) in let s=wb(s,p+13,115) in let s=wb(s,p+14,58) in let s=wb(s,p+15,47) in
  let s=wb(s,p+16,47) in let s=wb(s,p+17,97) in wb(s,p+18,10);

// "Crawl-delay: " (13)
fn put_cd(s:ints, p:int) -> ints =
  let s=wb(s,p,67) in let s=wb(s,p+1,114) in let s=wb(s,p+2,97) in let s=wb(s,p+3,119) in
  let s=wb(s,p+4,108) in let s=wb(s,p+5,45) in let s=wb(s,p+6,100) in let s=wb(s,p+7,101) in
  let s=wb(s,p+8,108) in let s=wb(s,p+9,97) in let s=wb(s,p+10,121) in let s=wb(s,p+11,58) in
  wb(s,p+12,32);

fn rec_res(s:ints, slot:int, n:int, exp_ok:int) -> ints =
  let s1 = parse_robots(s, n) in
  let e = rd(s1, 7829) in
  let pass = ((exp_ok != 0 && e == 0) || (exp_ok == 0 && e != 0)) ? 1 : 0 in
  wr(s1, slot, pass);

// Group 1: 12 valid robots.txt files (7840..7851)
fn run_g1(s:ints) -> ints =
  // 0: minimal User-agent + Disallow
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_dis(s,14) in let s=rec_res(s,7840,26,1) in
  // 1: User-agent + empty Disallow:
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_dis(s,14) in let s=wb(s,23,10) in let s=rec_res(s,7841,24,1) in
  // 2: User-agent + Allow: /a
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_allow(s,14) in let s=rec_res(s,7842,24,1) in
  // 3: User-agent + Crawl-delay: 0
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_cd(s,14) in let s=wb(s,27,48) in let s=rec_res(s,7843,28,1) in
  // 4: User-agent + Crawl-delay: 3600
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_cd(s,14) in
  let s=wb(s,27,51) in let s=wb(s,28,54) in let s=wb(s,29,48) in let s=wb(s,30,48) in let s=rec_res(s,7844,31,1) in
  // 5: Sitemap http:// before group
  let s=clear_buf(s) in let s=put_sm_http(s,0) in let s=put_ua(s,18) in let s=rec_res(s,7845,32,1) in
  // 6: Sitemap https:// after group
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_sm_https(s,14) in let s=rec_res(s,7846,33,1) in
  // 7: Case-insensitive USER-AGENT
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=wb(s,1,83) in let s=wb(s,2,69) in let s=wb(s,3,82) in
  let s=rec_res(s,7847,14,1) in
  // 8: Two groups separated by blank line
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=wb(s,14,10) in let s=put_ua(s,15) in let s=rec_res(s,7848,29,1) in
  // 9: Comment line + inline comment
  let s=clear_buf(s) in let s=wb(s,0,35) in let s=wb(s,1,99) in let s=wb(s,2,10) in
  let s=put_ua(s,3) in let s=wb(s,16,32) in let s=wb(s,17,35) in let s=wb(s,18,120) in let s=wb(s,19,10) in
  let s=rec_res(s,7849,20,1) in
  // 10: CRLF endings
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=wb(s,13,13) in let s=wb(s,14,10) in
  let s=rec_res(s,7850,15,1) in
  // 11: User-agent with trailing spaces only
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=wb(s,13,32) in let s=wb(s,14,10) in
  rec_res(s,7851,15,1);

// Group 2: 16 structure/group/directive rejections (7852..7867)
fn run_g2(s:ints) -> ints =
  // 0: empty file
  let s=clear_buf(s) in let s=rec_res(s,7852,0,0) in
  // 1: whitespace only
  let s=clear_buf(s) in let s=wb(s,0,32) in let s=wb(s,1,10) in let s=rec_res(s,7853,2,0) in
  // 2: comment only
  let s=clear_buf(s) in let s=wb(s,0,35) in let s=wb(s,1,97) in let s=wb(s,2,10) in let s=rec_res(s,7854,3,0) in
  // 3: sitemap only (no User-agent group)
  let s=clear_buf(s) in let s=put_sm_https(s,0) in let s=rec_res(s,7855,19,0) in
  // 4: Allow before any User-agent
  let s=clear_buf(s) in let s=put_allow(s,0) in let s=put_ua(s,10) in let s=rec_res(s,7856,24,0) in
  // 5: Disallow before any User-agent
  let s=clear_buf(s) in let s=put_dis(s,0) in let s=put_ua(s,12) in let s=rec_res(s,7857,26,0) in
  // 6: Crawl-delay before any User-agent
  let s=clear_buf(s) in let s=put_cd(s,0) in let s=wb(s,13,49) in let s=wb(s,14,10) in let s=put_ua(s,15) in
  let s=rec_res(s,7858,29,0) in
  // 7: empty User-agent:
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=wb(s,11,10) in let s=rec_res(s,7859,12,0) in
  // 8: empty User-agent: (spaces only)
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=wb(s,12,32) in let s=rec_res(s,7860,14,0) in
  // 9: unknown directive "Foo: bar"
  let s=clear_buf(s) in let s=put_ua(s,0) in
  let s=wb(s,14,70) in let s=wb(s,15,111) in let s=wb(s,16,111) in let s=wb(s,17,58) in let s=wb(s,18,32) in let s=wb(s,19,98) in
  let s=rec_res(s,7861,20,0) in
  // 10: line without colon "User-agent *"
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=wb(s,10,32) in let s=rec_res(s,7862,14,0) in
  // 11: lone colon ": *"
  let s=clear_buf(s) in let s=wb(s,0,58) in let s=wb(s,1,32) in let s=wb(s,2,42) in let s=rec_res(s,7863,3,0) in
  // 12: lone word "abc"
  let s=clear_buf(s) in let s=wb(s,0,97) in let s=wb(s,1,98) in let s=wb(s,2,99) in let s=rec_res(s,7864,3,0) in
  // 13: key with '#' before ':'
  let s=clear_buf(s) in let s=wb(s,0,97) in let s=wb(s,1,35) in let s=wb(s,2,58) in let s=rec_res(s,7865,3,0) in
  // 14: User-agent with only inline comment
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=wb(s,12,35) in let s=wb(s,13,10) in let s=rec_res(s,7866,14,0) in
  // 15: space-separated garbage before colon "a b: c"
  let s=clear_buf(s) in let s=wb(s,0,97) in let s=wb(s,1,32) in let s=wb(s,2,98) in let s=wb(s,3,58) in
  rec_res(s,7867,4,0);

// Group 3: 16 value/path/sitemap/crawl-delay/ctrl rejections (7868..7883)
fn run_g3(s:ints) -> ints =
  // 0: Disallow relative path (no leading '/')
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_dis(s,14) in let s=wb(s,24,97) in let s=rec_res(s,7868,26,0) in
  // 1: Allow relative path (no leading '/')
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_allow(s,14) in let s=wb(s,21,98) in let s=rec_res(s,7869,24,0) in
  // 2: Disallow "foo"
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_dis(s,14) in let s=wb(s,24,102) in let s=rec_res(s,7870,26,0) in
  // 3: Sitemap ftp://a
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_sm_http(s,14) in let s=wb(s,23,102) in let s=wb(s,24,116) in let s=wb(s,25,112) in
  let s=rec_res(s,7871,32,0) in
  // 4: Sitemap missing scheme "/sitemap.xml"
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_sm_http(s,14) in let s=wb(s,23,47) in let s=rec_res(s,7872,32,0) in
  // 5: Sitemap empty
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_sm_http(s,14) in let s=wb(s,22,10) in let s=rec_res(s,7873,23,0) in
  // 6: Sitemap "http://" (no host)
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_sm_http(s,14) in let s=wb(s,30,10) in let s=rec_res(s,7874,31,0) in
  // 7: Sitemap "https://" (no host)
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_sm_https(s,14) in let s=wb(s,31,10) in let s=rec_res(s,7875,32,0) in
  // 8: Crawl-delay: 3601 (>3600)
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_cd(s,14) in
  let s=wb(s,27,51) in let s=wb(s,28,54) in let s=wb(s,29,48) in let s=wb(s,30,49) in let s=rec_res(s,7876,31,0) in
  // 9: Crawl-delay: 99999
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_cd(s,14) in
  let s=wb(s,27,57) in let s=wb(s,28,57) in let s=wb(s,29,57) in let s=wb(s,30,57) in let s=wb(s,31,57) in let s=rec_res(s,7877,32,0) in
  // 10: Crawl-delay: -1
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_cd(s,14) in let s=wb(s,27,45) in let s=wb(s,28,49) in let s=rec_res(s,7878,29,0) in
  // 11: Crawl-delay: abc
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_cd(s,14) in let s=wb(s,27,97) in let s=wb(s,28,98) in let s=wb(s,29,99) in let s=rec_res(s,7879,30,0) in
  // 12: Crawl-delay: (empty)
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_cd(s,14) in let s=rec_res(s,7880,26,0) in
  // 13: Crawl-delay: 1.5
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=put_cd(s,14) in let s=wb(s,27,49) in let s=wb(s,28,46) in let s=wb(s,29,53) in let s=rec_res(s,7881,30,0) in
  // 14: control byte 0x01
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=wb(s,2,1) in let s=rec_res(s,7882,14,0) in
  // 15: DEL byte 0x7F
  let s=clear_buf(s) in let s=put_ua(s,0) in let s=wb(s,2,127) in rec_res(s,7883,14,0);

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
  wr(s, 7943, 1380012884);
