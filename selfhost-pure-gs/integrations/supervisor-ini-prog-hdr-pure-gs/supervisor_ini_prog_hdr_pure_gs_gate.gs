// Supervisor supervisord.conf INI header & program directive validator in pure GS (zero-libc ELF64)
// Single-pass printable ASCII LF/CRLF INI validator with `;`/`#` comments and blank lines:
//   - Requires >= 1 [program:<name>] section (name matching [A-Za-z0-9_.-]+) with non-empty command=
//   - Allows optional [supervisord] section
//   - Rejects directive before first section (err=3), unknown/malformed section (err=4),
//     duplicate [program:<name>] (err=5)
//   - Validates autostart in {true,false} (err=6),
//     autorestart in {true,false,unexpected} (err=7),
//     numprocs in 1..128 (err=8), priority in 0..999 (err=9),
//     startsecs in 0..3600 / stopwaitsecs in 1..3600 (err=10),
//     user matching [a-z_][a-z0-9_-]* / empty command= / missing '=' (err=11)
//   - Rejects missing [program:<name>] or missing command= (err=12)
//   - Rejects empty doc (err=1), control/DEL/bare-CR bytes (err=2)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn set_err(cur:int, code:int) -> int = cur != 0 ? cur : code;
fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_lo(b:int) -> int = (b >= 97 && b <= 122) ? 1 : 0;
fn is_hi(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_prog_ch(b:int) -> int =
  (is_lo(b)==1 || is_hi(b)==1 || is_digit(b)==1 || b==95 || b==46 || b==45) ? 1 : 0;
fn is_uhead(b:int) -> int = (is_lo(b)==1 || b==95) ? 1 : 0;
fn is_uch(b:int) -> int = (is_lo(b)==1 || is_digit(b)==1 || b==95 || b==45) ? 1 : 0;

fn eq4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (r(s,p)==a && r(s,p+1)==b && r(s,p+2)==c && r(s,p+3)==d) ? 1 : 0;
fn eq5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (eq4(s,p,a,b,c,d)==1 && r(s,p+4)==e) ? 1 : 0;

fn eq_true(s:ints, p:int, n:int) -> int = (n==4 && eq4(s,p,116,114,117,101)==1) ? 1 : 0;
fn eq_false(s:ints, p:int, n:int) -> int = (n==5 && eq5(s,p,102,97,108,115,101)==1) ? 1 : 0;
fn eq_unexp(s:ints, p:int, n:int) -> int =
  (n==10 && eq5(s,p,117,110,101,120,112)==1 && eq5(s,p+5,101,99,116,101,100)==1) ? 1 : 0;
fn eq_supd(s:ints, p:int, n:int) -> int =
  (n==11 && eq5(s,p,115,117,112,101,114)==1 && eq5(s,p+5,118,105,115,111,114)==1 && r(s,p+10)==100) ? 1 : 0;
fn eq_prog_pfx(s:ints, p:int, n:int) -> int =
  (n>=8 && eq4(s,p,112,114,111,103)==1 && eq4(s,p+4,114,97,109,58)==1) ? 1 : 0;

fn key_id(s:ints, p:int, n:int) -> int =
  (n==7 && eq4(s,p,99,111,109,109)==1 && r(s,p+4)==97 && r(s,p+5)==110 && r(s,p+6)==100) ? 1 :
  (n==9 && eq4(s,p,97,117,116,111)==1 && eq5(s,p+4,115,116,97,114,116)==1) ? 2 :
  (n==11 && eq4(s,p,97,117,116,111)==1 && eq4(s,p+4,114,101,115,116)==1 && r(s,p+8)==97 && r(s,p+9)==114 && r(s,p+10)==116) ? 3 :
  (n==8 && eq4(s,p,110,117,109,112)==1 && eq4(s,p+4,114,111,99,115)==1) ? 4 :
  (n==8 && eq4(s,p,112,114,105,111)==1 && eq4(s,p+4,114,105,116,121)==1) ? 5 :
  (n==9 && eq5(s,p,115,116,97,114,116)==1 && eq4(s,p+5,115,101,99,115)==1) ? 6 :
  (n==12 && eq4(s,p,115,116,111,112)==1 && eq4(s,p+4,119,97,105,116)==1 && eq4(s,p+8,115,101,99,115)==1) ? 7 :
  (n==4 && eq4(s,p,117,115,101,114)==1) ? 8 : 0;

fn reset_line(s:ints) -> ints =
  let s1 = w(w(w(s, 1010, 0), 1016, 0), 1017, 0) in
  let s2 = w(w(w(s1, 1018, -1), 1019, 0), 1020, 0) in
  let s3 = w(w(w(s2, 1021, 1), 1022, 0), 1023, 1) in
  w(w(w(s3, 1024, 0), 1025, 0), 1026, 0);

fn chk_dup(s:ints, h1:int, h2:int, cnt:int) -> int =
  (cnt > 0 && r(s, 1200) == h1 && r(s, 1201) == h2) ? 1 :
  (cnt > 1 && r(s, 1202) == h1 && r(s, 1203) == h2) ? 1 :
  (cnt > 2 && r(s, 1204) == h1 && r(s, 1205) == h2) ? 1 :
  (cnt > 3 && r(s, 1206) == h1 && r(s, 1207) == h2) ? 1 :
  (cnt > 4 && r(s, 1208) == h1 && r(s, 1209) == h2) ? 1 :
  (cnt > 5 && r(s, 1210) == h1 && r(s, 1211) == h2) ? 1 :
  (cnt > 6 && r(s, 1212) == h1 && r(s, 1213) == h2) ? 1 :
  (cnt > 7 && r(s, 1214) == h1 && r(s, 1215) == h2) ? 1 : 0;

fn add_prog_sec(s:ints) -> ints =
  let h1 = r(s, 1028) in
  let h2 = r(s, 1029) in
  let cnt = r(s, 1013) in
  let s1 = cnt < 8 ? w(w(s, 1200 + cnt*2, h1), 1200 + cnt*2 + 1, h2) : s in
  w(w(w(s1, 1013, cnt + 1), 1012, 2), 1014, 0);

fn fin_prog_sec(s:ints, n:int) -> ints =
  (n <= 8 || r(s, 1027) == 0) ? w(s, 1015, 4) :
  chk_dup(s, r(s, 1028), r(s, 1029), r(s, 1013)) == 1 ? w(s, 1015, 5) :
  add_prog_sec(s);

fn fin_sec(s:ints) -> ints =
  let sa = r(s, 1024) in
  let sb = r(s, 1025) in
  let err0 = (r(s, 1012)==2 && r(s, 1014)==0) ? set_err(r(s, 1015), 12) : r(s, 1015) in
  let n = sb - sa in
  err0 != 0 ? w(s, 1015, err0) :
    (sb <= sa || r(s, sb) != 93) ? w(s, 1015, 4) :
      eq_supd(s, sa, n) == 1 ? w(w(s, 1012, 1), 1014, 0) :
        eq_prog_pfx(s, sa, n) == 1 ? fin_prog_sec(s, n) : w(s, 1015, 4);

fn check_val_err(s:ints, kid:int, va:int, vn:int) -> int =
  let ok_num = r(s, 1021) in
  let num = r(s, 1022) in
  let nd = r(s, 1020) in
  kid == 1 ? (vn <= 0 ? 11 : 0) :
  kid == 2 ? ((eq_true(s, va, vn)==1 || eq_false(s, va, vn)==1) ? 0 : 6) :
  kid == 3 ? ((eq_true(s, va, vn)==1 || eq_false(s, va, vn)==1 || eq_unexp(s, va, vn)==1) ? 0 : 7) :
  kid == 4 ? ((ok_num==1 && nd>0 && nd<=6 && num>=1 && num<=128) ? 0 : 8) :
  kid == 5 ? ((ok_num==1 && nd>0 && nd<=6 && num>=0 && num<=999) ? 0 : 9) :
  kid == 6 ? ((ok_num==1 && nd>0 && nd<=6 && num>=0 && num<=3600) ? 0 : 10) :
  kid == 7 ? ((ok_num==1 && nd>0 && nd<=6 && num>=1 && num<=3600) ? 0 : 10) :
  kid == 8 ? ((vn > 0 && r(s, 1023) == 1) ? 0 : 11) : 0;

fn fin_kv_in_sec(s:ints) -> ints =
  let ka = r(s, 1016) in
  let kn = r(s, 1017) - ka in
  let va = r(s, 1018) in
  let vn = va < 0 ? 0 : (r(s, 1019) - va) in
  let kid = kn <= 0 ? -1 : key_id(s, ka, kn) in
  let e = kid < 0 ? 11 : check_val_err(s, kid, va, vn) in
  e != 0 ? w(s, 1015, e) : (kid == 1 ? w(s, 1014, 1) : s);

fn fin_kv(s:ints) -> ints =
  r(s, 1012) == 0 ? w(s, 1015, 3) : fin_kv_in_sec(s);

fn fin_line(s:ints) -> ints =
  let st = r(s, 1010) in
  r(s, 1015) != 0 ? reset_line(s) :
    st == 0 ? reset_line(s) :
    st == 1 ? reset_line(s) :
    st == 2 ? reset_line(fin_sec(s)) :
    st == 3 ? reset_line(w(s, 1015, r(s, 1012)==0 ? 3 : 11)) :
    reset_line(fin_kv(s));

fn val_byte_step(s:ints, i:int, b:int) -> ints =
  let va = r(s, 1018) in
  let nd = r(s, 1020) in
  let ok_num = r(s, 1021) in
  let acc = r(s, 1022) in
  let uok = r(s, 1023) in
  let is_d = is_digit(b) in
  let new_va = va < 0 ? i : va in
  let new_ok_num = (ok_num==1 && is_d==1 && acc <= 1000000) ? 1 : 0 in
  let new_acc = new_ok_num == 1 ? (acc * 10 + (b - 48)) : acc in
  let new_uok = (uok==1 && (nd==0 ? is_uhead(b) : is_uch(b))==1) ? 1 : 0 in
  let s1 = w(w(w(s, 1018, new_va), 1019, i + 1), 1020, nd + 1) in
  w(w(w(s1, 1021, new_ok_num), 1022, new_acc), 1023, new_uok);

fn sec_hash_step(s:ints, b:int) -> ints =
  let ok = is_prog_ch(b) == 0 ? 0 : r(s, 1027) in
  let h1 = (r(s, 1028) * 131 + b) & 1073741823 in
  let h2 = (r(s, 1029) * 137 + b) & 1073741823 in
  w(w(w(s, 1027, ok), 1028, h1), 1029, h2);

fn sec_byte_step(s:ints, i:int, b:int) -> ints =
  let idx = i - r(s, 1024) in
  b == 93 ? w(s, 1025, i) :
    idx >= 8 ? sec_hash_step(s, b) : s;

fn scan_char(s:ints, i:int, b:int) -> ints =
  let st = r(s, 1010) in
  st == 0 ?
    (is_ws(b)==1 ? s :
     (b==59 || b==35) ? w(s, 1010, 1) :
     b==91 ? w(w(w(w(w(w(s, 1010, 2), 1024, i+1), 1025, i), 1027, 1), 1028, 7), 1029, 13) :
     w(w(w(s, 1010, 3), 1016, i), 1017, i+1)) :
  st == 1 ? s :
  st == 2 ? (r(s, 1025) > r(s, 1024) ? (is_ws(b)==1 ? s : w(s, 1015, 4)) : sec_byte_step(s, i, b)) :
  st == 3 ?
    (b==61 ? w(s, 1010, 4) :
     is_ws(b)==1 ? s : w(s, 1017, i+1)) :
  (is_ws(b)==1 ? s : val_byte_step(s, i, b));

fn scan_byte_live(s:ints, i:int) -> ints =
  let b = r(s, i) in
  let prev_cr = r(s, 1011) in
  (prev_cr == 1 && b != 10) ? w(s, 1015, 2) :
    b == 13 ? w(s, 1011, 1) :
      b == 10 ? fin_line(w(s, 1011, 0)) :
        (b == 9 || (b >= 32 && b <= 126)) ? scan_char(w(s, 1011, 0), i, b) :
          w(s, 1015, 2);

fn scan_byte(s:ints, i:int) -> ints =
  (i >= r(s, 1000) || r(s, 1015) != 0) ? s : scan_byte_live(s, i);

fn validate_fin(s:ints) -> ints =
  let s3 = fin_line(s) in
  r(s3, 1015) != 0 ? s3 :
    r(s3, 1013) == 0 ? w(s3, 1015, 12) :
      (r(s3, 1012) == 2 && r(s3, 1014) == 0) ? w(s3, 1015, 12) : s3;

fn validate_nz(s:ints, n:int) -> ints =
  let s0 = w(w(w(w(w(w(s, 1000, n), 1011, 0), 1012, 0), 1013, 0), 1014, 0), 1015, 0) in
  let s2 = iterate(scan_byte, n, reset_line(s0)) in
  r(s2, 1015) != 0 ? s2 :
    r(s2, 1011) == 1 ? w(s2, 1015, 2) : validate_fin(s2);

fn validate_doc(s:ints, n:int) -> ints =
  n <= 0 ? w(s, 1015, 1) : validate_nz(s, n);

fn rec_res(s:ints, tid:int, n:int, exp:int) -> ints =
  let sv = validate_doc(s, n) in
  let actual = r(sv, 1015) in
  w(w(sv, 4096 + tid, actual == exp ? 1 : 0), 4200 + tid, actual);

fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, p, a), p+1, b);
fn w3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(w2(s,p,a,b), p+2, c);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = w(w3(s,p,a,b,c), p+3, d);
fn w5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> ints = w(w4(s,p,a,b,c,d), p+4, e);
fn w6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = w(w5(s,p,a,b,c,d,e), p+5, f);
fn w8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  w2(w6(s,p,a,b,c,d,e,f), p+6, g, h);

fn wr_base(s:ints) -> ints =
  let s1 = w8(s, 0, 91,112,114,111,103,114,97,109) in
  let s2 = w6(s1, 8, 58,119,101,98,93,10) in
  let s3 = w8(s2, 14, 99,111,109,109,97,110,100,61) in
  w5(s3, 22, 47,97,112,112,10);

fn wr_supd(s:ints, p:int) -> ints =
  let s1 = w8(s, p, 91,115,117,112,101,114,118,105) in
  let s2 = w6(s1, p+8, 115,111,114,100,93,10) in
  let s3 = w8(s2, p+14, 110,111,100,97,101,109,111,110) in
  w6(s3, p+22, 61,116,114,117,101,10);

fn wr_k_autostart(s:ints, p:int) -> ints = w2(w8(s, p, 97,117,116,111,115,116,97,114), p+8, 116,61);
fn wr_k_autorestart(s:ints, p:int) -> ints = w4(w8(s, p, 97,117,116,111,114,101,115,116), p+8, 97,114,116,61);
fn wr_k_numprocs(s:ints, p:int) -> ints = w(w8(s, p, 110,117,109,112,114,111,99,115), p+8, 61);
fn wr_k_priority(s:ints, p:int) -> ints = w(w8(s, p, 112,114,105,111,114,105,116,121), p+8, 61);
fn wr_k_startsecs(s:ints, p:int) -> ints = w2(w8(s, p, 115,116,97,114,116,115,101,99), p+8, 115,61);
fn wr_k_stopwaitsecs(s:ints, p:int) -> ints = w5(w8(s, p, 115,116,111,112,119,97,105,116), p+8, 115,101,99,115,61);
fn wr_k_user(s:ints, p:int) -> ints = w5(s, p, 117,115,101,114,61);
fn wr_true(s:ints, p:int) -> ints = w5(s, p, 116,114,117,101,10);
fn wr_false(s:ints, p:int) -> ints = w6(s, p, 102,97,108,115,101,10);
fn wr_unexp(s:ints, p:int) -> ints = w3(w8(s, p, 117,110,101,120,112,101,99,116), p+8, 101,100,10);

fn t00_06(s:ints) -> ints =
  let a0 = rec_res(wr_base(s), 0, 27, 0) in
  let b0 = wr_supd(a0, 0) in
  let b1 = w8(b0, 28, 91,112,114,111,103,114,97,109) in
  let b2 = w6(b1, 36, 58,119,101,98,93,10) in
  let b3 = w8(b2, 42, 99,111,109,109,97,110,100,61) in
  let b4 = w5(b3, 50, 97,112,112,10,10) in
  let c0 = rec_res(b4, 1, 55, 0) in
  let c1 = w8(c0, 0, 91,112,114,111,103,114,97,109) in
  let c2 = w5(c1, 8, 58,119,93,13,10) in
  let c3 = w8(c2, 13, 99,111,109,109,97,110,100,61) in
  let c4 = w3(c3, 21, 97,13,10) in
  let d0 = rec_res(c4, 2, 24, 0) in
  let d1 = w8(d0, 0, 59,32,99,10,35,32,100,10) in
  let d2 = w(d1, 8, 10) in
  let d3 = w8(d2, 9, 91,112,114,111,103,114,97,109) in
  let d4 = w6(d3, 17, 58,119,101,98,93,10) in
  let d5 = w8(d4, 23, 99,111,109,109,97,110,100,61) in
  let d6 = w5(d5, 31, 47,97,112,112,10) in
  let e0 = rec_res(d6, 3, 36, 0) in
  let f0 = rec_res(wr_true(wr_k_autostart(wr_base(e0), 27), 37), 4, 42, 0) in
  let g0 = rec_res(wr_false(wr_k_autostart(wr_base(f0), 27), 37), 5, 43, 0) in
  rec_res(wr_true(wr_k_autorestart(wr_base(g0), 27), 39), 6, 44, 0);

fn t07_13(s:ints) -> ints =
  let a0 = rec_res(wr_false(wr_k_autorestart(wr_base(s), 27), 39), 7, 45, 0) in
  let b0 = rec_res(wr_unexp(wr_k_autorestart(wr_base(a0), 27), 39), 8, 50, 0) in
  let c0 = rec_res(w2(wr_k_numprocs(wr_base(b0), 27), 36, 49, 10), 9, 38, 0) in
  let d0 = rec_res(w4(wr_k_numprocs(wr_base(c0), 27), 36, 49, 50, 56, 10), 10, 40, 0) in
  let e0 = rec_res(w2(wr_k_priority(wr_base(d0), 27), 36, 48, 10), 11, 38, 0) in
  let f0 = rec_res(w4(wr_k_priority(wr_base(e0), 27), 36, 57, 57, 57, 10), 12, 40, 0) in
  rec_res(w2(wr_k_startsecs(wr_base(f0), 27), 37, 48, 10), 13, 39, 0);

fn t14_19(s:ints) -> ints =
  let a0 = rec_res(w5(wr_k_startsecs(wr_base(s), 27), 37, 51, 54, 48, 48, 10), 14, 42, 0) in
  let b0 = rec_res(w2(wr_k_stopwaitsecs(wr_base(a0), 27), 40, 49, 10), 15, 42, 0) in
  let c0 = rec_res(w5(wr_k_stopwaitsecs(wr_base(b0), 27), 40, 51, 54, 48, 48, 10), 16, 45, 0) in
  let d1 = w8(wr_k_user(wr_base(c0), 27), 32, 119,119,119,45,100,97,116,97) in
  let d0 = rec_res(w(d1, 40, 10), 17, 41, 0) in
  let e1 = w8(wr_k_user(wr_base(d0), 27), 32, 95,97,112,112,95,48,49,10) in
  let e0 = rec_res(e1, 18, 40, 0) in
  let f1 = w8(e0, 0, 91,112,114,111,103,114,97,109) in
  let f2 = w6(f1, 8, 58,97,46,49,93,10) in
  let f3 = w8(f2, 14, 99,111,109,109,97,110,100,61) in
  let f4 = w2(f3, 22, 120,10) in
  let f5 = w8(f4, 24, 91,112,114,111,103,114,97,109) in
  let f6 = w6(f5, 32, 58,98,45,50,93,10) in
  let f7 = w8(f6, 38, 99,111,109,109,97,110,100,61) in
  rec_res(w2(f7, 46, 121,10), 19, 48, 0);

fn t20_25(s:ints) -> ints =
  let a0 = rec_res(s, 20, 0, 1) in
  let b0 = rec_res(w(wr_base(a0), 27, 1), 21, 28, 2) in
  let c0 = rec_res(w2(wr_base(b0), 27, 13, 97), 22, 29, 2) in
  let d0 = rec_res(w(wr_base(c0), 27, 127), 23, 28, 2) in
  let e0 = rec_res(w8(d0, 0, 102,111,111,61,98,97,114,10), 24, 8, 3) in
  rec_res(w(w6(e0, 0, 91,104,116,116,112,93), 6, 10), 25, 7, 4);

fn t26_31(s:ints) -> ints =
  let a0 = rec_res(w5(w8(s, 0, 91,112,114,111,103,114,97,109), 8, 58,119,101,98,10), 26, 13, 4) in
  let b0 = rec_res(w3(w8(a0, 0, 91,112,114,111,103,114,97,109), 8, 58,93,10), 27, 11, 4) in
  let c0 = rec_res(w6(w8(b0, 0, 91,112,114,111,103,114,97,109), 8, 58,97,47,98,93,10), 28, 14, 4) in
  let d1 = w8(wr_base(c0), 27, 91,112,114,111,103,114,97,109) in
  let d2 = w6(d1, 35, 58,119,101,98,93,10) in
  let d3 = w8(d2, 41, 99,111,109,109,97,110,100,61) in
  let d0 = rec_res(w5(d3, 49, 47,97,112,112,10), 29, 54, 5) in
  let e0 = rec_res(w4(wr_k_autostart(wr_base(d0), 27), 37, 121,101,115,10), 30, 41, 6) in
  rec_res(w5(wr_k_autostart(wr_base(e0), 27), 37, 84,82,85,69,10), 31, 42, 6);

fn t32_37(s:ints) -> ints =
  let a1 = wr_k_autorestart(wr_base(s), 27) in
  let a0 = rec_res(w(w6(a1, 39, 97,108,119,97,121,115), 45, 10), 32, 46, 7) in
  let b0 = rec_res(w2(wr_k_numprocs(wr_base(a0), 27), 36, 48, 10), 33, 38, 8) in
  let c0 = rec_res(w4(wr_k_numprocs(wr_base(b0), 27), 36, 49, 50, 57, 10), 34, 40, 8) in
  let d0 = rec_res(w4(wr_k_numprocs(wr_base(c0), 27), 36, 97, 98, 99, 10), 35, 40, 8) in
  let e0 = rec_res(w5(wr_k_priority(wr_base(d0), 27), 36, 49, 48, 48, 48, 10), 36, 41, 9) in
  rec_res(w5(wr_k_startsecs(wr_base(e0), 27), 37, 51, 54, 48, 49, 10), 37, 42, 10);

fn t38_43(s:ints) -> ints =
  let a0 = rec_res(w2(wr_k_stopwaitsecs(wr_base(s), 27), 40, 48, 10), 38, 42, 10) in
  let b0 = rec_res(w5(wr_k_stopwaitsecs(wr_base(a0), 27), 40, 51, 54, 48, 49, 10), 39, 45, 10) in
  let c0 = rec_res(w6(wr_k_user(wr_base(b0), 27), 32, 49,114,111,111,116,10), 40, 38, 11) in
  let d1 = w8(c0, 0, 91,112,114,111,103,114,97,109) in
  let d2 = w6(d1, 8, 58,119,101,98,93,10) in
  let d3 = w8(d2, 14, 99,111,109,109,97,110,100,61) in
  let d0 = rec_res(w(d3, 22, 10), 41, 23, 11) in
  let e0 = rec_res(w8(wr_base(d0), 27, 98,97,100,108,105,110,101,10), 42, 35, 11) in
  let f1 = w8(e0, 0, 91,112,114,111,103,114,97,109) in
  let f2 = w6(f1, 8, 58,119,101,98,93,10) in
  rec_res(w2(wr_k_priority(f2, 14), 23, 49, 10), 43, 25, 12);

fn sum_step(s:ints, i:int) -> ints =
  let ok = r(s, 4096 + i) in
  let passed = r(s, 16001) in
  let ff = r(s, 16003) in
  let ga = r(s, 16004) in
  let gb = r(s, 16005) in
  let s1 = w(s, 16001, passed + ok) in
  let s2 = w(s1, 16003, (ok == 0 && ff == 0) ? (i + 1) : ff) in
  let s3 = w(s2, 16004, (i < 20 && ok == 1) ? (ga + 1) : ga) in
  w(s3, 16005, (i >= 20 && ok == 0) ? 0 : gb);

fn main(s:ints) -> ints =
  let s0 = t00_06(s) in
  let s1 = t07_13(s0) in
  let s2 = t14_19(s1) in
  let s3 = t20_25(s2) in
  let s4 = t26_31(s3) in
  let s5 = t32_37(s4) in
  let s6 = t38_43(s5) in
  let u0 = w(s6, 16000, 0) in
  let u1 = w(u0, 16001, 0) in
  let u2 = w(u1, 16002, 44) in
  let u3 = w(u2, 16003, 0) in
  let u4 = w(u3, 16004, 0) in
  let u5 = w(u4, 16005, 1) in
  let u6 = w(u5, 16006, 5461328) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
