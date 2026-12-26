// dnsmasq.conf DNS/DHCP configuration validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, flat iterate, zero recursion, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Magic: 0x444E534D ("DNSM" = 1145983821), 46 self-test vectors.

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);

fn is_ws(c:int) -> int = ((c == 32) || (c == 9) || (c == 13)) ? 1 : 0;
fn is_nl(c:int) -> int = (c == 10) ? 1 : 0;
fn is_cmt(c:int) -> int = (c == 35) ? 1 : 0;
fn is_digit(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_alpha(c:int) -> int = (((c >= 65) && (c <= 90)) || ((c >= 97) && (c <= 122))) ? 1 : 0;
fn is_valid_byte(c:int) -> int =
  ((c == 9) || (c == 10) || (c == 13) || ((c >= 32) && (c <= 126))) ? 1 : 0;
fn is_name_char(c:int) -> int =
  ((is_alpha(c) == 1) || (is_digit(c) == 1) || (c == 95) || (c == 45)) ? 1 : 0;
fn is_iface_char(c:int) -> int = ((is_name_char(c) == 1) || (c == 46)) ? 1 : 0;
fn is_dom_char(c:int) -> int = ((is_alpha(c) == 1) || (is_digit(c) == 1) || (c == 45) || (c == 46)) ? 1 : 0;
fn is_unit(c:int) -> int = ((c == 115) || (c == 109) || (c == 104) || (c == 100)) ? 1 : 0;

fn kb(s:ints, k:int) -> int = rd(s, 7800 + k);
fn tb(s:ints, k:int) -> int = rd(s, 7840 + k);

fn is_k_no_resolv(s:ints, kl:int) -> int =
  ((kl == 9) && (kb(s,0)==110)&&(kb(s,1)==111)&&(kb(s,2)==45)&&(kb(s,3)==114)&&(kb(s,4)==101)&&(kb(s,5)==115)&&(kb(s,6)==111)&&(kb(s,7)==108)&&(kb(s,8)==118)) ? 1 : 0;
fn is_k_no_hosts(s:ints, kl:int) -> int =
  ((kl == 8) && (kb(s,0)==110)&&(kb(s,1)==111)&&(kb(s,2)==45)&&(kb(s,3)==104)&&(kb(s,4)==111)&&(kb(s,5)==115)&&(kb(s,6)==116)&&(kb(s,7)==115)) ? 1 : 0;
fn is_k_bogus_priv(s:ints, kl:int) -> int =
  ((kl == 10) && (kb(s,0)==98)&&(kb(s,1)==111)&&(kb(s,2)==103)&&(kb(s,3)==117)&&(kb(s,4)==115)&&(kb(s,5)==45)&&(kb(s,6)==112)&&(kb(s,7)==114)&&(kb(s,8)==105)&&(kb(s,9)==118)) ? 1 : 0;
fn is_k_domain_needed(s:ints, kl:int) -> int =
  ((kl == 13) && (kb(s,0)==100)&&(kb(s,1)==111)&&(kb(s,2)==109)&&(kb(s,3)==97)&&(kb(s,4)==105)&&(kb(s,5)==110)&&(kb(s,6)==45)&&(kb(s,7)==110)&&(kb(s,8)==101)&&(kb(s,9)==101)&&(kb(s,10)==100)&&(kb(s,11)==101)&&(kb(s,12)==100)) ? 1 : 0;
fn is_k_expand_hosts(s:ints, kl:int) -> int =
  ((kl == 12) && (kb(s,0)==101)&&(kb(s,1)==120)&&(kb(s,2)==112)&&(kb(s,3)==97)&&(kb(s,4)==110)&&(kb(s,5)==100)&&(kb(s,6)==45)&&(kb(s,7)==104)&&(kb(s,8)==111)&&(kb(s,9)==115)&&(kb(s,10)==116)&&(kb(s,11)==115)) ? 1 : 0;

fn is_k_port(s:ints, kl:int) -> int =
  ((kl == 4) && (kb(s,0)==112)&&(kb(s,1)==111)&&(kb(s,2)==114)&&(kb(s,3)==116)) ? 1 : 0;
fn is_k_listen(s:ints, kl:int) -> int =
  ((kl == 14) && (kb(s,0)==108)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==116)&&(kb(s,4)==101)&&(kb(s,5)==110)&&(kb(s,6)==45)&&(kb(s,7)==97)&&(kb(s,8)==100)&&(kb(s,9)==100)&&(kb(s,10)==114)&&(kb(s,11)==101)&&(kb(s,12)==115)&&(kb(s,13)==115)) ? 1 : 0;
fn is_k_iface(s:ints, kl:int) -> int =
  ((kl == 9) && (kb(s,0)==105)&&(kb(s,1)==110)&&(kb(s,2)==116)&&(kb(s,3)==101)&&(kb(s,4)==114)&&(kb(s,5)==102)&&(kb(s,6)==97)&&(kb(s,7)==99)&&(kb(s,8)==101)) ? 1 : 0;
fn is_k_domain(s:ints, kl:int) -> int =
  ((kl == 6) && (kb(s,0)==100)&&(kb(s,1)==111)&&(kb(s,2)==109)&&(kb(s,3)==97)&&(kb(s,4)==105)&&(kb(s,5)==110)) ? 1 : 0;
fn is_k_server(s:ints, kl:int) -> int =
  ((kl == 6) && (kb(s,0)==115)&&(kb(s,1)==101)&&(kb(s,2)==114)&&(kb(s,3)==118)&&(kb(s,4)==101)&&(kb(s,5)==114)) ? 1 : 0;
fn is_k_address(s:ints, kl:int) -> int =
  ((kl == 7) && (kb(s,0)==97)&&(kb(s,1)==100)&&(kb(s,2)==100)&&(kb(s,3)==114)&&(kb(s,4)==101)&&(kb(s,5)==115)&&(kb(s,6)==115)) ? 1 : 0;
fn is_k_dhcp_range(s:ints, kl:int) -> int =
  ((kl == 10) && (kb(s,0)==100)&&(kb(s,1)==104)&&(kb(s,2)==99)&&(kb(s,3)==112)&&(kb(s,4)==45)&&(kb(s,5)==114)&&(kb(s,6)==97)&&(kb(s,7)==110)&&(kb(s,8)==103)&&(kb(s,9)==101)) ? 1 : 0;

fn is_t_infinite(s:ints, tl:int) -> int =
  ((tl == 8) && (tb(s,0)==105)&&(tb(s,1)==110)&&(tb(s,2)==102)&&(tb(s,3)==105)&&(tb(s,4)==110)&&(tb(s,5)==105)&&(tb(s,6)==116)&&(tb(s,7)==101)) ? 1 : 0;

fn classify_key(s:ints) -> int =
  let kl = rd(s, 7904) in
  (is_k_no_resolv(s, kl) == 1) ? 1 :
  ((is_k_no_hosts(s, kl) == 1) ? 2 :
  ((is_k_bogus_priv(s, kl) == 1) ? 3 :
  ((is_k_domain_needed(s, kl) == 1) ? 4 :
  ((is_k_expand_hosts(s, kl) == 1) ? 5 :
  ((is_k_port(s, kl) == 1) ? 10 :
  ((is_k_listen(s, kl) == 1) ? 11 :
  ((is_k_iface(s, kl) == 1) ? 12 :
  ((is_k_domain(s, kl) == 1) ? 13 :
  ((is_k_server(s, kl) == 1) ? 14 :
  ((is_k_address(s, kl) == 1) ? 15 :
  ((is_k_dhcp_range(s, kl) == 1) ? 16 : 0)))))))))));

fn reset_line(s:ints) -> ints =
  let s0 = wr(s, 7901, 0) in
  let s1 = wr(s0, 7902, 0) in
  let s2 = wr(s1, 7904, 0) in
  let s3 = wr(s2, 7905, 0) in
  let s4 = wr(s3, 7906, 0) in
  let s5 = wr(s4, 7907, 1) in
  let s6 = wr(s5, 7908, 1) in
  let s7 = wr(s6, 7909, 1) in
  let s8 = wr(s7, 7910, 1) in
  let s9 = wr(s8, 7911, 0) in
  let s10 = wr(s9, 7912, 0) in
  let s11 = wr(s10, 7913, 0) in
  let s12 = wr(s11, 7914, 0) in
  let s13 = wr(s12, 7915, 0) in
  let s14 = wr(s13, 7916, 1) in
  let s15 = wr(s14, 7917, 0) in
  let s16 = wr(s15, 7918, 0) in
  let s17 = wr(s16, 7919, 0) in
  wr(s17, 7920, 0);

fn finalize_stmt(s:ints) -> ints =
  let o_e = rd(s, 7900) in
  let mode = rd(s, 7901) in
  let k = rd(s, 7902) in
  let vl = rd(s, 7905) in
  let vu = rd(s, 7906) in
  let ifok = rd(s, 7907) in
  let domok = rd(s, 7908) in
  let pdot = rd(s, 7909) in
  let ipok = rd(s, 7910) in
  let ipdots = rd(s, 7911) in
  let ipdigs = rd(s, 7912) in
  let sl = rd(s, 7914) in
  let cm = rd(s, 7915) in
  let fok = rd(s, 7916) in
  let tl = rd(s, 7917) in
  let ldigs = rd(s, 7918) in
  let lbad = rd(s, 7920) in
  let dc = rd(s, 7903) in
  let fc = rd(s, 7922) in
  let dhc = rd(s, 7923) in
  let lp = rd(s, 7921) in

  let ip_done = ((ipok == 1) && (ipdots == 3) && (ipdigs >= 1)) ? 1 : 0 in
  let lease_num_ok = ((lbad == 0) && (ldigs >= 1)) ? 1 : 0 in
  let lease_ok = ((lease_num_ok == 1) || (is_t_infinite(s, tl) == 1)) ? 1 : 0 in

  let bool_ok = ((mode == 1) && (k >= 1) && (k <= 5)) ? 1 : 0 in
  let port_ok = ((mode == 2) && (k == 10) && (vl >= 1) && (vl <= 5) && (vu >= 0) && (vu <= 65535)) ? 1 : 0 in
  let listen_ok = ((mode == 2) && (k == 11) && (ip_done == 1)) ? 1 : 0 in
  let iface_ok = ((mode == 2) && (k == 12) && (vl >= 1) && (vl <= 15) && (ifok == 1)) ? 1 : 0 in
  let dom_ok = ((mode == 2) && (k == 13) && (vl >= 1) && (vl <= 31) && (domok == 1) && (pdot == 0)) ? 1 : 0 in
  let srv_ok = ((mode == 2) && ((k == 14) || (k == 15)) && (sl == 2) && (domok == 1) && (ip_done == 1)) ? 1 : 0 in
  let dhcp_ok = ((mode == 2) && (k == 16) && ((cm == 2) || (cm == 3)) && (fok == 1) && (lease_ok == 1)) ? 1 : 0 in

  let ok = ((bool_ok + port_ok + listen_ok + iface_ok + dom_ok + srv_ok + dhcp_ok) > 0) ? 1 : 0 in
  let s0 = wr(s, 7900, ((o_e == 0) && (ok == 0)) ? (20 + k) : o_e) in
  let s1 = wr(s0, 7903, (ok == 1) ? (dc + 1) : dc) in
  let s2 = wr(s1, 7921, (port_ok == 1) ? vu : lp) in
  let s3 = wr(s2, 7922, (bool_ok == 1) ? (fc + 1) : fc) in
  let s4 = wr(s3, 7923, (dhcp_ok == 1) ? (dhc + 1) : dhc) in
  wr(s4, 7901, 4);

fn append_key_byte(s:ints, c:int) -> ints =
  let kl = rd(s, 7904) in
  let o_e = rd(s, 7900) in
  let s0 = wr(s, 7800 + ((kl < 24) ? kl : 24), c) in
  let s1 = wr(s0, 7904, kl + 1) in
  let s2 = wr(s1, 7900, ((o_e == 0) && (kl >= 24)) ? 3 : o_e) in
  wr(s2, 7901, 1);

fn append_val_byte(s:ints, c:int) -> ints =
  let o_e = rd(s, 7900) in
  let k = rd(s, 7902) in
  let vl = rd(s, 7905) in
  let vu = rd(s, 7906) in
  let o_if = rd(s, 7907) in
  let o_dom = rd(s, 7908) in
  let o_pd = rd(s, 7909) in
  let o_ipok = rd(s, 7910) in
  let o_ipd = rd(s, 7911) in
  let o_ipdg = rd(s, 7912) in
  let o_ipoct = rd(s, 7913) in
  let o_sl = rd(s, 7914) in
  let o_cm = rd(s, 7915) in
  let o_fok = rd(s, 7916) in
  let o_tl = rd(s, 7917) in
  let o_ld = rd(s, 7918) in
  let o_lu = rd(s, 7919) in
  let o_lb = rd(s, 7920) in

  let is_d = is_digit(c) in
  let is_dot = (c == 46) ? 1 : 0 in
  let is_sl = (c == 47) ? 1 : 0 in
  let is_cm = (c == 44) ? 1 : 0 in

  let nvu = ((is_d == 1) && (vu >= 0) && (vl < 5)) ? (vu * 10 + (c - 48)) : -1 in
  let nif = ((o_if == 1) && (is_iface_char(c) == 1)) ? 1 : 0 in
  let in_srv_dom = (((k == 14) || (k == 15)) && (o_sl == 1) && (is_sl == 0)) ? 1 : 0 in
  let check_dom = ((k == 13) || (in_srv_dom == 1)) ? 1 : 0 in
  let ndom = (check_dom == 1) ? (((o_dom == 1) && (is_dom_char(c) == 1) && ((is_dot == 0) || (o_pd == 0))) ? 1 : 0) : o_dom in
  let npd = (check_dom == 1) ? is_dot : o_pd in

  let no_sl = (((k == 14) || (k == 15)) && (is_sl == 1)) ? 1 : 0 in
  let no_cm = ((k == 16) && (is_cm == 1)) ? 1 : 0 in
  let ip_reset = ((no_sl == 1) || (no_cm == 1)) ? 1 : 0 in
  let prev_ip_done = ((o_ipok == 1) && (o_ipd == 3) && (o_ipdg >= 1)) ? 1 : 0 in

  let noct = o_ipoct * 10 + (c - 48) in
  let dig_ok = ((is_d == 1) && (noct <= 255)) ? 1 : 0 in
  let dot_ok = ((is_dot == 1) && (o_ipdg >= 1) && (o_ipd < 3)) ? 1 : 0 in
  let step_ipok = ((o_ipok == 1) && ((dig_ok + dot_ok) == 1)) ? 1 : 0 in

  let is_srv = ((k == 14) || (k == 15)) ? 1 : 0 in
  let sl_ok = ((no_sl == 1) && (((o_sl == 0) && (vl == 0)) || ((o_sl == 1) && (o_pd == 0)))) ? 1 : 0 in
  let nsl = (no_sl == 1) ? (o_sl + 1) : o_sl in
  let in_ip = ((k == 11) || (k == 16) || ((is_srv == 1) && (o_sl == 2))) ? 1 : 0 in
  let srv_lead_bad = ((is_srv == 1) && (vl == 0) && (is_sl == 0)) ? 1 : 0 in

  let nip_ok = (ip_reset == 1) ? 1 : ((in_ip == 1) ? step_ipok : o_ipok) in
  let nip_d = (ip_reset == 1) ? 0 : ((in_ip == 1) ? ((dot_ok == 1) ? (o_ipd + 1) : o_ipd) : o_ipd) in
  let nip_dg = (ip_reset == 1) ? 0 : ((in_ip == 1) ? ((dig_ok == 1) ? (o_ipdg + 1) : 0) : o_ipdg) in
  let nip_oct = (ip_reset == 1) ? 0 : ((in_ip == 1) ? ((dig_ok == 1) ? noct : 0) : o_ipoct) in

  let nfok = (no_cm == 1) ? (((o_fok == 1) && (prev_ip_done == 1)) ? 1 : 0) : o_fok in
  let ncm = (no_cm == 1) ? (o_cm + 1) : o_cm in
  let ntl = (no_cm == 1) ? 0 : (o_tl + 1) in
  let nld = (no_cm == 1) ? 0 : (((o_lu == 0) && (is_d == 1)) ? (o_ld + 1) : o_ld) in
  let nlu = (no_cm == 1) ? 0 : (((o_lu == 0) && (o_ld >= 1) && (is_unit(c) == 1)) ? 1 : o_lu) in
  let nlb = (no_cm == 1) ? 0 : ((o_lb == 1) ? 1 : ((((o_lu == 0) && (is_d == 1)) || ((o_lu == 0) && (o_ld >= 1) && (is_unit(c) == 1))) ? 0 : 1)) in

  let s0 = wr(s, 7840 + ((o_tl < 12) ? o_tl : 12), c) in
  let s1 = wr(s0, 7905, vl + 1) in
  let s2 = wr(s1, 7906, nvu) in
  let s3 = wr(s2, 7907, nif) in
  let s4 = wr(s3, 7908, (no_sl == 1) ? ((sl_ok == 1) ? o_dom : 0) : ndom) in
  let s5 = wr(s4, 7909, (no_sl == 1) ? 0 : npd) in
  let s6 = wr(s5, 7910, (srv_lead_bad == 1) ? 0 : nip_ok) in
  let s7 = wr(s6, 7911, nip_d) in
  let s8 = wr(s7, 7912, nip_dg) in
  let s9 = wr(s8, 7913, nip_oct) in
  let s10 = wr(s9, 7914, nsl) in
  let s11 = wr(s10, 7915, ncm) in
  let s12 = wr(s11, 7916, nfok) in
  let s13 = wr(s12, 7917, ntl) in
  let s14 = wr(s13, 7918, nld) in
  let s15 = wr(s14, 7919, nlu) in
  let s16 = wr(s15, 7920, nlb) in
  wr(s16, 7900, ((o_e == 0) && (vl >= 80)) ? 4 : o_e);

fn on_eq(s:ints) -> ints =
  let o_e = rd(s, 7900) in
  let k = classify_key(s) in
  let bad = (k < 10) ? 1 : 0 in
  let s0 = wr(s, 7902, k) in
  let s1 = wr(s0, 7900, ((o_e == 0) && (bad == 1)) ? 10 : o_e) in
  wr(s1, 7901, 2);

fn on_ws_after_key(s:ints) -> ints =
  let k = classify_key(s) in
  let s0 = wr(s, 7902, k) in
  finalize_stmt(s0);

fn scan_step(s:ints, i:int, ln:int) -> ints =
  let c = rd(s, i) in
  let o_e = rd(s, 7900) in
  let s0 = wr(s, 7900, ((is_valid_byte(c) == 0) && (o_e == 0)) ? 1 : o_e) in
  let mode = rd(s0, 7901) in
  let cur_e = rd(s0, 7900) in
  let nl = is_nl(c) in
  let ws = is_ws(c) in
  let cm = is_cmt(c) in
  let eq = (c == 61) ? 1 : 0 in
  let is_last = (i == (ln - 1)) ? 1 : 0 in
  let s1 =
    (mode == 3) ? s0 :
    ((nl == 1) ? ((mode == 1) ? on_ws_after_key(s0) : ((mode == 2) ? finalize_stmt(s0) : s0)) :
    ((cm == 1) ? ((mode == 1) ? on_ws_after_key(s0) : ((mode == 2) ? finalize_stmt(s0) : s0)) :
    ((ws == 1) ? ((mode == 1) ? on_ws_after_key(s0) : ((mode == 2) ? finalize_stmt(s0) : s0)) :
    ((mode == 0) ? ((eq == 1) ? wr(s0, 7900, 11) : append_key_byte(s0, c)) :
    ((mode == 1) ? ((eq == 1) ? on_eq(s0) : append_key_byte(s0, c)) :
    ((mode == 2) ? append_val_byte(s0, c) :
      wr(s0, 7900, (cur_e == 0) ? 12 : cur_e))))))) in
  let s2 = (cm == 1) ? wr(s1, 7901, 3) : s1 in
  let s3 = (nl == 1) ? reset_line(s2) : s2 in
  let m3 = rd(s3, 7901) in
  (is_last == 1) ? ((m3 == 1) ? on_ws_after_key(s3) : ((m3 == 2) ? finalize_stmt(s3) : s3)) : s3;

fn reset_state(s:ints) -> ints =
  let s0 = wr(s, 7900, 0) in
  let s1 = wr(s0, 7903, 0) in
  let s2 = wr(s1, 7921, 0) in
  let s3 = wr(s2, 7922, 0) in
  let s4 = wr(s3, 7923, 0) in
  reset_line(s4);

fn validate_buf(s:ints, ln:int) -> ints =
  let s0 = reset_state(s) in
  let s1 = (ln <= 0) ? wr(s0, 7900, 2) : ((ln > 1024) ? wr(s0, 7900, 5) : iterate(scan_step, ln, s0, ln)) in
  let e = rd(s1, 7900) in
  let dc = rd(s1, 7903) in
  wr(s1, 7900, (e != 0) ? e : ((dc < 1) ? 61 : 0));

fn run_case(s:ints, tid:int, ln:int, exp_ok:int) -> ints =
  let s1 = validate_buf(s, ln) in
  let ok = (rd(s1, 7900) == 0) ? 1 : 0 in
  let pass = (ok == exp_ok) ? 1 : 0 in
  wr(s1, 8000 + tid, pass);

fn wb(s:ints, pos:int, b:int) -> ints = wr(s, pos, b);

fn w_port53(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(s, p, 112), p+1, 111), p+2, 114), p+3, 116), p+4, 61), p+5, 53), p+6, 51), p+7, 10);

fn w_listen(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(s, p, 108), p+1, 105), p+2, 115), p+3, 116), p+4, 101), p+5, 110), p+6, 45) in
  let b = wb(wb(wb(wb(wb(wb(wb(a, p+7, 97), p+8, 100), p+9, 100), p+10, 114), p+11, 101), p+12, 115), p+13, 115) in
  let c = wb(wb(wb(wb(wb(wb(b, p+14, 61), p+15, 49), p+16, 50), p+17, 55), p+18, 46), p+19, 48) in
  wb(wb(wb(wb(wb(c, p+20, 46), p+21, 48), p+22, 46), p+23, 49), p+24, 10);

fn w_iface(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(s, p, 105), p+1, 110), p+2, 116), p+3, 101), p+4, 114), p+5, 102), p+6, 97) in
  wb(wb(wb(wb(wb(wb(wb(wb(a, p+7, 99), p+8, 101), p+9, 61), p+10, 101), p+11, 116), p+12, 104), p+13, 48), p+14, 10);

fn w_domain(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(s, p, 100), p+1, 111), p+2, 109), p+3, 97), p+4, 105), p+5, 110), p+6, 61) in
  let b = wb(wb(wb(wb(wb(a, p+7, 108), p+8, 97), p+9, 110), p+10, 46), p+11, 108) in
  wb(wb(wb(wb(wb(b, p+12, 111), p+13, 99), p+14, 97), p+15, 108), p+16, 10);

fn w_server(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(s, p, 115), p+1, 101), p+2, 114), p+3, 118), p+4, 101), p+5, 114), p+6, 61) in
  let b = wb(wb(wb(wb(wb(a, p+7, 47), p+8, 108), p+9, 97), p+10, 110), p+11, 47) in
  wb(wb(wb(wb(wb(wb(wb(wb(b, p+12, 49), p+13, 46), p+14, 49), p+15, 46), p+16, 49), p+17, 46), p+18, 49), p+19, 10);

fn w_address(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(s, p, 97), p+1, 100), p+2, 100), p+3, 114), p+4, 101), p+5, 115), p+6, 115), p+7, 61) in
  let b = wb(wb(wb(wb(wb(a, p+8, 47), p+9, 97), p+10, 46), p+11, 98), p+12, 47) in
  wb(wb(wb(wb(wb(wb(wb(wb(wb(b, p+13, 49), p+14, 48), p+15, 46), p+16, 48), p+17, 46), p+18, 48), p+19, 46), p+20, 49), p+21, 10);

fn w_dhcp3(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s, p, 100), p+1, 104), p+2, 99), p+3, 112), p+4, 45), p+5, 114), p+6, 97), p+7, 110), p+8, 103), p+9, 101), p+10, 61) in
  let b = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(a, p+11, 49), p+12, 48), p+13, 46), p+14, 48), p+15, 46), p+16, 48), p+17, 46), p+18, 49), p+19, 48), p+20, 44) in
  let c = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(b, p+21, 49), p+22, 48), p+23, 46), p+24, 48), p+25, 46), p+26, 48), p+27, 46), p+28, 57), p+29, 48), p+30, 44) in
  wb(wb(wb(wb(c, p+31, 49), p+32, 50), p+33, 104), p+34, 10);

fn w_dhcp4(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s, p, 100), p+1, 104), p+2, 99), p+3, 112), p+4, 45), p+5, 114), p+6, 97), p+7, 110), p+8, 103), p+9, 101), p+10, 61) in
  let b = wb(wb(wb(wb(wb(wb(wb(wb(wb(a, p+11, 49), p+12, 48), p+13, 46), p+14, 48), p+15, 46), p+16, 48), p+17, 46), p+18, 49), p+19, 44) in
  let c = wb(wb(wb(wb(wb(wb(wb(wb(wb(b, p+20, 49), p+21, 48), p+22, 46), p+23, 48), p+24, 46), p+25, 48), p+26, 46), p+27, 57), p+28, 44) in
  let d = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(c, p+29, 50), p+30, 53), p+31, 53), p+32, 46), p+33, 50), p+34, 53), p+35, 53), p+36, 46), p+37, 50), p+38, 53), p+39, 53), p+40, 46), p+41, 48), p+42, 44) in
  wb(wb(wb(wb(wb(wb(wb(wb(wb(d, p+43, 105), p+44, 110), p+45, 102), p+46, 105), p+47, 110), p+48, 105), p+49, 116), p+50, 101), p+51, 10);

fn w_no_resolv(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s, p, 110), p+1, 111), p+2, 45), p+3, 114), p+4, 101), p+5, 115), p+6, 111), p+7, 108), p+8, 118), p+9, 10);
fn w_no_hosts(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(s, p, 110), p+1, 111), p+2, 45), p+3, 104), p+4, 111), p+5, 115), p+6, 116), p+7, 115), p+8, 10);
fn w_bogus_priv(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s, p, 98), p+1, 111), p+2, 103), p+3, 117), p+4, 115), p+5, 45), p+6, 112), p+7, 114), p+8, 105), p+9, 118), p+10, 10);
fn w_dom_needed(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(s, p, 100), p+1, 111), p+2, 109), p+3, 97), p+4, 105), p+5, 110), p+6, 45) in
  wb(wb(wb(wb(wb(wb(wb(a, p+7, 110), p+8, 101), p+9, 101), p+10, 100), p+11, 101), p+12, 100), p+13, 10);
fn w_exp_hosts(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(wb(wb(s, p, 101), p+1, 120), p+2, 112), p+3, 97), p+4, 110), p+5, 100), p+6, 45) in
  wb(wb(wb(wb(wb(wb(a, p+7, 104), p+8, 111), p+9, 115), p+10, 116), p+11, 115), p+12, 10);
fn w_cmt(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s, p, 35), p+1, 32), p+2, 100), p+3, 110), p+4, 115), p+5, 109), p+6, 97), p+7, 115), p+8, 113), p+9, 10);
fn w_bad_port(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s, p, 112), p+1, 111), p+2, 114), p+3, 116), p+4, 61), p+5, 54), p+6, 53), p+7, 53), p+8, 51), p+9, 54), p+10, 10);
fn w_port_max(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(s, p, 112), p+1, 111), p+2, 114), p+3, 116), p+4, 61), p+5, 54), p+6, 53), p+7, 53), p+8, 51), p+9, 53), p+10, 10);

fn w_combo(s:ints, p:int) -> ints =
  let a = w_port53(s, p) in
  let b = w_no_resolv(a, p+8) in
  let c = w_bogus_priv(b, p+18) in
  w_dhcp3(c, p+29);

fn sum46(s:ints) -> int =
  rd(s, 8000)+rd(s, 8001)+rd(s, 8002)+rd(s, 8003)+rd(s, 8004)+rd(s, 8005)+rd(s, 8006)+rd(s, 8007)+
  rd(s, 8008)+rd(s, 8009)+rd(s, 8010)+rd(s, 8011)+rd(s, 8012)+rd(s, 8013)+rd(s, 8014)+rd(s, 8015)+
  rd(s, 8016)+rd(s, 8017)+rd(s, 8018)+rd(s, 8019)+rd(s, 8020)+rd(s, 8021)+rd(s, 8022)+rd(s, 8023)+
  rd(s, 8024)+rd(s, 8025)+rd(s, 8026)+rd(s, 8027)+rd(s, 8028)+rd(s, 8029)+rd(s, 8030)+rd(s, 8031)+
  rd(s, 8032)+rd(s, 8033)+rd(s, 8034)+rd(s, 8035)+rd(s, 8036)+rd(s, 8037)+rd(s, 8038)+rd(s, 8039)+
  rd(s, 8040)+rd(s, 8041)+rd(s, 8042)+rd(s, 8043)+rd(s, 8044)+rd(s, 8045);

fn run_tests(s:ints) -> ints =
  let t0 = run_case(w_combo(s, 0), 0, 64, 1) in
  let s_dc = rd(t0, 7903) in
  let s_lp = rd(t0, 7921) in
  let s_fc = rd(t0, 7922) in
  let s_dhc = rd(t0, 7923) in

  let t1 = run_case(w_port53(t0, 0), 1, 8, 1) in
  let t2 = run_case(wb(w_port53(t1, 0), 6, 48), 2, 7, 1) in
  let t3 = run_case(wb(wb(w_port53(t2, 0), 5, 48), 6, 10), 3, 7, 1) in
  let t4 = run_case(w_port_max(t3, 0), 4, 11, 1) in
  let t5 = run_case(w_listen(t4, 0), 5, 25, 1) in
  let t6 = run_case(w_iface(t5, 0), 6, 15, 1) in
  let t7 = run_case(wb(w_iface(t6, 0), 13, 46), 7, 15, 1) in
  let t8 = run_case(w_domain(t7, 0), 8, 17, 1) in
  let t9 = run_case(w_server(t8, 0), 9, 20, 1) in
  let t10 = run_case(w_address(t9, 0), 10, 22, 1) in
  let t11 = run_case(w_dhcp3(t10, 0), 11, 35, 1) in
  let t12 = run_case(w_dhcp4(t11, 0), 12, 52, 1) in
  let t13 = run_case(w_no_resolv(t12, 0), 13, 10, 1) in
  let t14 = run_case(w_no_hosts(t13, 0), 14, 9, 1) in
  let t15 = run_case(w_bogus_priv(t14, 0), 15, 11, 1) in
  let t16 = run_case(w_dom_needed(t15, 0), 16, 14, 1) in
  let t17 = run_case(w_exp_hosts(t16, 0), 17, 13, 1) in
  let t18 = run_case(w_port53(w_cmt(t17, 0), 10), 18, 18, 1) in
  let t19 = run_case(wb(wb(w_port53(t18, 0), 7, 13), 8, 10), 19, 9, 1) in

  let t20 = run_case(t19, 20, 0, 0) in
  let t21 = run_case(t20, 21, 1025, 0) in
  let t22 = run_case(w_cmt(t21, 0), 22, 10, 0) in
  let t23 = run_case(wb(w_port53(t22, 0), 5, 0), 23, 8, 0) in
  let t24 = run_case(wb(w_port53(t23, 0), 5, 200), 24, 8, 0) in
  let t25 = run_case(w_bad_port(t24, 0), 25, 11, 0) in
  let t26 = run_case(wb(w_port53(t25, 0), 5, 65), 26, 8, 0) in
  let t27 = run_case(wb(w_port53(t26, 0), 5, 45), 27, 8, 0) in
  let t28 = run_case(w_port53(t27, 0), 28, 5, 0) in
  let t29 = run_case(w_port53(t28, 0), 29, 4, 0) in
  let t30 = run_case(wb(w_listen(t29, 0), 15, 57), 30, 25, 0) in
  let t31 = run_case(w_listen(t30, 0), 31, 22, 0) in
  let t32 = run_case(wb(w_iface(t31, 0), 10, 36), 32, 15, 0) in
  let t33 = run_case(wb(w_domain(t32, 0), 7, 46), 33, 17, 0) in
  let t34 = run_case(wb(w_domain(t33, 0), 15, 46), 34, 17, 0) in
  let t35 = run_case(wb(w_server(t34, 0), 7, 97), 35, 20, 0) in
  let t36 = run_case(wb(w_server(t35, 0), 11, 97), 36, 20, 0) in
  let t37 = run_case(wb(w_server(t36, 0), 12, 97), 37, 20, 0) in
  let t38 = run_case(wb(w_address(t37, 0), 8, 97), 38, 22, 0) in
  let t39 = run_case(wb(w_dhcp3(t38, 0), 20, 59), 39, 35, 0) in
  let t40 = run_case(wb(w_dhcp3(t39, 0), 33, 120), 40, 35, 0) in
  let t41 = run_case(wb(w_dhcp3(t40, 0), 11, 97), 41, 35, 0) in
  let t42 = run_case(wb(wb(w_no_resolv(t41, 0), 9, 61), 10, 49), 42, 11, 0) in
  let t43 = run_case(wb(w_no_hosts(t42, 0), 0, 120), 43, 9, 0) in
  let t44 = run_case(wb(wb(w_port53(t43, 0), 7, 32), 8, 120), 44, 9, 0) in
  let t45 = run_case(wb(w_dhcp4(t44, 0), 50, 120), 45, 52, 0) in

  let total = 46 in
  let passed = sum46(t45) in
  let failed = total - passed in
  let r0 = wr(t45, 7936, 1145983821) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, s_dc) in
  let r5 = wr(r4, 7941, s_lp) in
  let r6 = wr(r5, 7942, s_fc) in
  wr(r6, 7943, s_dhc);

fn main(s:ints) -> ints = run_tests(s);
