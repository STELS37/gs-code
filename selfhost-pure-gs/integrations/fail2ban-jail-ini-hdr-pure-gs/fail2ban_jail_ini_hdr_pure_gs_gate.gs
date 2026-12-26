// Fail2ban jail.local INI configuration validator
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
fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_sec_ch(c:int) -> int = (is_upper(c)==1 || is_lower(c)==1 || is_digit(c)==1 || c==95 || c==45) ? 1 : 0;
fn is_svc_ch(c:int) -> int = (is_lower(c)==1 || is_digit(c)==1 || c==95 || c==45) ? 1 : 0;
fn is_flt_ch(c:int) -> int = (is_sec_ch(c)==1 || c==46) ? 1 : 0;
fn is_dur_unit(c:int) -> int = (c==115 || c==109 || c==104 || c==100) ? 1 : 0;
fn is_allowed(c:int) -> int = (c==9 || c==10 || c==13 || (c>=32 && c<=126)) ? 1 : 0;

// Memory map (7800..7899):
// 7800 err, 7801 in_sec, 7802 sec_cnt, 7803 lmode (0=sol,1=sec,2=key,3=pre_eq,4=pre_val,5=val,8=post_sec,9=cmt)
// 7804 sec_hash, 7805 sec_len, 7806 key_start, 7807 key_len, 7808 key_id
// 7809 val_start, 7810 val_len
// 7811 dur_st, 7812 dur_val
// 7813 mr_ok, 7814 mr_val
// 7815 flt_ok, 7816 flt_prev_dot
// 7817 pt_ok, 7818 pt_len, 7819 pt_all_dig, 7820 pt_num, 7821 pt_svc_ok
// 7822 ip_ok, 7823 ip_st, 7824 ip_dot_cnt, 7825 ip_oct, 7826 ip_cidr, 7827 ip_cnt
// 7830..7845 section hashes (8 slots: hash at 7830+i*2, len at 7831+i*2)
// 7898 validate_buf result, 7899 write cursor
// 7936..7943 HDR: overall, passed, total(44), first_fail, g1, g2, g3, magic(0x46324249 = 1177698889 "F2BI")
// 7944..7987 per-vector PASS/FAIL

fn classify_key(s:ints, ks:int, kl:int) -> int =
  // 1=enabled(7), 2=bantime(7), 3=findtime(8), 4=maxretry(8), 5=port(4), 6=protocol(8), 7=filter(6), 8=ignoreip(8)
  (kl == 4 && rd(s,ks)==112 && rd(s,ks+1)==111 && rd(s,ks+2)==114 && rd(s,ks+3)==116) ? 5 :
  (kl == 6 && rd(s,ks)==102 && rd(s,ks+1)==105 && rd(s,ks+2)==108 && rd(s,ks+3)==116 && rd(s,ks+4)==101 && rd(s,ks+5)==114) ? 7 :
  (kl == 7 && rd(s,ks)==101 && rd(s,ks+1)==110 && rd(s,ks+2)==97  && rd(s,ks+3)==98  && rd(s,ks+4)==108 && rd(s,ks+5)==101 && rd(s,ks+6)==100) ? 1 :
  (kl == 7 && rd(s,ks)==98  && rd(s,ks+1)==97  && rd(s,ks+2)==110 && rd(s,ks+3)==116 && rd(s,ks+4)==105 && rd(s,ks+5)==109 && rd(s,ks+6)==101) ? 2 :
  (kl == 8 && rd(s,ks)==102 && rd(s,ks+1)==105 && rd(s,ks+2)==110 && rd(s,ks+3)==100 && rd(s,ks+4)==116 && rd(s,ks+5)==105 && rd(s,ks+6)==109 && rd(s,ks+7)==101) ? 3 :
  (kl == 8 && rd(s,ks)==109 && rd(s,ks+1)==97  && rd(s,ks+2)==120 && rd(s,ks+3)==114 && rd(s,ks+4)==101 && rd(s,ks+5)==116 && rd(s,ks+6)==114 && rd(s,ks+7)==121) ? 4 :
  (kl == 8 && rd(s,ks)==112 && rd(s,ks+1)==114 && rd(s,ks+2)==111 && rd(s,ks+3)==116 && rd(s,ks+4)==111 && rd(s,ks+5)==99  && rd(s,ks+6)==111 && rd(s,ks+7)==108) ? 6 :
  (kl == 8 && rd(s,ks)==105 && rd(s,ks+1)==103 && rd(s,ks+2)==110 && rd(s,ks+3)==111 && rd(s,ks+4)==114 && rd(s,ks+5)==101 && rd(s,ks+6)==105 && rd(s,ks+7)==112) ? 8 :
  0;

fn match_bool(s:ints, vs:int, vl:int) -> int =
  (vl == 4 && rd(s,vs)==116 && rd(s,vs+1)==114 && rd(s,vs+2)==117 && rd(s,vs+3)==101) ? 1 :
  (vl == 5 && rd(s,vs)==102 && rd(s,vs+1)==97  && rd(s,vs+2)==108 && rd(s,vs+3)==115 && rd(s,vs+4)==101) ? 1 :
  0;

fn match_proto(s:ints, vs:int, vl:int) -> int =
  (vl == 3 && rd(s,vs)==116 && rd(s,vs+1)==99  && rd(s,vs+2)==112) ? 1 :
  (vl == 3 && rd(s,vs)==117 && rd(s,vs+1)==100 && rd(s,vs+2)==112) ? 1 :
  (vl == 3 && rd(s,vs)==97  && rd(s,vs+1)==108 && rd(s,vs+2)==108) ? 1 :
  (vl == 4 && rd(s,vs)==105 && rd(s,vs+1)==99  && rd(s,vs+2)==109 && rd(s,vs+3)==112) ? 1 :
  0;

fn is_dup_sec(s:ints, sc:int, sh:int, sl:int) -> int =
  let d0 = (sc > 0 && rd(s,7830)==sh && rd(s,7831)==sl) ? 1 : 0 in
  let d1 = (sc > 1 && rd(s,7832)==sh && rd(s,7833)==sl) ? 1 : 0 in
  let d2 = (sc > 2 && rd(s,7834)==sh && rd(s,7835)==sl) ? 1 : 0 in
  let d3 = (sc > 3 && rd(s,7836)==sh && rd(s,7837)==sl) ? 1 : 0 in
  let d4 = (sc > 4 && rd(s,7838)==sh && rd(s,7839)==sl) ? 1 : 0 in
  let d5 = (sc > 5 && rd(s,7840)==sh && rd(s,7841)==sl) ? 1 : 0 in
  let d6 = (sc > 6 && rd(s,7842)==sh && rd(s,7843)==sl) ? 1 : 0 in
  let d7 = (sc > 7 && rd(s,7844)==sh && rd(s,7845)==sl) ? 1 : 0 in
  (d0==1 || d1==1 || d2==1 || d3==1 || d4==1 || d5==1 || d6==1 || d7==1) ? 1 : 0;

fn dur_step(s:ints, b:int, allow_neg1:int) -> ints =
  let st = rd(s, 7811) in
  let dv = rd(s, 7812) in
  let n_st =
    (st == 0) ? ((allow_neg1==1 && b==45) ? 10 : ((is_digit(b)==1) ? 1 : 99)) :
    (st == 10) ? ((b == 49) ? 11 : 99) :
    (st == 11) ? 99 :
    (st == 1) ? ((is_digit(b)==1) ? 1 : ((is_dur_unit(b)==1) ? 2 : 99)) :
    99 in
  let n_dv = (is_digit(b)==1 && (st==0 || st==1)) ? ((dv < 10000000) ? (dv*10 + (b-48)) : dv) : dv in
  let s1 = wr(s, 7811, n_st) in
  wr(s1, 7812, n_dv);

fn mr_step(s:ints, b:int) -> ints =
  let ok = rd(s, 7813) in
  let mv = rd(s, 7814) in
  let n_ok = (ok==1 && is_digit(b)==1) ? 1 : 0 in
  let n_mv = (n_ok==1 && mv < 1001) ? (mv*10 + (b-48)) : ((n_ok==1) ? 1001 : mv) in
  let s1 = wr(s, 7813, n_ok) in
  wr(s1, 7814, n_mv);

fn flt_step(s:ints, b:int) -> ints =
  let ok = rd(s, 7815) in
  let pd = rd(s, 7816) in
  let is_dot = (b == 46) ? 1 : 0 in
  let n_ok = (ok==1 && is_flt_ch(b)==1 && (is_dot==0 || pd==0)) ? 1 : 0 in
  let s1 = wr(s, 7815, n_ok) in
  wr(s1, 7816, is_dot);

fn pt_item_ok(s:ints) -> int =
  let pl = rd(s, 7818) in
  let ad = rd(s, 7819) in
  let pn = rd(s, 7820) in
  let so = rd(s, 7821) in
  (pl >= 1 && ((ad==1 && pn>=1 && pn<=65535) || (ad==0 && so==1))) ? 1 : 0;

fn pt_step(s:ints, b:int) -> ints =
  let ok = rd(s, 7817) in
  let pl = rd(s, 7818) in
  let ad = rd(s, 7819) in
  let pn = rd(s, 7820) in
  let so = rd(s, 7821) in
  (b == 44) ? (
    let iok = pt_item_ok(s) in
    let s1 = wr(s, 7817, (ok==1 && iok==1) ? 1 : 0) in
    let s2 = wr(s1, 7818, 0) in
    let s3 = wr(s2, 7819, 1) in
    let s4 = wr(s3, 7820, 0) in
    wr(s4, 7821, 1)
  ) : (
    let dig = is_digit(b) in
    let n_ad = (ad==1 && dig==1) ? 1 : 0 in
    let n_pn = (n_ad==1 && pn < 65536) ? (pn*10 + (b-48)) : ((n_ad==1) ? 65536 : pn) in
    let n_so = (so==1 && is_svc_ch(b)==1) ? 1 : 0 in
    let s1 = wr(s, 7818, pl + 1) in
    let s2 = wr(s1, 7819, n_ad) in
    let s3 = wr(s2, 7820, n_pn) in
    wr(s3, 7821, n_so)
  );

fn ip_item_ok(s:ints) -> int =
  let st = rd(s, 7823) in
  let dc = rd(s, 7824) in
  let ov = rd(s, 7825) in
  let cv = rd(s, 7826) in
  ((st==1 && dc==3 && ov<=255) || (st==4 && cv<=32)) ? 1 : 0;

fn ip_step(s:ints, b:int) -> ints =
  let ok = rd(s, 7822) in
  let st = rd(s, 7823) in
  let dc = rd(s, 7824) in
  let ov = rd(s, 7825) in
  let cv = rd(s, 7826) in
  let cnt = rd(s, 7827) in
  (is_ws(b) == 1) ? (
    (st == 0) ? s :
    let iok = ip_item_ok(s) in
    let s1 = wr(s, 7822, (ok==1 && iok==1) ? 1 : 0) in
    let s2 = wr(s1, 7823, 0) in
    let s3 = wr(s2, 7824, 0) in
    let s4 = wr(s3, 7825, 0) in
    let s5 = wr(s4, 7826, 0) in
    wr(s5, 7827, cnt + 1)
  ) : (b == 46) ? (
    let good = (st==1 && ov<=255 && dc<3) ? 1 : 0 in
    let s1 = wr(s, 7822, (ok==1 && good==1) ? 1 : 0) in
    let s2 = wr(s1, 7823, (good==1) ? 2 : 99) in
    let s3 = wr(s2, 7824, dc + 1) in
    wr(s3, 7825, 0)
  ) : (b == 47) ? (
    let good = (st==1 && ov<=255 && dc==3) ? 1 : 0 in
    let s1 = wr(s, 7822, (ok==1 && good==1) ? 1 : 0) in
    let s2 = wr(s1, 7823, (good==1) ? 3 : 99) in
    wr(s2, 7826, 0)
  ) : (is_digit(b) == 1) ? (
    (st==0 || st==2) ? (
      let s1 = wr(s, 7823, 1) in
      wr(s1, 7825, b - 48)
    ) : (st==1) ? (
      let nv = (ov < 256) ? (ov*10 + (b-48)) : 256 in
      let s1 = wr(s, 7825, nv) in
      wr(s1, 7822, (ok==1 && nv<=255) ? 1 : 0)
    ) : (st==3) ? (
      let s1 = wr(s, 7823, 4) in
      wr(s1, 7826, b - 48)
    ) : (st==4) ? (
      let ncv = (cv < 33) ? (cv*10 + (b-48)) : 33 in
      let s1 = wr(s, 7826, ncv) in
      wr(s1, 7822, (ok==1 && ncv<=32) ? 1 : 0)
    ) : wr(s, 7822, 0)
  ) : wr(s, 7822, 0);

fn val_step(s:ints, b:int) -> ints =
  let kid = rd(s, 7808) in
  let vl = rd(s, 7810) in
  let s1 = wr(s, 7810, vl + 1) in
  (kid == 2) ? dur_step(s1, b, 1) :
  (kid == 3) ? dur_step(s1, b, 0) :
  (kid == 4) ? mr_step(s1, b) :
  (kid == 5) ? pt_step(s1, b) :
  (kid == 7) ? flt_step(s1, b) :
  (kid == 8) ? ip_step(s1, b) :
  s1;

fn init_val_state(s:ints, pos:int, b:int) -> ints =
  let s1 = wr(s, 7803, 5) in
  let s2 = wr(s1, 7809, pos) in
  let s3 = wr(s2, 7810, 0) in
  let s4 = wr(s3, 7811, 0) in
  let s5 = wr(s4, 7812, 0) in
  let s6 = wr(s5, 7813, 1) in
  let s7 = wr(s6, 7814, 0) in
  let s8 = wr(s7, 7815, 1) in
  let s9 = wr(s8, 7816, 0) in
  let s10 = wr(s9, 7817, 1) in
  let s11 = wr(s10, 7818, 0) in
  let s12 = wr(s11, 7819, 1) in
  let s13 = wr(s12, 7820, 0) in
  let s14 = wr(s13, 7821, 1) in
  let s15 = wr(s14, 7822, 1) in
  let s16 = wr(s15, 7823, 0) in
  let s17 = wr(s16, 7824, 0) in
  let s18 = wr(s17, 7825, 0) in
  let s19 = wr(s18, 7826, 0) in
  let s20 = wr(s19, 7827, 0) in
  val_step(s20, b);

fn check_val_eol(s:ints) -> int =
  let kid = rd(s, 7808) in
  let vs = rd(s, 7809) in
  let vl = rd(s, 7810) in
  let dst = rd(s, 7811) in
  let dv = rd(s, 7812) in
  (kid == 1) ? match_bool(s, vs, vl) :
  (kid == 2) ? ((dst==11 || ((dst==1 || dst==2) && dv>=1)) ? 1 : 0) :
  (kid == 3) ? (((dst==1 || dst==2) && dv>=1) ? 1 : 0) :
  (kid == 4) ? ((rd(s,7813)==1 && rd(s,7814)>=1 && rd(s,7814)<=1000) ? 1 : 0) :
  (kid == 5) ? ((rd(s,7817)==1 && pt_item_ok(s)==1) ? 1 : 0) :
  (kid == 6) ? match_proto(s, vs, vl) :
  (kid == 7) ? ((vl>=1 && rd(s,7815)==1) ? 1 : 0) :
  (kid == 8) ? (
    let st = rd(s, 7823) in
    let cnt = rd(s, 7827) in
    let ok = rd(s, 7822) in
    (st == 0) ? ((ok==1 && cnt>=1) ? 1 : 0) :
    ((ok==1 && ip_item_ok(s)==1) ? 1 : 0)
  ) :
  0;

fn fin_line(s:ints) -> ints =
  let err = rd(s, 7800) in
  let lm = rd(s, 7803) in
  let bad = (err == 0 && (
    lm == 1 || lm == 2 || lm == 3 || lm == 4 ||
    (lm == 5 && check_val_eol(s) == 0)
  )) ? 1 : 0 in
  let s1 = set_err(s, bad) in
  let s2 = wr(s1, 7803, 0) in
  let s3 = wr(s2, 7804, 0) in
  let s4 = wr(s3, 7805, 0) in
  let s5 = wr(s4, 7806, 0) in
  let s6 = wr(s5, 7807, 0) in
  let s7 = wr(s6, 7808, 0) in
  wr(s7, 7810, 0);

fn on_eq(s:ints) -> ints =
  let in_sec = rd(s, 7801) in
  let ks = rd(s, 7806) in
  let kl = rd(s, 7807) in
  let kid = classify_key(s, ks, kl) in
  (in_sec == 0 || kid == 0) ? wr(s, 7800, 1) :
  let s1 = wr(s, 7808, kid) in
  wr(s1, 7803, 4);

fn on_rbr(s:ints) -> ints =
  let sc = rd(s, 7802) in
  let sh = rd(s, 7804) in
  let sl = rd(s, 7805) in
  let dup = is_dup_sec(s, sc, sh, sl) in
  (sl == 0 || dup == 1 || sc >= 8) ? wr(s, 7800, 1) :
  let s1 = wr(s, 7830 + sc*2, sh) in
  let s2 = wr(s1, 7831 + sc*2, sl) in
  let s3 = wr(s2, 7802, sc + 1) in
  let s4 = wr(s3, 7801, 1) in
  wr(s4, 7803, 8);

fn scan_byte(s:ints, pos:int, ctx:int) -> ints =
  let b = rd(s, pos) in
  let err = rd(s, 7800) in
  let lm = rd(s, 7803) in
  (err != 0) ? s :
  (is_allowed(b) == 0) ? wr(s, 7800, 1) :
  (b == 10) ? fin_line(s) :
  (b == 13) ? s :
  (lm == 9) ? s :
  (lm == 0) ? (
    (is_ws(b) == 1) ? s :
    (b == 35 || b == 59) ? wr(s, 7803, 9) :
    (b == 91) ? (let s1 = wr(s, 7803, 1) in let s2 = wr(s1, 7804, 17) in wr(s2, 7805, 0)) :
    (let s1 = wr(s, 7803, 2) in let s2 = wr(s1, 7806, pos) in wr(s2, 7807, 1))
  ) : (lm == 1) ? (
    (b == 93) ? on_rbr(s) :
    (is_sec_ch(b) == 1) ? (
      let sh = rd(s, 7804) in
      let sl = rd(s, 7805) in
      let nsh = ((sh * 131) + b) % 1000000007 in
      let s1 = wr(s, 7804, nsh) in
      wr(s1, 7805, sl + 1)
    ) : wr(s, 7800, 1)
  ) : (lm == 8) ? (
    (is_ws(b) == 1) ? s : wr(s, 7800, 1)
  ) : (lm == 2) ? (
    (b == 61) ? on_eq(s) :
    (is_ws(b) == 1) ? wr(s, 7803, 3) :
    (let kl = rd(s, 7807) in wr(s, 7807, kl + 1))
  ) : (lm == 3) ? (
    (b == 61) ? on_eq(s) :
    (is_ws(b) == 1) ? s : wr(s, 7800, 1)
  ) : (lm == 4) ? (
    (is_ws(b) == 1) ? s : init_val_state(s, pos, b)
  ) : (
    val_step(s, b)
  );

fn validate_buf(s:ints, len:int) -> ints =
  (len <= 0) ? wr(s, 7898, 0) :
  let s1 = wr(s, 7800, 0) in
  let s2 = wr(s1, 7801, 0) in
  let s3 = wr(s2, 7802, 0) in
  let s4 = wr(s3, 7803, 0) in
  let s5 = wr(s4, 7804, 0) in
  let s6 = wr(s5, 7805, 0) in
  let s7 = wr(s6, 7806, 0) in
  let s8 = wr(s7, 7807, 0) in
  let s9 = wr(s8, 7808, 0) in
  let s10 = wr(s9, 7810, 0) in
  let s11 = iterate(scan_byte, len, s10, 0) in
  let s12 = fin_line(s11) in
  let err = rd(s12, 7800) in
  let sc = rd(s12, 7802) in
  let res = (err == 0 && sc >= 1) ? 1 : 0 in
  wr(s12, 7898, res);

fn pb(s:ints, b:int) -> ints =
  let p = rd(s, 7899) in
  let s1 = wr(s, p, b) in
  wr(s1, 7899, p + 1);

fn w_nl(s:ints) -> ints = pb(s, 10);
fn w_crlf(s:ints) -> ints = let s1 = pb(s, 13) in pb(s1, 10);
fn w_eq(s:ints) -> ints = pb(s, 61);
fn w_sec_def(s:ints) -> ints = let s1 = pb(s,91) in let s2 = pb(s1,68) in let s3 = pb(s2,69) in let s4 = pb(s3,70) in let s5 = pb(s4,65) in let s6 = pb(s5,85) in let s7 = pb(s6,76) in let s8 = pb(s7,84) in pb(s8,93);
fn w_sec_ssh(s:ints) -> ints = let s1 = pb(s,91) in let s2 = pb(s1,115) in let s3 = pb(s2,115) in let s4 = pb(s3,104) in let s5 = pb(s4,100) in pb(s5,93);
fn w_sec_web(s:ints) -> ints = let s1 = pb(s,91) in let s2 = pb(s1,119) in let s3 = pb(s2,101) in let s4 = pb(s3,98) in pb(s4,93);
fn w_k_en(s:ints) -> ints = let s1 = pb(s,101) in let s2 = pb(s1,110) in let s3 = pb(s2,97) in let s4 = pb(s3,98) in let s5 = pb(s4,108) in let s6 = pb(s5,101) in pb(s6,100);
fn w_k_bt(s:ints) -> ints = let s1 = pb(s,98) in let s2 = pb(s1,97) in let s3 = pb(s2,110) in let s4 = pb(s3,116) in let s5 = pb(s4,105) in let s6 = pb(s5,109) in pb(s6,101);
fn w_k_ft(s:ints) -> ints = let s1 = pb(s,102) in let s2 = pb(s1,105) in let s3 = pb(s2,110) in let s4 = pb(s3,100) in let s5 = pb(s4,116) in let s6 = pb(s5,105) in let s7 = pb(s6,109) in pb(s7,101);
fn w_k_mr(s:ints) -> ints = let s1 = pb(s,109) in let s2 = pb(s1,97) in let s3 = pb(s2,120) in let s4 = pb(s3,114) in let s5 = pb(s4,101) in let s6 = pb(s5,116) in let s7 = pb(s6,114) in pb(s7,121);
fn w_k_pt(s:ints) -> ints = let s1 = pb(s,112) in let s2 = pb(s1,111) in let s3 = pb(s2,114) in pb(s3,116);
fn w_k_pr(s:ints) -> ints = let s1 = pb(s,112) in let s2 = pb(s1,114) in let s3 = pb(s2,111) in let s4 = pb(s3,116) in let s5 = pb(s4,111) in let s6 = pb(s5,99) in let s7 = pb(s6,111) in pb(s7,108);
fn w_k_fl(s:ints) -> ints = let s1 = pb(s,102) in let s2 = pb(s1,105) in let s3 = pb(s2,108) in let s4 = pb(s3,116) in let s5 = pb(s4,101) in pb(s5,114);
fn w_k_ip(s:ints) -> ints = let s1 = pb(s,105) in let s2 = pb(s1,103) in let s3 = pb(s2,110) in let s4 = pb(s3,111) in let s5 = pb(s4,114) in let s6 = pb(s5,101) in let s7 = pb(s6,105) in pb(s7,112);
fn w_true(s:ints) -> ints = let s1 = pb(s,116) in let s2 = pb(s1,114) in let s3 = pb(s2,117) in pb(s3,101);
fn w_false(s:ints) -> ints = let s1 = pb(s,102) in let s2 = pb(s1,97) in let s3 = pb(s2,108) in let s4 = pb(s3,115) in pb(s4,101);
fn w_tcp(s:ints) -> ints = let s1 = pb(s,116) in let s2 = pb(s1,99) in pb(s2,112);
fn w_udp(s:ints) -> ints = let s1 = pb(s,117) in let s2 = pb(s1,100) in pb(s2,112);
fn w_icmp(s:ints) -> ints = let s1 = pb(s,105) in let s2 = pb(s1,99) in let s3 = pb(s2,109) in pb(s3,112);
fn w_all(s:ints) -> ints = let s1 = pb(s,97) in let s2 = pb(s1,108) in pb(s2,108);
fn w_ip1(s:ints) -> ints = let s1 = pb(s,49) in let s2 = pb(s1,50) in let s3 = pb(s2,55) in let s4 = pb(s3,46) in let s5 = pb(s4,48) in let s6 = pb(s5,46) in let s7 = pb(s6,48) in let s8 = pb(s7,46) in pb(s8,49);
fn w_ip2(s:ints) -> ints = let s1 = pb(s,49) in let s2 = pb(s1,48) in let s3 = pb(s2,46) in let s4 = pb(s3,48) in let s5 = pb(s4,46) in let s6 = pb(s5,48) in let s7 = pb(s6,46) in let s8 = pb(s7,48) in let s9 = pb(s8,47) in pb(s9,56);
fn w_ip_bad_o(s:ints) -> ints = let s1 = pb(s,50) in let s2 = pb(s1,53) in let s3 = pb(s2,54) in let s4 = pb(s3,46) in let s5 = pb(s4,48) in let s6 = pb(s5,46) in let s7 = pb(s6,48) in let s8 = pb(s7,46) in pb(s8,49);
fn w_ip_bad_c(s:ints) -> ints = let s1 = pb(s,49) in let s2 = pb(s1,48) in let s3 = pb(s2,46) in let s4 = pb(s3,48) in let s5 = pb(s4,46) in let s6 = pb(s5,48) in let s7 = pb(s6,46) in let s8 = pb(s7,48) in let s9 = pb(s8,47) in let s10 = pb(s9,51) in pb(s10,51);
fn w_cmt(s:ints) -> ints = let s1 = pb(s,35) in let s2 = pb(s1,32) in let s3 = pb(s2,111) in pb(s3,107);
fn w_scmt(s:ints) -> ints = let s1 = pb(s,59) in let s2 = pb(s1,32) in pb(s2,111);
fn w_ssh_hdr(s:ints) -> ints = let s1 = w_sec_ssh(s) in w_nl(s1);
fn w_hdr(s:ints) -> ints = let s1 = w_sec_def(s) in w_nl(s1);
fn w_sshd_full(s:ints) -> ints =
  let s1 = w_sec_ssh(s) in let s2 = w_nl(s1) in
  let s3 = w_k_en(s2) in let s4 = pb(s3,32) in let s5 = w_eq(s4) in let s6 = pb(s5,32) in let s7 = w_true(s6) in w_nl(s7);

fn build_g1(s:ints, id:int) -> ints =
  (id == 0) ? (w_sec_def(s)) :
  (id == 1) ? (let s1 = w_hdr(s) in let s2 = w_k_en(s1) in let s3 = w_eq(s2) in let s4 = w_true(s3) in w_nl(s4)) :
  (id == 2) ? (let s1 = w_hdr(s) in let s2 = w_k_en(s1) in let s3 = w_eq(s2) in let s4 = w_false(s3) in w_nl(s4)) :
  (id == 3) ? (let s1 = w_hdr(s) in let s2 = w_k_bt(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,45) in let s5 = pb(s4,49) in w_nl(s5)) :
  (id == 4) ? (let s1 = w_hdr(s) in let s2 = w_k_bt(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,49) in let s5 = pb(s4,48) in let s6 = pb(s5,109) in w_nl(s6)) :
  (id == 5) ? (let s1 = w_hdr(s) in let s2 = w_k_ft(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,54) in let s5 = pb(s4,48) in let s6 = pb(s5,48) in let s7 = pb(s6,115) in w_nl(s7)) :
  (id == 6) ? (let s1 = w_hdr(s) in let s2 = w_k_mr(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,53) in w_nl(s4)) :
  (id == 7) ? (let s1 = w_hdr(s) in let s2 = w_k_pt(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,50) in let s5 = pb(s4,50) in let s6 = pb(s5,44) in let s7 = pb(s6,104) in let s8 = pb(s7,116) in let s9 = pb(s8,116) in let s10 = pb(s9,112) in w_nl(s10)) :
  (id == 8) ? (let s1 = w_hdr(s) in let s2 = w_k_pr(s1) in let s3 = w_eq(s2) in let s4 = w_tcp(s3) in w_nl(s4)) :
  (id == 9) ? (let s1 = w_hdr(s) in let s2 = w_k_fl(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,115) in let s5 = pb(s4,115) in let s6 = pb(s5,104) in let s7 = pb(s6,100) in let s8 = pb(s7,46) in let s9 = pb(s8,99) in w_nl(s9)) :
  (id == 10) ? (let s1 = w_hdr(s) in let s2 = w_k_ip(s1) in let s3 = w_eq(s2) in let s4 = w_ip1(s3) in let s5 = pb(s4,32) in let s6 = w_ip2(s5) in w_nl(s6)) :
  (let s1 = w_cmt(s) in let s2 = w_crlf(s1) in let s3 = w_scmt(s2) in let s4 = w_crlf(s3) in let s5 = w_sec_def(s4) in let s6 = w_crlf(s5) in let s7 = w_sshd_full(s6) in let s8 = w_k_pr(s7) in let s9 = w_eq(s8) in let s10 = w_all(s9) in w_crlf(s10));

fn build_g2(s:ints, id:int) -> ints =
  (id == 12) ? s :
  (id == 13) ? (let s1 = w_cmt(s) in w_nl(s1)) :
  (id == 14) ? (let s1 = w_k_en(s) in let s2 = w_eq(s1) in let s3 = w_true(s2) in w_nl(s3)) :
  (id == 15) ? (let s1 = w_hdr(s) in let s2 = w_sec_def(s1) in w_nl(s2)) :
  (id == 16) ? (let s1 = pb(s,91) in let s2 = pb(s1,115) in let s3 = pb(s2,115) in w_nl(s3)) :
  (id == 17) ? (let s1 = pb(s,91) in let s2 = pb(s1,93) in w_nl(s2)) :
  (id == 18) ? (let s1 = w_sec_def(s) in let s2 = pb(s1,120) in w_nl(s2)) :
  (id == 19) ? (let s1 = pb(s,91) in let s2 = pb(s1,97) in let s3 = pb(s2,32) in let s4 = pb(s3,98) in let s5 = pb(s4,93) in w_nl(s5)) :
  (id == 20) ? (let s1 = w_hdr(s) in let s2 = pb(s1,102) in let s3 = pb(s2,111) in let s4 = pb(s3,111) in let s5 = w_eq(s4) in let s6 = pb(s5,49) in w_nl(s6)) :
  (id == 21) ? (let s1 = w_hdr(s) in let s2 = w_k_en(s1) in w_nl(s2)) :
  (id == 22) ? (let s1 = w_hdr(s) in let s2 = w_k_en(s1) in let s3 = w_eq(s2) in w_nl(s3)) :
  (id == 23) ? (let s1 = w_hdr(s) in let s2 = pb(s1,0) in w_nl(s2)) :
  (id == 24) ? (let s1 = w_hdr(s) in let s2 = pb(s1,7) in w_nl(s2)) :
  (id == 25) ? (let s1 = w_hdr(s) in let s2 = pb(s1,128) in w_nl(s2)) :
  (id == 26) ? (let s1 = w_hdr(s) in let s2 = w_ssh_hdr(s1) in let s3 = w_sec_ssh(s2) in w_nl(s3)) :
  (let s1 = w_hdr(s) in let s2 = w_k_en(s1) in let s3 = pb(s2,32) in let s4 = pb(s3,120) in w_nl(s4));

fn build_g3(s:ints, id:int) -> ints =
  (id == 28) ? (let s1 = w_hdr(s) in let s2 = w_k_en(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,121) in let s5 = pb(s4,101) in let s6 = pb(s5,115) in w_nl(s6)) :
  (id == 29) ? (let s1 = w_hdr(s) in let s2 = w_k_bt(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,48) in w_nl(s4)) :
  (id == 30) ? (let s1 = w_hdr(s) in let s2 = w_k_bt(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,45) in let s5 = pb(s4,50) in w_nl(s5)) :
  (id == 31) ? (let s1 = w_hdr(s) in let s2 = w_k_bt(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,49) in let s5 = pb(s4,121) in w_nl(s5)) :
  (id == 32) ? (let s1 = w_hdr(s) in let s2 = w_k_ft(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,45) in let s5 = pb(s4,49) in w_nl(s5)) :
  (id == 33) ? (let s1 = w_hdr(s) in let s2 = w_k_ft(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,48) in let s5 = pb(s4,115) in w_nl(s5)) :
  (id == 34) ? (let s1 = w_hdr(s) in let s2 = w_k_mr(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,48) in w_nl(s4)) :
  (id == 35) ? (let s1 = w_hdr(s) in let s2 = w_k_mr(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,49) in let s5 = pb(s4,48) in let s6 = pb(s5,48) in let s7 = pb(s6,49) in w_nl(s7)) :
  (id == 36) ? (let s1 = w_hdr(s) in let s2 = w_k_pt(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,48) in w_nl(s4)) :
  (id == 37) ? (let s1 = w_hdr(s) in let s2 = w_k_pt(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,54) in let s5 = pb(s4,53) in let s6 = pb(s5,53) in let s7 = pb(s6,51) in let s8 = pb(s7,54) in w_nl(s8)) :
  (id == 38) ? (let s1 = w_hdr(s) in let s2 = w_k_pt(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,50) in let s5 = pb(s4,50) in let s6 = pb(s5,44) in w_nl(s6)) :
  (id == 39) ? (let s1 = w_hdr(s) in let s2 = w_k_pr(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,115) in let s5 = pb(s4,99) in let s6 = pb(s5,116) in let s7 = pb(s6,112) in w_nl(s7)) :
  (id == 40) ? (let s1 = w_hdr(s) in let s2 = w_k_fl(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,97) in let s5 = pb(s4,46) in let s6 = pb(s5,46) in let s7 = pb(s6,98) in w_nl(s7)) :
  (id == 41) ? (let s1 = w_hdr(s) in let s2 = w_k_ip(s1) in let s3 = w_eq(s2) in let s4 = w_ip_bad_o(s3) in w_nl(s4)) :
  (id == 42) ? (let s1 = w_hdr(s) in let s2 = w_k_ip(s1) in let s3 = w_eq(s2) in let s4 = w_ip_bad_c(s3) in w_nl(s4)) :
  (let s1 = w_hdr(s) in let s2 = w_k_ip(s1) in let s3 = w_eq(s2) in let s4 = pb(s3,49) in let s5 = pb(s4,46) in let s6 = pb(s5,50) in let s7 = pb(s6,46) in let s8 = pb(s7,51) in w_nl(s8));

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
  let s8 = wr(s7, 7943, 1177698889) in
  let s9 = iterate(run_test, 44, s8, 0) in
  let passed = rd(s9, 7937) in
  w_if(s9, (passed == 44) ? 1 : 0, 7936, 1);
