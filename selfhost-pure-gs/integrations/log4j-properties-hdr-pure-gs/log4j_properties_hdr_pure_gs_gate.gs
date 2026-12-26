// Java log4j2.properties / logging.properties KV config validator
// Pure-GS zero-libc ELF64 gate (geo=8192, --region-result)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn w_if(s:ints, cond:int, i:int, v:int) -> ints =
  let old = rd(s, i) in
  ints_set(s, i, (cond != 0) ? v : old);

fn set_err(s:ints, cond:int) -> ints =
  w_if(s, (cond != 0) ? 1 : 0, 7800, 1);

fn lc(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha_u(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;
fn is_key_ch(c:int) -> int = (is_alpha_u(c)==1 || is_digit(c)==1) ? 1 : 0;
fn is_allowed(c:int) -> int = (c==9 || c==10 || c==13 || (c>=32 && c<=126)) ? 1 : 0;

// Memory map:
// 7800 err, 7801 kv_cnt, 7802 lmode (0=sol,1=key,2=pre_sep,3=pre_val,4=val,9=cmt)
// 7803 key_start, 7804 key_end, 7805 key_hash, 7806 key_seg_st (0=expect_first,1=in_seg)
// 7807 key_last_dot_pos (pos of last '.', or -1)
// 7808 val_start, 7809 val_end
// 7810 jndi_st (0=init,1=$,2={,3=j,4=n,5=d,6=i,7=bad)
// 7830..7845 8 duplicate-key hash/len slots
// 7898 validate_buf result, 7899 write cursor
// 7936..7943 HDR: overall, passed, total(44), first_fail, g1, g2, g3, magic(0x4C344A50 = 1278495312 "L4JP")
// 7944..7987 per-vector PASS/FAIL

fn is_dup_key(s:ints, kc:int, kh:int, kl:int) -> int =
  let d0 = (kc > 0 && rd(s,7830)==kh && rd(s,7831)==kl) ? 1 : 0 in
  let d1 = (kc > 1 && rd(s,7832)==kh && rd(s,7833)==kl) ? 1 : 0 in
  let d2 = (kc > 2 && rd(s,7834)==kh && rd(s,7835)==kl) ? 1 : 0 in
  let d3 = (kc > 3 && rd(s,7836)==kh && rd(s,7837)==kl) ? 1 : 0 in
  let d4 = (kc > 4 && rd(s,7838)==kh && rd(s,7839)==kl) ? 1 : 0 in
  let d5 = (kc > 5 && rd(s,7840)==kh && rd(s,7841)==kl) ? 1 : 0 in
  let d6 = (kc > 6 && rd(s,7842)==kh && rd(s,7843)==kl) ? 1 : 0 in
  let d7 = (kc > 7 && rd(s,7844)==kh && rd(s,7845)==kl) ? 1 : 0 in
  (d0==1 || d1==1 || d2==1 || d3==1 || d4==1 || d5==1 || d6==1 || d7==1) ? 1 : 0;

fn key_ends_with_level(s:ints, ks:int, ke:int, ldot:int) -> int =
  let ls = (ldot >= 0) ? (ldot + 1) : ks in
  let ll = ke - ls + 1 in
  (ll == 5 &&
   lc(rd(s,ls))==108 && lc(rd(s,ls+1))==101 && lc(rd(s,ls+2))==118 &&
   lc(rd(s,ls+3))==101 && lc(rd(s,ls+4))==108) ? 1 : 0;

fn is_valid_level(s:ints, vs:int, vl:int) -> int =
  (vl == 3 && (
    (lc(rd(s,vs))==97  && lc(rd(s,vs+1))==108 && lc(rd(s,vs+2))==108) ||
    (lc(rd(s,vs))==111 && lc(rd(s,vs+1))==102 && lc(rd(s,vs+2))==102)
  )) ? 1 :
  (vl == 4 && (
    (lc(rd(s,vs))==105 && lc(rd(s,vs+1))==110 && lc(rd(s,vs+2))==102 && lc(rd(s,vs+3))==111) ||
    (lc(rd(s,vs))==119 && lc(rd(s,vs+1))==97  && lc(rd(s,vs+2))==114 && lc(rd(s,vs+3))==110)
  )) ? 1 :
  (vl == 5 && (
    (lc(rd(s,vs))==116 && lc(rd(s,vs+1))==114 && lc(rd(s,vs+2))==97  && lc(rd(s,vs+3))==99  && lc(rd(s,vs+4))==101) ||
    (lc(rd(s,vs))==100 && lc(rd(s,vs+1))==101 && lc(rd(s,vs+2))==98  && lc(rd(s,vs+3))==117 && lc(rd(s,vs+4))==103) ||
    (lc(rd(s,vs))==101 && lc(rd(s,vs+1))==114 && lc(rd(s,vs+2))==114 && lc(rd(s,vs+3))==111 && lc(rd(s,vs+4))==114) ||
    (lc(rd(s,vs))==102 && lc(rd(s,vs+1))==97  && lc(rd(s,vs+2))==116 && lc(rd(s,vs+3))==97  && lc(rd(s,vs+4))==108)
  )) ? 1 : 0;

fn jndi_step(st:int, b:int) -> int =
  let c = lc(b) in
  (st == 7) ? 7 :
  (b == 36) ? 1 :
  (st == 1 && b == 123) ? 2 :
  (st == 2 && c == 106) ? 3 :
  (st == 3 && c == 110) ? 4 :
  (st == 4 && c == 100) ? 5 :
  (st == 5 && c == 105) ? 6 :
  (st == 6 && b == 58) ? 7 :
  0;

fn on_sep(s:ints) -> ints =
  let ks = rd(s, 7803) in
  let ke = rd(s, 7804) in
  let kl = ke - ks + 1 in
  let kh = rd(s, 7805) in
  let seg = rd(s, 7806) in
  let kc = rd(s, 7801) in
  let dup = is_dup_key(s, kc, kh, kl) in
  (kl <= 0 || seg != 1 || dup == 1 || kc >= 8) ? wr(s, 7800, 1) :
  let s1 = wr(s, 7830 + kc*2, kh) in
  let s2 = wr(s1, 7831 + kc*2, kl) in
  let s3 = wr(s2, 7802, 3) in
  wr(s3, 7810, 0);

fn fin_line(s:ints) -> ints =
  let err = rd(s, 7800) in
  let lm = rd(s, 7802) in
  let ks = rd(s, 7803) in
  let ke = rd(s, 7804) in
  let ldot = rd(s, 7807) in
  let vs = rd(s, 7808) in
  let ve = rd(s, 7809) in
  let vl = ve - vs + 1 in
  let jst = rd(s, 7810) in
  let kc = rd(s, 7801) in
  let is_lvl = (err == 0 && lm == 4) ? key_ends_with_level(s, ks, ke, ldot) : 0 in
  let bad = (err == 0 && (
    lm == 1 || lm == 2 || lm == 3 ||
    (lm == 4 && (vl <= 0 || jst == 7 || (is_lvl == 1 && is_valid_level(s, vs, vl) == 0)))
  )) ? 1 : 0 in
  let s1 = set_err(s, bad) in
  let s2 = w_if(s1, (err == 0 && lm == 4 && bad == 0) ? 1 : 0, 7801, kc + 1) in
  let s3 = wr(s2, 7802, 0) in
  let s4 = wr(s3, 7807, -1) in
  wr(s4, 7810, 0);

fn scan_byte(s:ints, pos:int, ctx:int) -> ints =
  let b = rd(s, pos) in
  let err = rd(s, 7800) in
  let lm = rd(s, 7802) in
  (err != 0) ? s :
  (is_allowed(b) == 0) ? wr(s, 7800, 1) :
  (b == 10) ? fin_line(s) :
  (b == 13) ? s :
  (lm == 9) ? s :
  (lm == 0) ? (
    (is_ws(b) == 1) ? s :
    (b == 35 || b == 33) ? wr(s, 7802, 9) :
    (is_alpha_u(b) == 1) ? (
      let s1 = wr(s, 7802, 1) in
      let s2 = wr(s1, 7803, pos) in
      let s3 = wr(s2, 7804, pos) in
      let s4 = wr(s3, 7805, ((17 * 131) + b) % 1000000007) in
      let s5 = wr(s4, 7806, 1) in
      wr(s5, 7807, -1)
    ) : wr(s, 7800, 1)
  ) : (lm == 1) ? (
    (b == 61 || b == 58) ? on_sep(s) :
    (is_ws(b) == 1) ? ((rd(s, 7806) == 1) ? wr(s, 7802, 2) : wr(s, 7800, 1)) :
    (b == 46) ? (
      (rd(s, 7806) == 1) ? (
        let kh = rd(s, 7805) in
        let s1 = wr(s, 7804, pos) in
        let s2 = wr(s1, 7805, ((kh * 131) + b) % 1000000007) in
        let s3 = wr(s2, 7806, 0) in
        wr(s3, 7807, pos)
      ) : wr(s, 7800, 1)
    ) : (
      let seg = rd(s, 7806) in
      let ok = (seg == 0) ? is_alpha_u(b) : is_key_ch(b) in
      (ok == 1) ? (
        let kh = rd(s, 7805) in
        let s1 = wr(s, 7804, pos) in
        let s2 = wr(s1, 7805, ((kh * 131) + b) % 1000000007) in
        wr(s2, 7806, 1)
      ) : wr(s, 7800, 1)
    )
  ) : (lm == 2) ? (
    (b == 61 || b == 58) ? on_sep(s) :
    (is_ws(b) == 1) ? s : wr(s, 7800, 1)
  ) : (lm == 3) ? (
    (is_ws(b) == 1) ? s : (
      let s1 = wr(s, 7802, 4) in
      let s2 = wr(s1, 7808, pos) in
      let s3 = wr(s2, 7809, pos) in
      wr(s3, 7810, jndi_step(0, b))
    )
  ) : (
    let jst = rd(s, 7810) in
    let n_jst = jndi_step(jst, b) in
    let s1 = (is_ws(b) == 1) ? s : wr(s, 7809, pos) in
    wr(s1, 7810, n_jst)
  );

fn validate_buf(s:ints, len:int) -> ints =
  (len <= 0 || len > 4096) ? wr(s, 7898, 0) :
  let s1 = wr(s, 7800, 0) in
  let s2 = wr(s1, 7801, 0) in
  let s3 = wr(s2, 7802, 0) in
  let s4 = wr(s3, 7807, -1) in
  let s5 = wr(s4, 7810, 0) in
  let s6 = iterate(scan_byte, len, s5, 0) in
  let s7 = fin_line(s6) in
  let err = rd(s7, 7800) in
  let kc = rd(s7, 7801) in
  let res = (err == 0 && kc >= 1) ? 1 : 0 in
  wr(s7, 7898, res);

fn pb(s:ints, b:int) -> ints =
  let p = rd(s, 7899) in
  let s1 = wr(s, p, b) in
  wr(s1, 7899, p + 1);

fn w_nl(s:ints) -> ints = pb(s, 10);
fn w_crlf(s:ints) -> ints = let s1 = pb(s, 13) in pb(s1, 10);
fn w_a_eq_b(s:ints) -> ints = let s1 = pb(s,97) in let s2 = pb(s1,61) in pb(s2,98);
fn w_a_col_b(s:ints) -> ints = let s1 = pb(s,97) in let s2 = pb(s1,58) in pb(s2,98);
fn w_lvl_k(s:ints) -> ints =
  let s1 = pb(s,114) in let s2 = pb(s1,46) in let s3 = pb(s2,108) in let s4 = pb(s3,101) in
  let s5 = pb(s4,118) in let s6 = pb(s5,101) in let s7 = pb(s6,108) in pb(s7,61);
fn w_jndi_pfx(s:ints) -> ints =
  let s1 = pb(s,36) in let s2 = pb(s1,123) in let s3 = pb(s2,106) in let s4 = pb(s3,110) in
  let s5 = pb(s4,100) in let s6 = pb(s5,105) in pb(s6,58);
fn w_INFO(s:ints) -> ints = let s1 = pb(s,73) in let s2 = pb(s1,78) in let s3 = pb(s2,70) in pb(s3,79);
fn w_DEBUG(s:ints) -> ints = let s1 = pb(s,68) in let s2 = pb(s1,69) in let s3 = pb(s2,66) in let s4 = pb(s3,85) in pb(s4,71);
fn w_TRACE(s:ints) -> ints = let s1 = pb(s,84) in let s2 = pb(s1,82) in let s3 = pb(s2,65) in let s4 = pb(s3,67) in pb(s4,69);
fn w_WARN(s:ints) -> ints = let s1 = pb(s,87) in let s2 = pb(s1,65) in let s3 = pb(s2,82) in pb(s3,78);
fn w_ERROR(s:ints) -> ints = let s1 = pb(s,69) in let s2 = pb(s1,82) in let s3 = pb(s2,82) in let s4 = pb(s3,79) in pb(s4,82);
fn w_FATAL(s:ints) -> ints = let s1 = pb(s,70) in let s2 = pb(s1,65) in let s3 = pb(s2,84) in let s4 = pb(s3,65) in pb(s4,76);
fn w_OFF(s:ints) -> ints = let s1 = pb(s,79) in let s2 = pb(s1,70) in pb(s2,70);
fn w_ALL(s:ints) -> ints = let s1 = pb(s,65) in let s2 = pb(s1,76) in pb(s2,76);
fn w_cmt(s:ints) -> ints = let s1 = pb(s,35) in let s2 = pb(s1,32) in let s3 = pb(s2,111) in pb(s3,107);
fn w_bcmt(s:ints) -> ints = let s1 = pb(s,33) in let s2 = pb(s1,32) in let s3 = pb(s2,111) in pb(s3,107);

fn build_g1(s:ints, id:int) -> ints =
  (id == 0) ? (let s1 = w_a_eq_b(s) in w_nl(s1)) :
  (id == 1) ? (let s1 = w_a_col_b(s) in w_nl(s1)) :
  (id == 2) ? (let s1 = pb(s,97) in let s2 = pb(s1,32) in let s3 = pb(s2,61) in let s4 = pb(s3,32) in let s5 = pb(s4,98) in w_nl(s5)) :
  (id == 3) ? (let s1 = w_lvl_k(s) in let s2 = w_INFO(s1) in w_nl(s2)) :
  (id == 4) ? (let s1 = w_lvl_k(s) in let s2 = w_TRACE(s1) in w_nl(s2)) :
  (id == 5) ? (let s1 = w_lvl_k(s) in let s2 = w_DEBUG(s1) in w_nl(s2)) :
  (id == 6) ? (let s1 = w_lvl_k(s) in let s2 = w_WARN(s1) in w_nl(s2)) :
  (id == 7) ? (let s1 = w_lvl_k(s) in let s2 = w_ERROR(s1) in w_nl(s2)) :
  (id == 8) ? (let s1 = w_lvl_k(s) in let s2 = w_FATAL(s1) in w_nl(s2)) :
  (id == 9) ? (let s1 = w_lvl_k(s) in let s2 = w_OFF(s1) in w_nl(s2)) :
  (id == 10) ? (let s1 = w_cmt(s) in let s2 = w_crlf(s1) in let s3 = w_bcmt(s2) in let s4 = w_crlf(s3) in let s5 = w_lvl_k(s4) in let s6 = w_ALL(s5) in w_crlf(s6)) :
  (let s1 = pb(s,110) in let s2 = pb(s1,61) in let s3 = pb(s2,36) in let s4 = pb(s3,123) in let s5 = pb(s4,101) in let s6 = pb(s5,110) in let s7 = pb(s6,118) in let s8 = pb(s7,58) in let s9 = pb(s8,85) in let s10 = pb(s9,125) in w_nl(s10));

fn build_g2(s:ints, id:int) -> ints =
  (id == 12) ? s :
  (id == 13) ? (let s1 = w_cmt(s) in w_nl(s1)) :
  (id == 14) ? (let s1 = w_a_eq_b(s) in w_nl(s1)) :
  (id == 15) ? (let s1 = pb(s,97) in let s2 = pb(s1,98) in w_nl(s2)) :
  (id == 16) ? (let s1 = w_a_eq_b(s) in let s2 = w_nl(s1) in let s3 = w_a_eq_b(s2) in w_nl(s3)) :
  (id == 17) ? (let s1 = w_a_eq_b(s) in let s2 = w_nl(s1) in let s3 = w_a_col_b(s2) in w_nl(s3)) :
  (id == 18) ? (let s1 = pb(s,49) in let s2 = pb(s1,61) in let s3 = pb(s2,98) in w_nl(s3)) :
  (id == 19) ? (let s1 = pb(s,46) in let s2 = pb(s1,97) in let s3 = pb(s2,61) in let s4 = pb(s3,98) in w_nl(s4)) :
  (id == 20) ? (let s1 = pb(s,97) in let s2 = pb(s1,46) in let s3 = pb(s2,61) in let s4 = pb(s3,98) in w_nl(s4)) :
  (id == 21) ? (let s1 = pb(s,97) in let s2 = pb(s1,46) in let s3 = pb(s2,46) in let s4 = pb(s3,98) in let s5 = pb(s4,61) in let s6 = pb(s5,99) in w_nl(s6)) :
  (id == 22) ? (let s1 = pb(s,97) in let s2 = pb(s1,32) in let s3 = pb(s2,98) in let s4 = pb(s3,61) in let s5 = pb(s4,99) in w_nl(s5)) :
  (id == 23) ? (let s1 = pb(s,97) in let s2 = pb(s1,64) in let s3 = pb(s2,61) in let s4 = pb(s3,98) in w_nl(s4)) :
  (id == 24) ? (let s1 = pb(s,97) in let s2 = pb(s1,61) in w_nl(s2)) :
  (id == 25) ? (let s1 = w_a_eq_b(s) in let s2 = pb(s1,0) in w_nl(s2)) :
  (id == 26) ? (let s1 = w_a_eq_b(s) in let s2 = pb(s1,7) in w_nl(s2)) :
  (let s1 = w_a_eq_b(s) in let s2 = pb(s1,128) in w_nl(s2));

fn build_g3(s:ints, id:int) -> ints =
  (id == 28) ? (let s1 = pb(s,97) in let s2 = pb(s1,61) in let s3 = w_jndi_pfx(s2) in let s4 = pb(s3,108) in let s5 = pb(s4,125) in w_nl(s5)) :
  (id == 29) ? (let s1 = pb(s,97) in let s2 = pb(s1,61) in let s3 = pb(s2,36) in let s4 = pb(s3,123) in let s5 = pb(s4,74) in let s6 = pb(s5,78) in let s7 = pb(s6,68) in let s8 = pb(s7,73) in let s9 = pb(s8,58) in let s10 = pb(s9,114) in let s11 = pb(s10,125) in w_nl(s11)) :
  (id == 30) ? (let s1 = pb(s,97) in let s2 = pb(s1,61) in let s3 = pb(s2,36) in let s4 = pb(s3,123) in let s5 = pb(s4,106) in let s6 = pb(s5,78) in let s7 = pb(s6,100) in let s8 = pb(s7,73) in let s9 = pb(s8,58) in let s10 = pb(s9,100) in let s11 = pb(s10,125) in w_nl(s11)) :
  (id == 31) ? (let s1 = pb(s,97) in let s2 = pb(s1,61) in let s3 = pb(s2,120) in let s4 = w_jndi_pfx(s3) in let s5 = pb(s4,108) in let s6 = pb(s5,125) in let s7 = pb(s6,121) in w_nl(s7)) :
  (id == 32) ? (let s1 = pb(s,97) in let s2 = pb(s1,61) in let s3 = w_jndi_pfx(s2) in let s4 = pb(s3,115) in let s5 = pb(s4,125) in w_nl(s5)) :
  (id == 33) ? (let s1 = pb(s,97) in let s2 = pb(s1,61) in let s3 = w_jndi_pfx(s2) in let s4 = pb(s3,105) in let s5 = pb(s4,125) in w_nl(s5)) :
  (id == 34) ? (let s1 = pb(s,97) in let s2 = pb(s1,61) in let s3 = w_jndi_pfx(s2) in let s4 = pb(s3,99) in let s5 = pb(s4,125) in w_nl(s5)) :
  (id == 35) ? (let s1 = w_lvl_k(s) in let s2 = pb(s1,66) in let s3 = pb(s2,65) in let s4 = pb(s3,68) in w_nl(s4)) :
  (id == 36) ? (let s1 = w_lvl_k(s) in let s2 = w_WARN(s1) in let s3 = pb(s2,73) in let s4 = pb(s3,78) in let s5 = pb(s4,71) in w_nl(s5)) :
  (id == 37) ? (let s1 = w_lvl_k(s) in let s2 = pb(s1,67) in let s3 = pb(s2,82) in let s4 = pb(s3,73) in let s5 = pb(s4,84) in w_nl(s5)) :
  (id == 38) ? (let s1 = w_lvl_k(s) in let s2 = pb(s1,49) in w_nl(s2)) :
  (id == 39) ? (let s1 = w_lvl_k(s) in let s2 = pb(s1,116) in let s3 = pb(s2,114) in let s4 = pb(s3,117) in let s5 = pb(s4,101) in w_nl(s5)) :
  (id == 40) ? (let s1 = pb(s,61) in let s2 = pb(s1,98) in w_nl(s2)) :
  (id == 41) ? (let s1 = pb(s,58) in let s2 = pb(s1,98) in w_nl(s2)) :
  (id == 42) ? (let s1 = w_a_eq_b(s) in let s2 = pb(s1,127) in w_nl(s2)) :
  (let s1 = w_a_eq_b(s) in let s2 = pb(s1,11) in w_nl(s2));

fn build_vec(s:ints, id:int) -> ints =
  let s0 = wr(s, 7899, 0) in
  (id < 12) ? build_g1(s0, id) :
  (id < 28) ? build_g2(s0, id) :
  build_g3(s0, id);

fn run_test(s:ints, id:int, ctx:int) -> ints =
  let expected = (id < 12) ? 1 : 0 in
  let s1 = build_vec(s, id) in
  let raw_len = rd(s1, 7899) in
  let len = (id == 14) ? 4097 : raw_len in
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
  let s8 = wr(s7, 7943, 1278495312) in
  let s9 = iterate(run_test, 44, s8, 0) in
  let passed = rd(s9, 7937) in
  w_if(s9, (passed == 44) ? 1 : 0, 7936, 1);
