// W3C Web App Manifest (manifest.webmanifest) JSON Validator
// Pure-GS zero-libc static ELF64 | Strict linear s:ints | Flat iterate | Branchless set_slot_if/set_err_if
// Output HDR (s[0..7]): (magic=1464680782 "WMAN", ver=1, err, total=44, passed, exp_pass=44, hdr_len=4, flags=16)
// Buffer: s[400..655] (max 256B) | Stack: s[100..115] (depth<=16) | Status: s[300..343]

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wr8(s:ints, p:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> ints =
  let s0 = w(s, p, b0) in let s1 = w(s0, p + 1, b1) in let s2 = w(s1, p + 2, b2) in let s3 = w(s2, p + 3, b3) in
  let s4 = w(s3, p + 4, b4) in let s5 = w(s4, p + 5, b5) in let s6 = w(s5, p + 6, b6) in w(s6, p + 7, b7);

fn is_ws(b:int) -> int = (b == 32 || b == 9 || b == 13 || b == 10) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b >= 0 && b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;
fn is_hex(b:int) -> int = ((b >= 48 && b <= 57) || (b >= 65 && b <= 70) || (b >= 97 && b <= 102)) ? 1 : 0;
fn tol(b:int) -> int = (b >= 65 && b <= 90) ? (b + 32) : b;
fn at(s:ints, pos:int) -> int = r(s, 400 + pos);
fn set_err(s:ints, code:int) -> ints = w(w(s, 18, code), 19, 1);
fn set_err_if(s:ints, cond:int, code:int) -> ints =
  let e0 = r(s, 18) in let f0 = r(s, 19) in
  let s1 = w(s, 18, cond == 1 ? code : e0) in
  w(s1, 19, cond == 1 ? 1 : f0);
fn set_slot_if(s:ints, cond:int, idx:int, val:int) -> ints =
  let old = r(s, idx) in w(s, idx, cond == 1 ? val : old);

// Pass 1: control bytes check
fn sec_step(s:ints, i:int) -> ints =
  let n = r(s, 16) in
  (i < n && is_ctrl(at(s, i)) == 1) ? w(s, 20, 1) : s;

// Exact byte-range equality for duplicate top-level keys
fn neq_at(s:ints, a:int, b:int, idx:int, len:int) -> int =
  let va = at(s, a + idx) in let vb = at(s, b + idx) in
  idx < len ? (va == vb ? 0 : 1) : 0;
fn eq_range4(s:ints, a:int, b:int, len:int, k:int) -> int =
  let c0 = neq_at(s, a, b, k, len) in
  let c1 = neq_at(s, a, b, k+1, len) in
  let c2 = neq_at(s, a, b, k+2, len) in
  let c3 = neq_at(s, a, b, k+3, len) in
  (c0 + c1 + c2 + c3) == 0 ? 1 : 0;
fn eq_range(s:ints, a:int, la:int, b:int, lb:int) -> int =
  let bad = (la != lb || la > 32) ? 1 : 0 in
  let q0 = eq_range4(s, a, b, la, 0) in
  let q1 = eq_range4(s, a, b, la, 4) in
  let q2 = eq_range4(s, a, b, la, 8) in
  let q3 = eq_range4(s, a, b, la, 12) in
  let q4 = eq_range4(s, a, b, la, 16) in
  let q5 = eq_range4(s, a, b, la, 20) in
  let q6 = eq_range4(s, a, b, la, 24) in
  let q7 = eq_range4(s, a, b, la, 28) in
  let sum = q0 + q1 + q2 + q3 + q4 + q5 + q6 + q7 in
  bad == 1 ? 0 : (sum == 8 ? 1 : 0);
fn match_slot(s:ints, base_s:int, base_l:int, slot:int, cnt:int, ks:int, kl:int) -> int =
  let sa = r(s, base_s + slot) in let la = r(s, base_l + slot) in
  let eq = eq_range(s, sa, la, ks, kl) in
  slot < cnt ? eq : 0;
fn has_dup_8(s:ints, base_s:int, base_l:int, cnt:int, ks:int, kl:int) -> int =
  let d0 = match_slot(s, base_s, base_l, 0, cnt, ks, kl) in
  let d1 = match_slot(s, base_s, base_l, 1, cnt, ks, kl) in
  let d2 = match_slot(s, base_s, base_l, 2, cnt, ks, kl) in
  let d3 = match_slot(s, base_s, base_l, 3, cnt, ks, kl) in
  let d4 = match_slot(s, base_s, base_l, 4, cnt, ks, kl) in
  let d5 = match_slot(s, base_s, base_l, 5, cnt, ks, kl) in
  let d6 = match_slot(s, base_s, base_l, 6, cnt, ks, kl) in
  let d7 = match_slot(s, base_s, base_l, 7, cnt, ks, kl) in
  (d0 + d1 + d2 + d3 + d4 + d5 + d6 + d7) > 0 ? 1 : 0;
fn rec_top_key(s:ints, ks:int, kl:int, act:int) -> ints =
  let cnt = r(s, 30) in
  let dup = (act == 1 && has_dup_8(s, 120, 130, cnt, ks, kl) == 1) ? 1 : 0 in
  let s1 = set_err_if(s, dup, 4) in
  let keep = (act == 1 && dup == 0 && cnt < 8) ? 1 : 0 in
  let s2 = set_slot_if(s1, keep, 120 + cnt, ks) in
  let s3 = set_slot_if(s2, keep, 130 + cnt, kl) in
  set_slot_if(s3, keep, 30, cnt + 1);

// Literal matchers
fn lit_name_c0(s:ints, p:int) -> int = (at(s, p+0)==110 && at(s, p+1)==97 && at(s, p+2)==109 && at(s, p+3)==101) ? 1 : 0;
fn lit_name(s:ints, p:int, len:int) -> int =
  len != 4 ? 0 :
  (let v0 = lit_name_c0(s, p) in (v0) == 1 ? 1 : 0);
fn lit_sname_c0(s:ints, p:int) -> int = (at(s, p+0)==115 && at(s, p+1)==104 && at(s, p+2)==111 && at(s, p+3)==114) ? 1 : 0;
fn lit_sname_c1(s:ints, p:int) -> int = (at(s, p+4)==116 && at(s, p+5)==95 && at(s, p+6)==110 && at(s, p+7)==97) ? 1 : 0;
fn lit_sname_c2(s:ints, p:int) -> int = (at(s, p+8)==109 && at(s, p+9)==101) ? 1 : 0;
fn lit_sname(s:ints, p:int, len:int) -> int =
  len != 10 ? 0 :
  (let v0 = lit_sname_c0(s, p) in let v1 = lit_sname_c1(s, p) in let v2 = lit_sname_c2(s, p) in (v0 + v1 + v2) == 3 ? 1 : 0);
fn lit_surl_c0(s:ints, p:int) -> int = (at(s, p+0)==115 && at(s, p+1)==116 && at(s, p+2)==97 && at(s, p+3)==114) ? 1 : 0;
fn lit_surl_c1(s:ints, p:int) -> int = (at(s, p+4)==116 && at(s, p+5)==95 && at(s, p+6)==117 && at(s, p+7)==114) ? 1 : 0;
fn lit_surl_c2(s:ints, p:int) -> int = (at(s, p+8)==108) ? 1 : 0;
fn lit_surl(s:ints, p:int, len:int) -> int =
  len != 9 ? 0 :
  (let v0 = lit_surl_c0(s, p) in let v1 = lit_surl_c1(s, p) in let v2 = lit_surl_c2(s, p) in (v0 + v1 + v2) == 3 ? 1 : 0);
fn lit_display_c0(s:ints, p:int) -> int = (at(s, p+0)==100 && at(s, p+1)==105 && at(s, p+2)==115 && at(s, p+3)==112) ? 1 : 0;
fn lit_display_c1(s:ints, p:int) -> int = (at(s, p+4)==108 && at(s, p+5)==97 && at(s, p+6)==121) ? 1 : 0;
fn lit_display(s:ints, p:int, len:int) -> int =
  len != 7 ? 0 :
  (let v0 = lit_display_c0(s, p) in let v1 = lit_display_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn lit_tcolor_c0(s:ints, p:int) -> int = (at(s, p+0)==116 && at(s, p+1)==104 && at(s, p+2)==101 && at(s, p+3)==109) ? 1 : 0;
fn lit_tcolor_c1(s:ints, p:int) -> int = (at(s, p+4)==101 && at(s, p+5)==95 && at(s, p+6)==99 && at(s, p+7)==111) ? 1 : 0;
fn lit_tcolor_c2(s:ints, p:int) -> int = (at(s, p+8)==108 && at(s, p+9)==111 && at(s, p+10)==114) ? 1 : 0;
fn lit_tcolor(s:ints, p:int, len:int) -> int =
  len != 11 ? 0 :
  (let v0 = lit_tcolor_c0(s, p) in let v1 = lit_tcolor_c1(s, p) in let v2 = lit_tcolor_c2(s, p) in (v0 + v1 + v2) == 3 ? 1 : 0);
fn lit_bcolor_c0(s:ints, p:int) -> int = (at(s, p+0)==98 && at(s, p+1)==97 && at(s, p+2)==99 && at(s, p+3)==107) ? 1 : 0;
fn lit_bcolor_c1(s:ints, p:int) -> int = (at(s, p+4)==103 && at(s, p+5)==114 && at(s, p+6)==111 && at(s, p+7)==117) ? 1 : 0;
fn lit_bcolor_c2(s:ints, p:int) -> int = (at(s, p+8)==110 && at(s, p+9)==100 && at(s, p+10)==95 && at(s, p+11)==99) ? 1 : 0;
fn lit_bcolor_c3(s:ints, p:int) -> int = (at(s, p+12)==111 && at(s, p+13)==108 && at(s, p+14)==111 && at(s, p+15)==114) ? 1 : 0;
fn lit_bcolor(s:ints, p:int, len:int) -> int =
  len != 16 ? 0 :
  (let v0 = lit_bcolor_c0(s, p) in let v1 = lit_bcolor_c1(s, p) in let v2 = lit_bcolor_c2(s, p) in let v3 = lit_bcolor_c3(s, p) in (v0 + v1 + v2 + v3) == 4 ? 1 : 0);
fn lit_icons_c0(s:ints, p:int) -> int = (at(s, p+0)==105 && at(s, p+1)==99 && at(s, p+2)==111 && at(s, p+3)==110) ? 1 : 0;
fn lit_icons_c1(s:ints, p:int) -> int = (at(s, p+4)==115) ? 1 : 0;
fn lit_icons(s:ints, p:int, len:int) -> int =
  len != 5 ? 0 :
  (let v0 = lit_icons_c0(s, p) in let v1 = lit_icons_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn lit_src_c0(s:ints, p:int) -> int = (at(s, p+0)==115 && at(s, p+1)==114 && at(s, p+2)==99) ? 1 : 0;
fn lit_src(s:ints, p:int, len:int) -> int =
  len != 3 ? 0 :
  (let v0 = lit_src_c0(s, p) in (v0) == 1 ? 1 : 0);
fn lit_sizes_c0(s:ints, p:int) -> int = (at(s, p+0)==115 && at(s, p+1)==105 && at(s, p+2)==122 && at(s, p+3)==101) ? 1 : 0;
fn lit_sizes_c1(s:ints, p:int) -> int = (at(s, p+4)==115) ? 1 : 0;
fn lit_sizes(s:ints, p:int, len:int) -> int =
  len != 5 ? 0 :
  (let v0 = lit_sizes_c0(s, p) in let v1 = lit_sizes_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn lit_type_c0(s:ints, p:int) -> int = (at(s, p+0)==116 && at(s, p+1)==121 && at(s, p+2)==112 && at(s, p+3)==101) ? 1 : 0;
fn lit_type(s:ints, p:int, len:int) -> int =
  len != 4 ? 0 :
  (let v0 = lit_type_c0(s, p) in (v0) == 1 ? 1 : 0);
fn lit_d_fs_c0(s:ints, p:int) -> int = (at(s, p+0)==102 && at(s, p+1)==117 && at(s, p+2)==108 && at(s, p+3)==108) ? 1 : 0;
fn lit_d_fs_c1(s:ints, p:int) -> int = (at(s, p+4)==115 && at(s, p+5)==99 && at(s, p+6)==114 && at(s, p+7)==101) ? 1 : 0;
fn lit_d_fs_c2(s:ints, p:int) -> int = (at(s, p+8)==101 && at(s, p+9)==110) ? 1 : 0;
fn lit_d_fs(s:ints, p:int, len:int) -> int =
  len != 10 ? 0 :
  (let v0 = lit_d_fs_c0(s, p) in let v1 = lit_d_fs_c1(s, p) in let v2 = lit_d_fs_c2(s, p) in (v0 + v1 + v2) == 3 ? 1 : 0);
fn lit_d_sa_c0(s:ints, p:int) -> int = (at(s, p+0)==115 && at(s, p+1)==116 && at(s, p+2)==97 && at(s, p+3)==110) ? 1 : 0;
fn lit_d_sa_c1(s:ints, p:int) -> int = (at(s, p+4)==100 && at(s, p+5)==97 && at(s, p+6)==108 && at(s, p+7)==111) ? 1 : 0;
fn lit_d_sa_c2(s:ints, p:int) -> int = (at(s, p+8)==110 && at(s, p+9)==101) ? 1 : 0;
fn lit_d_sa(s:ints, p:int, len:int) -> int =
  len != 10 ? 0 :
  (let v0 = lit_d_sa_c0(s, p) in let v1 = lit_d_sa_c1(s, p) in let v2 = lit_d_sa_c2(s, p) in (v0 + v1 + v2) == 3 ? 1 : 0);
fn lit_d_mu_c0(s:ints, p:int) -> int = (at(s, p+0)==109 && at(s, p+1)==105 && at(s, p+2)==110 && at(s, p+3)==105) ? 1 : 0;
fn lit_d_mu_c1(s:ints, p:int) -> int = (at(s, p+4)==109 && at(s, p+5)==97 && at(s, p+6)==108 && at(s, p+7)==45) ? 1 : 0;
fn lit_d_mu_c2(s:ints, p:int) -> int = (at(s, p+8)==117 && at(s, p+9)==105) ? 1 : 0;
fn lit_d_mu(s:ints, p:int, len:int) -> int =
  len != 10 ? 0 :
  (let v0 = lit_d_mu_c0(s, p) in let v1 = lit_d_mu_c1(s, p) in let v2 = lit_d_mu_c2(s, p) in (v0 + v1 + v2) == 3 ? 1 : 0);
fn lit_d_br_c0(s:ints, p:int) -> int = (at(s, p+0)==98 && at(s, p+1)==114 && at(s, p+2)==111 && at(s, p+3)==119) ? 1 : 0;
fn lit_d_br_c1(s:ints, p:int) -> int = (at(s, p+4)==115 && at(s, p+5)==101 && at(s, p+6)==114) ? 1 : 0;
fn lit_d_br(s:ints, p:int, len:int) -> int =
  len != 7 ? 0 :
  (let v0 = lit_d_br_c0(s, p) in let v1 = lit_d_br_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);

fn is_display_ok(s:ints, p:int, ln:int) -> int =
  let d0 = lit_d_fs(s, p, ln) in let d1 = lit_d_sa(s, p, ln) in
  let d2 = lit_d_mu(s, p, ln) in let d3 = lit_d_br(s, p, ln) in
  (d0 + d1 + d2 + d3) > 0 ? 1 : 0;

fn hx_ok(s:ints, p:int, idx:int, ln:int) -> int =
  let c = at(s, p + idx) in idx < ln ? is_hex(c) : 1;
fn is_hex_color(s:ints, p:int, ln:int) -> int =
  let len_ok = (ln == 4 || ln == 5 || ln == 7 || ln == 9) ? 1 : 0 in
  let h0 = at(s, p) == 35 ? 1 : 0 in
  let x1 = hx_ok(s, p, 1, ln) in let x2 = hx_ok(s, p, 2, ln) in
  let x3 = hx_ok(s, p, 3, ln) in let x4 = hx_ok(s, p, 4, ln) in
  let x5 = hx_ok(s, p, 5, ln) in let x6 = hx_ok(s, p, 6, ln) in
  let x7 = hx_ok(s, p, 7, ln) in let x8 = hx_ok(s, p, 8, ln) in
  let allh = (x1 + x2 + x3 + x4 + x5 + x6 + x7 + x8) == 8 ? 1 : 0 in
  (len_ok == 1 && h0 == 1 && allh == 1) ? 1 : 0;

fn is_js_scheme(s:ints, p:int, ln:int) -> int =
  let c0 = tol(at(s, p)) in let c1 = tol(at(s, p+1)) in let c2 = tol(at(s, p+2)) in let c3 = tol(at(s, p+3)) in
  let c4 = tol(at(s, p+4)) in let c5 = tol(at(s, p+5)) in let c6 = tol(at(s, p+6)) in let c7 = tol(at(s, p+7)) in
  let c8 = tol(at(s, p+8)) in let c9 = tol(at(s, p+9)) in let c10 = at(s, p+10) in
  let p1 = (c0==106 && c1==97 && c2==118 && c3==97) ? 1 : 0 in
  let p2 = (c4==115 && c5==99 && c6==114 && c7==105) ? 1 : 0 in
  let p3 = (c8==112 && c9==116 && c10==58) ? 1 : 0 in
  (ln >= 11 && p1 == 1 && p2 == 1 && p3 == 1) ? 1 : 0;
fn is_start_url_ok(s:ints, p:int, ln:int) -> int =
  let js = is_js_scheme(s, p, ln) in
  let sl = (ln >= 1 && at(s, p) == 47) ? 1 : 0 in
  let c0 = at(s, p) in let c1 = at(s, p+1) in let c2 = at(s, p+2) in let c3 = at(s, p+3) in
  let b0 = (c0==104 && c1==116 && c2==116 && c3==112) ? 1 : 0 in
  let h1 = (ln >= 8 && b0==1 && at(s,p+4)==58 && at(s,p+5)==47 && at(s,p+6)==47 && at(s,p+7)>32) ? 1 : 0 in
  let h2 = (ln >= 9 && b0==1 && at(s,p+4)==115 && at(s,p+5)==58 && at(s,p+6)==47 && at(s,p+7)==47 && at(s,p+8)>32) ? 1 : 0 in
  (js == 0 && (sl + h1 + h2) > 0) ? 1 : 0;
fn is_icon_src_ok(s:ints, p:int, ln:int, nonws:int) -> int =
  let js = is_js_scheme(s, p, ln) in
  (nonws == 1 && js == 0) ? 1 : 0;

// Pass 2: pure JSON balance, depth<=16, root object, trailing comma & string termination
fn bal_open(s:ints, ch:int, d:int, last:int) -> ints =
  (d >= 16 || (d == 0 && ch != 123) || r(s, 47) == 1) ? set_err(s, 3) :
  w(w(w(s, 100 + d, ch), 23, d + 1), 24, ch);
fn bal_close(s:ints, ch:int, d:int, last:int) -> ints =
  let need = ch == 125 ? 123 : 91 in
  (d <= 0 || r(s, 100 + d - 1) != need || last == 44) ? set_err(s, 3) :
  (let nd = d - 1 in
   let s1 = nd == 0 ? w(s, 47, 1) : s in
   w(w(s1, 23, nd), 24, ch));
fn bal_step(s:ints, i:int) -> ints =
  let n = r(s, 16) in
  (r(s, 19) != 0 || i >= n) ? s :
  (let ch = at(s, i) in let ins = r(s, 21) in let esc = r(s, 22) in let d = r(s, 23) in let last = r(s, 24) in
   ins == 1 ?
     (esc == 1 ? w(s, 22, 0) :
      (ch == 92 ? w(s, 22, 1) : (ch == 34 ? w(w(s, 21, 0), 24, 34) : s))) :
   (is_ws(ch) == 1 ? s :
    ((d == 0 && ch != 123) ? set_err(s, 3) :
     (ch == 34 ? w(s, 21, 1) :
      ((ch == 123 || ch == 91) ? bal_open(s, ch, d, last) :
       ((ch == 125 || ch == 93) ? bal_close(s, ch, d, last) :
        w(s, 24, ch)))))));
fn bal_fin(s:ints) -> ints =
  r(s, 19) != 0 ? s :
  ((r(s, 21) != 0 || r(s, 23) != 0 || r(s, 47) != 1) ? set_err(s, 3) : s);

// Pass 3: Web App Manifest schema validator (strict linear s:ints)
// s[25]=seen_name, s[26]=seen_sname
// s[32]=top_st, s[33]=in_icons, s[34]=icon_st, s[35]=cur_val_kind
// top kv: 1=name/sname, 2=start_url, 3=display, 4=color, 5=icons
// icon kv: 1=src, 2=sizes/type
// s[36]=icon_has_src, s[38]=str_start, s[39]=str_nonws, s[40]=str_kind, s[41]=in_skip
fn top_key_done(s:ints, ks:int, kl:int, act:int) -> ints =
  let is_n = (lit_name(s, ks, kl) == 1 || lit_sname(s, ks, kl) == 1) ? 1 : 0 in
  let kv = is_n == 1 ? 1 :
           (lit_surl(s, ks, kl) == 1 ? 2 :
            (lit_display(s, ks, kl) == 1 ? 3 :
             ((lit_tcolor(s, ks, kl) == 1 || lit_bcolor(s, ks, kl) == 1) ? 4 :
              (lit_icons(s, ks, kl) == 1 ? 5 : 0)))) in
  let s1 = rec_top_key(s, ks, kl, act) in
  let s2 = set_slot_if(s1, act, 35, kv) in
  set_slot_if(s2, act, 32, 1);

fn top_val_str_done(s:ints, vs:int, vl:int, nonws:int, act:int) -> ints =
  let kv = r(s, 35) in
  let v1 = (act == 1 && kv == 1) ? 1 : 0 in
  let v2 = (act == 1 && kv == 2) ? 1 : 0 in
  let v3 = (act == 1 && kv == 3) ? 1 : 0 in
  let v4 = (act == 1 && kv == 4) ? 1 : 0 in
  let v5 = (act == 1 && kv == 5) ? 1 : 0 in
  let u_ok = is_start_url_ok(s, vs, vl) in
  let d_ok = is_display_ok(s, vs, vl) in
  let c_ok = is_hex_color(s, vs, vl) in
  let e1 = (v1 == 1 && nonws == 0) ? 1 : 0 in
  let e2 = (v2 == 1 && u_ok == 0) ? 1 : 0 in
  let e3 = (v3 == 1 && d_ok == 0) ? 1 : 0 in
  let e4 = (v4 == 1 && c_ok == 0) ? 1 : 0 in
  let ok = (act == 1 && (e1 + e2 + e3 + e4 + v5) == 0) ? 1 : 0 in
  let s1 = set_slot_if(s, (v1 == 1 && nonws == 1) ? 1 : 0, 25, 1) in
  let s2 = set_err_if(s1, e1, 5) in
  let s3 = set_err_if(s2, e2, 6) in
  let s4 = set_err_if(s3, e3, 7) in
  let s5 = set_err_if(s4, e4, 8) in
  let s6 = set_err_if(s5, v5, 9) in
  let s7 = set_slot_if(s6, ok, 32, 3) in
  set_slot_if(s7, ok, 35, 0);

fn ic_key_done(s:ints, ks:int, kl:int, act:int) -> ints =
  let kv = lit_src(s, ks, kl) == 1 ? 1 :
           ((lit_sizes(s, ks, kl) == 1 || lit_type(s, ks, kl) == 1) ? 2 : 0) in
  let s1 = set_slot_if(s, act, 35, kv) in
  set_slot_if(s1, act, 34, 2);

fn ic_val_str_done(s:ints, vs:int, vl:int, nonws:int, act:int) -> ints =
  let kv = r(s, 35) in
  let v1 = (act == 1 && kv == 1) ? 1 : 0 in
  let v2 = (act == 1 && kv == 2) ? 1 : 0 in
  let src_ok = is_icon_src_ok(s, vs, vl, nonws) in
  let e1 = (v1 == 1 && src_ok == 0) ? 1 : 0 in
  let e2 = (v2 == 1 && nonws == 0) ? 1 : 0 in
  let ok = (act == 1 && e1 == 0 && e2 == 0) ? 1 : 0 in
  let s1 = set_err_if(s, e1, 10) in
  let s2 = set_err_if(s1, e2, 11) in
  let s3 = set_slot_if(s2, (v1 == 1 && src_ok == 1) ? 1 : 0, 36, 1) in
  let s4 = set_slot_if(s3, ok, 34, 4) in
  set_slot_if(s4, ok, 35, 0);

fn wm_str_close(s:ints, i:int) -> ints =
  let sm = r(s, 40) in let st = r(s, 38) in let nw = r(s, 39) in let ln = i - st in
  let s0 = w(w(s, 21, 0), 40, 0) in
  let s1 = top_key_done(s0, st, ln, sm == 1 ? 1 : 0) in
  let s2 = top_val_str_done(s1, st, ln, nw, sm == 2 ? 1 : 0) in
  let s3 = ic_key_done(s2, st, ln, sm == 3 ? 1 : 0) in
  ic_val_str_done(s3, st, ln, nw, sm == 4 ? 1 : 0);

fn wm_handle_icon_ch(s:ints, ch:int, i:int) -> ints =
  let ist = r(s, 34) in let kv = r(s, 35) in
  ist == 0 ? (ch == 123 ? w(w(s, 34, 1), 36, 0) :
              (ch == 93 ? w(w(s, 33, 0), 32, 3) : set_err(s, 9))) :
  (ist == 1 ? (ch == 34 ? w(w(w(w(s, 21, 1), 38, i+1), 39, 0), 40, 3) :
               (ch == 125 ? (r(s, 36) == 0 ? set_err(s, 10) : w(s, 34, 5)) : s)) :
   (ist == 2 ? (ch == 58 ? w(s, 34, 3) : set_err(s, 3)) :
    (ist == 3 ? (ch == 34 ? w(w(w(w(s, 21, 1), 38, i+1), 39, 0), 40, 4) :
                 ((ch == 123 || ch == 91) ? (kv == 1 ? set_err(s, 10) : (kv == 2 ? set_err(s, 11) : w(w(s, 41, 1), 34, 4))) :
                  ((ch == 44 || ch == 125) ? set_err(s, 3) :
                   (kv == 1 ? set_err(s, 10) : (kv == 2 ? set_err(s, 11) : w(w(s, 34, 4), 45, 1)))))) :
     (ist == 4 ? (ch == 44 ? w(s, 34, 1) :
                  (ch == 125 ? (r(s, 36) == 0 ? set_err(s, 10) : w(s, 34, 5)) : s)) :
      (ch == 44 ? w(s, 34, 0) : (ch == 93 ? w(w(s, 33, 0), 32, 3) : set_err(s, 3)))))));

fn wm_handle_top_ch(s:ints, ch:int, i:int) -> ints =
  let tst = r(s, 32) in let kv = r(s, 35) in
  tst == 0 ? (ch == 123 ? s : (ch == 34 ? w(w(w(w(s, 21, 1), 38, i+1), 39, 0), 40, 1) : (ch == 125 ? s : set_err(s, 3)))) :
  (tst == 1 ? (ch == 58 ? w(s, 32, 2) : set_err(s, 3)) :
   (tst == 2 ? (ch == 34 ? w(w(w(w(s, 21, 1), 38, i+1), 39, 0), 40, 2) :
                (ch == 91 ? (kv == 5 ? w(w(w(s, 33, 1), 34, 0), 35, 0) :
                             (kv == 1 ? set_err(s, 5) : (kv == 2 ? set_err(s, 6) : (kv == 3 ? set_err(s, 7) : (kv == 4 ? set_err(s, 8) : w(w(s, 41, 1), 32, 3)))))) :
                 (ch == 123 ? (kv == 1 ? set_err(s, 5) : (kv == 2 ? set_err(s, 6) : (kv == 3 ? set_err(s, 7) : (kv == 4 ? set_err(s, 8) : (kv == 5 ? set_err(s, 9) : w(w(s, 41, 1), 32, 3)))))) :
                  (kv == 1 ? set_err(s, 5) : (kv == 2 ? set_err(s, 6) : (kv == 3 ? set_err(s, 7) : (kv == 4 ? set_err(s, 8) : (kv == 5 ? set_err(s, 9) : w(w(s, 32, 3), 45, 1))))))))) :
    (ch == 44 ? w(s, 32, 0) : s)));

fn wm_step(s:ints, i:int) -> ints =
  let n = r(s, 16) in
  (r(s, 19) != 0 || i >= n) ? s :
  (let ch = at(s, i) in let ins = r(s, 21) in let esc = r(s, 22) in let sk = r(s, 41) in
   ins == 1 ?
     (esc == 1 ? w(w(s, 22, 0), 39, 1) :
      (ch == 92 ? w(s, 22, 1) :
       (ch == 34 ? wm_str_close(s, i) : (is_ws(ch) == 0 ? w(s, 39, 1) : s)))) :
   (sk > 0 ?
     (ch == 34 ? w(w(s, 21, 1), 40, 0) :
      ((ch == 123 || ch == 91) ? w(s, 41, sk + 1) :
       ((ch == 125 || ch == 93) ? w(s, 41, sk - 1) : s))) :
    (is_ws(ch) == 1 ? s :
     (r(s, 33) == 1 ? wm_handle_icon_ch(s, ch, i) : wm_handle_top_ch(s, ch, i)))));

fn wm_fin(s:ints) -> ints =
  r(s, 19) != 0 ? s : (r(s, 25) == 0 ? set_err(s, 5) : s);

fn stage_bal(s:ints) -> ints =
  let s0 = w(w(w(w(w(s, 21, 0), 22, 0), 23, 0), 24, 0), 47, 0) in
  bal_fin(iterate(bal_step, 256, s0));
fn stage_wm(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(s, 21, 0), 22, 0), 25, 0), 30, 0), 32, 0), 33, 0) in
  let s1 = w(w(w(w(w(s0, 34, 0), 35, 0), 36, 0), 40, 0), 41, 0) in
  wm_fin(iterate(wm_step, 256, s1));

fn wm_validate(s:ints, blen:int) -> ints =
  let s0 = w(w(w(w(w(s, 16, blen), 18, 0), 19, 0), 20, 0), 45, 0) in
  let s1 = (blen < 2 || blen > 256) ? set_err(s0, 1) : s0 in
  let s2 = r(s1, 19) == 0 ? iterate(sec_step, 256, s1) : s1 in
  let s3 = (r(s2, 19) == 0 && r(s2, 20) == 1) ? set_err(s2, 2) : s2 in
  let s4 = r(s3, 19) == 0 ? stage_bal(s3) : s3 in
  r(s4, 19) == 0 ? stage_wm(s4) : s4;

fn rec_vec(s:ints, idx:int, got:int, exp:int) -> ints =
  let ok = got == exp ? 1 : 0 in
  let s1 = w(s, 300 + idx, ok == 1 ? 0 : (got * 100 + exp + 1)) in
  let prev = r(s1, 4) in
  w(s1, 4, prev + ok);
fn run_vec(s:ints, idx:int, blen:int, exp:int) -> ints =
  let sr = wm_validate(s, blen) in rec_vec(sr, idx, r(sr, 18), exp);

fn t0(s:ints) -> ints =
  let r0_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r0_8 = w(r0_0, 408, 34) in
  let r0_9 = w(r0_8, 409, 65) in
  let r0_10 = w(r0_9, 410, 112) in
  let r0_11 = w(r0_10, 411, 112) in
  let r0_12 = w(r0_11, 412, 34) in
  let r0_13 = w(r0_12, 413, 125) in
  run_vec(r0_13, 0, 14, 0);
fn t1(s:ints) -> ints =
  let r1_0 = wr8(s, 400, 123, 34, 115, 104, 111, 114, 116, 95) in
  let r1_8 = wr8(r1_0, 408, 110, 97, 109, 101, 34, 58, 34, 65) in
  let r1_16 = w(r1_8, 416, 34) in
  let r1_17 = w(r1_16, 417, 125) in
  run_vec(r1_17, 1, 18, 0);
fn t2(s:ints) -> ints =
  let r2_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r2_8 = wr8(r2_0, 408, 34, 65, 112, 112, 34, 44, 34, 115) in
  let r2_16 = wr8(r2_8, 416, 116, 97, 114, 116, 95, 117, 114, 108) in
  let r2_24 = wr8(r2_16, 424, 34, 58, 34, 47, 34, 44, 34, 100) in
  let r2_32 = wr8(r2_24, 432, 105, 115, 112, 108, 97, 121, 34, 58) in
  let r2_40 = wr8(r2_32, 440, 34, 115, 116, 97, 110, 100, 97, 108) in
  let r2_48 = wr8(r2_40, 448, 111, 110, 101, 34, 44, 34, 116, 104) in
  let r2_56 = wr8(r2_48, 456, 101, 109, 101, 95, 99, 111, 108, 111) in
  let r2_64 = wr8(r2_56, 464, 114, 34, 58, 34, 35, 48, 48, 102) in
  let r2_72 = wr8(r2_64, 472, 102, 97, 97, 34, 44, 34, 98, 97) in
  let r2_80 = wr8(r2_72, 480, 99, 107, 103, 114, 111, 117, 110, 100) in
  let r2_88 = wr8(r2_80, 488, 95, 99, 111, 108, 111, 114, 34, 58) in
  let r2_96 = w(r2_88, 496, 34) in
  let r2_97 = w(r2_96, 497, 35) in
  let r2_98 = w(r2_97, 498, 49) in
  let r2_99 = w(r2_98, 499, 50) in
  let r2_100 = w(r2_99, 500, 51) in
  let r2_101 = w(r2_100, 501, 34) in
  let r2_102 = w(r2_101, 502, 125) in
  run_vec(r2_102, 2, 103, 0);
fn t3(s:ints) -> ints =
  let r3_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r3_8 = wr8(r3_0, 408, 34, 65, 112, 112, 34, 44, 34, 100) in
  let r3_16 = wr8(r3_8, 416, 105, 115, 112, 108, 97, 121, 34, 58) in
  let r3_24 = wr8(r3_16, 424, 34, 102, 117, 108, 108, 115, 99, 114) in
  let r3_32 = w(r3_24, 432, 101) in
  let r3_33 = w(r3_32, 433, 101) in
  let r3_34 = w(r3_33, 434, 110) in
  let r3_35 = w(r3_34, 435, 34) in
  let r3_36 = w(r3_35, 436, 125) in
  run_vec(r3_36, 3, 37, 0);
fn t4(s:ints) -> ints =
  let r4_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r4_8 = wr8(r4_0, 408, 34, 65, 112, 112, 34, 44, 34, 100) in
  let r4_16 = wr8(r4_8, 416, 105, 115, 112, 108, 97, 121, 34, 58) in
  let r4_24 = wr8(r4_16, 424, 34, 109, 105, 110, 105, 109, 97, 108) in
  let r4_32 = w(r4_24, 432, 45) in
  let r4_33 = w(r4_32, 433, 117) in
  let r4_34 = w(r4_33, 434, 105) in
  let r4_35 = w(r4_34, 435, 34) in
  let r4_36 = w(r4_35, 436, 125) in
  run_vec(r4_36, 4, 37, 0);
fn t5(s:ints) -> ints =
  let r5_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r5_8 = wr8(r5_0, 408, 34, 65, 112, 112, 34, 44, 34, 100) in
  let r5_16 = wr8(r5_8, 416, 105, 115, 112, 108, 97, 121, 34, 58) in
  let r5_24 = wr8(r5_16, 424, 34, 98, 114, 111, 119, 115, 101, 114) in
  let r5_32 = w(r5_24, 432, 34) in
  let r5_33 = w(r5_32, 433, 125) in
  run_vec(r5_33, 5, 34, 0);
fn t6(s:ints) -> ints =
  let r6_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r6_8 = wr8(r6_0, 408, 34, 65, 112, 112, 34, 44, 34, 116) in
  let r6_16 = wr8(r6_8, 416, 104, 101, 109, 101, 95, 99, 111, 108) in
  let r6_24 = wr8(r6_16, 424, 111, 114, 34, 58, 34, 35, 97, 98) in
  let r6_32 = wr8(r6_24, 432, 99, 100, 34, 44, 34, 98, 97, 99) in
  let r6_40 = wr8(r6_32, 440, 107, 103, 114, 111, 117, 110, 100, 95) in
  let r6_48 = wr8(r6_40, 448, 99, 111, 108, 111, 114, 34, 58, 34) in
  let r6_56 = wr8(r6_48, 456, 35, 48, 48, 49, 49, 50, 50, 102) in
  let r6_64 = w(r6_56, 464, 102) in
  let r6_65 = w(r6_64, 465, 34) in
  let r6_66 = w(r6_65, 466, 125) in
  run_vec(r6_66, 6, 67, 0);
fn t7(s:ints) -> ints =
  let r7_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r7_8 = wr8(r7_0, 408, 34, 65, 112, 112, 34, 44, 34, 115) in
  let r7_16 = wr8(r7_8, 416, 116, 97, 114, 116, 95, 117, 114, 108) in
  let r7_24 = wr8(r7_16, 424, 34, 58, 34, 104, 116, 116, 112, 115) in
  let r7_32 = wr8(r7_24, 432, 58, 47, 47, 97, 112, 112, 46, 105) in
  let r7_40 = w(r7_32, 440, 111) in
  let r7_41 = w(r7_40, 441, 47) in
  let r7_42 = w(r7_41, 442, 34) in
  let r7_43 = w(r7_42, 443, 125) in
  run_vec(r7_43, 7, 44, 0);
fn t8(s:ints) -> ints =
  let r8_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r8_8 = wr8(r8_0, 408, 34, 65, 112, 112, 34, 44, 34, 115) in
  let r8_16 = wr8(r8_8, 416, 116, 97, 114, 116, 95, 117, 114, 108) in
  let r8_24 = wr8(r8_16, 424, 34, 58, 34, 104, 116, 116, 112, 58) in
  let r8_32 = wr8(r8_24, 432, 47, 47, 108, 111, 99, 97, 108, 104) in
  let r8_40 = wr8(r8_32, 440, 111, 115, 116, 58, 56, 48, 56, 48) in
  let r8_48 = w(r8_40, 448, 47) in
  let r8_49 = w(r8_48, 449, 34) in
  let r8_50 = w(r8_49, 450, 125) in
  run_vec(r8_50, 8, 51, 0);
fn t9(s:ints) -> ints =
  let r9_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r9_8 = wr8(r9_0, 408, 34, 65, 112, 112, 34, 44, 34, 105) in
  let r9_16 = wr8(r9_8, 416, 99, 111, 110, 115, 34, 58, 91, 123) in
  let r9_24 = wr8(r9_16, 424, 34, 115, 114, 99, 34, 58, 34, 47) in
  let r9_32 = wr8(r9_24, 432, 105, 46, 112, 110, 103, 34, 44, 34) in
  let r9_40 = wr8(r9_32, 440, 115, 105, 122, 101, 115, 34, 58, 34) in
  let r9_48 = wr8(r9_40, 448, 49, 57, 50, 120, 49, 57, 50, 34) in
  let r9_56 = wr8(r9_48, 456, 44, 34, 116, 121, 112, 101, 34, 58) in
  let r9_64 = wr8(r9_56, 464, 34, 105, 109, 97, 103, 101, 47, 112) in
  let r9_72 = w(r9_64, 472, 110) in
  let r9_73 = w(r9_72, 473, 103) in
  let r9_74 = w(r9_73, 474, 34) in
  let r9_75 = w(r9_74, 475, 125) in
  let r9_76 = w(r9_75, 476, 93) in
  let r9_77 = w(r9_76, 477, 125) in
  run_vec(r9_77, 9, 78, 0);
fn t10(s:ints) -> ints =
  let r10_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r10_8 = wr8(r10_0, 408, 34, 65, 112, 112, 34, 44, 34, 105) in
  let r10_16 = wr8(r10_8, 416, 99, 111, 110, 115, 34, 58, 91, 123) in
  let r10_24 = wr8(r10_16, 424, 34, 115, 114, 99, 34, 58, 34, 47) in
  let r10_32 = wr8(r10_24, 432, 97, 46, 112, 110, 103, 34, 125, 44) in
  let r10_40 = wr8(r10_32, 440, 123, 34, 115, 114, 99, 34, 58, 34) in
  let r10_48 = wr8(r10_40, 448, 47, 98, 46, 115, 118, 103, 34, 44) in
  let r10_56 = wr8(r10_48, 456, 34, 116, 121, 112, 101, 34, 58, 34) in
  let r10_64 = wr8(r10_56, 464, 105, 109, 97, 103, 101, 47, 115, 118) in
  let r10_72 = wr8(r10_64, 472, 103, 43, 120, 109, 108, 34, 125, 93) in
  let r10_80 = w(r10_72, 480, 125) in
  run_vec(r10_80, 10, 81, 0);
fn t11(s:ints) -> ints =
  let r11_0 = wr8(s, 400, 32, 13, 10, 123, 32, 34, 110, 97) in
  let r11_8 = wr8(r11_0, 408, 109, 101, 34, 32, 58, 32, 34, 77) in
  let r11_16 = wr8(r11_8, 416, 121, 32, 65, 112, 112, 34, 44, 32) in
  let r11_24 = wr8(r11_16, 424, 34, 105, 99, 111, 110, 115, 34, 32) in
  let r11_32 = wr8(r11_24, 432, 58, 32, 91, 32, 93, 32, 125, 10) in
  let r11_40 = w(r11_32, 440, 32) in
  run_vec(r11_40, 11, 41, 0);
fn t12(s:ints) -> ints =
  let r12_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r12_8 = wr8(r12_0, 408, 34, 65, 112, 112, 34, 44, 34, 108) in
  let r12_16 = wr8(r12_8, 416, 97, 110, 103, 34, 58, 34, 101, 110) in
  let r12_24 = wr8(r12_16, 424, 34, 44, 34, 112, 114, 101, 102, 101) in
  let r12_32 = wr8(r12_24, 432, 114, 95, 114, 101, 108, 97, 116, 101) in
  let r12_40 = wr8(r12_32, 440, 100, 95, 97, 112, 112, 108, 105, 99) in
  let r12_48 = wr8(r12_40, 448, 97, 116, 105, 111, 110, 115, 34, 58) in
  let r12_56 = wr8(r12_48, 456, 102, 97, 108, 115, 101, 44, 34, 101) in
  let r12_64 = wr8(r12_56, 464, 120, 116, 114, 97, 34, 58, 123, 34) in
  let r12_72 = wr8(r12_64, 472, 107, 34, 58, 91, 49, 44, 50, 93) in
  let r12_80 = w(r12_72, 480, 125) in
  let r12_81 = w(r12_80, 481, 125) in
  run_vec(r12_81, 12, 82, 0);
fn t13(s:ints) -> ints =
  run_vec(s, 13, 0, 1);
fn t14(s:ints) -> ints =
  let r14_0 = w(s, 400, 123) in
  run_vec(r14_0, 14, 1, 1);
fn t15(s:ints) -> ints =
  let r15_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r15_8 = w(r15_0, 408, 34) in
  let r15_9 = w(r15_8, 409, 65) in
  let r15_10 = w(r15_9, 410, 0) in
  let r15_11 = w(r15_10, 411, 34) in
  let r15_12 = w(r15_11, 412, 125) in
  run_vec(r15_12, 15, 13, 2);
fn t16(s:ints) -> ints =
  let r16_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r16_8 = w(r16_0, 408, 34) in
  let r16_9 = w(r16_8, 409, 65) in
  let r16_10 = w(r16_9, 410, 7) in
  let r16_11 = w(r16_10, 411, 34) in
  let r16_12 = w(r16_11, 412, 125) in
  run_vec(r16_12, 16, 13, 2);
fn t17(s:ints) -> ints =
  let r17_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r17_8 = w(r17_0, 408, 34) in
  let r17_9 = w(r17_8, 409, 65) in
  let r17_10 = w(r17_9, 410, 127) in
  let r17_11 = w(r17_10, 411, 34) in
  let r17_12 = w(r17_11, 412, 125) in
  run_vec(r17_12, 17, 13, 2);
fn t18(s:ints) -> ints =
  let r18_0 = w(s, 400, 91) in
  let r18_1 = w(r18_0, 401, 93) in
  run_vec(r18_1, 18, 2, 3);
fn t19(s:ints) -> ints =
  let r19_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r19_8 = w(r19_0, 408, 34) in
  let r19_9 = w(r19_8, 409, 65) in
  let r19_10 = w(r19_9, 410, 112) in
  let r19_11 = w(r19_10, 411, 112) in
  let r19_12 = w(r19_11, 412, 34) in
  let r19_13 = w(r19_12, 413, 44) in
  let r19_14 = w(r19_13, 414, 125) in
  run_vec(r19_14, 19, 15, 3);
fn t20(s:ints) -> ints =
  let r20_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r20_8 = w(r20_0, 408, 34) in
  let r20_9 = w(r20_8, 409, 65) in
  let r20_10 = w(r20_9, 410, 112) in
  let r20_11 = w(r20_10, 411, 112) in
  let r20_12 = w(r20_11, 412, 34) in
  run_vec(r20_12, 20, 13, 3);
fn t21(s:ints) -> ints =
  let r21_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r21_8 = w(r21_0, 408, 34) in
  let r21_9 = w(r21_8, 409, 65) in
  let r21_10 = w(r21_9, 410, 112) in
  let r21_11 = w(r21_10, 411, 112) in
  let r21_12 = w(r21_11, 412, 34) in
  let r21_13 = w(r21_12, 413, 125) in
  let r21_14 = w(r21_13, 414, 120) in
  run_vec(r21_14, 21, 15, 3);
fn t22(s:ints) -> ints =
  let r22_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r22_8 = wr8(r22_0, 408, 34, 65, 112, 112, 34, 44, 34, 105) in
  let r22_16 = wr8(r22_8, 416, 99, 111, 110, 115, 34, 58, 91, 93) in
  let r22_24 = w(r22_16, 424, 93) in
  run_vec(r22_24, 22, 25, 3);
fn t23(s:ints) -> ints =
  let r23_0 = wr8(s, 400, 123, 34, 97, 34, 58, 123, 34, 97) in
  let r23_8 = wr8(r23_0, 408, 34, 58, 123, 34, 97, 34, 58, 123) in
  let r23_16 = wr8(r23_8, 416, 34, 97, 34, 58, 123, 34, 97, 34) in
  let r23_24 = wr8(r23_16, 424, 58, 123, 34, 97, 34, 58, 123, 34) in
  let r23_32 = wr8(r23_24, 432, 97, 34, 58, 123, 34, 97, 34, 58) in
  let r23_40 = wr8(r23_32, 440, 123, 34, 97, 34, 58, 123, 34, 97) in
  let r23_48 = wr8(r23_40, 448, 34, 58, 123, 34, 97, 34, 58, 123) in
  let r23_56 = wr8(r23_48, 456, 34, 97, 34, 58, 123, 34, 97, 34) in
  let r23_64 = wr8(r23_56, 464, 58, 123, 34, 97, 34, 58, 123, 34) in
  let r23_72 = wr8(r23_64, 472, 97, 34, 58, 123, 34, 97, 34, 58) in
  let r23_80 = wr8(r23_72, 480, 123, 125, 125, 125, 125, 125, 125, 125) in
  let r23_88 = wr8(r23_80, 488, 125, 125, 125, 125, 125, 125, 125, 125) in
  let r23_96 = w(r23_88, 496, 125) in
  let r23_97 = w(r23_96, 497, 125) in
  run_vec(r23_97, 23, 98, 3);
fn t24(s:ints) -> ints =
  let r24_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r24_8 = wr8(r24_0, 408, 34, 65, 34, 44, 34, 110, 97, 109) in
  let r24_16 = w(r24_8, 416, 101) in
  let r24_17 = w(r24_16, 417, 34) in
  let r24_18 = w(r24_17, 418, 58) in
  let r24_19 = w(r24_18, 419, 34) in
  let r24_20 = w(r24_19, 420, 66) in
  let r24_21 = w(r24_20, 421, 34) in
  let r24_22 = w(r24_21, 422, 125) in
  run_vec(r24_22, 24, 23, 4);
fn t25(s:ints) -> ints =
  let r25_0 = wr8(s, 400, 123, 34, 120, 34, 58, 49, 44, 34) in
  let r25_8 = wr8(r25_0, 408, 120, 34, 58, 50, 44, 34, 110, 97) in
  let r25_16 = wr8(r25_8, 416, 109, 101, 34, 58, 34, 65, 34, 125) in
  run_vec(r25_16, 25, 24, 4);
fn t26(s:ints) -> ints =
  let r26_0 = w(s, 400, 123) in
  let r26_1 = w(r26_0, 401, 125) in
  run_vec(r26_1, 26, 2, 5);
fn t27(s:ints) -> ints =
  let r27_0 = wr8(s, 400, 123, 34, 100, 105, 115, 112, 108, 97) in
  let r27_8 = wr8(r27_0, 408, 121, 34, 58, 34, 115, 116, 97, 110) in
  let r27_16 = wr8(r27_8, 416, 100, 97, 108, 111, 110, 101, 34, 125) in
  run_vec(r27_16, 27, 24, 5);
fn t28(s:ints) -> ints =
  let r28_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r28_8 = w(r28_0, 408, 34) in
  let r28_9 = w(r28_8, 409, 34) in
  let r28_10 = w(r28_9, 410, 125) in
  run_vec(r28_10, 28, 11, 5);
fn t29(s:ints) -> ints =
  let r29_0 = wr8(s, 400, 123, 34, 115, 104, 111, 114, 116, 95) in
  let r29_8 = wr8(r29_0, 408, 110, 97, 109, 101, 34, 58, 34, 32) in
  let r29_16 = w(r29_8, 416, 32) in
  let r29_17 = w(r29_16, 417, 32) in
  let r29_18 = w(r29_17, 418, 34) in
  let r29_19 = w(r29_18, 419, 125) in
  run_vec(r29_19, 29, 20, 5);
fn t30(s:ints) -> ints =
  let r30_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r30_8 = w(r30_0, 408, 49) in
  let r30_9 = w(r30_8, 409, 50) in
  let r30_10 = w(r30_9, 410, 51) in
  let r30_11 = w(r30_10, 411, 125) in
  run_vec(r30_11, 30, 12, 5);
fn t31(s:ints) -> ints =
  let r31_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r31_8 = wr8(r31_0, 408, 34, 65, 34, 44, 34, 115, 116, 97) in
  let r31_16 = wr8(r31_8, 416, 114, 116, 95, 117, 114, 108, 34, 58) in
  let r31_24 = wr8(r31_16, 424, 34, 106, 97, 118, 97, 115, 99, 114) in
  let r31_32 = wr8(r31_24, 432, 105, 112, 116, 58, 97, 108, 101, 114) in
  let r31_40 = w(r31_32, 440, 116) in
  let r31_41 = w(r31_40, 441, 40) in
  let r31_42 = w(r31_41, 442, 49) in
  let r31_43 = w(r31_42, 443, 41) in
  let r31_44 = w(r31_43, 444, 34) in
  let r31_45 = w(r31_44, 445, 125) in
  run_vec(r31_45, 31, 46, 6);
fn t32(s:ints) -> ints =
  let r32_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r32_8 = wr8(r32_0, 408, 34, 65, 34, 44, 34, 115, 116, 97) in
  let r32_16 = wr8(r32_8, 416, 114, 116, 95, 117, 114, 108, 34, 58) in
  let r32_24 = wr8(r32_16, 424, 34, 102, 116, 112, 58, 47, 47, 97) in
  let r32_32 = w(r32_24, 432, 46) in
  let r32_33 = w(r32_32, 433, 105) in
  let r32_34 = w(r32_33, 434, 111) in
  let r32_35 = w(r32_34, 435, 34) in
  let r32_36 = w(r32_35, 436, 125) in
  run_vec(r32_36, 32, 37, 6);
fn t33(s:ints) -> ints =
  let r33_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r33_8 = wr8(r33_0, 408, 34, 65, 34, 44, 34, 115, 116, 97) in
  let r33_16 = wr8(r33_8, 416, 114, 116, 95, 117, 114, 108, 34, 58) in
  let r33_24 = w(r33_16, 424, 34) in
  let r33_25 = w(r33_24, 425, 34) in
  let r33_26 = w(r33_25, 426, 125) in
  run_vec(r33_26, 33, 27, 6);
fn t34(s:ints) -> ints =
  let r34_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r34_8 = wr8(r34_0, 408, 34, 65, 34, 44, 34, 100, 105, 115) in
  let r34_16 = wr8(r34_8, 416, 112, 108, 97, 121, 34, 58, 34, 112) in
  let r34_24 = w(r34_16, 424, 111) in
  let r34_25 = w(r34_24, 425, 112) in
  let r34_26 = w(r34_25, 426, 117) in
  let r34_27 = w(r34_26, 427, 112) in
  let r34_28 = w(r34_27, 428, 34) in
  let r34_29 = w(r34_28, 429, 125) in
  run_vec(r34_29, 34, 30, 7);
fn t35(s:ints) -> ints =
  let r35_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r35_8 = wr8(r35_0, 408, 34, 65, 34, 44, 34, 100, 105, 115) in
  let r35_16 = wr8(r35_8, 416, 112, 108, 97, 121, 34, 58, 49, 125) in
  run_vec(r35_16, 35, 24, 7);
fn t36(s:ints) -> ints =
  let r36_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r36_8 = wr8(r36_0, 408, 34, 65, 34, 44, 34, 116, 104, 101) in
  let r36_16 = wr8(r36_8, 416, 109, 101, 95, 99, 111, 108, 111, 114) in
  let r36_24 = wr8(r36_16, 424, 34, 58, 34, 114, 101, 100, 34, 125) in
  run_vec(r36_24, 36, 32, 8);
fn t37(s:ints) -> ints =
  let r37_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r37_8 = wr8(r37_0, 408, 34, 65, 34, 44, 34, 116, 104, 101) in
  let r37_16 = wr8(r37_8, 416, 109, 101, 95, 99, 111, 108, 111, 114) in
  let r37_24 = wr8(r37_16, 424, 34, 58, 34, 35, 49, 50, 34, 125) in
  run_vec(r37_24, 37, 32, 8);
fn t38(s:ints) -> ints =
  let r38_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r38_8 = wr8(r38_0, 408, 34, 65, 34, 44, 34, 98, 97, 99) in
  let r38_16 = wr8(r38_8, 416, 107, 103, 114, 111, 117, 110, 100, 95) in
  let r38_24 = wr8(r38_16, 424, 99, 111, 108, 111, 114, 34, 58, 34) in
  let r38_32 = wr8(r38_24, 432, 35, 71, 71, 71, 71, 71, 71, 34) in
  let r38_40 = w(r38_32, 440, 125) in
  run_vec(r38_40, 38, 41, 8);
fn t39(s:ints) -> ints =
  let r39_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r39_8 = wr8(r39_0, 408, 34, 65, 34, 44, 34, 98, 97, 99) in
  let r39_16 = wr8(r39_8, 416, 107, 103, 114, 111, 117, 110, 100, 95) in
  let r39_24 = wr8(r39_16, 424, 99, 111, 108, 111, 114, 34, 58, 34) in
  let r39_32 = wr8(r39_24, 432, 35, 49, 50, 51, 52, 53, 34, 125) in
  run_vec(r39_32, 39, 40, 8);
fn t40(s:ints) -> ints =
  let r40_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r40_8 = wr8(r40_0, 408, 34, 65, 34, 44, 34, 105, 99, 111) in
  let r40_16 = w(r40_8, 416, 110) in
  let r40_17 = w(r40_16, 417, 115) in
  let r40_18 = w(r40_17, 418, 34) in
  let r40_19 = w(r40_18, 419, 58) in
  let r40_20 = w(r40_19, 420, 123) in
  let r40_21 = w(r40_20, 421, 125) in
  let r40_22 = w(r40_21, 422, 125) in
  run_vec(r40_22, 40, 23, 9);
fn t41(s:ints) -> ints =
  let r41_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r41_8 = wr8(r41_0, 408, 34, 65, 34, 44, 34, 105, 99, 111) in
  let r41_16 = wr8(r41_8, 416, 110, 115, 34, 58, 91, 123, 34, 115) in
  let r41_24 = wr8(r41_16, 424, 105, 122, 101, 115, 34, 58, 34, 54) in
  let r41_32 = wr8(r41_24, 432, 52, 120, 54, 52, 34, 125, 93, 125) in
  run_vec(r41_32, 41, 40, 10);
fn t42(s:ints) -> ints =
  let r42_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r42_8 = wr8(r42_0, 408, 34, 65, 34, 44, 34, 105, 99, 111) in
  let r42_16 = wr8(r42_8, 416, 110, 115, 34, 58, 91, 123, 34, 115) in
  let r42_24 = wr8(r42_16, 424, 114, 99, 34, 58, 34, 106, 97, 118) in
  let r42_32 = wr8(r42_24, 432, 97, 115, 99, 114, 105, 112, 116, 58) in
  let r42_40 = w(r42_32, 440, 120) in
  let r42_41 = w(r42_40, 441, 34) in
  let r42_42 = w(r42_41, 442, 125) in
  let r42_43 = w(r42_42, 443, 93) in
  let r42_44 = w(r42_43, 444, 125) in
  run_vec(r42_44, 42, 45, 10);
fn t43(s:ints) -> ints =
  let r43_0 = wr8(s, 400, 123, 34, 110, 97, 109, 101, 34, 58) in
  let r43_8 = wr8(r43_0, 408, 34, 65, 34, 44, 34, 105, 99, 111) in
  let r43_16 = wr8(r43_8, 416, 110, 115, 34, 58, 91, 123, 34, 115) in
  let r43_24 = wr8(r43_16, 424, 114, 99, 34, 58, 34, 47, 105, 46) in
  let r43_32 = wr8(r43_24, 432, 112, 110, 103, 34, 44, 34, 115, 105) in
  let r43_40 = wr8(r43_32, 440, 122, 101, 115, 34, 58, 34, 34, 125) in
  let r43_48 = w(r43_40, 448, 93) in
  let r43_49 = w(r43_48, 449, 125) in
  run_vec(r43_49, 43, 50, 11);

fn main(s:ints) -> ints =
  let s0 = w(s, 0, 1464680782) in let s1 = w(s0, 1, 1) in let s2 = w(s1, 2, 0) in let s3 = w(s2, 3, 44) in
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
