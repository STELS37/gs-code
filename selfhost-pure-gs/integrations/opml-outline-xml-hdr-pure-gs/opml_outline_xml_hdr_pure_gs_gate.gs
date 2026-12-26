// OPML 2.0 XML <opml version="2.0">/<head>/<body>/<outline> Header & XXE Sanitizer Guard
// Pure-GS zero-libc static ELF64 | Strict linear s:ints | Flat iterate | <=3 iterate per fn
// Output HDR (s[0..7]): (magic=1330662732 "OPML", ver=1, err, total=44, passed, exp_pass=44, hdr_len=4, flags=16)
// Buffer: s[400..655] (max 256B) | Stack: s[100..115] (depth<=16) | Status: s[300..343]

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wr8(s:ints, p:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> ints =
  let s0 = w(s, p, b0) in let s1 = w(s0, p + 1, b1) in let s2 = w(s1, p + 2, b2) in let s3 = w(s2, p + 3, b3) in
  let s4 = w(s3, p + 4, b4) in let s5 = w(s4, p + 5, b5) in let s6 = w(s5, p + 6, b6) in w(s6, p + 7, b7);

fn tol(b:int) -> int = (b >= 65 && b <= 90) ? (b + 32) : b;
fn is_ws(b:int) -> int = (b == 32 || b == 9 || b == 13 || b == 10) ? 1 : 0;
fn is_alpha(b:int) -> int = ((b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b >= 0 && b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;
fn is_delim(b:int) -> int = (is_ws(b) == 1 || b == 62 || b == 47) ? 1 : 0;
fn at(s:ints, pos:int) -> int = r(s, 400 + pos);
fn atl(s:ints, pos:int) -> int = tol(at(s, pos));

// Security scan: control bytes & XXE/script (case-insensitive)
fn m_entity(s:ints, p:int, n:int) -> int =
  (p + 8 <= n && at(s,p)==60 && at(s,p+1)==33 && atl(s,p+2)==101 && atl(s,p+3)==110 && atl(s,p+4)==116 && atl(s,p+5)==105 && atl(s,p+6)==116 && atl(s,p+7)==121) ? 1 : 0;
fn m_doctype(s:ints, p:int, n:int) -> int =
  (p + 9 <= n && at(s,p)==60 && at(s,p+1)==33 && atl(s,p+2)==100 && atl(s,p+3)==111 && atl(s,p+4)==99 && atl(s,p+5)==116 && atl(s,p+6)==121 && atl(s,p+7)==112 && atl(s,p+8)==101) ? 1 : 0;
fn m_script(s:ints, p:int, n:int) -> int =
  (p + 7 <= n && at(s,p)==60 && atl(s,p+1)==115 && atl(s,p+2)==99 && atl(s,p+3)==114 && atl(s,p+4)==105 && atl(s,p+5)==112 && atl(s,p+6)==116) ? 1 : 0;

fn sec_step(s:ints, i:int) -> ints =
  let n = r(s, 16) in
  let c = (i < n && is_ctrl(at(s, i)) == 1) ? 1 : 0 in
  let x = (i < n && (m_entity(s, i, n) | m_doctype(s, i, n) | m_script(s, i, n)) == 1) ? 1 : 0 in
  let s1 = c == 1 ? w(s, 21, 1) : s in
  x == 1 ? w(s1, 22, 1) : s1;

// Attribute matchers
fn m_ver20(s:ints, p:int, e:int) -> int =
  (p + 13 <= e && at(s,p)==118 && at(s,p+1)==101 && at(s,p+2)==114 && at(s,p+3)==115 && at(s,p+4)==105 && at(s,p+5)==111 && at(s,p+6)==110 && at(s,p+7)==61 && at(s,p+8)==34 && at(s,p+9)==50 && at(s,p+10)==46 && at(s,p+11)==48 && at(s,p+12)==34) ? 1 : 0;
fn m_attr_text(s:ints, p:int, n:int) -> int =
  (p > 0 && is_ws(at(s,p-1))==1 && p + 7 <= n && at(s,p)==116 && at(s,p+1)==101 && at(s,p+2)==120 && at(s,p+3)==116 && at(s,p+4)==61 && at(s,p+5)==34 && at(s,p+6)!=34 && is_ws(at(s,p+6))==0) ? 1 : 0;
fn m_attr_type_rss(s:ints, p:int, n:int) -> int =
  (p > 0 && is_ws(at(s,p-1))==1 && p + 10 <= n && at(s,p)==116 && at(s,p+1)==121 && at(s,p+2)==112 && at(s,p+3)==101 && at(s,p+4)==61 && at(s,p+5)==34 && at(s,p+6)==114 && at(s,p+7)==115 && at(s,p+8)==115 && at(s,p+9)==34) ? 1 : 0;
fn m_xmlurl_pfx(s:ints, p:int, n:int) -> int =
  (p > 0 && is_ws(at(s,p-1))==1 && p + 16 <= n && at(s,p)==120 && at(s,p+1)==109 && at(s,p+2)==108 && at(s,p+3)==85 && at(s,p+4)==114 && at(s,p+5)==108 && at(s,p+6)==61 && at(s,p+7)==34) ? 1 : 0;
fn m_http4(s:ints, p:int) -> int =
  let c0 = at(s, p+8) in let c1 = at(s, p+9) in let c2 = at(s, p+10) in let c3 = at(s, p+11) in
  (c0==104 && c1==116 && c2==116 && c3==112) ? 1 : 0;
fn m_xml_http(s:ints, p:int) -> int =
  let b0 = m_http4(s, p) in let c4 = at(s, p+12) in let c5 = at(s, p+13) in let c6 = at(s, p+14) in let c7 = at(s, p+15) in
  (b0==1 && c4==58 && c5==47 && c6==47 && c7!=34 && c7>32) ? 1 : 0;
fn m_xml_https(s:ints, p:int, n:int) -> int =
  let b0 = m_http4(s, p) in let c4 = at(s, p+12) in let c5 = at(s, p+13) in let c6 = at(s, p+14) in let c7 = at(s, p+15) in let c8 = at(s, p+16) in
  (p+17<=n && b0==1 && c4==115 && c5==58 && c6==47 && c7==47 && c8!=34 && c8>32) ? 1 : 0;
fn m_attr_xmlurl(s:ints, p:int, n:int) -> int =
  let px = m_xmlurl_pfx(s, p, n) in
  let h1 = m_xml_http(s, p) in
  let h2 = m_xml_https(s, p, n) in
  px == 1 ? ((h1 == 1 || h2 == 1) ? 1 : 0) : 0;

// Known tag matchers
fn m_opml(s:ints, p:int, n:int) -> int =
  (p + 5 <= n && at(s,p)==111 && at(s,p+1)==112 && at(s,p+2)==109 && at(s,p+3)==108 && is_delim(at(s,p+4))==1) ? 1 : 0;
fn m_head(s:ints, p:int, n:int) -> int =
  (p + 5 <= n && at(s,p)==104 && at(s,p+1)==101 && at(s,p+2)==97 && at(s,p+3)==100 && is_delim(at(s,p+4))==1) ? 2 : 0;
fn m_body(s:ints, p:int, n:int) -> int =
  (p + 5 <= n && at(s,p)==98 && at(s,p+1)==111 && at(s,p+2)==100 && at(s,p+3)==121 && is_delim(at(s,p+4))==1) ? 3 : 0;
fn m_outline(s:ints, p:int, n:int) -> int =
  (p + 8 <= n && at(s,p)==111 && at(s,p+1)==117 && at(s,p+2)==116 && at(s,p+3)==108 && at(s,p+4)==105 && at(s,p+5)==110 && at(s,p+6)==101 && is_delim(at(s,p+7))==1) ? 4 : 0;
fn m_title(s:ints, p:int, n:int) -> int =
  (p + 6 <= n && at(s,p)==116 && at(s,p+1)==105 && at(s,p+2)==116 && at(s,p+3)==108 && at(s,p+4)==101 && is_delim(at(s,p+5))==1) ? 5 : 0;

fn tag_code(s:ints, p:int, n:int) -> int =
  let t1 = m_opml(s,p,n) in t1 != 0 ? t1 :
  (let t2 = m_head(s,p,n) in t2 != 0 ? t2 :
  (let t3 = m_body(s,p,n) in t3 != 0 ? t3 :
  (let t4 = m_outline(s,p,n) in t4 != 0 ? t4 :
  (let t5 = m_title(s,p,n) in t5 != 0 ? t5 :
  ((p < n && is_alpha(at(s, p)) == 1) ? (100 + at(s, p) * 256 + (p + 1 < n ? at(s, p + 1) : 0)) : 0)))));

fn skip_ws_step(s:ints, i:int) -> ints =
  let p = r(s, 17) in (p < r(s, 16) && is_ws(at(s, p)) == 1) ? w(s, 17, p + 1) : s;
fn m_xmldecl(s:ints, p:int, n:int) -> int =
  (p + 5 <= n && at(s,p)==60 && at(s,p+1)==63 && at(s,p+2)==120 && at(s,p+3)==109 && at(s,p+4)==108) ? 1 : 0;
fn find_xmldecl_end_step(s:ints, i:int) -> ints =
  let p = r(s, 17) + i in let n = r(s, 16) in
  (r(s, 25) == -1 && p + 1 < n && at(s, p) == 63 && at(s, p + 1) == 62) ? w(s, 25, p + 2) : s;
fn skip_xmldecl(s:ints) -> ints =
  let s1 = iterate(find_xmldecl_end_step, 64, w(s, 25, -1)) in
  let endp = r(s1, 25) in
  endp < 0 ? w(w(s1, 18, 4), 19, 1) : iterate(skip_ws_step, 16, w(s1, 17, endp));
fn find_gt_step(s:ints, i:int) -> ints =
  let p = r(s, 17) + i in let n = r(s, 16) in
  (r(s, 24) == -1 && p < n && at(s, p) == 62) ? w(s, 24, p) : s;
fn find_ver_step(s:ints, i:int) -> ints =
  let p = r(s, 17) + i in let e = r(s, 24) in
  (r(s, 23) == 0 && p < e && m_ver20(s, p, e) == 1) ? w(s, 23, 1) : s;

// Tag scanner helpers (strict linear s:ints, no inline r inside w(..., r+1))
fn set_serr(s:ints, code:int) -> ints = w(w(s, 34, code), 19, 1);
fn handle_open_tag(s:ints, p:int, n:int) -> ints =
  let tid = tag_code(s, p + 1, n) in
  let d = r(s, 31) in
  (tid == 0 || d >= 16) ? set_serr(s, 10) :
  (let s1 = w(s, 100 + d, tid) in
   let s2 = (tid == 2 && d == 1) ? w(s1, 35, 1) : (tid == 3 && d == 1 ? w(s1, 36, 1) : s1) in
   let s3 = (tid == 4 && r(s2, 36) == 1) ? w(w(w(w(w(s2, 37, 1), 45, 1), 46, 0), 47, 0), 48, 0) : s2 in
   w(w(w(w(s3, 31, d + 1), 32, 1), 30, p + 1), 44, 0));

fn handle_close_tag(s:ints, p:int, n:int) -> ints =
  let tid = tag_code(s, p + 2, n) in
  let d = r(s, 31) in
  let top = d > 0 ? r(s, 100 + d - 1) : -1 in
  (tid == 0 || d <= 0 || top != tid) ? set_serr(s, 10) :
  (let nd = d - 1 in
   let s1 = (nd == 0) ? w(s, 33, 1) : s in
   w(w(w(s1, 31, nd), 42, 1), 30, p + 2));

fn check_outline_end(s:ints) -> ints =
  let ht = r(s, 46) in let ir = r(s, 47) in let hu = r(s, 48) in
  ht == 0 ? set_serr(s, 8) :
  ((ir == 1 && hu == 0) ? set_serr(s, 9) : w(s, 45, 0));

fn handle_tag_gt(s:ints, p:int) -> ints =
  let prev = r(s, 44) in let in_o = r(s, 45) in
  let s1 = in_o == 1 ? check_outline_end(s) : s in
  r(s1, 34) != 0 ? s1 :
  (prev == 47 ?
    (let d = r(s1, 31) in let nd = d - 1 in
     let s2 = nd == 0 ? w(s1, 33, 1) : s1 in
     w(w(w(s2, 31, nd), 32, 0), 30, p + 1)) :
    w(w(s1, 32, 0), 30, p + 1));

fn scan_outline_attr(s:ints, p:int, n:int) -> ints =
  let s1 = m_attr_text(s, p, n) == 1 ? w(s, 46, 1) : s in
  let s2 = m_attr_type_rss(s1, p, n) == 1 ? w(s1, 47, 1) : s1 in
  m_attr_xmlurl(s2, p, n) == 1 ? w(s2, 48, 1) : s2;

fn tag_scan_step(s:ints, i:int) -> ints =
  let p = r(s, 30) in let n = r(s, 16) in
  (r(s, 34) != 0 || p >= n) ? s :
  (let ch = at(s, p) in let next_ch = (p + 1 < n) ? at(s, p + 1) : 0 in
   let in_t = r(s, 32) in let in_c = r(s, 42) in let rc = r(s, 33) in
   in_c == 1 ? (ch == 62 ? w(w(s, 42, 0), 30, p + 1) : w(s, 30, p + 1)) :
   (in_t == 1 ?
     (ch == 62 ? handle_tag_gt(s, p) :
       (let s1 = r(s, 45) == 1 ? scan_outline_attr(s, p, n) : s in w(w(s1, 44, ch), 30, p + 1))) :
     (ch == 60 ?
       (rc == 1 ? set_serr(s, 10) : (next_ch == 47 ? handle_close_tag(s, p, n) : handle_open_tag(s, p, n))) :
       ((rc == 1 && is_ws(ch) == 0) ? set_serr(s, 10) : w(s, 30, p + 1)))));

fn finalize_opml(s:ints) -> ints =
  let err_s = r(s, 34) in
  err_s != 0 ? w(w(s, 18, err_s), 19, 1) :
  ((r(s, 31) != 0 || r(s, 33) != 1) ? w(w(s, 18, 10), 19, 1) :
   ((r(s, 35) == 1 && r(s, 36) == 1 && r(s, 37) == 1) ? s : w(w(s, 18, 7), 19, 1)));

fn stage_hdr1(s:ints) -> ints =
  let n = r(s, 16) in
  let s0 = iterate(skip_ws_step, 16, s) in
  let s1 = m_xmldecl(s0, r(s0, 17), n) == 1 ? skip_xmldecl(s0) : s0 in
  let p = r(s1, 17) in
  let ok = (p + 6 <= n && at(s1, p) == 60 && m_opml(s1, p + 1, n) == 1) ? 1 : 0 in
  r(s1, 19) != 0 ? s1 : (ok == 0 ? w(w(s1, 18, 5), 19, 1) : w(s1, 24, -1));

fn stage_hdr2(s:ints) -> ints =
  let s1 = iterate(find_gt_step, 64, s) in
  let s2 = r(s1, 24) < 0 ? w(w(s1, 18, 10), 19, 1) : s1 in
  let s3 = r(s2, 19) == 0 ? iterate(find_ver_step, 64, s2) : s2 in
  (r(s3, 19) == 0 && r(s3, 23) == 0) ? w(w(s3, 18, 6), 19, 1) : s3;

fn stage_scan(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(s, 30, r(s, 17)), 31, 0), 32, 0), 33, 0), 34, 0), 42, 0) in
  let s1 = w(w(w(w(w(s0, 35, 0), 36, 0), 37, 0), 45, 0), 46, 0) in
  let s2 = iterate(tag_scan_step, 256, s1) in
  finalize_opml(s2);

fn opml_body(s:ints) -> ints =
  let s1 = stage_hdr1(s) in
  let s2 = r(s1, 19) == 0 ? stage_hdr2(s1) : s1 in
  r(s2, 19) == 0 ? stage_scan(s2) : s2;

fn opml_validate(s:ints, blen:int) -> ints =
  let s0 = w(w(w(w(w(w(s, 16, blen), 17, 0), 18, 0), 19, 0), 21, 0), 22, 0) in
  let s1 = (blen < 20 || blen > 256) ? w(w(s0, 18, 1), 19, 1) : w(s0, 23, 0) in
  let s2 = r(s1, 19) == 0 ? iterate(sec_step, 256, s1) : s1 in
  let s3 = (r(s2, 19) == 0 && r(s2, 21) == 1) ? w(w(s2, 18, 2), 19, 1) : s2 in
  let s4 = (r(s3, 19) == 0 && r(s3, 22) == 1) ? w(w(s3, 18, 3), 19, 1) : s3 in
  r(s4, 19) == 0 ? opml_body(s4) : s4;

fn rec_vec(s:ints, idx:int, got:int, exp:int) -> ints =
  let ok = got == exp ? 1 : 0 in
  let s1 = w(s, 300 + idx, ok == 1 ? 0 : (got * 100 + exp + 1)) in
  let prev = r(s1, 4) in
  w(s1, 4, prev + ok);
fn run_vec(s:ints, idx:int, blen:int, exp:int) -> ints =
  let sr = opml_validate(s, blen) in rec_vec(sr, idx, r(sr, 18), exp);

fn wr_opml_hdr(s:ints, base:int) -> ints =
  let h_0 = wr8(s, base + 0, 60, 111, 112, 109, 108, 32, 118, 101) in
  let h_8 = wr8(h_0, base + 8, 114, 115, 105, 111, 110, 61, 34, 50) in
  let h_16 = wr8(h_8, base + 16, 46, 48, 34, 62, 60, 104, 101, 97) in
  let h_24 = wr8(h_16, base + 24, 100, 62, 60, 116, 105, 116, 108, 101) in
  let h_32 = wr8(h_24, base + 32, 62, 70, 60, 47, 116, 105, 116, 108) in
  let h_40 = wr8(h_32, base + 40, 101, 62, 60, 47, 104, 101, 97, 100) in
  let h_48 = w(h_40, base + 48, 62) in
  let h_49 = w(h_48, base + 49, 60) in
  let h_50 = w(h_49, base + 50, 98) in
  let h_51 = w(h_50, base + 51, 111) in
  let h_52 = w(h_51, base + 52, 100) in
  let h_53 = w(h_52, base + 53, 121) in
  let h_54 = w(h_53, base + 54, 62) in
  h_54;
fn wr_opml_end(s:ints, base:int) -> ints =
  let h_0 = wr8(s, base + 0, 60, 47, 98, 111, 100, 121, 62, 60) in
  let h_8 = w(h_0, base + 8, 47) in
  let h_9 = w(h_8, base + 9, 111) in
  let h_10 = w(h_9, base + 10, 112) in
  let h_11 = w(h_10, base + 11, 109) in
  let h_12 = w(h_11, base + 12, 108) in
  let h_13 = w(h_12, base + 13, 62) in
  h_13;

fn t0(s:ints) -> ints =
  let h0 = wr_opml_hdr(s, 400) in
  let i0_0 = wr8(h0, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i0_8 = wr8(i0_0, 463, 32, 116, 101, 120, 116, 61, 34, 78) in
  let i0_16 = w(i0_8, 471, 101) in
  let i0_17 = w(i0_16, 472, 119) in
  let i0_18 = w(i0_17, 473, 115) in
  let i0_19 = w(i0_18, 474, 34) in
  let i0_20 = w(i0_19, 475, 47) in
  let i0_21 = w(i0_20, 476, 62) in
  let e0 = wr_opml_end(i0_21, 477) in
  run_vec(e0, 0, 91, 0);
fn t1(s:ints) -> ints =
  let p1_0 = wr8(s, 400, 60, 63, 120, 109, 108, 32, 118, 101) in
  let p1_8 = wr8(p1_0, 408, 114, 115, 105, 111, 110, 61, 34, 49) in
  let p1_16 = wr8(p1_8, 416, 46, 48, 34, 32, 101, 110, 99, 111) in
  let p1_24 = wr8(p1_16, 424, 100, 105, 110, 103, 61, 34, 85, 84) in
  let p1_32 = w(p1_24, 432, 70) in
  let p1_33 = w(p1_32, 433, 45) in
  let p1_34 = w(p1_33, 434, 56) in
  let p1_35 = w(p1_34, 435, 34) in
  let p1_36 = w(p1_35, 436, 63) in
  let p1_37 = w(p1_36, 437, 62) in
  let h1 = wr_opml_hdr(p1_37, 438) in
  let i1_0 = wr8(h1, 493, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i1_8 = wr8(i1_0, 501, 32, 116, 101, 120, 116, 61, 34, 78) in
  let i1_16 = w(i1_8, 509, 101) in
  let i1_17 = w(i1_16, 510, 119) in
  let i1_18 = w(i1_17, 511, 115) in
  let i1_19 = w(i1_18, 512, 34) in
  let i1_20 = w(i1_19, 513, 47) in
  let i1_21 = w(i1_20, 514, 62) in
  let e1 = wr_opml_end(i1_21, 515) in
  run_vec(e1, 1, 129, 0);
fn t2(s:ints) -> ints =
  let p2_0 = w(s, 400, 32) in
  let p2_1 = w(p2_0, 401, 13) in
  let p2_2 = w(p2_1, 402, 10) in
  let h2 = wr_opml_hdr(p2_2, 403) in
  let i2_0 = wr8(h2, 458, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i2_8 = wr8(i2_0, 466, 32, 116, 101, 120, 116, 61, 34, 78) in
  let i2_16 = w(i2_8, 474, 101) in
  let i2_17 = w(i2_16, 475, 119) in
  let i2_18 = w(i2_17, 476, 115) in
  let i2_19 = w(i2_18, 477, 34) in
  let i2_20 = w(i2_19, 478, 47) in
  let i2_21 = w(i2_20, 479, 62) in
  let e2 = wr_opml_end(i2_21, 480) in
  let f2_0 = w(e2, 494, 13) in
  let f2_1 = w(f2_0, 495, 10) in
  let f2_2 = w(f2_1, 496, 32) in
  run_vec(f2_2, 2, 97, 0);
fn t3(s:ints) -> ints =
  let h3 = wr_opml_hdr(s, 400) in
  let i3_0 = wr8(h3, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i3_8 = wr8(i3_0, 463, 32, 116, 101, 120, 116, 61, 34, 78) in
  let i3_16 = wr8(i3_8, 471, 34, 32, 116, 121, 112, 101, 61, 34) in
  let i3_24 = wr8(i3_16, 479, 114, 115, 115, 34, 32, 120, 109, 108) in
  let i3_32 = wr8(i3_24, 487, 85, 114, 108, 61, 34, 104, 116, 116) in
  let i3_40 = wr8(i3_32, 495, 112, 115, 58, 47, 47, 97, 46, 105) in
  let i3_48 = wr8(i3_40, 503, 111, 47, 114, 46, 120, 109, 108, 34) in
  let i3_56 = w(i3_48, 511, 47) in
  let i3_57 = w(i3_56, 512, 62) in
  let e3 = wr_opml_end(i3_57, 513) in
  run_vec(e3, 3, 127, 0);
fn t4(s:ints) -> ints =
  let h4 = wr_opml_hdr(s, 400) in
  let i4_0 = wr8(h4, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i4_8 = wr8(i4_0, 463, 32, 116, 101, 120, 116, 61, 34, 78) in
  let i4_16 = wr8(i4_8, 471, 34, 32, 116, 121, 112, 101, 61, 34) in
  let i4_24 = wr8(i4_16, 479, 114, 115, 115, 34, 32, 120, 109, 108) in
  let i4_32 = wr8(i4_24, 487, 85, 114, 108, 61, 34, 104, 116, 116) in
  let i4_40 = wr8(i4_32, 495, 112, 58, 47, 47, 97, 46, 105, 111) in
  let i4_48 = wr8(i4_40, 503, 47, 114, 46, 120, 109, 108, 34, 47) in
  let i4_56 = w(i4_48, 511, 62) in
  let e4 = wr_opml_end(i4_56, 512) in
  run_vec(e4, 4, 126, 0);
fn t5(s:ints) -> ints =
  let h5 = wr_opml_hdr(s, 400) in
  let i5_0 = wr8(h5, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i5_8 = wr8(i5_0, 463, 32, 116, 121, 112, 101, 61, 34, 114) in
  let i5_16 = wr8(i5_8, 471, 115, 115, 34, 32, 120, 109, 108, 85) in
  let i5_24 = wr8(i5_16, 479, 114, 108, 61, 34, 104, 116, 116, 112) in
  let i5_32 = wr8(i5_24, 487, 115, 58, 47, 47, 97, 46, 105, 111) in
  let i5_40 = wr8(i5_32, 495, 47, 114, 34, 32, 116, 101, 120, 116) in
  let i5_48 = w(i5_40, 503, 61) in
  let i5_49 = w(i5_48, 504, 34) in
  let i5_50 = w(i5_49, 505, 78) in
  let i5_51 = w(i5_50, 506, 34) in
  let i5_52 = w(i5_51, 507, 47) in
  let i5_53 = w(i5_52, 508, 62) in
  let e5 = wr_opml_end(i5_53, 509) in
  run_vec(e5, 5, 123, 0);
fn t6(s:ints) -> ints =
  let h6 = wr_opml_hdr(s, 400) in
  let i6_0 = wr8(h6, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i6_8 = wr8(i6_0, 463, 32, 116, 101, 120, 116, 61, 34, 67) in
  let i6_16 = wr8(i6_8, 471, 97, 116, 34, 62, 60, 111, 117, 116) in
  let i6_24 = wr8(i6_16, 479, 108, 105, 110, 101, 32, 116, 101, 120) in
  let i6_32 = wr8(i6_24, 487, 116, 61, 34, 83, 117, 98, 34, 47) in
  let i6_40 = wr8(i6_32, 495, 62, 60, 47, 111, 117, 116, 108, 105) in
  let i6_48 = w(i6_40, 503, 110) in
  let i6_49 = w(i6_48, 504, 101) in
  let i6_50 = w(i6_49, 505, 62) in
  let e6 = wr_opml_end(i6_50, 506) in
  run_vec(e6, 6, 120, 0);
fn t7(s:ints) -> ints =
  let h7 = wr_opml_hdr(s, 400) in
  let i7_0 = wr8(h7, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i7_8 = wr8(i7_0, 463, 32, 116, 101, 120, 116, 61, 34, 67) in
  let i7_16 = wr8(i7_8, 471, 97, 116, 34, 62, 60, 111, 117, 116) in
  let i7_24 = wr8(i7_16, 479, 108, 105, 110, 101, 32, 116, 101, 120) in
  let i7_32 = wr8(i7_24, 487, 116, 61, 34, 83, 117, 98, 34, 32) in
  let i7_40 = wr8(i7_32, 495, 116, 121, 112, 101, 61, 34, 114, 115) in
  let i7_48 = wr8(i7_40, 503, 115, 34, 32, 120, 109, 108, 85, 114) in
  let i7_56 = wr8(i7_48, 511, 108, 61, 34, 104, 116, 116, 112, 115) in
  let i7_64 = wr8(i7_56, 519, 58, 47, 47, 97, 46, 105, 111, 47) in
  let i7_72 = wr8(i7_64, 527, 102, 34, 47, 62, 60, 47, 111, 117) in
  let i7_80 = w(i7_72, 535, 116) in
  let i7_81 = w(i7_80, 536, 108) in
  let i7_82 = w(i7_81, 537, 105) in
  let i7_83 = w(i7_82, 538, 110) in
  let i7_84 = w(i7_83, 539, 101) in
  let i7_85 = w(i7_84, 540, 62) in
  let e7 = wr_opml_end(i7_85, 541) in
  run_vec(e7, 7, 155, 0);
fn t8(s:ints) -> ints =
  let h8 = wr_opml_hdr(s, 400) in
  let i8_0 = wr8(h8, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i8_8 = wr8(i8_0, 463, 32, 116, 101, 120, 116, 61, 34, 65) in
  let i8_16 = wr8(i8_8, 471, 34, 47, 62, 60, 111, 117, 116, 108) in
  let i8_24 = wr8(i8_16, 479, 105, 110, 101, 32, 116, 101, 120, 116) in
  let i8_32 = w(i8_24, 487, 61) in
  let i8_33 = w(i8_32, 488, 34) in
  let i8_34 = w(i8_33, 489, 66) in
  let i8_35 = w(i8_34, 490, 34) in
  let i8_36 = w(i8_35, 491, 47) in
  let i8_37 = w(i8_36, 492, 62) in
  let e8 = wr_opml_end(i8_37, 493) in
  run_vec(e8, 8, 107, 0);
fn t9(s:ints) -> ints =
  let h9 = wr_opml_hdr(s, 400) in
  let i9_0 = wr8(h9, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i9_8 = wr8(i9_0, 463, 32, 116, 101, 120, 116, 61, 34, 76) in
  let i9_16 = wr8(i9_8, 471, 34, 32, 116, 121, 112, 101, 61, 34) in
  let i9_24 = w(i9_16, 479, 108) in
  let i9_25 = w(i9_24, 480, 105) in
  let i9_26 = w(i9_25, 481, 110) in
  let i9_27 = w(i9_26, 482, 107) in
  let i9_28 = w(i9_27, 483, 34) in
  let i9_29 = w(i9_28, 484, 47) in
  let i9_30 = w(i9_29, 485, 62) in
  let e9 = wr_opml_end(i9_30, 486) in
  run_vec(e9, 9, 100, 0);
fn t10(s:ints) -> ints =
  let h10 = wr_opml_hdr(s, 400) in
  let i10_0 = wr8(h10, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i10_8 = wr8(i10_0, 463, 32, 116, 101, 120, 116, 61, 34, 49) in
  let i10_16 = wr8(i10_8, 471, 34, 62, 60, 111, 117, 116, 108, 105) in
  let i10_24 = wr8(i10_16, 479, 110, 101, 32, 116, 101, 120, 116, 61) in
  let i10_32 = wr8(i10_24, 487, 34, 50, 34, 62, 60, 111, 117, 116) in
  let i10_40 = wr8(i10_32, 495, 108, 105, 110, 101, 32, 116, 101, 120) in
  let i10_48 = wr8(i10_40, 503, 116, 61, 34, 51, 34, 47, 62, 60) in
  let i10_56 = wr8(i10_48, 511, 47, 111, 117, 116, 108, 105, 110, 101) in
  let i10_64 = wr8(i10_56, 519, 62, 60, 47, 111, 117, 116, 108, 105) in
  let i10_72 = w(i10_64, 527, 110) in
  let i10_73 = w(i10_72, 528, 101) in
  let i10_74 = w(i10_73, 529, 62) in
  let e10 = wr_opml_end(i10_74, 530) in
  run_vec(e10, 10, 144, 0);
fn t11(s:ints) -> ints =
  let r11_0 = wr8(s, 400, 60, 111, 112, 109, 108, 32, 118, 101) in
  let r11_8 = wr8(r11_0, 408, 114, 115, 105, 111, 110, 61, 34, 50) in
  let r11_16 = wr8(r11_8, 416, 46, 48, 34, 62, 60, 104, 101, 97) in
  let r11_24 = wr8(r11_16, 424, 100, 62, 60, 47, 104, 101, 97, 100) in
  let r11_32 = wr8(r11_24, 432, 62, 60, 98, 111, 100, 121, 62, 60) in
  let r11_40 = wr8(r11_32, 440, 111, 117, 116, 108, 105, 110, 101, 32) in
  let r11_48 = wr8(r11_40, 448, 116, 101, 120, 116, 61, 34, 88, 34) in
  let r11_56 = wr8(r11_48, 456, 47, 62, 60, 47, 98, 111, 100, 121) in
  let r11_64 = wr8(r11_56, 464, 62, 60, 47, 111, 112, 109, 108, 62) in
  run_vec(r11_64, 11, 72, 0);
fn t12(s:ints) -> ints =
  let r12_0 = wr8(s, 400, 60, 111, 112, 109, 108, 32, 118, 101) in
  let r12_8 = wr8(r12_0, 408, 114, 115, 105, 111, 110, 61, 34, 50) in
  let r12_16 = wr8(r12_8, 416, 46, 48, 34, 32, 120, 109, 108, 110) in
  let r12_24 = wr8(r12_16, 424, 115, 61, 34, 120, 34, 62, 60, 104) in
  let r12_32 = wr8(r12_24, 432, 101, 97, 100, 62, 60, 116, 105, 116) in
  let r12_40 = wr8(r12_32, 440, 108, 101, 62, 84, 60, 47, 116, 105) in
  let r12_48 = wr8(r12_40, 448, 116, 108, 101, 62, 60, 47, 104, 101) in
  let r12_56 = wr8(r12_48, 456, 97, 100, 62, 60, 98, 111, 100, 121) in
  let r12_64 = wr8(r12_56, 464, 62, 60, 111, 117, 116, 108, 105, 110) in
  let r12_72 = wr8(r12_64, 472, 101, 32, 116, 101, 120, 116, 61, 34) in
  let r12_80 = wr8(r12_72, 480, 88, 34, 47, 62, 60, 47, 98, 111) in
  let r12_88 = wr8(r12_80, 488, 100, 121, 62, 60, 47, 111, 112, 109) in
  let r12_96 = w(r12_88, 496, 108) in
  let r12_97 = w(r12_96, 497, 62) in
  run_vec(r12_97, 12, 98, 0);
fn t13(s:ints) -> ints =
  run_vec(s, 13, 0, 1);
fn t14(s:ints) -> ints =
  let r14_0 = w(s, 400, 60) in
  let r14_1 = w(r14_0, 401, 111) in
  let r14_2 = w(r14_1, 402, 112) in
  let r14_3 = w(r14_2, 403, 109) in
  let r14_4 = w(r14_3, 404, 108) in
  let r14_5 = w(r14_4, 405, 47) in
  let r14_6 = w(r14_5, 406, 62) in
  run_vec(r14_6, 14, 7, 1);
fn t15(s:ints) -> ints =
  let h15 = wr_opml_hdr(s, 400) in
  let i15_0 = wr8(h15, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i15_8 = wr8(i15_0, 463, 32, 116, 101, 120, 116, 61, 34, 88) in
  let i15_16 = w(i15_8, 471, 0) in
  let i15_17 = w(i15_16, 472, 34) in
  let i15_18 = w(i15_17, 473, 47) in
  let i15_19 = w(i15_18, 474, 62) in
  let e15 = wr_opml_end(i15_19, 475) in
  run_vec(e15, 15, 89, 2);
fn t16(s:ints) -> ints =
  let h16 = wr_opml_hdr(s, 400) in
  let i16_0 = wr8(h16, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i16_8 = wr8(i16_0, 463, 32, 116, 101, 120, 116, 61, 34, 88) in
  let i16_16 = w(i16_8, 471, 7) in
  let i16_17 = w(i16_16, 472, 34) in
  let i16_18 = w(i16_17, 473, 47) in
  let i16_19 = w(i16_18, 474, 62) in
  let e16 = wr_opml_end(i16_19, 475) in
  run_vec(e16, 16, 89, 2);
fn t17(s:ints) -> ints =
  let h17 = wr_opml_hdr(s, 400) in
  let i17_0 = wr8(h17, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i17_8 = wr8(i17_0, 463, 32, 116, 101, 120, 116, 61, 34, 88) in
  let i17_16 = w(i17_8, 471, 127) in
  let i17_17 = w(i17_16, 472, 34) in
  let i17_18 = w(i17_17, 473, 47) in
  let i17_19 = w(i17_18, 474, 62) in
  let e17 = wr_opml_end(i17_19, 475) in
  run_vec(e17, 17, 89, 2);
fn t18(s:ints) -> ints =
  let p18_0 = wr8(s, 400, 60, 33, 69, 78, 84, 73, 84, 89) in
  let p18_8 = w(p18_0, 408, 32) in
  let p18_9 = w(p18_8, 409, 120) in
  let p18_10 = w(p18_9, 410, 32) in
  let p18_11 = w(p18_10, 411, 34) in
  let p18_12 = w(p18_11, 412, 49) in
  let p18_13 = w(p18_12, 413, 34) in
  let p18_14 = w(p18_13, 414, 62) in
  let h18 = wr_opml_hdr(p18_14, 415) in
  let i18_0 = wr8(h18, 470, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i18_8 = wr8(i18_0, 478, 32, 116, 101, 120, 116, 61, 34, 88) in
  let i18_16 = w(i18_8, 486, 34) in
  let i18_17 = w(i18_16, 487, 47) in
  let i18_18 = w(i18_17, 488, 62) in
  let e18 = wr_opml_end(i18_18, 489) in
  run_vec(e18, 18, 103, 3);
fn t19(s:ints) -> ints =
  let p19_0 = wr8(s, 400, 60, 33, 101, 110, 116, 105, 116, 121) in
  let p19_8 = w(p19_0, 408, 32) in
  let p19_9 = w(p19_8, 409, 120) in
  let p19_10 = w(p19_9, 410, 32) in
  let p19_11 = w(p19_10, 411, 34) in
  let p19_12 = w(p19_11, 412, 49) in
  let p19_13 = w(p19_12, 413, 34) in
  let p19_14 = w(p19_13, 414, 62) in
  let h19 = wr_opml_hdr(p19_14, 415) in
  let i19_0 = wr8(h19, 470, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i19_8 = wr8(i19_0, 478, 32, 116, 101, 120, 116, 61, 34, 88) in
  let i19_16 = w(i19_8, 486, 34) in
  let i19_17 = w(i19_16, 487, 47) in
  let i19_18 = w(i19_17, 488, 62) in
  let e19 = wr_opml_end(i19_18, 489) in
  run_vec(e19, 19, 103, 3);
fn t20(s:ints) -> ints =
  let p20_0 = wr8(s, 400, 60, 33, 68, 79, 67, 84, 89, 80) in
  let p20_8 = w(p20_0, 408, 69) in
  let p20_9 = w(p20_8, 409, 32) in
  let p20_10 = w(p20_9, 410, 111) in
  let p20_11 = w(p20_10, 411, 112) in
  let p20_12 = w(p20_11, 412, 109) in
  let p20_13 = w(p20_12, 413, 108) in
  let p20_14 = w(p20_13, 414, 62) in
  let h20 = wr_opml_hdr(p20_14, 415) in
  let i20_0 = wr8(h20, 470, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i20_8 = wr8(i20_0, 478, 32, 116, 101, 120, 116, 61, 34, 88) in
  let i20_16 = w(i20_8, 486, 34) in
  let i20_17 = w(i20_16, 487, 47) in
  let i20_18 = w(i20_17, 488, 62) in
  let e20 = wr_opml_end(i20_18, 489) in
  run_vec(e20, 20, 103, 3);
fn t21(s:ints) -> ints =
  let h21 = wr_opml_hdr(s, 400) in
  let i21_0 = wr8(h21, 455, 60, 115, 99, 114, 105, 112, 116, 62) in
  let i21_8 = wr8(i21_0, 463, 97, 108, 101, 114, 116, 40, 49, 41) in
  let i21_16 = wr8(i21_8, 471, 60, 47, 115, 99, 114, 105, 112, 116) in
  let i21_24 = wr8(i21_16, 479, 62, 60, 111, 117, 116, 108, 105, 110) in
  let i21_32 = wr8(i21_24, 487, 101, 32, 116, 101, 120, 116, 61, 34) in
  let i21_40 = w(i21_32, 495, 88) in
  let i21_41 = w(i21_40, 496, 34) in
  let i21_42 = w(i21_41, 497, 47) in
  let i21_43 = w(i21_42, 498, 62) in
  let e21 = wr_opml_end(i21_43, 499) in
  run_vec(e21, 21, 113, 3);
fn t22(s:ints) -> ints =
  let h22 = wr_opml_hdr(s, 400) in
  let i22_0 = wr8(h22, 455, 60, 83, 67, 82, 73, 80, 84, 47) in
  let i22_8 = wr8(i22_0, 463, 62, 60, 111, 117, 116, 108, 105, 110) in
  let i22_16 = wr8(i22_8, 471, 101, 32, 116, 101, 120, 116, 61, 34) in
  let i22_24 = w(i22_16, 479, 88) in
  let i22_25 = w(i22_24, 480, 34) in
  let i22_26 = w(i22_25, 481, 47) in
  let i22_27 = w(i22_26, 482, 62) in
  let e22 = wr_opml_end(i22_27, 483) in
  run_vec(e22, 22, 97, 3);
fn t23(s:ints) -> ints =
  let p23_0 = wr8(s, 400, 60, 63, 120, 109, 108, 32, 118, 101) in
  let p23_8 = wr8(p23_0, 408, 114, 115, 105, 111, 110, 61, 34, 49) in
  let p23_16 = w(p23_8, 416, 46) in
  let p23_17 = w(p23_16, 417, 48) in
  let p23_18 = w(p23_17, 418, 34) in
  let h23 = wr_opml_hdr(p23_18, 419) in
  let i23_0 = wr8(h23, 474, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i23_8 = wr8(i23_0, 482, 32, 116, 101, 120, 116, 61, 34, 88) in
  let i23_16 = w(i23_8, 490, 34) in
  let i23_17 = w(i23_16, 491, 47) in
  let i23_18 = w(i23_17, 492, 62) in
  let e23 = wr_opml_end(i23_18, 493) in
  run_vec(e23, 23, 107, 4);
fn t24(s:ints) -> ints =
  let r24_0 = wr8(s, 400, 60, 104, 116, 109, 108, 62, 60, 98) in
  let r24_8 = wr8(r24_0, 408, 111, 100, 121, 62, 110, 111, 116, 32) in
  let r24_16 = wr8(r24_8, 416, 111, 112, 109, 108, 60, 47, 98, 111) in
  let r24_24 = wr8(r24_16, 424, 100, 121, 62, 60, 47, 104, 116, 109) in
  let r24_32 = w(r24_24, 432, 108) in
  let r24_33 = w(r24_32, 433, 62) in
  run_vec(r24_33, 24, 34, 5);
fn t25(s:ints) -> ints =
  let r25_0 = wr8(s, 400, 104, 101, 108, 108, 111, 32, 119, 111) in
  let r25_8 = wr8(r25_0, 408, 114, 108, 100, 32, 49, 50, 51, 52) in
  let r25_16 = w(r25_8, 416, 53) in
  let r25_17 = w(r25_16, 417, 54) in
  let r25_18 = w(r25_17, 418, 55) in
  let r25_19 = w(r25_18, 419, 56) in
  let r25_20 = w(r25_19, 420, 57) in
  let r25_21 = w(r25_20, 421, 48) in
  run_vec(r25_21, 25, 22, 5);
fn t26(s:ints) -> ints =
  let r26_0 = wr8(s, 400, 60, 111, 112, 109, 108, 62, 60, 104) in
  let r26_8 = wr8(r26_0, 408, 101, 97, 100, 62, 60, 47, 104, 101) in
  let r26_16 = wr8(r26_8, 416, 97, 100, 62, 60, 98, 111, 100, 121) in
  let r26_24 = wr8(r26_16, 424, 62, 60, 111, 117, 116, 108, 105, 110) in
  let r26_32 = wr8(r26_24, 432, 101, 32, 116, 101, 120, 116, 61, 34) in
  let r26_40 = wr8(r26_32, 440, 88, 34, 47, 62, 60, 47, 98, 111) in
  let r26_48 = wr8(r26_40, 448, 100, 121, 62, 60, 47, 111, 112, 109) in
  let r26_56 = w(r26_48, 456, 108) in
  let r26_57 = w(r26_56, 457, 62) in
  run_vec(r26_57, 26, 58, 6);
fn t27(s:ints) -> ints =
  let r27_0 = wr8(s, 400, 60, 111, 112, 109, 108, 32, 118, 101) in
  let r27_8 = wr8(r27_0, 408, 114, 115, 105, 111, 110, 61, 34, 49) in
  let r27_16 = wr8(r27_8, 416, 46, 48, 34, 62, 60, 104, 101, 97) in
  let r27_24 = wr8(r27_16, 424, 100, 62, 60, 47, 104, 101, 97, 100) in
  let r27_32 = wr8(r27_24, 432, 62, 60, 98, 111, 100, 121, 62, 60) in
  let r27_40 = wr8(r27_32, 440, 111, 117, 116, 108, 105, 110, 101, 32) in
  let r27_48 = wr8(r27_40, 448, 116, 101, 120, 116, 61, 34, 88, 34) in
  let r27_56 = wr8(r27_48, 456, 47, 62, 60, 47, 98, 111, 100, 121) in
  let r27_64 = wr8(r27_56, 464, 62, 60, 47, 111, 112, 109, 108, 62) in
  run_vec(r27_64, 27, 72, 6);
fn t28(s:ints) -> ints =
  let r28_0 = wr8(s, 400, 60, 111, 112, 109, 108, 32, 118, 101) in
  let r28_8 = wr8(r28_0, 408, 114, 115, 105, 111, 110, 61, 34, 49) in
  let r28_16 = wr8(r28_8, 416, 46, 49, 34, 62, 60, 104, 101, 97) in
  let r28_24 = wr8(r28_16, 424, 100, 62, 60, 47, 104, 101, 97, 100) in
  let r28_32 = wr8(r28_24, 432, 62, 60, 98, 111, 100, 121, 62, 60) in
  let r28_40 = wr8(r28_32, 440, 111, 117, 116, 108, 105, 110, 101, 32) in
  let r28_48 = wr8(r28_40, 448, 116, 101, 120, 116, 61, 34, 88, 34) in
  let r28_56 = wr8(r28_48, 456, 47, 62, 60, 47, 98, 111, 100, 121) in
  let r28_64 = wr8(r28_56, 464, 62, 60, 47, 111, 112, 109, 108, 62) in
  run_vec(r28_64, 28, 72, 6);
fn t29(s:ints) -> ints =
  let r29_0 = wr8(s, 400, 60, 111, 112, 109, 108, 32, 118, 101) in
  let r29_8 = wr8(r29_0, 408, 114, 115, 105, 111, 110, 61, 34, 50) in
  let r29_16 = wr8(r29_8, 416, 46, 49, 34, 62, 60, 104, 101, 97) in
  let r29_24 = wr8(r29_16, 424, 100, 62, 60, 47, 104, 101, 97, 100) in
  let r29_32 = wr8(r29_24, 432, 62, 60, 98, 111, 100, 121, 62, 60) in
  let r29_40 = wr8(r29_32, 440, 111, 117, 116, 108, 105, 110, 101, 32) in
  let r29_48 = wr8(r29_40, 448, 116, 101, 120, 116, 61, 34, 88, 34) in
  let r29_56 = wr8(r29_48, 456, 47, 62, 60, 47, 98, 111, 100, 121) in
  let r29_64 = wr8(r29_56, 464, 62, 60, 47, 111, 112, 109, 108, 62) in
  run_vec(r29_64, 29, 72, 6);
fn t30(s:ints) -> ints =
  let r30_0 = wr8(s, 400, 60, 111, 112, 109, 108, 32, 118, 101) in
  let r30_8 = wr8(r30_0, 408, 114, 115, 105, 111, 110, 61, 34, 50) in
  let r30_16 = wr8(r30_8, 416, 46, 48, 34, 62, 60, 98, 111, 100) in
  let r30_24 = wr8(r30_16, 424, 121, 62, 60, 111, 117, 116, 108, 105) in
  let r30_32 = wr8(r30_24, 432, 110, 101, 32, 116, 101, 120, 116, 61) in
  let r30_40 = wr8(r30_32, 440, 34, 88, 34, 47, 62, 60, 47, 98) in
  let r30_48 = wr8(r30_40, 448, 111, 100, 121, 62, 60, 47, 111, 112) in
  let r30_56 = w(r30_48, 456, 109) in
  let r30_57 = w(r30_56, 457, 108) in
  let r30_58 = w(r30_57, 458, 62) in
  run_vec(r30_58, 30, 59, 7);
fn t31(s:ints) -> ints =
  let r31_0 = wr8(s, 400, 60, 111, 112, 109, 108, 32, 118, 101) in
  let r31_8 = wr8(r31_0, 408, 114, 115, 105, 111, 110, 61, 34, 50) in
  let r31_16 = wr8(r31_8, 416, 46, 48, 34, 62, 60, 104, 101, 97) in
  let r31_24 = wr8(r31_16, 424, 100, 62, 60, 47, 104, 101, 97, 100) in
  let r31_32 = wr8(r31_24, 432, 62, 60, 47, 111, 112, 109, 108, 62) in
  run_vec(r31_32, 31, 40, 7);
fn t32(s:ints) -> ints =
  let r32_0 = wr8(s, 400, 60, 111, 112, 109, 108, 32, 118, 101) in
  let r32_8 = wr8(r32_0, 408, 114, 115, 105, 111, 110, 61, 34, 50) in
  let r32_16 = wr8(r32_8, 416, 46, 48, 34, 62, 60, 104, 101, 97) in
  let r32_24 = wr8(r32_16, 424, 100, 62, 60, 47, 104, 101, 97, 100) in
  let r32_32 = wr8(r32_24, 432, 62, 60, 98, 111, 100, 121, 62, 60) in
  let r32_40 = wr8(r32_32, 440, 47, 98, 111, 100, 121, 62, 60, 47) in
  let r32_48 = w(r32_40, 448, 111) in
  let r32_49 = w(r32_48, 449, 112) in
  let r32_50 = w(r32_49, 450, 109) in
  let r32_51 = w(r32_50, 451, 108) in
  let r32_52 = w(r32_51, 452, 62) in
  run_vec(r32_52, 32, 53, 7);
fn t33(s:ints) -> ints =
  let h33 = wr_opml_hdr(s, 400) in
  let i33_0 = wr8(h33, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i33_8 = w(i33_0, 463, 47) in
  let i33_9 = w(i33_8, 464, 62) in
  let e33 = wr_opml_end(i33_9, 465) in
  run_vec(e33, 33, 79, 8);
fn t34(s:ints) -> ints =
  let h34 = wr_opml_hdr(s, 400) in
  let i34_0 = wr8(h34, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i34_8 = wr8(i34_0, 463, 32, 116, 101, 120, 116, 61, 34, 34) in
  let i34_16 = w(i34_8, 471, 47) in
  let i34_17 = w(i34_16, 472, 62) in
  let e34 = wr_opml_end(i34_17, 473) in
  run_vec(e34, 34, 87, 8);
fn t35(s:ints) -> ints =
  let h35 = wr_opml_hdr(s, 400) in
  let i35_0 = wr8(h35, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i35_8 = wr8(i35_0, 463, 32, 116, 101, 120, 116, 61, 34, 32) in
  let i35_16 = w(i35_8, 471, 32) in
  let i35_17 = w(i35_16, 472, 32) in
  let i35_18 = w(i35_17, 473, 34) in
  let i35_19 = w(i35_18, 474, 47) in
  let i35_20 = w(i35_19, 475, 62) in
  let e35 = wr_opml_end(i35_20, 476) in
  run_vec(e35, 35, 90, 8);
fn t36(s:ints) -> ints =
  let h36 = wr_opml_hdr(s, 400) in
  let i36_0 = wr8(h36, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i36_8 = wr8(i36_0, 463, 32, 109, 121, 116, 101, 120, 116, 61) in
  let i36_16 = w(i36_8, 471, 34) in
  let i36_17 = w(i36_16, 472, 97) in
  let i36_18 = w(i36_17, 473, 98) in
  let i36_19 = w(i36_18, 474, 99) in
  let i36_20 = w(i36_19, 475, 34) in
  let i36_21 = w(i36_20, 476, 47) in
  let i36_22 = w(i36_21, 477, 62) in
  let e36 = wr_opml_end(i36_22, 478) in
  run_vec(e36, 36, 92, 8);
fn t37(s:ints) -> ints =
  let h37 = wr_opml_hdr(s, 400) in
  let i37_0 = wr8(h37, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i37_8 = wr8(i37_0, 463, 32, 116, 101, 120, 116, 61, 34, 78) in
  let i37_16 = wr8(i37_8, 471, 34, 32, 116, 121, 112, 101, 61, 34) in
  let i37_24 = w(i37_16, 479, 114) in
  let i37_25 = w(i37_24, 480, 115) in
  let i37_26 = w(i37_25, 481, 115) in
  let i37_27 = w(i37_26, 482, 34) in
  let i37_28 = w(i37_27, 483, 47) in
  let i37_29 = w(i37_28, 484, 62) in
  let e37 = wr_opml_end(i37_29, 485) in
  run_vec(e37, 37, 99, 9);
fn t38(s:ints) -> ints =
  let h38 = wr_opml_hdr(s, 400) in
  let i38_0 = wr8(h38, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i38_8 = wr8(i38_0, 463, 32, 116, 101, 120, 116, 61, 34, 78) in
  let i38_16 = wr8(i38_8, 471, 34, 32, 116, 121, 112, 101, 61, 34) in
  let i38_24 = wr8(i38_16, 479, 114, 115, 115, 34, 32, 120, 109, 108) in
  let i38_32 = wr8(i38_24, 487, 85, 114, 108, 61, 34, 102, 116, 112) in
  let i38_40 = wr8(i38_32, 495, 58, 47, 47, 97, 46, 105, 111, 47) in
  let i38_48 = w(i38_40, 503, 102) in
  let i38_49 = w(i38_48, 504, 34) in
  let i38_50 = w(i38_49, 505, 47) in
  let i38_51 = w(i38_50, 506, 62) in
  let e38 = wr_opml_end(i38_51, 507) in
  run_vec(e38, 38, 121, 9);
fn t39(s:ints) -> ints =
  let h39 = wr_opml_hdr(s, 400) in
  let i39_0 = wr8(h39, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i39_8 = wr8(i39_0, 463, 32, 116, 101, 120, 116, 61, 34, 78) in
  let i39_16 = wr8(i39_8, 471, 34, 32, 116, 121, 112, 101, 61, 34) in
  let i39_24 = wr8(i39_16, 479, 114, 115, 115, 34, 32, 120, 109, 108) in
  let i39_32 = wr8(i39_24, 487, 85, 114, 108, 61, 34, 34, 47, 62) in
  let e39 = wr_opml_end(i39_32, 495) in
  run_vec(e39, 39, 109, 9);
fn t40(s:ints) -> ints =
  let h40 = wr_opml_hdr(s, 400) in
  let i40_0 = wr8(h40, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i40_8 = wr8(i40_0, 463, 32, 116, 101, 120, 116, 61, 34, 78) in
  let i40_16 = wr8(i40_8, 471, 34, 32, 116, 121, 112, 101, 61, 34) in
  let i40_24 = wr8(i40_16, 479, 114, 115, 115, 34, 32, 120, 109, 108) in
  let i40_32 = wr8(i40_24, 487, 85, 114, 108, 61, 34, 106, 97, 118) in
  let i40_40 = wr8(i40_32, 495, 97, 115, 99, 114, 105, 112, 116, 58) in
  let i40_48 = w(i40_40, 503, 120) in
  let i40_49 = w(i40_48, 504, 34) in
  let i40_50 = w(i40_49, 505, 47) in
  let i40_51 = w(i40_50, 506, 62) in
  let e40 = wr_opml_end(i40_51, 507) in
  run_vec(e40, 40, 121, 9);
fn t41(s:ints) -> ints =
  let r41_0 = wr8(s, 400, 60, 111, 112, 109, 108, 32, 118, 101) in
  let r41_8 = wr8(r41_0, 408, 114, 115, 105, 111, 110, 61, 34, 50) in
  let r41_16 = wr8(r41_8, 416, 46, 48, 34, 62, 60, 104, 101, 97) in
  let r41_24 = wr8(r41_16, 424, 100, 62, 60, 47, 104, 101, 97, 100) in
  let r41_32 = wr8(r41_24, 432, 62, 60, 98, 111, 100, 121, 62, 60) in
  let r41_40 = wr8(r41_32, 440, 111, 117, 116, 108, 105, 110, 101, 32) in
  let r41_48 = wr8(r41_40, 448, 116, 101, 120, 116, 61, 34, 88, 34) in
  let r41_56 = wr8(r41_48, 456, 47, 62, 60, 47, 98, 111, 100, 121) in
  let r41_64 = w(r41_56, 464, 62) in
  run_vec(r41_64, 41, 65, 10);
fn t42(s:ints) -> ints =
  let h42 = wr_opml_hdr(s, 400) in
  let i42_0 = wr8(h42, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i42_8 = wr8(i42_0, 463, 32, 116, 101, 120, 116, 61, 34, 88) in
  let i42_16 = wr8(i42_8, 471, 34, 62, 60, 47, 104, 101, 97, 100) in
  let i42_24 = w(i42_16, 479, 62) in
  let e42 = wr_opml_end(i42_24, 480) in
  run_vec(e42, 42, 94, 10);
fn t43(s:ints) -> ints =
  let h43 = wr_opml_hdr(s, 400) in
  let i43_0 = wr8(h43, 455, 60, 111, 117, 116, 108, 105, 110, 101) in
  let i43_8 = wr8(i43_0, 463, 32, 116, 101, 120, 116, 61, 34, 88) in
  let i43_16 = w(i43_8, 471, 34) in
  let i43_17 = w(i43_16, 472, 47) in
  let i43_18 = w(i43_17, 473, 62) in
  let e43 = wr_opml_end(i43_18, 474) in
  let f43_0 = w(e43, 488, 60) in
  let f43_1 = w(f43_0, 489, 120) in
  let f43_2 = w(f43_1, 490, 47) in
  let f43_3 = w(f43_2, 491, 62) in
  run_vec(f43_3, 43, 92, 10);

fn main(s:ints) -> ints =
  let s0 = w(s, 0, 1330662732) in let s1 = w(s0, 1, 1) in let s2 = w(s1, 2, 0) in let s3 = w(s2, 3, 44) in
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
