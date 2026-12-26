// JSON Feed v1.1 Specification Validator (RFC 8259 subset + JF11 rules)
// Pure-GS zero-libc static ELF64 | Strict linear s:ints | Flat iterate | <=3 iterate per fn
// Output HDR (s[0..7]): (magic=1246114097 "JF11", ver=1, err, total=44, passed, exp_pass=44, hdr_len=4, flags=16)
// Buffer: s[400..655] (max 256B) | Stack: s[100..115] (depth<=16) | Status: s[300..343]

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wr8(s:ints, p:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> ints =
  let s0 = w(s, p, b0) in let s1 = w(s0, p + 1, b1) in let s2 = w(s1, p + 2, b2) in let s3 = w(s2, p + 3, b3) in
  let s4 = w(s3, p + 4, b4) in let s5 = w(s4, p + 5, b5) in let s6 = w(s5, p + 6, b6) in w(s6, p + 7, b7);

fn is_ws(b:int) -> int = (b == 32 || b == 9 || b == 13 || b == 10) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b >= 0 && b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;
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

// Exact byte-range equality for duplicate key / item id checks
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

fn record_top_key(s:ints, ks:int, kl:int, act:int) -> ints =
  let cnt = r(s, 30) in
  let dup = (act == 1 && has_dup_8(s, 120, 130, cnt, ks, kl) == 1) ? 1 : 0 in
  let s1 = set_err_if(s, dup, 4) in
  let keep = (act == 1 && dup == 0 && cnt < 8) ? 1 : 0 in
  let s2 = set_slot_if(s1, keep, 120 + cnt, ks) in
  let s3 = set_slot_if(s2, keep, 130 + cnt, kl) in
  set_slot_if(s3, keep, 30, cnt + 1);

fn record_item_id(s:ints, ks:int, kl:int, act:int) -> ints =
  let cnt = r(s, 31) in
  let dup = (act == 1 && has_dup_8(s, 140, 150, cnt, ks, kl) == 1) ? 1 : 0 in
  let s1 = set_err_if(s, dup, 10) in
  let keep = (act == 1 && dup == 0 && cnt < 8) ? 1 : 0 in
  let s2 = set_slot_if(s1, keep, 140 + cnt, ks) in
  let s3 = set_slot_if(s2, keep, 150 + cnt, kl) in
  set_slot_if(s3, keep, 31, cnt + 1);

// Literal matchers for JSON Feed v1.1 keys & values
fn lit_version_c0(s:ints, p:int) -> int = (at(s, p+0)==118 && at(s, p+1)==101 && at(s, p+2)==114 && at(s, p+3)==115) ? 1 : 0;
fn lit_version_c1(s:ints, p:int) -> int = (at(s, p+4)==105 && at(s, p+5)==111 && at(s, p+6)==110) ? 1 : 0;
fn lit_version(s:ints, p:int, len:int) -> int =
  len != 7 ? 0 :
  (let v0 = lit_version_c0(s, p) in let v1 = lit_version_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn lit_jf11_c0(s:ints, p:int) -> int = (at(s, p+0)==104 && at(s, p+1)==116 && at(s, p+2)==116 && at(s, p+3)==112) ? 1 : 0;
fn lit_jf11_c1(s:ints, p:int) -> int = (at(s, p+4)==115 && at(s, p+5)==58 && at(s, p+6)==47 && at(s, p+7)==47) ? 1 : 0;
fn lit_jf11_c2(s:ints, p:int) -> int = (at(s, p+8)==106 && at(s, p+9)==115 && at(s, p+10)==111 && at(s, p+11)==110) ? 1 : 0;
fn lit_jf11_c3(s:ints, p:int) -> int = (at(s, p+12)==102 && at(s, p+13)==101 && at(s, p+14)==101 && at(s, p+15)==100) ? 1 : 0;
fn lit_jf11_c4(s:ints, p:int) -> int = (at(s, p+16)==46 && at(s, p+17)==111 && at(s, p+18)==114 && at(s, p+19)==103) ? 1 : 0;
fn lit_jf11_c5(s:ints, p:int) -> int = (at(s, p+20)==47 && at(s, p+21)==118 && at(s, p+22)==101 && at(s, p+23)==114) ? 1 : 0;
fn lit_jf11_c6(s:ints, p:int) -> int = (at(s, p+24)==115 && at(s, p+25)==105 && at(s, p+26)==111 && at(s, p+27)==110) ? 1 : 0;
fn lit_jf11_c7(s:ints, p:int) -> int = (at(s, p+28)==47 && at(s, p+29)==49 && at(s, p+30)==46 && at(s, p+31)==49) ? 1 : 0;
fn lit_jf11(s:ints, p:int, len:int) -> int =
  len != 32 ? 0 :
  (let v0 = lit_jf11_c0(s, p) in let v1 = lit_jf11_c1(s, p) in let v2 = lit_jf11_c2(s, p) in let v3 = lit_jf11_c3(s, p) in let v4 = lit_jf11_c4(s, p) in let v5 = lit_jf11_c5(s, p) in let v6 = lit_jf11_c6(s, p) in let v7 = lit_jf11_c7(s, p) in (v0 + v1 + v2 + v3 + v4 + v5 + v6 + v7) == 8 ? 1 : 0);
fn lit_title_c0(s:ints, p:int) -> int = (at(s, p+0)==116 && at(s, p+1)==105 && at(s, p+2)==116 && at(s, p+3)==108) ? 1 : 0;
fn lit_title_c1(s:ints, p:int) -> int = (at(s, p+4)==101) ? 1 : 0;
fn lit_title(s:ints, p:int, len:int) -> int =
  len != 5 ? 0 :
  (let v0 = lit_title_c0(s, p) in let v1 = lit_title_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn lit_items_c0(s:ints, p:int) -> int = (at(s, p+0)==105 && at(s, p+1)==116 && at(s, p+2)==101 && at(s, p+3)==109) ? 1 : 0;
fn lit_items_c1(s:ints, p:int) -> int = (at(s, p+4)==115) ? 1 : 0;
fn lit_items(s:ints, p:int, len:int) -> int =
  len != 5 ? 0 :
  (let v0 = lit_items_c0(s, p) in let v1 = lit_items_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn lit_hp_url_c0(s:ints, p:int) -> int = (at(s, p+0)==104 && at(s, p+1)==111 && at(s, p+2)==109 && at(s, p+3)==101) ? 1 : 0;
fn lit_hp_url_c1(s:ints, p:int) -> int = (at(s, p+4)==95 && at(s, p+5)==112 && at(s, p+6)==97 && at(s, p+7)==103) ? 1 : 0;
fn lit_hp_url_c2(s:ints, p:int) -> int = (at(s, p+8)==101 && at(s, p+9)==95 && at(s, p+10)==117 && at(s, p+11)==114) ? 1 : 0;
fn lit_hp_url_c3(s:ints, p:int) -> int = (at(s, p+12)==108) ? 1 : 0;
fn lit_hp_url(s:ints, p:int, len:int) -> int =
  len != 13 ? 0 :
  (let v0 = lit_hp_url_c0(s, p) in let v1 = lit_hp_url_c1(s, p) in let v2 = lit_hp_url_c2(s, p) in let v3 = lit_hp_url_c3(s, p) in (v0 + v1 + v2 + v3) == 4 ? 1 : 0);
fn lit_feed_url_c0(s:ints, p:int) -> int = (at(s, p+0)==102 && at(s, p+1)==101 && at(s, p+2)==101 && at(s, p+3)==100) ? 1 : 0;
fn lit_feed_url_c1(s:ints, p:int) -> int = (at(s, p+4)==95 && at(s, p+5)==117 && at(s, p+6)==114 && at(s, p+7)==108) ? 1 : 0;
fn lit_feed_url(s:ints, p:int, len:int) -> int =
  len != 8 ? 0 :
  (let v0 = lit_feed_url_c0(s, p) in let v1 = lit_feed_url_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn lit_id_c0(s:ints, p:int) -> int = (at(s, p+0)==105 && at(s, p+1)==100) ? 1 : 0;
fn lit_id(s:ints, p:int, len:int) -> int =
  len != 2 ? 0 :
  (let v0 = lit_id_c0(s, p) in (v0) == 1 ? 1 : 0);
fn lit_ctext_c0(s:ints, p:int) -> int = (at(s, p+0)==99 && at(s, p+1)==111 && at(s, p+2)==110 && at(s, p+3)==116) ? 1 : 0;
fn lit_ctext_c1(s:ints, p:int) -> int = (at(s, p+4)==101 && at(s, p+5)==110 && at(s, p+6)==116 && at(s, p+7)==95) ? 1 : 0;
fn lit_ctext_c2(s:ints, p:int) -> int = (at(s, p+8)==116 && at(s, p+9)==101 && at(s, p+10)==120 && at(s, p+11)==116) ? 1 : 0;
fn lit_ctext(s:ints, p:int, len:int) -> int =
  len != 12 ? 0 :
  (let v0 = lit_ctext_c0(s, p) in let v1 = lit_ctext_c1(s, p) in let v2 = lit_ctext_c2(s, p) in (v0 + v1 + v2) == 3 ? 1 : 0);
fn lit_chtml_c0(s:ints, p:int) -> int = (at(s, p+0)==99 && at(s, p+1)==111 && at(s, p+2)==110 && at(s, p+3)==116) ? 1 : 0;
fn lit_chtml_c1(s:ints, p:int) -> int = (at(s, p+4)==101 && at(s, p+5)==110 && at(s, p+6)==116 && at(s, p+7)==95) ? 1 : 0;
fn lit_chtml_c2(s:ints, p:int) -> int = (at(s, p+8)==104 && at(s, p+9)==116 && at(s, p+10)==109 && at(s, p+11)==108) ? 1 : 0;
fn lit_chtml(s:ints, p:int, len:int) -> int =
  len != 12 ? 0 :
  (let v0 = lit_chtml_c0(s, p) in let v1 = lit_chtml_c1(s, p) in let v2 = lit_chtml_c2(s, p) in (v0 + v1 + v2) == 3 ? 1 : 0);

fn m_http4(s:ints, p:int) -> int =
  let c0 = at(s, p) in let c1 = at(s, p+1) in let c2 = at(s, p+2) in let c3 = at(s, p+3) in
  (c0==104 && c1==116 && c2==116 && c3==112) ? 1 : 0;
fn is_url_ok(s:ints, p:int, len:int) -> int =
  let b0 = m_http4(s, p) in
  let h1 = (len >= 8 && b0==1 && at(s,p+4)==58 && at(s,p+5)==47 && at(s,p+6)==47 && at(s,p+7)>32) ? 1 : 0 in
  let h2 = (len >= 9 && b0==1 && at(s,p+4)==115 && at(s,p+5)==58 && at(s,p+6)==47 && at(s,p+7)==47 && at(s,p+8)>32) ? 1 : 0 in
  (h1 + h2) > 0 ? 1 : 0;

// Pass 2: pure JSON balance, depth<=16, root object, trailing-comma & string termination guard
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

// Pass 3: JSON Feed v1.1 schema & semantic validator
// s[32]=top_st(0:key/},1::,2:val,3:,/}), s[33]=in_items, s[34]=item_st(0:{/],1:key/},2::,3:val,4:,/},5:,/])
// s[35]=cur_val_kind (top: 1=ver,2=title,3=url,4=items; item: 1=id,2=content), s[36]=item_has_id, s[37]=item_has_cnt
// s[38]=str_start, s[39]=str_nonws, s[40]=str_kind(0:ign,1:top_k,2:top_v,3:it_k,4:it_v), s[41]=in_skip_depth
fn top_key_done(s:ints, ks:int, kl:int, act:int) -> ints =
  let kv = lit_version(s, ks, kl) == 1 ? 1 :
           (lit_title(s, ks, kl) == 1 ? 2 :
            ((lit_hp_url(s, ks, kl) == 1 || lit_feed_url(s, ks, kl) == 1) ? 3 :
             (lit_items(s, ks, kl) == 1 ? 4 : 0))) in
  let s1 = record_top_key(s, ks, kl, act) in
  let s2 = set_slot_if(s1, act, 35, kv) in
  set_slot_if(s2, act, 32, 1);

fn top_val_str_done(s:ints, vs:int, vl:int, nonws:int, act:int) -> ints =
  let kv = r(s, 35) in
  let v1 = (act == 1 && kv == 1) ? 1 : 0 in
  let v2 = (act == 1 && kv == 2) ? 1 : 0 in
  let v3 = (act == 1 && kv == 3) ? 1 : 0 in
  let v4 = (act == 1 && kv == 4) ? 1 : 0 in
  let ver_ok = lit_jf11(s, vs, vl) in
  let url_ok = is_url_ok(s, vs, vl) in
  let e1 = (v1 == 1 && ver_ok == 0) ? 1 : 0 in
  let e2 = (v2 == 1 && nonws == 0) ? 1 : 0 in
  let e3 = (v3 == 1 && url_ok == 0) ? 1 : 0 in
  let ok = (act == 1 && (e1 + e2 + e3 + v4) == 0) ? 1 : 0 in
  let s1 = set_slot_if(s, (v1 == 1 && ver_ok == 1) ? 1 : 0, 25, 1) in
  let s2 = set_err_if(s1, e1, 5) in
  let s3 = set_slot_if(s2, (v2 == 1 && nonws == 1) ? 1 : 0, 26, 1) in
  let s4 = set_err_if(s3, e2, 6) in
  let s5 = set_err_if(s4, e3, 7) in
  let s6 = set_err_if(s5, v4, 8) in
  let s7 = set_slot_if(s6, ok, 32, 3) in
  set_slot_if(s7, ok, 35, 0);

fn it_key_done(s:ints, ks:int, kl:int, act:int) -> ints =
  let kv = lit_id(s, ks, kl) == 1 ? 1 :
           ((lit_ctext(s, ks, kl) == 1 || lit_chtml(s, ks, kl) == 1) ? 2 : 0) in
  let s1 = set_slot_if(s, act, 35, kv) in
  set_slot_if(s1, act, 34, 2);

fn it_val_str_done(s:ints, vs:int, vl:int, nonws:int, act:int) -> ints =
  let kv = r(s, 35) in
  let v1 = (act == 1 && kv == 1) ? 1 : 0 in
  let v2 = (act == 1 && kv == 2) ? 1 : 0 in
  let e9 = (v1 == 1 && nonws == 0) ? 1 : 0 in
  let do_id = (v1 == 1 && nonws == 1) ? 1 : 0 in
  let dup_id = (do_id == 1 && has_dup_8(s, 140, 150, r(s, 31), vs, vl) == 1) ? 1 : 0 in
  let ok = (act == 1 && e9 == 0 && dup_id == 0) ? 1 : 0 in
  let s1 = set_err_if(s, e9, 9) in
  let s2 = record_item_id(s1, vs, vl, do_id) in
  let s3 = set_slot_if(s2, (do_id == 1 && dup_id == 0) ? 1 : 0, 36, 1) in
  let s4 = set_slot_if(s3, v2, 37, 1) in
  let s5 = set_slot_if(s4, ok, 34, 4) in
  set_slot_if(s5, ok, 35, 0);

fn jf_str_close(s:ints, i:int) -> ints =
  let sm = r(s, 40) in let st = r(s, 38) in let nw = r(s, 39) in let ln = i - st in
  let s0 = w(w(s, 21, 0), 40, 0) in
  let s1 = top_key_done(s0, st, ln, sm == 1 ? 1 : 0) in
  let s2 = top_val_str_done(s1, st, ln, nw, sm == 2 ? 1 : 0) in
  let s3 = it_key_done(s2, st, ln, sm == 3 ? 1 : 0) in
  it_val_str_done(s3, st, ln, nw, sm == 4 ? 1 : 0);

fn jf_handle_item_ch(s:ints, ch:int, i:int) -> ints =
  let ist = r(s, 34) in let kv = r(s, 35) in
  ist == 0 ? (ch == 123 ? w(w(w(s, 34, 1), 36, 0), 37, 0) :
              (ch == 93 ? w(w(s, 33, 0), 32, 3) : set_err(s, 9))) :
  (ist == 1 ? (ch == 34 ? w(w(w(w(s, 21, 1), 38, i+1), 39, 0), 40, 3) :
               (ch == 125 ? (r(s, 36) == 0 ? set_err(s, 9) : (r(s, 37) == 0 ? set_err(s, 11) : w(s, 34, 5))) : s)) :
   (ist == 2 ? (ch == 58 ? w(s, 34, 3) : set_err(s, 3)) :
    (ist == 3 ? (ch == 34 ? w(w(w(w(s, 21, 1), 38, i+1), 39, 0), 40, 4) :
                 ((ch == 123 || ch == 91) ? (kv == 1 ? set_err(s, 9) : (kv == 2 ? set_err(s, 11) : w(w(s, 41, 1), 34, 4))) :
                  ((ch == 44 || ch == 125) ? set_err(s, 3) :
                   (kv == 1 ? set_err(s, 9) : (kv == 2 ? set_err(s, 11) : w(w(s, 34, 4), 45, 1)))))) :
     (ist == 4 ? (ch == 44 ? w(s, 34, 1) :
                  (ch == 125 ? (r(s, 36) == 0 ? set_err(s, 9) : (r(s, 37) == 0 ? set_err(s, 11) : w(s, 34, 5))) : s)) :
      (ch == 44 ? w(s, 34, 0) : (ch == 93 ? w(w(s, 33, 0), 32, 3) : set_err(s, 3)))))));

fn jf_handle_top_ch(s:ints, ch:int, i:int) -> ints =
  let tst = r(s, 32) in let kv = r(s, 35) in
  tst == 0 ? (ch == 123 ? s : (ch == 34 ? w(w(w(w(s, 21, 1), 38, i+1), 39, 0), 40, 1) : (ch == 125 ? s : set_err(s, 3)))) :
  (tst == 1 ? (ch == 58 ? w(s, 32, 2) : set_err(s, 3)) :
   (tst == 2 ? (ch == 34 ? w(w(w(w(s, 21, 1), 38, i+1), 39, 0), 40, 2) :
                (ch == 91 ? (kv == 4 ? w(w(w(w(s, 27, 1), 33, 1), 34, 0), 35, 0) :
                             (kv == 1 ? set_err(s, 5) : (kv == 2 ? set_err(s, 6) : (kv == 3 ? set_err(s, 7) : w(w(s, 41, 1), 32, 3))))) :
                 (ch == 123 ? (kv == 1 ? set_err(s, 5) : (kv == 2 ? set_err(s, 6) : (kv == 3 ? set_err(s, 7) : (kv == 4 ? set_err(s, 8) : w(w(s, 41, 1), 32, 3))))) :
                  (kv == 1 ? set_err(s, 5) : (kv == 2 ? set_err(s, 6) : (kv == 3 ? set_err(s, 7) : (kv == 4 ? set_err(s, 8) : w(w(s, 32, 3), 45, 1)))))))) :
    (ch == 44 ? w(s, 32, 0) : (ch == 125 ? s : s))));

fn jf_step(s:ints, i:int) -> ints =
  let n = r(s, 16) in
  (r(s, 19) != 0 || i >= n) ? s :
  (let ch = at(s, i) in let ins = r(s, 21) in let esc = r(s, 22) in let sk = r(s, 41) in
   ins == 1 ?
     (esc == 1 ? w(w(s, 22, 0), 39, 1) :
      (ch == 92 ? w(s, 22, 1) :
       (ch == 34 ? jf_str_close(s, i) : (is_ws(ch) == 0 ? w(s, 39, 1) : s)))) :
   (sk > 0 ?
     (ch == 34 ? w(w(s, 21, 1), 40, 0) :
      ((ch == 123 || ch == 91) ? w(s, 41, sk + 1) :
       ((ch == 125 || ch == 93) ? w(s, 41, sk - 1) : s))) :
    (is_ws(ch) == 1 ? s :
     (r(s, 33) == 1 ? jf_handle_item_ch(s, ch, i) : jf_handle_top_ch(s, ch, i)))));

fn jf_fin(s:ints) -> ints =
  r(s, 19) != 0 ? s :
  (r(s, 25) == 0 ? set_err(s, 5) :
   (r(s, 26) == 0 ? set_err(s, 6) :
    (r(s, 27) == 0 ? set_err(s, 8) : s)));

fn stage_bal(s:ints) -> ints =
  let s0 = w(w(w(w(w(s, 21, 0), 22, 0), 23, 0), 24, 0), 47, 0) in
  bal_fin(iterate(bal_step, 256, s0));
fn stage_jf(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(s, 21, 0), 22, 0), 25, 0), 26, 0), 27, 0), 30, 0) in
  let s1 = w(w(w(w(w(w(s0, 31, 0), 32, 0), 33, 0), 34, 0), 35, 0), 41, 0) in
  let s2 = w(w(w(s1, 36, 0), 37, 0), 40, 0) in
  jf_fin(iterate(jf_step, 256, s2));

fn jf_validate(s:ints, blen:int) -> ints =
  let s0 = w(w(w(w(w(s, 16, blen), 18, 0), 19, 0), 20, 0), 45, 0) in
  let s1 = (blen < 2 || blen > 256) ? set_err(s0, 1) : s0 in
  let s2 = r(s1, 19) == 0 ? iterate(sec_step, 256, s1) : s1 in
  let s3 = (r(s2, 19) == 0 && r(s2, 20) == 1) ? set_err(s2, 2) : s2 in
  let s4 = r(s3, 19) == 0 ? stage_bal(s3) : s3 in
  r(s4, 19) == 0 ? stage_jf(s4) : s4;

fn rec_vec(s:ints, idx:int, got:int, exp:int) -> ints =
  let ok = got == exp ? 1 : 0 in
  let s1 = w(s, 300 + idx, ok == 1 ? 0 : (got * 100 + exp + 1)) in
  let prev = r(s1, 4) in
  w(s1, 4, prev + ok);
fn run_vec(s:ints, idx:int, blen:int, exp:int) -> ints =
  let sr = jf_validate(s, blen) in rec_vec(sr, idx, r(sr, 18), exp);

fn t0(s:ints) -> ints =
  let r0_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r0_8 = wr8(r0_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r0_16 = wr8(r0_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r0_24 = wr8(r0_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r0_32 = wr8(r0_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r0_40 = wr8(r0_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r0_48 = wr8(r0_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r0_56 = wr8(r0_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r0_64 = w(r0_56, 464, 34) in
  let r0_65 = w(r0_64, 465, 58) in
  let r0_66 = w(r0_65, 466, 91) in
  let r0_67 = w(r0_66, 467, 93) in
  let r0_68 = w(r0_67, 468, 125) in
  run_vec(r0_68, 0, 69, 0);
fn t1(s:ints) -> ints =
  let r1_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r1_8 = wr8(r1_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r1_16 = wr8(r1_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r1_24 = wr8(r1_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r1_32 = wr8(r1_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r1_40 = wr8(r1_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r1_48 = wr8(r1_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r1_56 = wr8(r1_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r1_64 = wr8(r1_56, 464, 34, 58, 91, 123, 34, 105, 100, 34) in
  let r1_72 = wr8(r1_64, 472, 58, 34, 49, 34, 44, 34, 99, 111) in
  let r1_80 = wr8(r1_72, 480, 110, 116, 101, 110, 116, 95, 116, 101) in
  let r1_88 = wr8(r1_80, 488, 120, 116, 34, 58, 34, 104, 105, 34) in
  let r1_96 = w(r1_88, 496, 125) in
  let r1_97 = w(r1_96, 497, 93) in
  let r1_98 = w(r1_97, 498, 125) in
  run_vec(r1_98, 1, 99, 0);
fn t2(s:ints) -> ints =
  let r2_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r2_8 = wr8(r2_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r2_16 = wr8(r2_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r2_24 = wr8(r2_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r2_32 = wr8(r2_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r2_40 = wr8(r2_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r2_48 = wr8(r2_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r2_56 = wr8(r2_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r2_64 = wr8(r2_56, 464, 34, 58, 91, 123, 34, 105, 100, 34) in
  let r2_72 = wr8(r2_64, 472, 58, 34, 49, 34, 44, 34, 99, 111) in
  let r2_80 = wr8(r2_72, 480, 110, 116, 101, 110, 116, 95, 104, 116) in
  let r2_88 = wr8(r2_80, 488, 109, 108, 34, 58, 34, 60, 112, 62) in
  let r2_96 = wr8(r2_88, 496, 120, 60, 47, 112, 62, 34, 125, 93) in
  let r2_104 = w(r2_96, 504, 125) in
  run_vec(r2_104, 2, 105, 0);
fn t3(s:ints) -> ints =
  let r3_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r3_8 = wr8(r3_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r3_16 = wr8(r3_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r3_24 = wr8(r3_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r3_32 = wr8(r3_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r3_40 = wr8(r3_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r3_48 = wr8(r3_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r3_56 = wr8(r3_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r3_64 = wr8(r3_56, 464, 34, 58, 91, 123, 34, 105, 100, 34) in
  let r3_72 = wr8(r3_64, 472, 58, 34, 49, 34, 44, 34, 99, 111) in
  let r3_80 = wr8(r3_72, 480, 110, 116, 101, 110, 116, 95, 116, 101) in
  let r3_88 = wr8(r3_80, 488, 120, 116, 34, 58, 34, 97, 34, 44) in
  let r3_96 = wr8(r3_88, 496, 34, 99, 111, 110, 116, 101, 110, 116) in
  let r3_104 = wr8(r3_96, 504, 95, 104, 116, 109, 108, 34, 58, 34) in
  let r3_112 = w(r3_104, 512, 98) in
  let r3_113 = w(r3_112, 513, 34) in
  let r3_114 = w(r3_113, 514, 125) in
  let r3_115 = w(r3_114, 515, 93) in
  let r3_116 = w(r3_115, 516, 125) in
  run_vec(r3_116, 3, 117, 0);
fn t4(s:ints) -> ints =
  let r4_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r4_8 = wr8(r4_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r4_16 = wr8(r4_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r4_24 = wr8(r4_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r4_32 = wr8(r4_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r4_40 = wr8(r4_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r4_48 = wr8(r4_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r4_56 = wr8(r4_48, 456, 34, 44, 34, 104, 111, 109, 101, 95) in
  let r4_64 = wr8(r4_56, 464, 112, 97, 103, 101, 95, 117, 114, 108) in
  let r4_72 = wr8(r4_64, 472, 34, 58, 34, 104, 116, 116, 112, 115) in
  let r4_80 = wr8(r4_72, 480, 58, 47, 47, 97, 46, 105, 111, 34) in
  let r4_88 = wr8(r4_80, 488, 44, 34, 105, 116, 101, 109, 115, 34) in
  let r4_96 = w(r4_88, 496, 58) in
  let r4_97 = w(r4_96, 497, 91) in
  let r4_98 = w(r4_97, 498, 93) in
  let r4_99 = w(r4_98, 499, 125) in
  run_vec(r4_99, 4, 100, 0);
fn t5(s:ints) -> ints =
  let r5_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r5_8 = wr8(r5_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r5_16 = wr8(r5_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r5_24 = wr8(r5_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r5_32 = wr8(r5_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r5_40 = wr8(r5_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r5_48 = wr8(r5_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r5_56 = wr8(r5_48, 456, 34, 44, 34, 102, 101, 101, 100, 95) in
  let r5_64 = wr8(r5_56, 464, 117, 114, 108, 34, 58, 34, 104, 116) in
  let r5_72 = wr8(r5_64, 472, 116, 112, 58, 47, 47, 97, 46, 105) in
  let r5_80 = wr8(r5_72, 480, 111, 47, 102, 46, 106, 115, 111, 110) in
  let r5_88 = wr8(r5_80, 488, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r5_96 = w(r5_88, 496, 34) in
  let r5_97 = w(r5_96, 497, 58) in
  let r5_98 = w(r5_97, 498, 91) in
  let r5_99 = w(r5_98, 499, 93) in
  let r5_100 = w(r5_99, 500, 125) in
  run_vec(r5_100, 5, 101, 0);
fn t6(s:ints) -> ints =
  let r6_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r6_8 = wr8(r6_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r6_16 = wr8(r6_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r6_24 = wr8(r6_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r6_32 = wr8(r6_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r6_40 = wr8(r6_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r6_48 = wr8(r6_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r6_56 = wr8(r6_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r6_64 = wr8(r6_56, 464, 34, 58, 91, 123, 34, 105, 100, 34) in
  let r6_72 = wr8(r6_64, 472, 58, 34, 97, 34, 44, 34, 99, 111) in
  let r6_80 = wr8(r6_72, 480, 110, 116, 101, 110, 116, 95, 116, 101) in
  let r6_88 = wr8(r6_80, 488, 120, 116, 34, 58, 34, 49, 34, 125) in
  let r6_96 = wr8(r6_88, 496, 44, 123, 34, 105, 100, 34, 58, 34) in
  let r6_104 = wr8(r6_96, 504, 98, 34, 44, 34, 99, 111, 110, 116) in
  let r6_112 = wr8(r6_104, 512, 101, 110, 116, 95, 116, 101, 120, 116) in
  let r6_120 = wr8(r6_112, 520, 34, 58, 34, 50, 34, 125, 93, 125) in
  run_vec(r6_120, 6, 128, 0);
fn t7(s:ints) -> ints =
  let r7_0 = wr8(s, 400, 32, 32, 13, 10, 123, 34, 118, 101) in
  let r7_8 = wr8(r7_0, 408, 114, 115, 105, 111, 110, 34, 58, 34) in
  let r7_16 = wr8(r7_8, 416, 104, 116, 116, 112, 115, 58, 47, 47) in
  let r7_24 = wr8(r7_16, 424, 106, 115, 111, 110, 102, 101, 101, 100) in
  let r7_32 = wr8(r7_24, 432, 46, 111, 114, 103, 47, 118, 101, 114) in
  let r7_40 = wr8(r7_32, 440, 115, 105, 111, 110, 47, 49, 46, 49) in
  let r7_48 = wr8(r7_40, 448, 34, 44, 32, 34, 116, 105, 116, 108) in
  let r7_56 = wr8(r7_48, 456, 101, 34, 32, 58, 32, 34, 77, 121) in
  let r7_64 = wr8(r7_56, 464, 32, 70, 101, 101, 100, 34, 44, 32) in
  let r7_72 = wr8(r7_64, 472, 34, 105, 116, 101, 109, 115, 34, 32) in
  let r7_80 = wr8(r7_72, 480, 58, 32, 91, 32, 93, 32, 125, 10) in
  let r7_88 = w(r7_80, 488, 32) in
  run_vec(r7_88, 7, 89, 0);
fn t8(s:ints) -> ints =
  let r8_0 = wr8(s, 400, 123, 34, 116, 105, 116, 108, 101, 34) in
  let r8_8 = wr8(r8_0, 408, 58, 34, 84, 34, 44, 34, 105, 116) in
  let r8_16 = wr8(r8_8, 416, 101, 109, 115, 34, 58, 91, 93, 44) in
  let r8_24 = wr8(r8_16, 424, 34, 118, 101, 114, 115, 105, 111, 110) in
  let r8_32 = wr8(r8_24, 432, 34, 58, 34, 104, 116, 116, 112, 115) in
  let r8_40 = wr8(r8_32, 440, 58, 47, 47, 106, 115, 111, 110, 102) in
  let r8_48 = wr8(r8_40, 448, 101, 101, 100, 46, 111, 114, 103, 47) in
  let r8_56 = wr8(r8_48, 456, 118, 101, 114, 115, 105, 111, 110, 47) in
  let r8_64 = w(r8_56, 464, 49) in
  let r8_65 = w(r8_64, 465, 46) in
  let r8_66 = w(r8_65, 466, 49) in
  let r8_67 = w(r8_66, 467, 34) in
  let r8_68 = w(r8_67, 468, 125) in
  run_vec(r8_68, 8, 69, 0);
fn t9(s:ints) -> ints =
  let r9_0 = wr8(s, 400, 123, 34, 105, 116, 101, 109, 115, 34) in
  let r9_8 = wr8(r9_0, 408, 58, 91, 123, 34, 99, 111, 110, 116) in
  let r9_16 = wr8(r9_8, 416, 101, 110, 116, 95, 116, 101, 120, 116) in
  let r9_24 = wr8(r9_16, 424, 34, 58, 34, 111, 107, 34, 44, 34) in
  let r9_32 = wr8(r9_24, 432, 105, 100, 34, 58, 34, 57, 34, 125) in
  let r9_40 = wr8(r9_32, 440, 93, 44, 34, 118, 101, 114, 115, 105) in
  let r9_48 = wr8(r9_40, 448, 111, 110, 34, 58, 34, 104, 116, 116) in
  let r9_56 = wr8(r9_48, 456, 112, 115, 58, 47, 47, 106, 115, 111) in
  let r9_64 = wr8(r9_56, 464, 110, 102, 101, 101, 100, 46, 111, 114) in
  let r9_72 = wr8(r9_64, 472, 103, 47, 118, 101, 114, 115, 105, 111) in
  let r9_80 = wr8(r9_72, 480, 110, 47, 49, 46, 49, 34, 44, 34) in
  let r9_88 = wr8(r9_80, 488, 116, 105, 116, 108, 101, 34, 58, 34) in
  let r9_96 = w(r9_88, 496, 84) in
  let r9_97 = w(r9_96, 497, 34) in
  let r9_98 = w(r9_97, 498, 125) in
  run_vec(r9_98, 9, 99, 0);
fn t10(s:ints) -> ints =
  let r10_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r10_8 = wr8(r10_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r10_16 = wr8(r10_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r10_24 = wr8(r10_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r10_32 = wr8(r10_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r10_40 = wr8(r10_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r10_48 = wr8(r10_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r10_56 = wr8(r10_48, 456, 34, 44, 34, 101, 120, 116, 114, 97) in
  let r10_64 = wr8(r10_56, 464, 34, 58, 123, 34, 97, 34, 58, 91) in
  let r10_72 = wr8(r10_64, 472, 49, 44, 50, 93, 125, 44, 34, 105) in
  let r10_80 = wr8(r10_72, 480, 116, 101, 109, 115, 34, 58, 91, 93) in
  let r10_88 = w(r10_80, 488, 125) in
  run_vec(r10_88, 10, 89, 0);
fn t11(s:ints) -> ints =
  let r11_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r11_8 = wr8(r11_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r11_16 = wr8(r11_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r11_24 = wr8(r11_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r11_32 = wr8(r11_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r11_40 = wr8(r11_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r11_48 = wr8(r11_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r11_56 = wr8(r11_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r11_64 = wr8(r11_56, 464, 34, 58, 91, 123, 34, 105, 100, 34) in
  let r11_72 = wr8(r11_64, 472, 58, 34, 49, 34, 44, 34, 99, 111) in
  let r11_80 = wr8(r11_72, 480, 110, 116, 101, 110, 116, 95, 116, 101) in
  let r11_88 = wr8(r11_80, 488, 120, 116, 34, 58, 34, 104, 105, 34) in
  let r11_96 = wr8(r11_88, 496, 44, 34, 116, 97, 103, 115, 34, 58) in
  let r11_104 = wr8(r11_96, 504, 91, 34, 120, 34, 93, 125, 93, 125) in
  run_vec(r11_104, 11, 112, 0);
fn t12(s:ints) -> ints =
  let r12_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r12_8 = wr8(r12_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r12_16 = wr8(r12_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r12_24 = wr8(r12_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r12_32 = wr8(r12_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r12_40 = wr8(r12_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r12_48 = wr8(r12_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r12_56 = wr8(r12_48, 456, 34, 44, 34, 101, 120, 112, 105, 114) in
  let r12_64 = wr8(r12_56, 464, 101, 100, 34, 58, 102, 97, 108, 115) in
  let r12_72 = wr8(r12_64, 472, 101, 44, 34, 105, 116, 101, 109, 115) in
  let r12_80 = wr8(r12_72, 480, 34, 58, 91, 123, 34, 105, 100, 34) in
  let r12_88 = wr8(r12_80, 488, 58, 34, 49, 34, 44, 34, 99, 111) in
  let r12_96 = wr8(r12_88, 496, 110, 116, 101, 110, 116, 95, 116, 101) in
  let r12_104 = wr8(r12_96, 504, 120, 116, 34, 58, 34, 97, 34, 125) in
  let r12_112 = w(r12_104, 512, 93) in
  let r12_113 = w(r12_112, 513, 125) in
  run_vec(r12_113, 12, 114, 0);
fn t13(s:ints) -> ints =
  run_vec(s, 13, 0, 1);
fn t14(s:ints) -> ints =
  let r14_0 = w(s, 400, 123) in
  run_vec(r14_0, 14, 1, 1);
fn t15(s:ints) -> ints =
  let r15_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r15_8 = wr8(r15_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r15_16 = wr8(r15_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r15_24 = wr8(r15_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r15_32 = wr8(r15_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r15_40 = wr8(r15_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r15_48 = wr8(r15_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r15_56 = wr8(r15_48, 456, 0, 34, 44, 34, 105, 116, 101, 109) in
  let r15_64 = w(r15_56, 464, 115) in
  let r15_65 = w(r15_64, 465, 34) in
  let r15_66 = w(r15_65, 466, 58) in
  let r15_67 = w(r15_66, 467, 91) in
  let r15_68 = w(r15_67, 468, 93) in
  let r15_69 = w(r15_68, 469, 125) in
  run_vec(r15_69, 15, 70, 2);
fn t16(s:ints) -> ints =
  let r16_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r16_8 = wr8(r16_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r16_16 = wr8(r16_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r16_24 = wr8(r16_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r16_32 = wr8(r16_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r16_40 = wr8(r16_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r16_48 = wr8(r16_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r16_56 = wr8(r16_48, 456, 7, 34, 44, 34, 105, 116, 101, 109) in
  let r16_64 = w(r16_56, 464, 115) in
  let r16_65 = w(r16_64, 465, 34) in
  let r16_66 = w(r16_65, 466, 58) in
  let r16_67 = w(r16_66, 467, 91) in
  let r16_68 = w(r16_67, 468, 93) in
  let r16_69 = w(r16_68, 469, 125) in
  run_vec(r16_69, 16, 70, 2);
fn t17(s:ints) -> ints =
  let r17_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r17_8 = wr8(r17_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r17_16 = wr8(r17_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r17_24 = wr8(r17_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r17_32 = wr8(r17_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r17_40 = wr8(r17_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r17_48 = wr8(r17_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r17_56 = wr8(r17_48, 456, 127, 34, 44, 34, 105, 116, 101, 109) in
  let r17_64 = w(r17_56, 464, 115) in
  let r17_65 = w(r17_64, 465, 34) in
  let r17_66 = w(r17_65, 466, 58) in
  let r17_67 = w(r17_66, 467, 91) in
  let r17_68 = w(r17_67, 468, 93) in
  let r17_69 = w(r17_68, 469, 125) in
  run_vec(r17_69, 17, 70, 2);
fn t18(s:ints) -> ints =
  let r18_0 = w(s, 400, 91) in
  let r18_1 = w(r18_0, 401, 93) in
  run_vec(r18_1, 18, 2, 3);
fn t19(s:ints) -> ints =
  let r19_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r19_8 = wr8(r19_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r19_16 = wr8(r19_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r19_24 = wr8(r19_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r19_32 = wr8(r19_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r19_40 = wr8(r19_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r19_48 = wr8(r19_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r19_56 = wr8(r19_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r19_64 = w(r19_56, 464, 34) in
  let r19_65 = w(r19_64, 465, 58) in
  let r19_66 = w(r19_65, 466, 91) in
  let r19_67 = w(r19_66, 467, 93) in
  let r19_68 = w(r19_67, 468, 44) in
  let r19_69 = w(r19_68, 469, 125) in
  run_vec(r19_69, 19, 70, 3);
fn t20(s:ints) -> ints =
  let r20_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r20_8 = wr8(r20_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r20_16 = wr8(r20_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r20_24 = wr8(r20_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r20_32 = wr8(r20_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r20_40 = wr8(r20_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r20_48 = wr8(r20_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r20_56 = wr8(r20_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r20_64 = w(r20_56, 464, 34) in
  let r20_65 = w(r20_64, 465, 58) in
  let r20_66 = w(r20_65, 466, 91) in
  let r20_67 = w(r20_66, 467, 93) in
  run_vec(r20_67, 20, 68, 3);
fn t21(s:ints) -> ints =
  let r21_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r21_8 = wr8(r21_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r21_16 = wr8(r21_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r21_24 = wr8(r21_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r21_32 = wr8(r21_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r21_40 = wr8(r21_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r21_48 = wr8(r21_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r21_56 = wr8(r21_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r21_64 = w(r21_56, 464, 34) in
  let r21_65 = w(r21_64, 465, 58) in
  let r21_66 = w(r21_65, 466, 91) in
  let r21_67 = w(r21_66, 467, 93) in
  let r21_68 = w(r21_67, 468, 125) in
  let r21_69 = w(r21_68, 469, 120) in
  run_vec(r21_69, 21, 70, 3);
fn t22(s:ints) -> ints =
  let r22_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r22_8 = wr8(r22_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r22_16 = wr8(r22_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r22_24 = wr8(r22_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r22_32 = wr8(r22_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r22_40 = wr8(r22_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r22_48 = wr8(r22_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r22_56 = wr8(r22_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r22_64 = w(r22_56, 464, 34) in
  let r22_65 = w(r22_64, 465, 58) in
  let r22_66 = w(r22_65, 466, 91) in
  let r22_67 = w(r22_66, 467, 93) in
  let r22_68 = w(r22_67, 468, 93) in
  run_vec(r22_68, 22, 69, 3);
fn t23(s:ints) -> ints =
  let r23_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r23_8 = wr8(r23_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r23_16 = wr8(r23_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r23_24 = wr8(r23_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r23_32 = wr8(r23_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r23_40 = wr8(r23_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r23_48 = wr8(r23_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r23_56 = wr8(r23_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r23_64 = w(r23_56, 464, 34) in
  let r23_65 = w(r23_64, 465, 58) in
  let r23_66 = w(r23_65, 466, 91) in
  let r23_67 = w(r23_66, 467, 44) in
  let r23_68 = w(r23_67, 468, 93) in
  let r23_69 = w(r23_68, 469, 125) in
  run_vec(r23_69, 23, 70, 3);
fn t24(s:ints) -> ints =
  let r24_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r24_8 = wr8(r24_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r24_16 = wr8(r24_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r24_24 = wr8(r24_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r24_32 = wr8(r24_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r24_40 = wr8(r24_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r24_48 = wr8(r24_40, 448, 105, 116, 108, 101, 34, 58, 34, 65) in
  let r24_56 = wr8(r24_48, 456, 34, 44, 34, 116, 105, 116, 108, 101) in
  let r24_64 = wr8(r24_56, 464, 34, 58, 34, 66, 34, 44, 34, 105) in
  let r24_72 = wr8(r24_64, 472, 116, 101, 109, 115, 34, 58, 91, 93) in
  let r24_80 = w(r24_72, 480, 125) in
  run_vec(r24_80, 24, 81, 4);
fn t25(s:ints) -> ints =
  let r25_0 = wr8(s, 400, 123, 34, 120, 34, 58, 49, 44, 34) in
  let r25_8 = wr8(r25_0, 408, 120, 34, 58, 50, 44, 34, 118, 101) in
  let r25_16 = wr8(r25_8, 416, 114, 115, 105, 111, 110, 34, 58, 34) in
  let r25_24 = wr8(r25_16, 424, 104, 116, 116, 112, 115, 58, 47, 47) in
  let r25_32 = wr8(r25_24, 432, 106, 115, 111, 110, 102, 101, 101, 100) in
  let r25_40 = wr8(r25_32, 440, 46, 111, 114, 103, 47, 118, 101, 114) in
  let r25_48 = wr8(r25_40, 448, 115, 105, 111, 110, 47, 49, 46, 49) in
  let r25_56 = wr8(r25_48, 456, 34, 44, 34, 116, 105, 116, 108, 101) in
  let r25_64 = wr8(r25_56, 464, 34, 58, 34, 84, 34, 44, 34, 105) in
  let r25_72 = wr8(r25_64, 472, 116, 101, 109, 115, 34, 58, 91, 93) in
  let r25_80 = w(r25_72, 480, 125) in
  run_vec(r25_80, 25, 81, 4);
fn t26(s:ints) -> ints =
  let r26_0 = wr8(s, 400, 123, 34, 116, 105, 116, 108, 101, 34) in
  let r26_8 = wr8(r26_0, 408, 58, 34, 84, 34, 44, 34, 105, 116) in
  let r26_16 = wr8(r26_8, 416, 101, 109, 115, 34, 58, 91, 93, 125) in
  run_vec(r26_16, 26, 24, 5);
fn t27(s:ints) -> ints =
  let r27_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r27_8 = wr8(r27_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r27_16 = wr8(r27_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r27_24 = wr8(r27_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r27_32 = wr8(r27_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r27_40 = wr8(r27_32, 440, 47, 49, 46, 48, 34, 44, 34, 116) in
  let r27_48 = wr8(r27_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r27_56 = wr8(r27_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r27_64 = w(r27_56, 464, 34) in
  let r27_65 = w(r27_64, 465, 58) in
  let r27_66 = w(r27_65, 466, 91) in
  let r27_67 = w(r27_66, 467, 93) in
  let r27_68 = w(r27_67, 468, 125) in
  run_vec(r27_68, 27, 69, 5);
fn t28(s:ints) -> ints =
  let r28_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r28_8 = wr8(r28_0, 408, 110, 34, 58, 34, 49, 46, 49, 34) in
  let r28_16 = wr8(r28_8, 416, 44, 34, 116, 105, 116, 108, 101, 34) in
  let r28_24 = wr8(r28_16, 424, 58, 34, 84, 34, 44, 34, 105, 116) in
  let r28_32 = wr8(r28_24, 432, 101, 109, 115, 34, 58, 91, 93, 125) in
  run_vec(r28_32, 28, 40, 5);
fn t29(s:ints) -> ints =
  let r29_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r29_8 = wr8(r29_0, 408, 110, 34, 58, 49, 49, 44, 34, 116) in
  let r29_16 = wr8(r29_8, 416, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r29_24 = wr8(r29_16, 424, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r29_32 = w(r29_24, 432, 34) in
  let r29_33 = w(r29_32, 433, 58) in
  let r29_34 = w(r29_33, 434, 91) in
  let r29_35 = w(r29_34, 435, 93) in
  let r29_36 = w(r29_35, 436, 125) in
  run_vec(r29_36, 29, 37, 5);
fn t30(s:ints) -> ints =
  let r30_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r30_8 = wr8(r30_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r30_16 = wr8(r30_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r30_24 = wr8(r30_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r30_32 = wr8(r30_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r30_40 = wr8(r30_32, 440, 47, 49, 46, 49, 34, 44, 34, 105) in
  let r30_48 = wr8(r30_40, 448, 116, 101, 109, 115, 34, 58, 91, 93) in
  let r30_56 = w(r30_48, 456, 125) in
  run_vec(r30_56, 30, 57, 6);
fn t31(s:ints) -> ints =
  let r31_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r31_8 = wr8(r31_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r31_16 = wr8(r31_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r31_24 = wr8(r31_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r31_32 = wr8(r31_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r31_40 = wr8(r31_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r31_48 = wr8(r31_40, 448, 105, 116, 108, 101, 34, 58, 34, 34) in
  let r31_56 = wr8(r31_48, 456, 44, 34, 105, 116, 101, 109, 115, 34) in
  let r31_64 = w(r31_56, 464, 58) in
  let r31_65 = w(r31_64, 465, 91) in
  let r31_66 = w(r31_65, 466, 93) in
  let r31_67 = w(r31_66, 467, 125) in
  run_vec(r31_67, 31, 68, 6);
fn t32(s:ints) -> ints =
  let r32_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r32_8 = wr8(r32_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r32_16 = wr8(r32_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r32_24 = wr8(r32_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r32_32 = wr8(r32_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r32_40 = wr8(r32_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r32_48 = wr8(r32_40, 448, 105, 116, 108, 101, 34, 58, 34, 32) in
  let r32_56 = wr8(r32_48, 456, 32, 32, 34, 44, 34, 105, 116, 101) in
  let r32_64 = w(r32_56, 464, 109) in
  let r32_65 = w(r32_64, 465, 115) in
  let r32_66 = w(r32_65, 466, 34) in
  let r32_67 = w(r32_66, 467, 58) in
  let r32_68 = w(r32_67, 468, 91) in
  let r32_69 = w(r32_68, 469, 93) in
  let r32_70 = w(r32_69, 470, 125) in
  run_vec(r32_70, 32, 71, 6);
fn t33(s:ints) -> ints =
  let r33_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r33_8 = wr8(r33_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r33_16 = wr8(r33_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r33_24 = wr8(r33_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r33_32 = wr8(r33_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r33_40 = wr8(r33_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r33_48 = wr8(r33_40, 448, 105, 116, 108, 101, 34, 58, 49, 50) in
  let r33_56 = wr8(r33_48, 456, 51, 44, 34, 105, 116, 101, 109, 115) in
  let r33_64 = w(r33_56, 464, 34) in
  let r33_65 = w(r33_64, 465, 58) in
  let r33_66 = w(r33_65, 466, 91) in
  let r33_67 = w(r33_66, 467, 93) in
  let r33_68 = w(r33_67, 468, 125) in
  run_vec(r33_68, 33, 69, 6);
fn t34(s:ints) -> ints =
  let r34_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r34_8 = wr8(r34_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r34_16 = wr8(r34_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r34_24 = wr8(r34_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r34_32 = wr8(r34_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r34_40 = wr8(r34_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r34_48 = wr8(r34_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r34_56 = wr8(r34_48, 456, 34, 44, 34, 104, 111, 109, 101, 95) in
  let r34_64 = wr8(r34_56, 464, 112, 97, 103, 101, 95, 117, 114, 108) in
  let r34_72 = wr8(r34_64, 472, 34, 58, 34, 106, 97, 118, 97, 115) in
  let r34_80 = wr8(r34_72, 480, 99, 114, 105, 112, 116, 58, 97, 108) in
  let r34_88 = wr8(r34_80, 488, 101, 114, 116, 40, 49, 41, 34, 44) in
  let r34_96 = wr8(r34_88, 496, 34, 105, 116, 101, 109, 115, 34, 58) in
  let r34_104 = w(r34_96, 504, 91) in
  let r34_105 = w(r34_104, 505, 93) in
  let r34_106 = w(r34_105, 506, 125) in
  run_vec(r34_106, 34, 107, 7);
fn t35(s:ints) -> ints =
  let r35_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r35_8 = wr8(r35_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r35_16 = wr8(r35_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r35_24 = wr8(r35_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r35_32 = wr8(r35_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r35_40 = wr8(r35_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r35_48 = wr8(r35_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r35_56 = wr8(r35_48, 456, 34, 44, 34, 102, 101, 101, 100, 95) in
  let r35_64 = wr8(r35_56, 464, 117, 114, 108, 34, 58, 34, 102, 116) in
  let r35_72 = wr8(r35_64, 472, 112, 58, 47, 47, 97, 46, 105, 111) in
  let r35_80 = wr8(r35_72, 480, 47, 102, 34, 44, 34, 105, 116, 101) in
  let r35_88 = w(r35_80, 488, 109) in
  let r35_89 = w(r35_88, 489, 115) in
  let r35_90 = w(r35_89, 490, 34) in
  let r35_91 = w(r35_90, 491, 58) in
  let r35_92 = w(r35_91, 492, 91) in
  let r35_93 = w(r35_92, 493, 93) in
  let r35_94 = w(r35_93, 494, 125) in
  run_vec(r35_94, 35, 95, 7);
fn t36(s:ints) -> ints =
  let r36_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r36_8 = wr8(r36_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r36_16 = wr8(r36_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r36_24 = wr8(r36_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r36_32 = wr8(r36_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r36_40 = wr8(r36_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r36_48 = wr8(r36_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r36_56 = wr8(r36_48, 456, 34, 44, 34, 104, 111, 109, 101, 95) in
  let r36_64 = wr8(r36_56, 464, 112, 97, 103, 101, 95, 117, 114, 108) in
  let r36_72 = wr8(r36_64, 472, 34, 58, 34, 34, 44, 34, 105, 116) in
  let r36_80 = wr8(r36_72, 480, 101, 109, 115, 34, 58, 91, 93, 125) in
  run_vec(r36_80, 36, 88, 7);
fn t37(s:ints) -> ints =
  let r37_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r37_8 = wr8(r37_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r37_16 = wr8(r37_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r37_24 = wr8(r37_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r37_32 = wr8(r37_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r37_40 = wr8(r37_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r37_48 = wr8(r37_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r37_56 = w(r37_48, 456, 34) in
  let r37_57 = w(r37_56, 457, 125) in
  run_vec(r37_57, 37, 58, 8);
fn t38(s:ints) -> ints =
  let r38_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r38_8 = wr8(r38_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r38_16 = wr8(r38_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r38_24 = wr8(r38_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r38_32 = wr8(r38_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r38_40 = wr8(r38_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r38_48 = wr8(r38_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r38_56 = wr8(r38_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r38_64 = w(r38_56, 464, 34) in
  let r38_65 = w(r38_64, 465, 58) in
  let r38_66 = w(r38_65, 466, 123) in
  let r38_67 = w(r38_66, 467, 125) in
  let r38_68 = w(r38_67, 468, 125) in
  run_vec(r38_68, 38, 69, 8);
fn t39(s:ints) -> ints =
  let r39_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r39_8 = wr8(r39_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r39_16 = wr8(r39_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r39_24 = wr8(r39_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r39_32 = wr8(r39_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r39_40 = wr8(r39_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r39_48 = wr8(r39_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r39_56 = wr8(r39_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r39_64 = wr8(r39_56, 464, 34, 58, 91, 123, 34, 99, 111, 110) in
  let r39_72 = wr8(r39_64, 472, 116, 101, 110, 116, 95, 116, 101, 120) in
  let r39_80 = wr8(r39_72, 480, 116, 34, 58, 34, 104, 105, 34, 125) in
  let r39_88 = w(r39_80, 488, 93) in
  let r39_89 = w(r39_88, 489, 125) in
  run_vec(r39_89, 39, 90, 9);
fn t40(s:ints) -> ints =
  let r40_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r40_8 = wr8(r40_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r40_16 = wr8(r40_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r40_24 = wr8(r40_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r40_32 = wr8(r40_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r40_40 = wr8(r40_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r40_48 = wr8(r40_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r40_56 = wr8(r40_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r40_64 = wr8(r40_56, 464, 34, 58, 91, 123, 34, 105, 100, 34) in
  let r40_72 = wr8(r40_64, 472, 58, 34, 34, 44, 34, 99, 111, 110) in
  let r40_80 = wr8(r40_72, 480, 116, 101, 110, 116, 95, 116, 101, 120) in
  let r40_88 = wr8(r40_80, 488, 116, 34, 58, 34, 104, 105, 34, 125) in
  let r40_96 = w(r40_88, 496, 93) in
  let r40_97 = w(r40_96, 497, 125) in
  run_vec(r40_97, 40, 98, 9);
fn t41(s:ints) -> ints =
  let r41_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r41_8 = wr8(r41_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r41_16 = wr8(r41_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r41_24 = wr8(r41_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r41_32 = wr8(r41_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r41_40 = wr8(r41_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r41_48 = wr8(r41_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r41_56 = wr8(r41_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r41_64 = wr8(r41_56, 464, 34, 58, 91, 123, 34, 105, 100, 34) in
  let r41_72 = wr8(r41_64, 472, 58, 34, 49, 34, 44, 34, 99, 111) in
  let r41_80 = wr8(r41_72, 480, 110, 116, 101, 110, 116, 95, 116, 101) in
  let r41_88 = wr8(r41_80, 488, 120, 116, 34, 58, 34, 97, 34, 125) in
  let r41_96 = wr8(r41_88, 496, 44, 123, 34, 105, 100, 34, 58, 34) in
  let r41_104 = wr8(r41_96, 504, 49, 34, 44, 34, 99, 111, 110, 116) in
  let r41_112 = wr8(r41_104, 512, 101, 110, 116, 95, 116, 101, 120, 116) in
  let r41_120 = wr8(r41_112, 520, 34, 58, 34, 98, 34, 125, 93, 125) in
  run_vec(r41_120, 41, 128, 10);
fn t42(s:ints) -> ints =
  let r42_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r42_8 = wr8(r42_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r42_16 = wr8(r42_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r42_24 = wr8(r42_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r42_32 = wr8(r42_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r42_40 = wr8(r42_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r42_48 = wr8(r42_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r42_56 = wr8(r42_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r42_64 = wr8(r42_56, 464, 34, 58, 91, 123, 34, 105, 100, 34) in
  let r42_72 = w(r42_64, 472, 58) in
  let r42_73 = w(r42_72, 473, 34) in
  let r42_74 = w(r42_73, 474, 49) in
  let r42_75 = w(r42_74, 475, 34) in
  let r42_76 = w(r42_75, 476, 125) in
  let r42_77 = w(r42_76, 477, 93) in
  let r42_78 = w(r42_77, 478, 125) in
  run_vec(r42_78, 42, 79, 11);
fn t43(s:ints) -> ints =
  let r43_0 = wr8(s, 400, 123, 34, 118, 101, 114, 115, 105, 111) in
  let r43_8 = wr8(r43_0, 408, 110, 34, 58, 34, 104, 116, 116, 112) in
  let r43_16 = wr8(r43_8, 416, 115, 58, 47, 47, 106, 115, 111, 110) in
  let r43_24 = wr8(r43_16, 424, 102, 101, 101, 100, 46, 111, 114, 103) in
  let r43_32 = wr8(r43_24, 432, 47, 118, 101, 114, 115, 105, 111, 110) in
  let r43_40 = wr8(r43_32, 440, 47, 49, 46, 49, 34, 44, 34, 116) in
  let r43_48 = wr8(r43_40, 448, 105, 116, 108, 101, 34, 58, 34, 84) in
  let r43_56 = wr8(r43_48, 456, 34, 44, 34, 105, 116, 101, 109, 115) in
  let r43_64 = wr8(r43_56, 464, 34, 58, 91, 123, 34, 105, 100, 34) in
  let r43_72 = wr8(r43_64, 472, 58, 34, 49, 34, 44, 34, 99, 111) in
  let r43_80 = wr8(r43_72, 480, 110, 116, 101, 110, 116, 95, 116, 101) in
  let r43_88 = wr8(r43_80, 488, 120, 116, 34, 58, 49, 50, 51, 125) in
  let r43_96 = w(r43_88, 496, 93) in
  let r43_97 = w(r43_96, 497, 125) in
  run_vec(r43_97, 43, 98, 11);

fn main(s:ints) -> ints =
  let s0 = w(s, 0, 1246114097) in let s1 = w(s0, 1, 1) in let s2 = w(s1, 2, 0) in let s3 = w(s2, 3, 44) in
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
