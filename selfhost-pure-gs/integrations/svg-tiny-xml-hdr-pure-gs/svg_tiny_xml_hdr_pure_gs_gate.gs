// W3C SVG Tiny 1.2 Header, Balanced Safe Vector Tags & Active-Content Sanitizer Guard
// Pure-GS zero-libc static ELF64 | Strict linear s:ints | Flat iterate | No nested iterate
// Output HDR (s[0..7]): (magic=1398163233 "SVG!", ver=1, err, total=44, passed, exp_pass=44, hdr_len=4, flags=16)
// Scratch byte buffer: s[400..655] (max 256 bytes, 1 byte per i32 slot)
// Tag stack: s[100..115] (depth<=16) | State: s[16..57]
// Per-vector status: s[300..343] (0=PASS)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wr8(s:ints, p:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> ints =
  let s0 = w(s, p, b0) in let s1 = w(s0, p + 1, b1) in let s2 = w(s1, p + 2, b2) in let s3 = w(s2, p + 3, b3) in
  let s4 = w(s3, p + 4, b4) in let s5 = w(s4, p + 5, b5) in let s6 = w(s5, p + 6, b6) in w(s6, p + 7, b7);

fn tol(b:int) -> int = (b >= 65 && b <= 90) ? (b + 32) : b;
fn is_ws(b:int) -> int = (b == 32 || b == 9 || b == 13 || b == 10) ? 1 : 0;
fn is_dig(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_delim(b:int) -> int = (is_ws(b) == 1 || b == 62 || b == 47) ? 1 : 0;
fn at(s:ints, pos:int) -> int = r(s, 400 + pos);
fn atl(s:ints, pos:int) -> int = tol(at(s, pos));

// Active-content security checks (case-insensitive)
fn m_script(s:ints, p:int, n:int) -> int =
  (p + 7 <= n && at(s, p) == 60 && atl(s, p+1) == 115 && atl(s, p+2) == 99 && atl(s, p+3) == 114 && atl(s, p+4) == 105 && atl(s, p+5) == 112 && atl(s, p+6) == 116) ? 1 : 0;
fn m_foreign1(s:ints, p:int, n:int) -> int =
  (p + 14 <= n && at(s, p) == 60 && atl(s, p+1) == 102 && atl(s, p+2) == 111 && atl(s, p+3) == 114 && atl(s, p+4) == 101 && atl(s, p+5) == 105 && atl(s, p+6) == 103) ? 1 : 0;
fn m_foreign(s:ints, p:int, n:int) -> int =
  (m_foreign1(s, p, n) == 1 && atl(s, p+7) == 110 && atl(s, p+8) == 111 && atl(s, p+9) == 98 && atl(s, p+10) == 106 && atl(s, p+11) == 101 && atl(s, p+12) == 99 && atl(s, p+13) == 116) ? 1 : 0;
fn m_onload(s:ints, p:int, n:int) -> int =
  (p + 7 <= n && atl(s, p) == 111 && atl(s, p+1) == 110 && atl(s, p+2) == 108 && atl(s, p+3) == 111 && atl(s, p+4) == 97 && atl(s, p+5) == 100 && at(s, p+6) == 61) ? 1 : 0;
fn m_onclick(s:ints, p:int, n:int) -> int =
  (p + 8 <= n && atl(s, p) == 111 && atl(s, p+1) == 110 && atl(s, p+2) == 99 && atl(s, p+3) == 108 && atl(s, p+4) == 105 && atl(s, p+5) == 99 && atl(s, p+6) == 107 && at(s, p+7) == 61) ? 1 : 0;
fn m_onerror(s:ints, p:int, n:int) -> int =
  (p + 8 <= n && atl(s, p) == 111 && atl(s, p+1) == 110 && atl(s, p+2) == 101 && atl(s, p+3) == 114 && atl(s, p+4) == 114 && atl(s, p+5) == 111 && atl(s, p+6) == 114 && at(s, p+7) == 61) ? 1 : 0;
fn m_jsuri1(s:ints, p:int, n:int) -> int =
  (p + 11 <= n && atl(s, p) == 106 && atl(s, p+1) == 97 && atl(s, p+2) == 118 && atl(s, p+3) == 97 && atl(s, p+4) == 115 && atl(s, p+5) == 99) ? 1 : 0;
fn m_jsuri(s:ints, p:int, n:int) -> int =
  (m_jsuri1(s, p, n) == 1 && atl(s, p+6) == 114 && atl(s, p+7) == 105 && atl(s, p+8) == 112 && atl(s, p+9) == 116 && at(s, p+10) == 58) ? 1 : 0;
fn m_entity(s:ints, p:int, n:int) -> int =
  (p + 8 <= n && at(s, p) == 60 && at(s, p+1) == 33 && atl(s, p+2) == 101 && atl(s, p+3) == 110 && atl(s, p+4) == 116 && atl(s, p+5) == 105 && atl(s, p+6) == 116 && atl(s, p+7) == 121) ? 1 : 0;

fn sec_step(s:ints, i:int) -> ints =
  let n = r(s, 16) in
  let bad = (m_script(s, i, n) | m_foreign(s, i, n) | m_onload(s, i, n) | m_onclick(s, i, n) | m_onerror(s, i, n) | m_jsuri(s, i, n) | m_entity(s, i, n)) in
  bad == 1 ? w(s, 30, 1) : s;

// Exact xmlns="http://www.w3.org/2000/svg" matcher (34 bytes)
fn m_xmlns1(s:ints, p:int, e:int) -> int =
  (p + 34 <= e && at(s,p)==120 && at(s,p+1)==109 && at(s,p+2)==108 && at(s,p+3)==110 && at(s,p+4)==115 && at(s,p+5)==61 && at(s,p+6)==34 && at(s,p+7)==104 && at(s,p+8)==116 && at(s,p+9)==116 && at(s,p+10)==112 && at(s,p+11)==58) ? 1 : 0;
fn m_xmlns2(s:ints, p:int) -> int =
  (at(s,p+12)==47 && at(s,p+13)==47 && at(s,p+14)==119 && at(s,p+15)==119 && at(s,p+16)==119 && at(s,p+17)==46 && at(s,p+18)==119 && at(s,p+19)==51 && at(s,p+20)==46 && at(s,p+21)==111 && at(s,p+22)==114 && at(s,p+23)==103) ? 1 : 0;
fn m_xmlns3(s:ints, p:int) -> int =
  (at(s,p+24)==47 && at(s,p+25)==50 && at(s,p+26)==48 && at(s,p+27)==48 && at(s,p+28)==48 && at(s,p+29)==47 && at(s,p+30)==115 && at(s,p+31)==118 && at(s,p+32)==103 && at(s,p+33)==34) ? 1 : 0;
fn m_xmlns(s:ints, p:int, e:int) -> int =
  (m_xmlns1(s, p, e) == 1 && m_xmlns2(s, p) == 1 && m_xmlns3(s, p) == 1) ? 1 : 0;

// Exact viewBox=" matcher (9 bytes)
fn m_vb(s:ints, p:int, e:int) -> int =
  (p + 9 <= e && at(s,p)==118 && at(s,p+1)==105 && at(s,p+2)==101 && at(s,p+3)==119 && at(s,p+4)==66 && at(s,p+5)==111 && at(s,p+6)==120 && at(s,p+7)==61 && at(s,p+8)==34) ? 1 : 0;

fn find_gt_step(s:ints, i:int) -> ints =
  let n = r(s, 16) in let p = r(s, 17) + i in
  (r(s, 25) == -1 && p < n && at(s, p) == 62) ? w(s, 25, p) : s;
fn find_xmlns_step(s:ints, i:int) -> ints =
  let e = r(s, 25) in let p = r(s, 17) + i in
  (p < e && m_xmlns(s, p, e) == 1) ? w(s, 23, 1) : s;
fn find_vb_pos_step(s:ints, i:int) -> ints =
  let e = r(s, 25) in let p = r(s, 17) + i in
  (r(s, 40) == -1 && p < e && m_vb(s, p, e) == 1) ? w(s, 40, p + 9) : s;
fn find_vb_end_step(s:ints, i:int) -> ints =
  let p = r(s, 40) + i in let e = r(s, 25) in
  (r(s, 41) == -1 && p < e && at(s, p) == 34) ? w(s, 41, p) : s;

fn vb_chk_finish(s:ints) -> ints =
  let in_n = r(s, 44) in let cnt = r(s, 42) in
  let bad_wh = ((cnt == 3 || cnt == 4) && (r(s, 45) == 1 || r(s, 46) == 0)) ? 1 : 0 in
  let s1 = (in_n == 1 && bad_wh == 1) ? w(s, 43, 0) : s in
  w(s1, 44, 0);

fn vb_num_start(s:ints, ch:int) -> ints =
  let s0 = w(w(w(s, 42, r(s, 42) + 1), 44, 1), 47, 0) in
  ch == 45 ? w(w(s0, 45, 1), 46, 0) : (is_dig(ch) == 1 ? w(w(s0, 45, 0), 46, ch != 48 ? 1 : 0) : w(s0, 43, 0));

fn vb_num_cont(s:ints, ch:int) -> ints =
  is_dig(ch) == 1 ? (ch != 48 ? w(s, 46, 1) : s) : ((ch == 46 && r(s, 47) == 0) ? w(s, 47, 1) : w(s, 43, 0));

fn vb_char_step(s:ints, i:int) -> ints =
  let p = r(s, 40) + i in let e = r(s, 41) in
  let ch = p < e ? at(s, p) : 0 in
  let is_sep = (ch == 32 || ch == 44 || ch == 9) ? 1 : 0 in
  (p >= e || r(s, 43) == 0) ? s : (is_sep == 1 ? vb_chk_finish(s) : (r(s, 44) == 0 ? vb_num_start(s, ch) : vb_num_cont(s, ch)));

fn m_tag_svg(s:ints, p:int, n:int) -> int =
  (p + 4 <= n && at(s,p)==115 && at(s,p+1)==118 && at(s,p+2)==103 && is_delim(at(s,p+3))==1) ? 103 : 0;
fn m_tag_g(s:ints, p:int, n:int) -> int =
  (p + 2 <= n && at(s,p)==103 && is_delim(at(s,p+1))==1) ? 201 : 0;
fn m_tag_path(s:ints, p:int, n:int) -> int =
  (p + 5 <= n && at(s,p)==112 && at(s,p+1)==97 && at(s,p+2)==116 && at(s,p+3)==104 && is_delim(at(s,p+4))==1) ? 304 : 0;
fn m_tag_rect(s:ints, p:int, n:int) -> int =
  (p + 5 <= n && at(s,p)==114 && at(s,p+1)==101 && at(s,p+2)==99 && at(s,p+3)==116 && is_delim(at(s,p+4))==1) ? 404 : 0;
fn m_tag_circle(s:ints, p:int, n:int) -> int =
  (p + 7 <= n && at(s,p)==99 && at(s,p+1)==105 && at(s,p+2)==114 && at(s,p+3)==99 && at(s,p+4)==108 && at(s,p+5)==101 && is_delim(at(s,p+6))==1) ? 506 : 0;
fn m_tag_line(s:ints, p:int, n:int) -> int =
  (p + 5 <= n && at(s,p)==108 && at(s,p+1)==105 && at(s,p+2)==110 && at(s,p+3)==101 && is_delim(at(s,p+4))==1) ? 604 : 0;
fn m_tag_polyline(s:ints, p:int, n:int) -> int =
  (p + 9 <= n && at(s,p)==112 && at(s,p+1)==111 && at(s,p+2)==108 && at(s,p+3)==121 && at(s,p+4)==108 && at(s,p+5)==105 && at(s,p+6)==110 && at(s,p+7)==101 && is_delim(at(s,p+8))==1) ? 708 : 0;
fn m_tag_polygon(s:ints, p:int, n:int) -> int =
  (p + 8 <= n && at(s,p)==112 && at(s,p+1)==111 && at(s,p+2)==108 && at(s,p+3)==121 && at(s,p+4)==103 && at(s,p+5)==111 && at(s,p+6)==110 && is_delim(at(s,p+7))==1) ? 807 : 0;
fn m_tag_title(s:ints, p:int, n:int) -> int =
  (p + 6 <= n && at(s,p)==116 && at(s,p+1)==105 && at(s,p+2)==116 && at(s,p+3)==108 && at(s,p+4)==101 && is_delim(at(s,p+5))==1) ? 905 : 0;
fn m_tag_defs(s:ints, p:int, n:int) -> int =
  (p + 5 <= n && at(s,p)==100 && at(s,p+1)==101 && at(s,p+2)==102 && at(s,p+3)==115 && is_delim(at(s,p+4))==1) ? 1004 : 0;

fn match_tag(s:ints, p:int, n:int) -> int =
  let t1 = m_tag_svg(s, p, n) in let t2 = t1 != 0 ? t1 : m_tag_g(s, p, n) in
  let t3 = t2 != 0 ? t2 : m_tag_path(s, p, n) in let t4 = t3 != 0 ? t3 : m_tag_rect(s, p, n) in
  let t5 = t4 != 0 ? t4 : m_tag_circle(s, p, n) in let t6 = t5 != 0 ? t5 : m_tag_line(s, p, n) in
  let t7 = t6 != 0 ? t6 : m_tag_polyline(s, p, n) in let t8 = t7 != 0 ? t7 : m_tag_polygon(s, p, n) in
  let t9 = t8 != 0 ? t8 : m_tag_title(s, p, n) in t9 != 0 ? t9 : m_tag_defs(s, p, n);

fn set_t_err(s:ints, code:int) -> ints = w(w(s, 54, code), 55, 1);
fn commit_close(s:ints, sp:int, tid:int, next_p:int) -> ints =
  let s1 = w(w(s, 53, sp - 1), 52, next_p) in
  (sp - 1 == 0 && tid == 1) ? w(s1, 57, 1) : s1;
fn handle_close_tag(s:ints, p:int, n:int) -> ints =
  let tv = match_tag(s, p + 2, n) in let tid = tv / 100 in let tlen = tv % 100 in
  let sp = r(s, 53) in let top = sp > 0 ? r(s, 100 + sp - 1) : 0 in
  let gt_ok = (p + 2 + tlen < n && at(s, p + 2 + tlen) == 62) ? 1 : 0 in
  tv == 0 ? set_t_err(s, 9) : ((sp == 0 || top != tid || gt_ok == 0) ? set_t_err(s, 8) : commit_close(s, sp, tid, p + 3 + tlen));
fn push_open_tag(s:ints, tid:int, sp:int, next_p:int) -> ints =
  sp >= 15 ? set_t_err(s, 7) : w(w(w(s, 100 + sp, tid), 53, sp + 1), 52, next_p);

fn tag_scan_step(s:ints, i:int) -> ints =
  let done = r(s, 55) in let p = r(s, 52) in let n = r(s, 16) in let in_tag = r(s, 56) in
  let ch = p < n ? at(s, p) : 0 in let next_ch = (p + 1 < n) ? at(s, p + 1) : 0 in
  let prev_ch = p > 0 ? at(s, p - 1) : 0 in let rc = r(s, 57) in
  let tv = (ch == 60 && next_ch != 47) ? match_tag(s, p + 1, n) : 0 in
  done != 0 ? s :
    (p >= n ? ((r(s, 53) == 0 && rc == 1 && in_tag == 0) ? w(s, 55, 1) : set_t_err(s, r(s, 53) > 0 ? 7 : 8)) :
      (in_tag == 1 ?
        (ch == 62 ? w(w(w(s, 56, 0), 52, p + 1), 53, prev_ch == 47 ? (r(s, 53) - 1) : r(s, 53)) : w(s, 52, p + 1)) :
        (ch == 60 ?
          (rc == 1 ? set_t_err(s, 8) :
            (next_ch == 47 ? handle_close_tag(s, p, n) :
              (tv == 0 ? set_t_err(s, 9) : w(push_open_tag(s, tv / 100, r(s, 53), p + 1 + (tv % 100)), 56, 1)))) :
          ((rc == 1 && is_ws(ch) == 0) ? set_t_err(s, 8) : w(s, 52, p + 1)))));

fn skip_ws_step(s:ints, i:int) -> ints =
  let p = r(s, 17) in (p < r(s, 16) && is_ws(at(s, p)) == 1) ? w(s, 17, p + 1) : s;
fn find_xmldecl_end_step(s:ints, i:int) -> ints =
  let p = r(s, 17) + i in let n = r(s, 16) in
  (r(s, 25) == -1 && p + 1 < n && at(s, p) == 63 && at(s, p + 1) == 62) ? w(s, 25, p + 2) : s;
fn m_xmldecl(s:ints, p:int, n:int) -> int =
  (p + 5 <= n && at(s,p)==60 && at(s,p+1)==63 && at(s,p+2)==120 && at(s,p+3)==109 && at(s,p+4)==108) ? 1 : 0;
fn skip_xmldecl(s:ints) -> ints =
  let s1 = iterate(find_xmldecl_end_step, 64, w(s, 25, -1)) in
  let endp = r(s1, 25) in
  endp < 0 ? w(w(s1, 18, 3), 19, 1) : iterate(skip_ws_step, 16, w(s1, 17, endp));

fn svg_stage1(s:ints) -> ints =
  let n = r(s, 16) in
  let s0 = iterate(skip_ws_step, 16, s) in
  let s1 = m_xmldecl(s0, r(s0, 17), n) == 1 ? skip_xmldecl(s0) : s0 in
  let p = r(s1, 17) in
  let is_root = (p + 5 <= n && at(s1, p) == 60 && m_tag_svg(s1, p + 1, n) == 103) ? 1 : 0 in
  let s2 = (r(s1, 19) == 0 && is_root == 0) ? w(w(s1, 18, 4), 19, 1) : s1 in
  let s3 = w(s2, 25, -1) in
  let s4 = r(s3, 19) == 0 ? iterate(find_gt_step, 128, s3) : s3 in
  let s5 = (r(s4, 19) == 0 && r(s4, 25) < 0) ? w(w(s4, 18, 7), 19, 1) : s4 in
  let s6 = r(s5, 19) == 0 ? iterate(find_xmlns_step, 128, s5) : s5 in
  (r(s6, 19) == 0 && r(s6, 23) == 0) ? w(w(s6, 18, 5), 19, 1) : s6;
fn svg_stage2a(s:ints) -> ints =
  let s8 = w(w(s, 40, -1), 41, -1) in
  let s9 = r(s8, 19) == 0 ? iterate(find_vb_pos_step, 128, s8) : s8 in
  let s10 = (r(s9, 19) == 0 && r(s9, 40) < 0) ? w(w(s9, 18, 6), 19, 1) : s9 in
  let s11 = r(s10, 19) == 0 ? iterate(find_vb_end_step, 48, s10) : s10 in
  (r(s11, 19) == 0 && r(s11, 41) < 0) ? w(w(s11, 18, 6), 19, 1) : s11;
fn svg_stage2b(s:ints) -> ints =
  let s13 = w(w(w(w(w(w(s, 42, 0), 43, 1), 44, 0), 45, 0), 46, 0), 47, 0) in
  let s14 = r(s13, 19) == 0 ? iterate(vb_char_step, 48, s13) : s13 in
  let s15 = r(s14, 19) == 0 ? vb_chk_finish(s14) : s14 in
  (r(s15, 19) == 0 && (r(s15, 43) == 0 || r(s15, 42) != 4)) ? w(w(s15, 18, 6), 19, 1) : s15;
fn svg_stage3(s:ints) -> ints =
  let s17 = w(w(w(w(w(w(s, 52, r(s, 17)), 53, 0), 54, 0), 55, 0), 56, 0), 57, 0) in
  let s18 = r(s17, 19) == 0 ? iterate(tag_scan_step, 256, s17) : s17 in
  r(s18, 19) != 0 ? s18 : (r(s18, 54) != 0 ? w(w(s18, 18, r(s18, 54)), 19, 1) : s18);
fn svg_validate_body(s:ints) -> ints =
  let a1 = svg_stage1(s) in
  let a2 = r(a1, 19) == 0 ? svg_stage2a(a1) : a1 in
  let a3 = r(a2, 19) == 0 ? svg_stage2b(a2) : a2 in
  r(a3, 19) == 0 ? svg_stage3(a3) : a3;

fn svg_validate(s:ints, blen:int) -> ints =
  let s0 = w(w(w(w(w(w(w(w(s, 16, blen), 17, 0), 18, 0), 19, 0), 23, 0), 24, 0), 25, -1), 30, 0) in
  let s1 = (blen < 10 || blen > 256) ? w(w(s0, 18, 1), 19, 1) : s0 in
  let s2 = r(s1, 19) == 0 ? iterate(sec_step, 256, s1) : s1 in
  let s3 = (r(s2, 19) == 0 && r(s2, 30) == 1) ? w(w(s2, 18, 2), 19, 1) : s2 in
  r(s3, 19) == 0 ? svg_validate_body(s3) : s3;

fn rec_vec(s:ints, idx:int, got:int, exp:int) -> ints =
  let ok = got == exp ? 1 : 0 in
  let s1 = w(s, 300 + idx, ok == 1 ? 0 : (got * 100 + exp + 1)) in
  w(s1, 4, r(s1, 4) + ok);
fn run_vec(s:ints, idx:int, blen:int, exp:int) -> ints =
  let sr = svg_validate(s, blen) in rec_vec(sr, idx, r(sr, 18), exp);

fn wr_open(s:ints, base:int) -> ints =
  let o_0 = wr8(s, base + 0, 60, 115, 118, 103, 32, 120, 109, 108) in
  let o_8 = wr8(o_0, base + 8, 110, 115, 61, 34, 104, 116, 116, 112) in
  let o_16 = wr8(o_8, base + 16, 58, 47, 47, 119, 119, 119, 46, 119) in
  let o_24 = wr8(o_16, base + 24, 51, 46, 111, 114, 103, 47, 50, 48) in
  let o_32 = wr8(o_24, base + 32, 48, 48, 47, 115, 118, 103, 34, 32) in
  let o_40 = wr8(o_32, base + 40, 118, 105, 101, 119, 66, 111, 120, 61) in
  let o_48 = wr8(o_40, base + 48, 34, 48, 32, 48, 32, 49, 48, 48) in
  let o_56 = w(o_48, base + 56, 32) in
  let o_57 = w(o_56, base + 57, 49) in
  let o_58 = w(o_57, base + 58, 48) in
  let o_59 = w(o_58, base + 59, 48) in
  let o_60 = w(o_59, base + 60, 34) in
  let o_61 = w(o_60, base + 61, 62) in
  o_61;
fn wr_close(s:ints, p:int) -> ints =
  w(w(w(w(w(w(s, p, 60), p+1, 47), p+2, 115), p+3, 118), p+4, 103), p+5, 62);

fn t0(s:ints) -> ints =
  let op0 = wr_open(s, 400) in
  let cl0 = wr_close(op0, 462) in
  run_vec(cl0, 0, 68, 0);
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
  let op1 = wr_open(p1_37, 438) in
  let cl1 = wr_close(op1, 500) in
  run_vec(cl1, 1, 106, 0);
fn t2(s:ints) -> ints =
  let p2_0 = w(s, 400, 32) in
  let p2_1 = w(p2_0, 401, 32) in
  let p2_2 = w(p2_1, 402, 13) in
  let p2_3 = w(p2_2, 403, 10) in
  let op2 = wr_open(p2_3, 404) in
  let cl2 = wr_close(op2, 466) in
  let sf2_0 = w(cl2, 472, 13) in
  let sf2_1 = w(sf2_0, 473, 10) in
  let sf2_2 = w(sf2_1, 474, 32) in
  let sf2_3 = w(sf2_2, 475, 32) in
  run_vec(sf2_3, 2, 76, 0);
fn t3(s:ints) -> ints =
  let r3_0 = wr8(s, 400, 60, 115, 118, 103, 32, 120, 109, 108) in
  let r3_8 = wr8(r3_0, 408, 110, 115, 61, 34, 104, 116, 116, 112) in
  let r3_16 = wr8(r3_8, 416, 58, 47, 47, 119, 119, 119, 46, 119) in
  let r3_24 = wr8(r3_16, 424, 51, 46, 111, 114, 103, 47, 50, 48) in
  let r3_32 = wr8(r3_24, 432, 48, 48, 47, 115, 118, 103, 34, 32) in
  let r3_40 = wr8(r3_32, 440, 118, 105, 101, 119, 66, 111, 120, 61) in
  let r3_48 = wr8(r3_40, 448, 34, 45, 49, 48, 32, 45, 50, 48) in
  let r3_56 = wr8(r3_48, 456, 32, 53, 48, 32, 54, 48, 34, 62) in
  let r3_64 = w(r3_56, 464, 60) in
  let r3_65 = w(r3_64, 465, 47) in
  let r3_66 = w(r3_65, 466, 115) in
  let r3_67 = w(r3_66, 467, 118) in
  let r3_68 = w(r3_67, 468, 103) in
  let r3_69 = w(r3_68, 469, 62) in
  run_vec(r3_69, 3, 70, 0);
fn t4(s:ints) -> ints =
  let r4_0 = wr8(s, 400, 60, 115, 118, 103, 32, 120, 109, 108) in
  let r4_8 = wr8(r4_0, 408, 110, 115, 61, 34, 104, 116, 116, 112) in
  let r4_16 = wr8(r4_8, 416, 58, 47, 47, 119, 119, 119, 46, 119) in
  let r4_24 = wr8(r4_16, 424, 51, 46, 111, 114, 103, 47, 50, 48) in
  let r4_32 = wr8(r4_24, 432, 48, 48, 47, 115, 118, 103, 34, 32) in
  let r4_40 = wr8(r4_32, 440, 118, 105, 101, 119, 66, 111, 120, 61) in
  let r4_48 = wr8(r4_40, 448, 34, 48, 46, 53, 32, 48, 46, 53) in
  let r4_56 = wr8(r4_48, 456, 32, 49, 48, 46, 53, 32, 50, 48) in
  let r4_64 = wr8(r4_56, 464, 46, 50, 53, 34, 62, 60, 47, 115) in
  let r4_72 = w(r4_64, 472, 118) in
  let r4_73 = w(r4_72, 473, 103) in
  let r4_74 = w(r4_73, 474, 62) in
  run_vec(r4_74, 4, 75, 0);
fn t5(s:ints) -> ints =
  let op5 = wr_open(s, 400) in
  let in5_0 = wr8(op5, 462, 60, 103, 62, 60, 114, 101, 99, 116) in
  let in5_8 = wr8(in5_0, 470, 32, 120, 61, 34, 48, 34, 32, 119) in
  let in5_16 = wr8(in5_8, 478, 105, 100, 116, 104, 61, 34, 49, 48) in
  let in5_24 = wr8(in5_16, 486, 34, 32, 104, 101, 105, 103, 104, 116) in
  let in5_32 = wr8(in5_24, 494, 61, 34, 49, 48, 34, 47, 62, 60) in
  let in5_40 = w(in5_32, 502, 47) in
  let in5_41 = w(in5_40, 503, 103) in
  let in5_42 = w(in5_41, 504, 62) in
  let cl5 = wr_close(in5_42, 505) in
  run_vec(cl5, 5, 111, 0);
fn t6(s:ints) -> ints =
  let op6 = wr_open(s, 400) in
  let in6_0 = wr8(op6, 462, 60, 112, 97, 116, 104, 32, 100, 61) in
  let in6_8 = wr8(in6_0, 470, 34, 77, 48, 32, 48, 34, 47, 62) in
  let in6_16 = wr8(in6_8, 478, 60, 99, 105, 114, 99, 108, 101, 32) in
  let in6_24 = w(in6_16, 486, 114) in
  let in6_25 = w(in6_24, 487, 61) in
  let in6_26 = w(in6_25, 488, 34) in
  let in6_27 = w(in6_26, 489, 53) in
  let in6_28 = w(in6_27, 490, 34) in
  let in6_29 = w(in6_28, 491, 47) in
  let in6_30 = w(in6_29, 492, 62) in
  let cl6 = wr_close(in6_30, 493) in
  run_vec(cl6, 6, 99, 0);
fn t7(s:ints) -> ints =
  let op7 = wr_open(s, 400) in
  let in7_0 = wr8(op7, 462, 60, 108, 105, 110, 101, 47, 62, 60) in
  let in7_8 = wr8(in7_0, 470, 112, 111, 108, 121, 108, 105, 110, 101) in
  let in7_16 = wr8(in7_8, 478, 47, 62, 60, 112, 111, 108, 121, 103) in
  let in7_24 = w(in7_16, 486, 111) in
  let in7_25 = w(in7_24, 487, 110) in
  let in7_26 = w(in7_25, 488, 47) in
  let in7_27 = w(in7_26, 489, 62) in
  let cl7 = wr_close(in7_27, 490) in
  run_vec(cl7, 7, 96, 0);
fn t8(s:ints) -> ints =
  let op8 = wr_open(s, 400) in
  let in8_0 = wr8(op8, 462, 60, 116, 105, 116, 108, 101, 62, 76) in
  let in8_8 = wr8(in8_0, 470, 111, 103, 111, 60, 47, 116, 105, 116) in
  let in8_16 = wr8(in8_8, 478, 108, 101, 62, 60, 100, 101, 102, 115) in
  let in8_24 = wr8(in8_16, 486, 62, 60, 103, 62, 60, 47, 103, 62) in
  let in8_32 = w(in8_24, 494, 60) in
  let in8_33 = w(in8_32, 495, 47) in
  let in8_34 = w(in8_33, 496, 100) in
  let in8_35 = w(in8_34, 497, 101) in
  let in8_36 = w(in8_35, 498, 102) in
  let in8_37 = w(in8_36, 499, 115) in
  let in8_38 = w(in8_37, 500, 62) in
  let cl8 = wr_close(in8_38, 501) in
  run_vec(cl8, 8, 107, 0);
fn t9(s:ints) -> ints =
  let r9_0 = wr8(s, 400, 60, 115, 118, 103, 32, 118, 105, 101) in
  let r9_8 = wr8(r9_0, 408, 119, 66, 111, 120, 61, 34, 48, 32) in
  let r9_16 = wr8(r9_8, 416, 48, 32, 49, 48, 48, 32, 49, 48) in
  let r9_24 = wr8(r9_16, 424, 48, 34, 32, 120, 109, 108, 110, 115) in
  let r9_32 = wr8(r9_24, 432, 61, 34, 104, 116, 116, 112, 58, 47) in
  let r9_40 = wr8(r9_32, 440, 47, 119, 119, 119, 46, 119, 51, 46) in
  let r9_48 = wr8(r9_40, 448, 111, 114, 103, 47, 50, 48, 48, 48) in
  let r9_56 = wr8(r9_48, 456, 47, 115, 118, 103, 34, 62, 60, 47) in
  let r9_64 = w(r9_56, 464, 115) in
  let r9_65 = w(r9_64, 465, 118) in
  let r9_66 = w(r9_65, 466, 103) in
  let r9_67 = w(r9_66, 467, 62) in
  run_vec(r9_67, 9, 68, 0);
fn t10(s:ints) -> ints =
  let b0 = wr_close(wr_open(s, 400), 462) in
  let p10_0 = w(b0, 450, 44) in
  let p10_1 = w(p10_0, 452, 44) in
  let p10_2 = w(p10_1, 456, 44) in
  run_vec(p10_2, 10, 68, 0);
fn t11(s:ints) -> ints =
  let op11 = wr_open(s, 400) in
  let in11_0 = wr8(op11, 462, 60, 114, 101, 99, 116, 62, 60, 47) in
  let in11_8 = wr8(in11_0, 470, 114, 101, 99, 116, 62, 60, 99, 105) in
  let in11_16 = wr8(in11_8, 478, 114, 99, 108, 101, 62, 60, 47, 99) in
  let in11_24 = w(in11_16, 486, 105) in
  let in11_25 = w(in11_24, 487, 114) in
  let in11_26 = w(in11_25, 488, 99) in
  let in11_27 = w(in11_26, 489, 108) in
  let in11_28 = w(in11_27, 490, 101) in
  let in11_29 = w(in11_28, 491, 62) in
  let cl11 = wr_close(in11_29, 492) in
  run_vec(cl11, 11, 98, 0);
fn t12(s:ints) -> ints =
  run_vec(s, 12, 0, 1);
fn t13(s:ints) -> ints =
  let r13_0 = w(s, 400, 60) in
  let r13_1 = w(r13_0, 401, 115) in
  let r13_2 = w(r13_1, 402, 118) in
  let r13_3 = w(r13_2, 403, 103) in
  let r13_4 = w(r13_3, 404, 47) in
  let r13_5 = w(r13_4, 405, 62) in
  run_vec(r13_5, 13, 6, 1);
fn t14(s:ints) -> ints =
  let op14 = wr_open(s, 400) in
  let in14_0 = wr8(op14, 462, 60, 115, 99, 114, 105, 112, 116, 62) in
  let in14_8 = wr8(in14_0, 470, 97, 108, 101, 114, 116, 40, 49, 41) in
  let in14_16 = wr8(in14_8, 478, 60, 47, 115, 99, 114, 105, 112, 116) in
  let in14_24 = w(in14_16, 486, 62) in
  let cl14 = wr_close(in14_24, 487) in
  run_vec(cl14, 14, 93, 2);
fn t15(s:ints) -> ints =
  let op15 = wr_open(s, 400) in
  let in15_0 = wr8(op15, 462, 60, 83, 67, 82, 73, 80, 84, 62) in
  let in15_8 = wr8(in15_0, 470, 60, 47, 83, 67, 82, 73, 80, 84) in
  let in15_16 = w(in15_8, 478, 62) in
  let cl15 = wr_close(in15_16, 479) in
  run_vec(cl15, 15, 85, 2);
fn t16(s:ints) -> ints =
  let op16 = wr_open(s, 400) in
  let in16_0 = wr8(op16, 462, 60, 102, 111, 114, 101, 105, 103, 110) in
  let in16_8 = wr8(in16_0, 470, 79, 98, 106, 101, 99, 116, 47, 62) in
  let cl16 = wr_close(in16_8, 478) in
  run_vec(cl16, 16, 84, 2);
fn t17(s:ints) -> ints =
  let op17 = wr_open(s, 400) in
  let in17_0 = wr8(op17, 462, 60, 103, 32, 111, 110, 108, 111, 97) in
  let in17_8 = wr8(in17_0, 470, 100, 61, 34, 120, 40, 41, 34, 62) in
  let in17_16 = w(in17_8, 478, 60) in
  let in17_17 = w(in17_16, 479, 47) in
  let in17_18 = w(in17_17, 480, 103) in
  let in17_19 = w(in17_18, 481, 62) in
  let cl17 = wr_close(in17_19, 482) in
  run_vec(cl17, 17, 88, 2);
fn t18(s:ints) -> ints =
  let op18 = wr_open(s, 400) in
  let in18_0 = wr8(op18, 462, 60, 103, 32, 79, 78, 76, 79, 65) in
  let in18_8 = wr8(in18_0, 470, 68, 61, 34, 120, 40, 41, 34, 62) in
  let in18_16 = w(in18_8, 478, 60) in
  let in18_17 = w(in18_16, 479, 47) in
  let in18_18 = w(in18_17, 480, 103) in
  let in18_19 = w(in18_18, 481, 62) in
  let cl18 = wr_close(in18_19, 482) in
  run_vec(cl18, 18, 88, 2);
fn t19(s:ints) -> ints =
  let op19 = wr_open(s, 400) in
  let in19_0 = wr8(op19, 462, 60, 114, 101, 99, 116, 32, 111, 110) in
  let in19_8 = wr8(in19_0, 470, 99, 108, 105, 99, 107, 61, 34, 120) in
  let in19_16 = w(in19_8, 478, 40) in
  let in19_17 = w(in19_16, 479, 41) in
  let in19_18 = w(in19_17, 480, 34) in
  let in19_19 = w(in19_18, 481, 47) in
  let in19_20 = w(in19_19, 482, 62) in
  let cl19 = wr_close(in19_20, 483) in
  run_vec(cl19, 19, 89, 2);
fn t20(s:ints) -> ints =
  let op20 = wr_open(s, 400) in
  let in20_0 = wr8(op20, 462, 60, 114, 101, 99, 116, 32, 111, 110) in
  let in20_8 = wr8(in20_0, 470, 101, 114, 114, 111, 114, 61, 34, 120) in
  let in20_16 = w(in20_8, 478, 40) in
  let in20_17 = w(in20_16, 479, 41) in
  let in20_18 = w(in20_17, 480, 34) in
  let in20_19 = w(in20_18, 481, 47) in
  let in20_20 = w(in20_19, 482, 62) in
  let cl20 = wr_close(in20_20, 483) in
  run_vec(cl20, 20, 89, 2);
fn t21(s:ints) -> ints =
  let op21 = wr_open(s, 400) in
  let in21_0 = wr8(op21, 462, 60, 112, 97, 116, 104, 32, 100, 61) in
  let in21_8 = wr8(in21_0, 470, 34, 106, 97, 118, 97, 115, 99, 114) in
  let in21_16 = wr8(in21_8, 478, 105, 112, 116, 58, 97, 108, 101, 114) in
  let in21_24 = w(in21_16, 486, 116) in
  let in21_25 = w(in21_24, 487, 40) in
  let in21_26 = w(in21_25, 488, 49) in
  let in21_27 = w(in21_26, 489, 41) in
  let in21_28 = w(in21_27, 490, 34) in
  let in21_29 = w(in21_28, 491, 47) in
  let in21_30 = w(in21_29, 492, 62) in
  let cl21 = wr_close(in21_30, 493) in
  run_vec(cl21, 21, 99, 2);
fn t22(s:ints) -> ints =
  let op22 = wr_open(s, 400) in
  let in22_0 = wr8(op22, 462, 60, 112, 97, 116, 104, 32, 100, 61) in
  let in22_8 = wr8(in22_0, 470, 34, 74, 65, 86, 65, 83, 67, 82) in
  let in22_16 = wr8(in22_8, 478, 73, 80, 84, 58, 118, 111, 105, 100) in
  let in22_24 = w(in22_16, 486, 40) in
  let in22_25 = w(in22_24, 487, 48) in
  let in22_26 = w(in22_25, 488, 41) in
  let in22_27 = w(in22_26, 489, 34) in
  let in22_28 = w(in22_27, 490, 47) in
  let in22_29 = w(in22_28, 491, 62) in
  let cl22 = wr_close(in22_29, 492) in
  run_vec(cl22, 22, 98, 2);
fn t23(s:ints) -> ints =
  let p23_0 = wr8(s, 400, 60, 33, 69, 78, 84, 73, 84, 89) in
  let p23_8 = wr8(p23_0, 408, 32, 120, 120, 101, 32, 34, 120, 34) in
  let p23_16 = w(p23_8, 416, 62) in
  let op23 = wr_open(p23_16, 417) in
  let cl23 = wr_close(op23, 479) in
  run_vec(cl23, 23, 85, 2);
fn t24(s:ints) -> ints =
  let p24_0 = wr8(s, 400, 60, 63, 120, 109, 108, 32, 118, 101) in
  let p24_8 = wr8(p24_0, 408, 114, 115, 105, 111, 110, 61, 34, 49) in
  let p24_16 = w(p24_8, 416, 46) in
  let p24_17 = w(p24_16, 417, 48) in
  let p24_18 = w(p24_17, 418, 34) in
  let op24 = wr_open(p24_18, 419) in
  let cl24 = wr_close(op24, 481) in
  run_vec(cl24, 24, 87, 3);
fn t25(s:ints) -> ints =
  let r25_0 = wr8(s, 400, 60, 104, 116, 109, 108, 62, 60, 98) in
  let r25_8 = wr8(r25_0, 408, 111, 100, 121, 62, 104, 101, 108, 108) in
  let r25_16 = wr8(r25_8, 416, 111, 60, 47, 98, 111, 100, 121, 62) in
  let r25_24 = w(r25_16, 424, 60) in
  let r25_25 = w(r25_24, 425, 47) in
  let r25_26 = w(r25_25, 426, 104) in
  let r25_27 = w(r25_26, 427, 116) in
  let r25_28 = w(r25_27, 428, 109) in
  let r25_29 = w(r25_28, 429, 108) in
  let r25_30 = w(r25_29, 430, 62) in
  run_vec(r25_30, 25, 31, 4);
fn t26(s:ints) -> ints =
  let r26_0 = wr8(s, 400, 104, 101, 108, 108, 111, 32, 119, 111) in
  let r26_8 = wr8(r26_0, 408, 114, 108, 100, 32, 49, 50, 51, 52) in
  let r26_16 = w(r26_8, 416, 53) in
  run_vec(r26_16, 26, 17, 4);
fn t27(s:ints) -> ints =
  let r27_0 = wr8(s, 400, 60, 115, 118, 103, 32, 118, 105, 101) in
  let r27_8 = wr8(r27_0, 408, 119, 66, 111, 120, 61, 34, 48, 32) in
  let r27_16 = wr8(r27_8, 416, 48, 32, 49, 48, 48, 32, 49, 48) in
  let r27_24 = wr8(r27_16, 424, 48, 34, 62, 60, 47, 115, 118, 103) in
  let r27_32 = w(r27_24, 432, 62) in
  run_vec(r27_32, 27, 33, 5);
fn t28(s:ints) -> ints =
  let b0 = wr_close(wr_open(s, 400), 462) in
  let p28_0 = w(b0, 435, 120) in
  run_vec(p28_0, 28, 68, 5);
fn t29(s:ints) -> ints =
  let r29_0 = wr8(s, 400, 60, 115, 118, 103, 32, 120, 109, 108) in
  let r29_8 = wr8(r29_0, 408, 110, 115, 61, 34, 104, 116, 116, 112) in
  let r29_16 = wr8(r29_8, 416, 58, 47, 47, 119, 119, 119, 46, 119) in
  let r29_24 = wr8(r29_16, 424, 51, 46, 111, 114, 103, 47, 50, 48) in
  let r29_32 = wr8(r29_24, 432, 48, 48, 47, 115, 118, 103, 120, 34) in
  let r29_40 = wr8(r29_32, 440, 32, 118, 105, 101, 119, 66, 111, 120) in
  let r29_48 = wr8(r29_40, 448, 61, 34, 48, 32, 48, 32, 49, 48) in
  let r29_56 = wr8(r29_48, 456, 48, 32, 49, 48, 48, 34, 62, 60) in
  let r29_64 = w(r29_56, 464, 47) in
  let r29_65 = w(r29_64, 465, 115) in
  let r29_66 = w(r29_65, 466, 118) in
  let r29_67 = w(r29_66, 467, 103) in
  let r29_68 = w(r29_67, 468, 62) in
  run_vec(r29_68, 29, 69, 5);
fn t30(s:ints) -> ints =
  let r30_0 = wr8(s, 400, 60, 115, 118, 103, 32, 120, 109, 108) in
  let r30_8 = wr8(r30_0, 408, 110, 115, 61, 34, 104, 116, 116, 112) in
  let r30_16 = wr8(r30_8, 416, 58, 47, 47, 119, 119, 119, 46, 119) in
  let r30_24 = wr8(r30_16, 424, 51, 46, 111, 114, 103, 47, 50, 48) in
  let r30_32 = wr8(r30_24, 432, 48, 48, 47, 115, 118, 103, 34, 62) in
  let r30_40 = w(r30_32, 440, 60) in
  let r30_41 = w(r30_40, 441, 47) in
  let r30_42 = w(r30_41, 442, 115) in
  let r30_43 = w(r30_42, 443, 118) in
  let r30_44 = w(r30_43, 444, 103) in
  let r30_45 = w(r30_44, 445, 62) in
  run_vec(r30_45, 30, 46, 6);
fn t31(s:ints) -> ints =
  let r31_0 = wr8(s, 400, 60, 115, 118, 103, 32, 120, 109, 108) in
  let r31_8 = wr8(r31_0, 408, 110, 115, 61, 34, 104, 116, 116, 112) in
  let r31_16 = wr8(r31_8, 416, 58, 47, 47, 119, 119, 119, 46, 119) in
  let r31_24 = wr8(r31_16, 424, 51, 46, 111, 114, 103, 47, 50, 48) in
  let r31_32 = wr8(r31_24, 432, 48, 48, 47, 115, 118, 103, 34, 32) in
  let r31_40 = wr8(r31_32, 440, 118, 105, 101, 119, 66, 111, 120, 61) in
  let r31_48 = wr8(r31_40, 448, 34, 48, 32, 48, 32, 49, 48, 48) in
  let r31_56 = wr8(r31_48, 456, 34, 62, 60, 47, 115, 118, 103, 62) in
  run_vec(r31_56, 31, 64, 6);
fn t32(s:ints) -> ints =
  let r32_0 = wr8(s, 400, 60, 115, 118, 103, 32, 120, 109, 108) in
  let r32_8 = wr8(r32_0, 408, 110, 115, 61, 34, 104, 116, 116, 112) in
  let r32_16 = wr8(r32_8, 416, 58, 47, 47, 119, 119, 119, 46, 119) in
  let r32_24 = wr8(r32_16, 424, 51, 46, 111, 114, 103, 47, 50, 48) in
  let r32_32 = wr8(r32_24, 432, 48, 48, 47, 115, 118, 103, 34, 32) in
  let r32_40 = wr8(r32_32, 440, 118, 105, 101, 119, 66, 111, 120, 61) in
  let r32_48 = wr8(r32_40, 448, 34, 48, 32, 48, 32, 49, 48, 48) in
  let r32_56 = wr8(r32_48, 456, 32, 49, 48, 48, 32, 53, 34, 62) in
  let r32_64 = w(r32_56, 464, 60) in
  let r32_65 = w(r32_64, 465, 47) in
  let r32_66 = w(r32_65, 466, 115) in
  let r32_67 = w(r32_66, 467, 118) in
  let r32_68 = w(r32_67, 468, 103) in
  let r32_69 = w(r32_68, 469, 62) in
  run_vec(r32_69, 32, 70, 6);
fn t33(s:ints) -> ints =
  let b0 = wr_close(wr_open(s, 400), 462) in
  let p33_0 = w(b0, 453, 48) in
  let p33_1 = w(p33_0, 454, 32) in
  let p33_2 = w(p33_1, 455, 32) in
  run_vec(p33_2, 33, 68, 6);
fn t34(s:ints) -> ints =
  let b0 = wr_close(wr_open(s, 400), 462) in
  let p34_0 = w(b0, 457, 48) in
  let p34_1 = w(p34_0, 458, 32) in
  let p34_2 = w(p34_1, 459, 32) in
  run_vec(p34_2, 34, 68, 6);
fn t35(s:ints) -> ints =
  let b0 = wr_close(wr_open(s, 400), 462) in
  let p35_0 = w(b0, 453, 45) in
  run_vec(p35_0, 35, 68, 6);
fn t36(s:ints) -> ints =
  let b0 = wr_close(wr_open(s, 400), 462) in
  let p36_0 = w(b0, 457, 45) in
  run_vec(p36_0, 36, 68, 6);
fn t37(s:ints) -> ints =
  let b0 = wr_close(wr_open(s, 400), 462) in
  let p37_0 = w(b0, 453, 97) in
  let p37_1 = w(p37_0, 454, 98) in
  let p37_2 = w(p37_1, 455, 99) in
  run_vec(p37_2, 37, 68, 6);
fn t38(s:ints) -> ints =
  let op38 = wr_open(s, 400) in
  run_vec(op38, 38, 62, 7);
fn t39(s:ints) -> ints =
  let op39 = wr_open(s, 400) in
  let in39_0 = w(op39, 462, 60) in
  let in39_1 = w(in39_0, 463, 103) in
  let in39_2 = w(in39_1, 464, 62) in
  let cl39 = wr_close(in39_2, 465) in
  run_vec(cl39, 39, 71, 8);
fn t40(s:ints) -> ints =
  let op40 = wr_open(s, 400) in
  let in40_0 = wr8(op40, 462, 60, 103, 62, 60, 47, 114, 101, 99) in
  let in40_8 = w(in40_0, 470, 116) in
  let in40_9 = w(in40_8, 471, 62) in
  let cl40 = wr_close(in40_9, 472) in
  run_vec(cl40, 40, 78, 8);
fn t41(s:ints) -> ints =
  let op41 = wr_open(s, 400) in
  let cl41 = wr_close(op41, 462) in
  let sf41_0 = w(cl41, 468, 60) in
  let sf41_1 = w(sf41_0, 469, 103) in
  let sf41_2 = w(sf41_1, 470, 62) in
  let sf41_3 = w(sf41_2, 471, 60) in
  let sf41_4 = w(sf41_3, 472, 47) in
  let sf41_5 = w(sf41_4, 473, 103) in
  let sf41_6 = w(sf41_5, 474, 62) in
  run_vec(sf41_6, 41, 75, 8);
fn t42(s:ints) -> ints =
  let op42 = wr_open(s, 400) in
  let in42_0 = wr8(op42, 462, 60, 105, 109, 97, 103, 101, 47, 62) in
  let cl42 = wr_close(in42_0, 470) in
  run_vec(cl42, 42, 76, 9);
fn t43(s:ints) -> ints =
  let op43 = wr_open(s, 400) in
  let in43_0 = wr8(op43, 462, 60, 105, 102, 114, 97, 109, 101, 47) in
  let in43_8 = w(in43_0, 470, 62) in
  let cl43 = wr_close(in43_8, 471) in
  run_vec(cl43, 43, 77, 9);

fn main(s:ints) -> ints =
  let s0 = w(s, 0, 1398163233) in let s1 = w(s0, 1, 1) in let s2 = w(s1, 2, 0) in let s3 = w(s2, 3, 44) in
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
