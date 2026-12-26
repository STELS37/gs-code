// Linux /etc/rsyslog.conf rule & directive syntax validator
// Pure-GS zero-libc ELF64 gate (geo=8192, --region-result)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn w_if(s:ints, cond:int, i:int, v:int) -> ints =
  let old = rd(s, i) in
  ints_set(s, i, (cond != 0) ? v : old);

fn set_err(s:ints, cond:int) -> ints =
  w_if(s, (cond != 0) ? 1 : 0, 7800, 1);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_octal(c:int) -> int = (c >= 48 && c <= 55) ? 1 : 0;
fn is_alpha_u(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;
fn is_user_ch(c:int) -> int = (is_alpha_u(c)==1 || is_digit(c)==1 || c==45) ? 1 : 0;
fn is_host_ch(c:int) -> int = (is_user_ch(c)==1 || c==46) ? 1 : 0;
fn is_allowed(c:int) -> int = (c==9 || c==10 || c==13 || (c>=32 && c<=126)) ? 1 : 0;

fn is_facility(s:ints, p:int, l:int) -> int =
  (l==1 && rd(s,p)==42) ? 1 :
  (l==3 && rd(s,p)==108 && rd(s,p+1)==112 && rd(s,p+2)==114) ? 1 :
  (l==4 && (
    (rd(s,p)==107 && rd(s,p+1)==101 && rd(s,p+2)==114 && rd(s,p+3)==110) ||
    (rd(s,p)==117 && rd(s,p+1)==115 && rd(s,p+2)==101 && rd(s,p+3)==114) ||
    (rd(s,p)==109 && rd(s,p+1)==97  && rd(s,p+2)==105 && rd(s,p+3)==108) ||
    (rd(s,p)==97  && rd(s,p+1)==117 && rd(s,p+2)==116 && rd(s,p+3)==104) ||
    (rd(s,p)==110 && rd(s,p+1)==101 && rd(s,p+2)==119 && rd(s,p+3)==115) ||
    (rd(s,p)==117 && rd(s,p+1)==117 && rd(s,p+2)==99  && rd(s,p+3)==112) ||
    (rd(s,p)==99  && rd(s,p+1)==114 && rd(s,p+2)==111 && rd(s,p+3)==110)
  )) ? 1 :
  (l==6 && (
    (rd(s,p)==100 && rd(s,p+1)==97  && rd(s,p+2)==101 && rd(s,p+3)==109 && rd(s,p+4)==111 && rd(s,p+5)==110) ||
    (rd(s,p)==115 && rd(s,p+1)==121 && rd(s,p+2)==115 && rd(s,p+3)==108 && rd(s,p+4)==111 && rd(s,p+5)==103) ||
    (rd(s,p)==108 && rd(s,p+1)==111 && rd(s,p+2)==99  && rd(s,p+3)==97  && rd(s,p+4)==108 && rd(s,p+5)>=48 && rd(s,p+5)<=55)
  )) ? 1 :
  (l==8 && rd(s,p)==97 && rd(s,p+1)==117 && rd(s,p+2)==116 && rd(s,p+3)==104 && rd(s,p+4)==112 && rd(s,p+5)==114 && rd(s,p+6)==105 && rd(s,p+7)==118) ? 1 :
  0;

fn is_severity(s:ints, p:int, l:int) -> int =
  (l==1 && rd(s,p)==42) ? 1 :
  (l==3 && rd(s,p)==101 && rd(s,p+1)==114 && rd(s,p+2)==114) ? 1 :
  (l==4 && (
    (rd(s,p)==110 && rd(s,p+1)==111 && rd(s,p+2)==110 && rd(s,p+3)==101) ||
    (rd(s,p)==105 && rd(s,p+1)==110 && rd(s,p+2)==102 && rd(s,p+3)==111) ||
    (rd(s,p)==99  && rd(s,p+1)==114 && rd(s,p+2)==105 && rd(s,p+3)==116)
  )) ? 1 :
  (l==5 && (
    (rd(s,p)==100 && rd(s,p+1)==101 && rd(s,p+2)==98  && rd(s,p+3)==117 && rd(s,p+4)==103) ||
    (rd(s,p)==97  && rd(s,p+1)==108 && rd(s,p+2)==101 && rd(s,p+3)==114 && rd(s,p+4)==116) ||
    (rd(s,p)==101 && rd(s,p+1)==109 && rd(s,p+2)==101 && rd(s,p+3)==114 && rd(s,p+4)==103)
  )) ? 1 :
  (l==6 && rd(s,p)==110 && rd(s,p+1)==111 && rd(s,p+2)==116 && rd(s,p+3)==105 && rd(s,p+4)==99 && rd(s,p+5)==101) ? 1 :
  (l==7 && rd(s,p)==119 && rd(s,p+1)==97  && rd(s,p+2)==114 && rd(s,p+3)==110 && rd(s,p+4)==105 && rd(s,p+5)==110 && rd(s,p+6)==103) ? 1 :
  0;

fn classify_dir(s:ints, p:int, l:int) -> int =
  (l==10 && rd(s,p)==36 && rd(s,p+1)==70 && rd(s,p+2)==105 && rd(s,p+3)==108 && rd(s,p+4)==101 && (
    (rd(s,p+5)==79 && rd(s,p+6)==119 && rd(s,p+7)==110 && rd(s,p+8)==101 && rd(s,p+9)==114) ? 1 : 0
  ) == 1) ? 2 :
  (l==10 && rd(s,p)==36 && rd(s,p+1)==70 && rd(s,p+2)==105 && rd(s,p+3)==108 && rd(s,p+4)==101 &&
    rd(s,p+5)==71 && rd(s,p+6)==114 && rd(s,p+7)==111 && rd(s,p+8)==117 && rd(s,p+9)==112) ? 3 :
  (l==14 && rd(s,p)==36 && rd(s,p+1)==87 && rd(s,p+2)==111 && rd(s,p+3)==114 && rd(s,p+4)==107 &&
    rd(s,p+5)==68 && rd(s,p+6)==105 && rd(s,p+7)==114 && rd(s,p+8)==101 && rd(s,p+9)==99 &&
    rd(s,p+10)==116 && rd(s,p+11)==111 && rd(s,p+12)==114 && rd(s,p+13)==121) ? 1 :
  (l==14 && rd(s,p)==36 && rd(s,p+1)==68 && rd(s,p+2)==105 && rd(s,p+3)==114 &&
    rd(s,p+4)==67 && rd(s,p+5)==114 && rd(s,p+6)==101 && rd(s,p+7)==97 && rd(s,p+8)==116 && rd(s,p+9)==101 &&
    rd(s,p+10)==77 && rd(s,p+11)==111 && rd(s,p+12)==100 && rd(s,p+13)==101) ? 5 :
  (l==15 && rd(s,p)==36 && rd(s,p+1)==70 && rd(s,p+2)==105 && rd(s,p+3)==108 && rd(s,p+4)==101 &&
    rd(s,p+5)==67 && rd(s,p+6)==114 && rd(s,p+7)==101 && rd(s,p+8)==97 && rd(s,p+9)==116 && rd(s,p+10)==101 &&
    rd(s,p+11)==77 && rd(s,p+12)==111 && rd(s,p+13)==100 && rd(s,p+14)==101) ? 4 :
  0;

fn is_omusrmsg(s:ints, p:int, l:int) -> int =
  (l==11 && rd(s,p)==58 && rd(s,p+1)==111 && rd(s,p+2)==109 && rd(s,p+3)==117 && rd(s,p+4)==115 &&
   rd(s,p+5)==114 && rd(s,p+6)==109 && rd(s,p+7)==115 && rd(s,p+8)==103 && rd(s,p+9)==58 && rd(s,p+10)==42) ? 1 : 0;

fn path_step(s:ints, b:int, allow_dash:int) -> ints =
  let st = rd(s, 7812) in
  let pd = rd(s, 7813) in
  let pl = rd(s, 7814) in
  let is_dot = (b == 46) ? 1 : 0 in
  let n_st =
    (st == 0) ? ((b == 47) ? 2 : ((allow_dash==1 && b==45) ? 1 : 99)) :
    (st == 1) ? ((b == 47) ? 2 : 99) :
    (st == 2) ? ((is_dot==1 && pd==1) ? 99 : 2) :
    99 in
  let n_pl = (st == 2 || (st == 0 && b == 47) || (st == 1 && b == 47)) ? (pl + 1) : pl in
  let s1 = wr(s, 7812, n_st) in
  let s2 = wr(s1, 7813, is_dot) in
  wr(s2, 7814, n_pl);

fn rem_step(s:ints, b:int) -> ints =
  let st = rd(s, 7817) in
  let hl = rd(s, 7818) in
  let pn = rd(s, 7819) in
  let pl = rd(s, 7820) in
  (st == 0) ? (
    (b == 64) ? wr(s, 7817, 1) : wr(s, 7817, 99)
  ) : (st == 1) ? (
    (b == 64) ? wr(s, 7817, 2) :
    (is_host_ch(b) == 1) ? (let s1 = wr(s, 7817, 2) in wr(s1, 7818, 1)) :
    wr(s, 7817, 99)
  ) : (st == 2) ? (
    (b == 58) ? ((hl >= 1) ? wr(s, 7817, 3) : wr(s, 7817, 99)) :
    (is_host_ch(b) == 1) ? wr(s, 7818, hl + 1) :
    wr(s, 7817, 99)
  ) : (st == 3) ? (
    (is_digit(b) == 1) ? (
      let npn = (pn < 65536) ? (pn*10 + (b-48)) : 65536 in
      let s1 = wr(s, 7819, npn) in
      wr(s1, 7820, pl + 1)
    ) : wr(s, 7817, 99)
  ) : s;

fn fin_token(s:ints) -> ints =
  let err = rd(s, 7800) in
  let lk = rd(s, 7802) in
  let did = rd(s, 7803) in
  let tidx = rd(s, 7806) in
  let ts = rd(s, 7807) in
  let te = rd(s, 7808) in
  let tl = te - ts + 1 in
  let sm = rd(s, 7809) in
  let ps = rd(s, 7810) in
  let pe = rd(s, 7811) in
  let pl = pe - ps + 1 in
  let is_d = (err == 0 && tidx == 0 && rd(s, ts) == 36) ? 1 : 0 in
  let c_did = (is_d == 1) ? classify_dir(s, ts, tl) : 0 in
  let bad_d = (is_d == 1 && c_did == 0) ? 1 : 0 in
  let bad_sel = (err == 0 && tidx == 0 && is_d == 0 && (sm != 1 || pl <= 0 || is_severity(s, ps, pl) == 0)) ? 1 : 0 in
  let path_ok = (rd(s, 7812) == 2 && rd(s, 7814) >= 2) ? 1 : 0 in
  let rem_ok = (rd(s, 7817) == 3 && rd(s, 7818) >= 1 && rd(s, 7820) >= 1 && rd(s, 7819) >= 1 && rd(s, 7819) <= 65535) ? 1 : 0 in
  let bad_a1 = (err == 0 && tidx == 1 && lk == 1 && (
    (did == 1 && path_ok == 0) ||
    ((did == 2 || did == 3) && (tl < 1 || rd(s, 7815) == 0)) ||
    ((did == 4 || did == 5) && (tl != 4 || rd(s, 7816) == 0))
  )) ? 1 : 0 in
  let bad_a2 = (err == 0 && tidx == 1 && lk == 2 && (
    path_ok == 0 && rem_ok == 0 && is_omusrmsg(s, ts, tl) == 0
  )) ? 1 : 0 in
  let bad_t2 = (err == 0 && tidx >= 2) ? 1 : 0 in
  let s1 = w_if(s, (is_d == 1 && c_did != 0) ? 1 : 0, 7802, 1) in
  let s2 = w_if(s1, (is_d == 1 && c_did != 0) ? 1 : 0, 7803, c_did) in
  let s3 = w_if(s2, (err == 0 && tidx == 0 && is_d == 0 && bad_sel == 0) ? 1 : 0, 7802, 2) in
  let any_bad = (bad_d==1 || bad_sel==1 || bad_a1==1 || bad_a2==1 || bad_t2==1) ? 1 : 0 in
  let s4 = set_err(s3, any_bad) in
  let s5 = wr(s4, 7806, tidx + 1) in
  wr(s5, 7804, 0);

fn fin_line(s:ints) -> ints =
  let s1 = (rd(s, 7804) == 1) ? fin_token(s) : s in
  let err = rd(s1, 7800) in
  let lk = rd(s1, 7802) in
  let tidx = rd(s1, 7806) in
  let ic = rd(s1, 7801) in
  let bad = (err == 0 && lk != 0 && tidx != 2) ? 1 : 0 in
  let s2 = set_err(s1, bad) in
  let s3 = w_if(s2, (err == 0 && lk != 0 && bad == 0) ? 1 : 0, 7801, ic + 1) in
  let s4 = wr(s3, 7802, 0) in
  let s5 = wr(s4, 7803, 0) in
  let s6 = wr(s5, 7804, 0) in
  let s7 = wr(s6, 7805, 0) in
  wr(s7, 7806, 0);

fn start_tok(s:ints, pos:int, b:int) -> ints =
  let lk = rd(s, 7802) in
  let allow_d = (lk == 2) ? 1 : 0 in
  let s1 = wr(s, 7804, 1) in
  let s2 = wr(s1, 7807, pos) in
  let s3 = wr(s2, 7808, pos) in
  let s4 = wr(s3, 7809, 0) in
  let s5 = wr(s4, 7810, pos) in
  let s6 = wr(s5, 7811, pos) in
  let s7 = wr(s6, 7812, 0) in
  let s8 = wr(s7, 7813, 0) in
  let s9 = wr(s8, 7814, 0) in
  let s10 = wr(s9, 7815, is_alpha_u(b)) in
  let s11 = wr(s10, 7816, is_octal(b)) in
  let s12 = wr(s11, 7817, 0) in
  let s13 = wr(s12, 7818, 0) in
  let s14 = wr(s13, 7819, 0) in
  let s15 = wr(s14, 7820, 0) in
  let s16 = path_step(s15, b, allow_d) in
  rem_step(s16, b);

fn cont_tok(s:ints, pos:int, b:int) -> ints =
  let tidx = rd(s, 7806) in
  let lk = rd(s, 7802) in
  let sm = rd(s, 7809) in
  let ps = rd(s, 7810) in
  let pl = pos - ps in
  let s1 = wr(s, 7808, pos) in
  (tidx == 0) ? (
    (b == 44) ? (
      let ok = (sm == 0 && pl >= 1 && is_facility(s1, ps, pl) == 1) ? 1 : 0 in
      let sa = set_err(s1, (ok == 0) ? 1 : 0) in
      let sb = wr(sa, 7810, pos + 1) in
      wr(sb, 7811, pos)
    ) : (b == 46) ? (
      let ok = (sm == 0 && pl >= 1 && is_facility(s1, ps, pl) == 1) ? 1 : 0 in
      let sa = set_err(s1, (ok == 0) ? 1 : 0) in
      let sb = wr(sa, 7809, 1) in
      let sc = wr(sb, 7810, pos + 1) in
      wr(sc, 7811, pos)
    ) : (b == 59) ? (
      let ok = (sm == 1 && pl >= 1 && is_severity(s1, ps, pl) == 1) ? 1 : 0 in
      let sa = set_err(s1, (ok == 0) ? 1 : 0) in
      let sb = wr(sa, 7809, 0) in
      let sc = wr(sb, 7810, pos + 1) in
      wr(sc, 7811, pos)
    ) : wr(s1, 7811, pos)
  ) : (
    let uok = rd(s1, 7815) in
    let ook = rd(s1, 7816) in
    let s2 = wr(s1, 7815, (uok==1 && is_user_ch(b)==1) ? 1 : 0) in
    let s3 = wr(s2, 7816, (ook==1 && is_octal(b)==1) ? 1 : 0) in
    let s4 = path_step(s3, b, (lk == 2) ? 1 : 0) in
    rem_step(s4, b)
  );

fn scan_byte(s:ints, pos:int, ctx:int) -> ints =
  let b = rd(s, pos) in
  let err = rd(s, 7800) in
  let in_tok = rd(s, 7804) in
  let in_cmt = rd(s, 7805) in
  let tidx = rd(s, 7806) in
  (err != 0) ? s :
  (is_allowed(b) == 0) ? wr(s, 7800, 1) :
  (b == 10) ? fin_line(s) :
  (b == 13) ? s :
  (in_cmt == 1) ? s :
  (is_ws(b) == 1) ? ((in_tok == 1) ? fin_token(s) : s) :
  (in_tok == 0 && tidx == 0 && b == 35) ? wr(s, 7805, 1) :
  (in_tok == 0) ? start_tok(s, pos, b) :
  cont_tok(s, pos, b);

fn validate_buf(s:ints, len:int) -> ints =
  (len <= 0) ? wr(s, 7898, 0) :
  let s1 = wr(s, 7800, 0) in
  let s2 = wr(s1, 7801, 0) in
  let s3 = wr(s2, 7802, 0) in
  let s4 = wr(s3, 7803, 0) in
  let s5 = wr(s4, 7804, 0) in
  let s6 = wr(s5, 7805, 0) in
  let s7 = wr(s6, 7806, 0) in
  let s8 = wr(s7, 7808, 0) in
  let s9 = iterate(scan_byte, len, s8, 0) in
  let s10 = fin_line(s9) in
  let err = rd(s10, 7800) in
  let ic = rd(s10, 7801) in
  let res = (err == 0 && ic >= 1) ? 1 : 0 in
  wr(s10, 7898, res);

fn pb(s:ints, b:int) -> ints =
  let p = rd(s, 7899) in
  let s1 = wr(s, p, b) in
  wr(s1, 7899, p + 1);

fn w_nl(s:ints) -> ints = pb(s, 10);
fn w_crlf(s:ints) -> ints = let s1 = pb(s, 13) in pb(s1, 10);
fn w_sp(s:ints) -> ints = pb(s, 32);
fn w_kern(s:ints) -> ints = let s1 = pb(s,107) in let s2 = pb(s1,101) in let s3 = pb(s2,114) in pb(s3,110);
fn w_mail(s:ints) -> ints = let s1 = pb(s,109) in let s2 = pb(s1,97) in let s3 = pb(s2,105) in pb(s3,108);
fn w_auth(s:ints) -> ints = let s1 = pb(s,97) in let s2 = pb(s1,117) in let s3 = pb(s2,116) in pb(s3,104);
fn w_info(s:ints) -> ints = let s1 = pb(s,105) in let s2 = pb(s1,110) in let s3 = pb(s2,102) in pb(s3,111);
fn w_none(s:ints) -> ints = let s1 = pb(s,110) in let s2 = pb(s1,111) in let s3 = pb(s2,110) in pb(s3,101);
fn w_err(s:ints) -> ints = let s1 = pb(s,101) in let s2 = pb(s1,114) in pb(s2,114);
fn w_emerg(s:ints) -> ints = let s1 = pb(s,101) in let s2 = pb(s1,109) in let s3 = pb(s2,101) in let s4 = pb(s3,114) in pb(s4,103);
fn w_local0(s:ints) -> ints = let s1 = pb(s,108) in let s2 = pb(s1,111) in let s3 = pb(s2,99) in let s4 = pb(s3,97) in let s5 = pb(s4,108) in pb(s5,48);
fn w_logpath(s:ints) -> ints = let s1 = pb(s,47) in let s2 = pb(s1,118) in let s3 = pb(s2,97) in let s4 = pb(s3,114) in let s5 = pb(s4,47) in pb(s5,97);
fn w_omu(s:ints) -> ints = let s1 = pb(s,58) in let s2 = pb(s1,111) in let s3 = pb(s2,109) in let s4 = pb(s3,117) in let s5 = pb(s4,115) in let s6 = pb(s5,114) in let s7 = pb(s6,109) in let s8 = pb(s7,115) in let s9 = pb(s8,103) in let s10 = pb(s9,58) in pb(s10,42);
fn w_rem1(s:ints) -> ints = let s1 = pb(s,64) in let s2 = pb(s1,104) in let s3 = pb(s2,58) in let s4 = pb(s3,53) in let s5 = pb(s4,49) in pb(s5,52);
fn w_rem2(s:ints) -> ints = let s1 = pb(s,64) in let s2 = pb(s1,64) in let s3 = pb(s2,104) in let s4 = pb(s3,58) in let s5 = pb(s4,53) in let s6 = pb(s5,49) in pb(s6,52);
fn w_d_wd(s:ints) -> ints = let s1 = pb(s,36) in let s2 = pb(s1,87) in let s3 = pb(s2,111) in let s4 = pb(s3,114) in let s5 = pb(s4,107) in let s6 = pb(s5,68) in let s7 = pb(s6,105) in let s8 = pb(s7,114) in let s9 = pb(s8,101) in let s10 = pb(s9,99) in let s11 = pb(s10,116) in let s12 = pb(s11,111) in let s13 = pb(s12,114) in pb(s13,121);
fn w_d_fo(s:ints) -> ints = let s1 = pb(s,36) in let s2 = pb(s1,70) in let s3 = pb(s2,105) in let s4 = pb(s3,108) in let s5 = pb(s4,101) in let s6 = pb(s5,79) in let s7 = pb(s6,119) in let s8 = pb(s7,110) in let s9 = pb(s8,101) in pb(s9,114);
fn w_d_fg(s:ints) -> ints = let s1 = pb(s,36) in let s2 = pb(s1,70) in let s3 = pb(s2,105) in let s4 = pb(s3,108) in let s5 = pb(s4,101) in let s6 = pb(s5,71) in let s7 = pb(s6,114) in let s8 = pb(s7,111) in let s9 = pb(s8,117) in pb(s9,112);
fn w_d_fcm(s:ints) -> ints = let s1 = pb(s,36) in let s2 = pb(s1,70) in let s3 = pb(s2,105) in let s4 = pb(s3,108) in let s5 = pb(s4,101) in let s6 = pb(s5,67) in let s7 = pb(s6,114) in let s8 = pb(s7,101) in let s9 = pb(s8,97) in let s10 = pb(s9,116) in let s11 = pb(s10,101) in let s12 = pb(s11,77) in let s13 = pb(s12,111) in let s14 = pb(s13,100) in pb(s14,101);
fn w_d_dcm(s:ints) -> ints = let s1 = pb(s,36) in let s2 = pb(s1,68) in let s3 = pb(s2,105) in let s4 = pb(s3,114) in let s5 = pb(s4,67) in let s6 = pb(s5,114) in let s7 = pb(s6,101) in let s8 = pb(s7,97) in let s9 = pb(s8,116) in let s10 = pb(s9,101) in let s11 = pb(s10,77) in let s12 = pb(s11,111) in let s13 = pb(s12,100) in pb(s13,101);
fn w_cmt(s:ints) -> ints = let s1 = pb(s,35) in let s2 = pb(s1,32) in let s3 = pb(s2,111) in pb(s3,107);
fn w_star_star(s:ints) -> ints = let s1 = pb(s,42) in let s2 = pb(s1,46) in pb(s2,42);
fn w_adm(s:ints) -> ints = let s1 = pb(s,97) in let s2 = pb(s1,100) in pb(s2,109);
fn w_0640(s:ints) -> ints = let s1 = pb(s,48) in let s2 = pb(s1,54) in let s3 = pb(s2,52) in pb(s3,48);
fn w_0755(s:ints) -> ints = let s1 = pb(s,48) in let s2 = pb(s1,55) in let s3 = pb(s2,53) in pb(s3,53);

fn build_g1(s:ints, id:int) -> ints =
  (id == 0) ? (let s1 = w_star_star(s) in let s2 = w_sp(s1) in let s3 = w_logpath(s2) in w_nl(s3)) :
  (id == 1) ? (let s1 = w_kern(s) in let s2 = pb(s1,46) in let s3 = w_err(s2) in let s4 = w_sp(s3) in let s5 = pb(s4,45) in let s6 = w_logpath(s5) in w_nl(s6)) :
  (id == 2) ? (let s1 = w_mail(s) in let s2 = pb(s1,44) in let s3 = w_auth(s2) in let s4 = pb(s3,46) in let s5 = w_info(s4) in let s6 = w_sp(s5) in let s7 = w_logpath(s6) in w_nl(s7)) :
  (id == 3) ? (let s1 = w_star_star(s) in let s2 = pb(s1,59) in let s3 = w_mail(s2) in let s4 = pb(s3,46) in let s5 = w_none(s4) in let s6 = w_sp(s5) in let s7 = w_logpath(s6) in w_nl(s7)) :
  (id == 4) ? (let s1 = w_local0(s) in let s2 = pb(s1,46) in let s3 = pb(s2,42) in let s4 = w_sp(s3) in let s5 = w_rem1(s4) in w_nl(s5)) :
  (id == 5) ? (let s1 = w_auth(s) in let s2 = pb(s1,46) in let s3 = w_info(s2) in let s4 = w_sp(s3) in let s5 = w_rem2(s4) in w_nl(s5)) :
  (id == 6) ? (let s1 = pb(s,42) in let s2 = pb(s1,46) in let s3 = w_emerg(s2) in let s4 = w_sp(s3) in let s5 = w_omu(s4) in w_nl(s5)) :
  (id == 7) ? (let s1 = w_d_wd(s) in let s2 = w_sp(s1) in let s3 = w_logpath(s2) in w_nl(s3)) :
  (id == 8) ? (let s1 = w_d_fo(s) in let s2 = w_sp(s1) in let s3 = w_adm(s2) in w_nl(s3)) :
  (id == 9) ? (let s1 = w_d_fg(s) in let s2 = w_sp(s1) in let s3 = w_adm(s2) in w_nl(s3)) :
  (id == 10) ? (let s1 = w_d_fcm(s) in let s2 = w_sp(s1) in let s3 = w_0640(s2) in w_nl(s3)) :
  (let s1 = w_cmt(s) in let s2 = w_crlf(s1) in let s3 = w_d_dcm(s2) in let s4 = w_sp(s3) in let s5 = w_0755(s4) in w_crlf(s5));

fn build_g2(s:ints, id:int) -> ints =
  (id == 12) ? s :
  (id == 13) ? (let s1 = w_cmt(s) in w_nl(s1)) :
  (id == 14) ? (let s1 = pb(s,102) in let s2 = pb(s1,111) in let s3 = pb(s2,111) in let s4 = pb(s3,46) in let s5 = w_err(s4) in let s6 = w_sp(s5) in let s7 = w_logpath(s6) in w_nl(s7)) :
  (id == 15) ? (let s1 = pb(s,108) in let s2 = pb(s1,111) in let s3 = pb(s2,99) in let s4 = pb(s3,97) in let s5 = pb(s4,108) in let s6 = pb(s5,56) in let s7 = pb(s6,46) in let s8 = w_err(s7) in let s9 = w_sp(s8) in let s10 = w_logpath(s9) in w_nl(s10)) :
  (id == 16) ? (let s1 = w_kern(s) in let s2 = pb(s1,46) in let s3 = pb(s2,98) in let s4 = pb(s3,97) in let s5 = pb(s4,100) in let s6 = w_sp(s5) in let s7 = w_logpath(s6) in w_nl(s7)) :
  (id == 17) ? (let s1 = w_kern(s) in let s2 = w_sp(s1) in let s3 = w_logpath(s2) in w_nl(s3)) :
  (id == 18) ? (let s1 = w_star_star(s) in w_nl(s1)) :
  (id == 19) ? (let s1 = w_star_star(s) in let s2 = w_sp(s1) in let s3 = w_logpath(s2) in let s4 = w_sp(s3) in let s5 = pb(s4,120) in w_nl(s5)) :
  (id == 20) ? (let s1 = pb(s,36) in let s2 = pb(s1,77) in let s3 = pb(s2,111) in let s4 = pb(s3,100) in let s5 = w_sp(s4) in let s6 = w_adm(s5) in w_nl(s6)) :
  (id == 21) ? (let s1 = w_d_wd(s) in w_nl(s1)) :
  (id == 22) ? (let s1 = w_d_wd(s) in let s2 = w_sp(s1) in let s3 = w_logpath(s2) in let s4 = w_sp(s3) in let s5 = pb(s4,120) in w_nl(s5)) :
  (id == 23) ? (let s1 = w_star_star(s) in let s2 = pb(s1,0) in let s3 = w_sp(s2) in let s4 = w_logpath(s3) in w_nl(s4)) :
  (id == 24) ? (let s1 = w_star_star(s) in let s2 = pb(s1,7) in let s3 = w_sp(s2) in let s4 = w_logpath(s3) in w_nl(s4)) :
  (id == 25) ? (let s1 = w_star_star(s) in let s2 = pb(s1,128) in let s3 = w_sp(s2) in let s4 = w_logpath(s3) in w_nl(s4)) :
  (id == 26) ? (let s1 = w_kern(s) in let s2 = pb(s1,44) in let s3 = pb(s2,46) in let s4 = w_err(s3) in let s5 = w_sp(s4) in let s6 = w_logpath(s5) in w_nl(s6)) :
  (let s1 = w_star_star(s) in let s2 = pb(s1,59) in let s3 = w_sp(s2) in let s4 = w_logpath(s3) in w_nl(s4));

fn build_g3(s:ints, id:int) -> ints =
  (id == 28) ? (let s1 = w_star_star(s) in let s2 = w_sp(s1) in let s3 = pb(s2,118) in let s4 = pb(s3,97) in let s5 = pb(s4,114) in w_nl(s5)) :
  (id == 29) ? (let s1 = w_star_star(s) in let s2 = w_sp(s1) in let s3 = pb(s2,47) in let s4 = pb(s3,97) in let s5 = pb(s4,47) in let s6 = pb(s5,46) in let s7 = pb(s6,46) in let s8 = pb(s7,47) in let s9 = pb(s8,98) in w_nl(s9)) :
  (id == 30) ? (let s1 = w_star_star(s) in let s2 = w_sp(s1) in let s3 = pb(s2,47) in w_nl(s3)) :
  (id == 31) ? (let s1 = w_star_star(s) in let s2 = w_sp(s1) in let s3 = pb(s2,45) in let s4 = pb(s3,47) in w_nl(s4)) :
  (id == 32) ? (let s1 = w_star_star(s) in let s2 = w_sp(s1) in let s3 = pb(s2,64) in let s4 = pb(s3,104) in w_nl(s4)) :
  (id == 33) ? (let s1 = w_star_star(s) in let s2 = w_sp(s1) in let s3 = pb(s2,64) in let s4 = pb(s3,104) in let s5 = pb(s4,58) in let s6 = pb(s5,48) in w_nl(s6)) :
  (id == 34) ? (let s1 = w_star_star(s) in let s2 = w_sp(s1) in let s3 = pb(s2,64) in let s4 = pb(s3,104) in let s5 = pb(s4,58) in let s6 = pb(s5,54) in let s7 = pb(s6,53) in let s8 = pb(s7,53) in let s9 = pb(s8,51) in let s10 = pb(s9,54) in w_nl(s10)) :
  (id == 35) ? (let s1 = w_star_star(s) in let s2 = w_sp(s1) in let s3 = pb(s2,64) in let s4 = pb(s3,58) in let s5 = pb(s4,53) in let s6 = pb(s5,49) in let s7 = pb(s6,52) in w_nl(s7)) :
  (id == 36) ? (let s1 = w_star_star(s) in let s2 = w_sp(s1) in let s3 = pb(s2,58) in let s4 = pb(s3,111) in let s5 = pb(s4,109) in w_nl(s5)) :
  (id == 37) ? (let s1 = w_d_wd(s) in let s2 = w_sp(s1) in let s3 = pb(s2,114) in let s4 = pb(s3,101) in let s5 = pb(s4,108) in w_nl(s5)) :
  (id == 38) ? (let s1 = w_d_wd(s) in let s2 = w_sp(s1) in let s3 = pb(s2,47) in let s4 = pb(s3,46) in let s5 = pb(s4,46) in w_nl(s5)) :
  (id == 39) ? (let s1 = w_d_fo(s) in let s2 = w_sp(s1) in let s3 = pb(s2,49) in let s4 = pb(s3,117) in w_nl(s4)) :
  (id == 40) ? (let s1 = w_d_fg(s) in let s2 = w_sp(s1) in let s3 = pb(s2,97) in let s4 = pb(s3,36) in w_nl(s4)) :
  (id == 41) ? (let s1 = w_d_fcm(s) in let s2 = w_sp(s1) in let s3 = pb(s2,48) in let s4 = pb(s3,54) in let s5 = pb(s4,52) in w_nl(s5)) :
  (id == 42) ? (let s1 = w_d_fcm(s) in let s2 = w_sp(s1) in let s3 = pb(s2,48) in let s4 = pb(s3,56) in let s5 = pb(s4,48) in let s6 = pb(s5,48) in w_nl(s6)) :
  (let s1 = w_d_dcm(s) in let s2 = w_sp(s1) in let s3 = pb(s2,48) in let s4 = pb(s3,55) in let s5 = pb(s4,53) in let s6 = pb(s5,53) in let s7 = pb(s6,48) in w_nl(s7));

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
  let s8 = wr(s7, 7943, 1381194067) in
  let s9 = iterate(run_test, 44, s8, 0) in
  let passed = rd(s9, 7937) in
  w_if(s9, (passed == 44) ? 1 : 0, 7936, 1);
