// Squid /etc/squid/squid.conf directive validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, flat iterate, zero recursion, no bit-31 shifts.
// All state writes are eager-safe (no conditional wr() in nested ternaries).
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Magic: 0x53515544 ("SQUD" = 1397839172), 47 self-test vectors.

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);

fn is_ws(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;
fn is_digit(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_alpha(c:int) -> int = (((c >= 65) && (c <= 90)) || ((c >= 97) && (c <= 122))) ? 1 : 0;
fn is_host_char(c:int) -> int = ((is_alpha(c) == 1) || (is_digit(c) == 1) || (c == 45) || (c == 46) || (c == 95)) ? 1 : 0;
fn is_valid_byte(c:int) -> int =
  ((c == 9) || (c == 10) || (c == 13) || ((c >= 32) && (c <= 126))) ? 1 : 0;

fn kb(s:ints, k:int) -> int = rd(s, 7700 + k);
fn ab(s:ints, k:int) -> int = rd(s, 7740 + k);

fn is_d_1(s:ints, kl:int) -> int =
  ((kl == 9)&&(kb(s,0)==104)&&(kb(s,1)==116)&&(kb(s,2)==116)&&(kb(s,3)==112)&&(kb(s,4)==95)&&(kb(s,5)==112)&&(kb(s,6)==111)&&(kb(s,7)==114)&&(kb(s,8)==116)) ? 1 : 0;
fn is_d_2(s:ints, kl:int) -> int =
  ((kl == 3)&&(kb(s,0)==97)&&(kb(s,1)==99)&&(kb(s,2)==108)) ? 1 : 0;
fn is_d_3(s:ints, kl:int) -> int =
  ((kl == 11)&&(kb(s,0)==104)&&(kb(s,1)==116)&&(kb(s,2)==116)&&(kb(s,3)==112)&&(kb(s,4)==95)&&(kb(s,5)==97)&&(kb(s,6)==99)&&(kb(s,7)==99)&&(kb(s,8)==101)&&(kb(s,9)==115)&&(kb(s,10)==115)) ? 1 : 0;
fn is_d_4(s:ints, kl:int) -> int =
  ((kl == 9)&&(kb(s,0)==99)&&(kb(s,1)==97)&&(kb(s,2)==99)&&(kb(s,3)==104)&&(kb(s,4)==101)&&(kb(s,5)==95)&&(kb(s,6)==100)&&(kb(s,7)==105)&&(kb(s,8)==114)) ? 1 : 0;
fn is_d_5(s:ints, kl:int) -> int =
  ((kl == 9)&&(kb(s,0)==99)&&(kb(s,1)==97)&&(kb(s,2)==99)&&(kb(s,3)==104)&&(kb(s,4)==101)&&(kb(s,5)==95)&&(kb(s,6)==109)&&(kb(s,7)==101)&&(kb(s,8)==109)) ? 1 : 0;
fn is_d_6(s:ints, kl:int) -> int =
  ((kl == 19)&&(kb(s,0)==109)&&(kb(s,1)==97)&&(kb(s,2)==120)&&(kb(s,3)==105)&&(kb(s,4)==109)&&(kb(s,5)==117)&&(kb(s,6)==109)&&(kb(s,7)==95)&&(kb(s,8)==111)&&(kb(s,9)==98)&&(kb(s,10)==106)&&(kb(s,11)==101)&&(kb(s,12)==99)&&(kb(s,13)==116)&&(kb(s,14)==95)&&(kb(s,15)==115)&&(kb(s,16)==105)&&(kb(s,17)==122)&&(kb(s,18)==101)) ? 1 : 0;
fn is_d_7(s:ints, kl:int) -> int =
  ((kl == 12)&&(kb(s,0)==99)&&(kb(s,1)==111)&&(kb(s,2)==114)&&(kb(s,3)==101)&&(kb(s,4)==100)&&(kb(s,5)==117)&&(kb(s,6)==109)&&(kb(s,7)==112)&&(kb(s,8)==95)&&(kb(s,9)==100)&&(kb(s,10)==105)&&(kb(s,11)==114)) ? 1 : 0;
fn is_d_8(s:ints, kl:int) -> int =
  ((kl == 10)&&(kb(s,0)==97)&&(kb(s,1)==99)&&(kb(s,2)==99)&&(kb(s,3)==101)&&(kb(s,4)==115)&&(kb(s,5)==115)&&(kb(s,6)==95)&&(kb(s,7)==108)&&(kb(s,8)==111)&&(kb(s,9)==103)) ? 1 : 0;
fn is_d_9(s:ints, kl:int) -> int =
  ((kl == 9)&&(kb(s,0)==99)&&(kb(s,1)==97)&&(kb(s,2)==99)&&(kb(s,3)==104)&&(kb(s,4)==101)&&(kb(s,5)==95)&&(kb(s,6)==108)&&(kb(s,7)==111)&&(kb(s,8)==103)) ? 1 : 0;
fn is_d_10(s:ints, kl:int) -> int =
  ((kl == 12)&&(kb(s,0)==112)&&(kb(s,1)==105)&&(kb(s,2)==100)&&(kb(s,3)==95)&&(kb(s,4)==102)&&(kb(s,5)==105)&&(kb(s,6)==108)&&(kb(s,7)==101)&&(kb(s,8)==110)&&(kb(s,9)==97)&&(kb(s,10)==109)&&(kb(s,11)==101)) ? 1 : 0;
fn is_d_11(s:ints, kl:int) -> int =
  ((kl == 16)&&(kb(s,0)==118)&&(kb(s,1)==105)&&(kb(s,2)==115)&&(kb(s,3)==105)&&(kb(s,4)==98)&&(kb(s,5)==108)&&(kb(s,6)==101)&&(kb(s,7)==95)&&(kb(s,8)==104)&&(kb(s,9)==111)&&(kb(s,10)==115)&&(kb(s,11)==116)&&(kb(s,12)==110)&&(kb(s,13)==97)&&(kb(s,14)==109)&&(kb(s,15)==101)) ? 1 : 0;
fn is_d_12(s:ints, kl:int) -> int =
  ((kl == 15)&&(kb(s,0)==100)&&(kb(s,1)==110)&&(kb(s,2)==115)&&(kb(s,3)==95)&&(kb(s,4)==110)&&(kb(s,5)==97)&&(kb(s,6)==109)&&(kb(s,7)==101)&&(kb(s,8)==115)&&(kb(s,9)==101)&&(kb(s,10)==114)&&(kb(s,11)==118)&&(kb(s,12)==101)&&(kb(s,13)==114)&&(kb(s,14)==115)) ? 1 : 0;

fn classify_dir(s:ints) -> int =
  let kl = rd(s, 7904) in
  ((is_d_1(s, kl) == 1) ? 1 : ((is_d_2(s, kl) == 1) ? 2 : ((is_d_3(s, kl) == 1) ? 3 : ((is_d_4(s, kl) == 1) ? 4 : ((is_d_5(s, kl) == 1) ? 5 : ((is_d_6(s, kl) == 1) ? 6 : ((is_d_7(s, kl) == 1) ? 7 : ((is_d_8(s, kl) == 1) ? 8 : ((is_d_9(s, kl) == 1) ? 9 : ((is_d_10(s, kl) == 1) ? 10 : ((is_d_11(s, kl) == 1) ? 11 : ((is_d_12(s, kl) == 1) ? 12 : 0))))))))))));

fn dig_ok(s:ints, dl:int, k:int) -> int =
  (k >= dl) ? 1 : is_digit(ab(s, k));

fn parse_uint_val(s:ints, dl:int) -> int =
  let ok = ((dl >= 1) && (dl <= 7)
            && (dig_ok(s,dl,0)==1) && (dig_ok(s,dl,1)==1) && (dig_ok(s,dl,2)==1)
            && (dig_ok(s,dl,3)==1) && (dig_ok(s,dl,4)==1) && (dig_ok(s,dl,5)==1)
            && (dig_ok(s,dl,6)==1)) ? 1 : 0 in
  let v0 = (dl >= 1) ? (ab(s,0) - 48) : 0 in
  let v1 = (dl >= 2) ? (v0 * 10 + (ab(s,1) - 48)) : v0 in
  let v2 = (dl >= 3) ? (v1 * 10 + (ab(s,2) - 48)) : v1 in
  let v3 = (dl >= 4) ? (v2 * 10 + (ab(s,3) - 48)) : v2 in
  let v4 = (dl >= 5) ? (v3 * 10 + (ab(s,4) - 48)) : v3 in
  let v5 = (dl >= 6) ? (v4 * 10 + (ab(s,5) - 48)) : v4 in
  let v6 = (dl >= 7) ? (v5 * 10 + (ab(s,6) - 48)) : v5 in
  (ok == 1) ? v6 : (0 - 1);

fn is_valid_port(s:ints, al:int) -> int =
  let v = parse_uint_val(s, al) in
  ((v >= 1) && (v <= 65535)) ? 1 : 0;

// Size: <digits>[B|b|k|K|m|M|g|G|KB|MB|GB]?
fn is_sz_unit1(c:int) -> int =
  ((c == 66) || (c == 98) || (c == 107) || (c == 75) || (c == 109) || (c == 77) || (c == 103) || (c == 71)) ? 1 : 0;

fn is_valid_size(s:ints, al:int) -> int =
  let last = (al >= 1) ? ab(s, al - 1) : 0 in
  let prev = (al >= 2) ? ab(s, al - 2) : 0 in
  let u2 = ((al >= 3) && ((last == 66) || (last == 98)) && ((prev == 75) || (prev == 107) || (prev == 77) || (prev == 109) || (prev == 71) || (prev == 103))) ? 1 : 0 in
  let u1 = ((u2 == 0) && (al >= 2) && (is_sz_unit1(last) == 1)) ? 1 : 0 in
  let dl = (u2 == 1) ? (al - 2) : ((u1 == 1) ? (al - 1) : al) in
  let v = parse_uint_val(s, dl) in
  (v >= 1) ? 1 : 0;

fn is_abs_path(s:ints, al:int) -> int =
  ((al >= 2) && (ab(s, 0) == 47)) ? 1 : 0;

fn is_none(s:ints, al:int) -> int =
  ((al == 4)&&(ab(s,0)==110)&&(ab(s,1)==111)&&(ab(s,2)==110)&&(ab(s,3)==101)) ? 1 : 0;

fn is_abs_or_none(s:ints, al:int) -> int =
  ((is_none(s, al) == 1) || (is_abs_path(s, al) == 1)) ? 1 : 0;

fn is_access_action(s:ints, al:int) -> int =
  ((((al == 5)&&(ab(s,0)==97)&&(ab(s,1)==108)&&(ab(s,2)==108)&&(ab(s,3)==111)&&(ab(s,4)==119)) ? 1 : 0) == 1 || (((al == 4)&&(ab(s,0)==100)&&(ab(s,1)==101)&&(ab(s,2)==110)&&(ab(s,3)==121)) ? 1 : 0) == 1) ? 1 : 0;

fn is_cache_type(s:ints, al:int) -> int =
  ((((al == 3)&&(ab(s,0)==117)&&(ab(s,1)==102)&&(ab(s,2)==115)) ? 1 : 0) == 1 || (((al == 4)&&(ab(s,0)==97)&&(ab(s,1)==117)&&(ab(s,2)==102)&&(ab(s,3)==115)) ? 1 : 0) == 1 || (((al == 5)&&(ab(s,0)==100)&&(ab(s,1)==105)&&(ab(s,2)==115)&&(ab(s,3)==107)&&(ab(s,4)==100)) ? 1 : 0) == 1) ? 1 : 0;

fn hc_ok(s:ints, al:int, k:int) -> int =
  (k >= al) ? 1 : is_host_char(ab(s, k));

fn is_valid_host(s:ints, al:int) -> int =
  ((al >= 1) && (al <= 64)
   && (hc_ok(s,al,0)==1) && (hc_ok(s,al,1)==1) && (hc_ok(s,al,2)==1) && (hc_ok(s,al,3)==1)
   && (hc_ok(s,al,4)==1) && (hc_ok(s,al,5)==1) && (hc_ok(s,al,6)==1) && (hc_ok(s,al,7)==1)
   && (hc_ok(s,al,8)==1) && (hc_ok(s,al,9)==1) && (hc_ok(s,al,10)==1) && (hc_ok(s,al,11)==1)
   && (hc_ok(s,al,12)==1) && (hc_ok(s,al,13)==1) && (hc_ok(s,al,14)==1) && (hc_ok(s,al,15)==1)) ? 1 : 0;

// Packed pure-scalar IPv4 FSM (no nested iterate)
fn ipv4_adv(st:int, s:ints, k:int, al:int) -> int =
  let err = st / 10000000 in
  let rem1 = st - (err * 10000000) in
  let dots = rem1 / 1000000 in
  let rem2 = rem1 - (dots * 1000000) in
  let olen = rem2 / 10000 in
  let oval = rem2 - (olen * 10000) in
  let c = (k < al) ? ab(s, k) : 0 in
  let active = ((k < al) && (err == 0)) ? 1 : 0 in
  let is_dot = ((active == 1) && (c == 46)) ? 1 : 0 in
  let is_dig = ((active == 1) && (is_digit(c) == 1)) ? 1 : 0 in
  let bad_c = ((active == 1) && (is_dot == 0) && (is_dig == 0)) ? 1 : 0 in
  let bad_dot = ((is_dot == 1) && ((olen == 0) || (dots >= 3))) ? 1 : 0 in
  let new_oval = (is_dig == 1) ? (oval * 10 + (c - 48)) : ((is_dot == 1) ? 0 : oval) in
  let new_olen = (is_dig == 1) ? (olen + 1) : ((is_dot == 1) ? 0 : olen) in
  let new_dots = (is_dot == 1) ? (dots + 1) : dots in
  let bad_oct = ((is_dig == 1) && ((new_olen > 3) || (new_oval > 255))) ? 1 : 0 in
  let new_err = (err != 0) ? 1 : (((bad_c == 1) || (bad_dot == 1) || (bad_oct == 1)) ? 1 : 0) in
  (new_err == 1) ? 10000000 : ((new_dots * 1000000) + (new_olen * 10000) + new_oval);

fn is_valid_ipv4(s:ints, al:int) -> int =
  let bad_al = ((al < 7) || (al > 15)) ? 1 : 0 in
  let st0 = (bad_al == 1) ? 10000000 : 0 in
  let st1 = ipv4_adv(st0, s, 0, al) in
  let st2 = ipv4_adv(st1, s, 1, al) in
  let st3 = ipv4_adv(st2, s, 2, al) in
  let st4 = ipv4_adv(st3, s, 3, al) in
  let st5 = ipv4_adv(st4, s, 4, al) in
  let st6 = ipv4_adv(st5, s, 5, al) in
  let st7 = ipv4_adv(st6, s, 6, al) in
  let st8 = ipv4_adv(st7, s, 7, al) in
  let st9 = ipv4_adv(st8, s, 8, al) in
  let st10 = ipv4_adv(st9, s, 9, al) in
  let st11 = ipv4_adv(st10, s, 10, al) in
  let st12 = ipv4_adv(st11, s, 11, al) in
  let st13 = ipv4_adv(st12, s, 12, al) in
  let st14 = ipv4_adv(st13, s, 13, al) in
  let st15 = ipv4_adv(st14, s, 14, al) in
  let err = st15 / 10000000 in
  let rem1 = st15 - (err * 10000000) in
  let dots = rem1 / 1000000 in
  let rem2 = rem1 - (dots * 1000000) in
  let olen = rem2 / 10000 in
  ((err == 0) && (dots == 3) && (olen >= 1) && (olen <= 3)) ? 1 : 0;

fn check_dir(s:ints, did:int, al:int, tok2:int) -> int =
  (al <= 0) ? 0 :
  ((did == 1) ? is_valid_port(s, al) :
  ((did == 2) ? ((tok2 == 1) ? 1 : 0) :
  ((did == 3) ? (((is_access_action(s, al) == 1) && (tok2 == 1)) ? 1 : 0) :
  ((did == 4) ? (((is_cache_type(s, al) == 1) && (tok2 == 1)) ? 1 : 0) :
  ((did == 5) ? is_valid_size(s, al) :
  ((did == 6) ? is_valid_size(s, al) :
  ((did == 7) ? is_abs_path(s, al) :
  ((did == 8) ? is_abs_or_none(s, al) :
  ((did == 9) ? is_abs_or_none(s, al) :
  ((did == 10) ? is_abs_or_none(s, al) :
  ((did == 11) ? is_valid_host(s, al) :
  ((did == 12) ? is_valid_ipv4(s, al) : 0))))))))))));

fn finalize_line_do(s:ints, active:int) -> ints =
  let err0 = rd(s, 7900) in
  let ph0 = rd(s, 7901) in
  let kl0 = rd(s, 7904) in
  let al0 = rd(s, 7905) in
  let lc0 = rd(s, 7906) in
  let tok2 = rd(s, 7908) in

  let do_eval = ((active == 1) && (err0 == 0)) ? 1 : 0 in
  let is_empty = ((do_eval == 1) && ((ph0 == 0) || (ph0 == 5))) ? 1 : 0 in
  let is_dir = ((do_eval == 1) && ((ph0 == 3) || (ph0 == 4) || (ph0 == 6) || (ph0 == 7))) ? 1 : 0 in
  let is_bad_ph = ((do_eval == 1) && (is_empty == 0) && (is_dir == 0)) ? 1 : 0 in

  let did = (is_dir == 1) ? classify_dir(s) : 0 in
  let d_ok = ((is_dir == 1) && (did != 0) && (check_dir(s, did, al0, tok2) == 1)) ? 1 : 0 in

  let new_err =
    (err0 != 0) ? err0 :
    (((is_bad_ph == 1) || ((is_dir == 1) && (d_ok == 0))) ? 1 : 0) in
  let new_lc = (d_ok == 1) ? (lc0 + 1) : lc0 in

  let w0 = wr(s, 7900, new_err) in
  let w1 = wr(w0, 7901, (active == 1) ? 0 : ph0) in
  let w2 = wr(w1, 7904, (active == 1) ? 0 : kl0) in
  let w3 = wr(w2, 7905, (active == 1) ? 0 : al0) in
  let w4 = wr(w3, 7906, new_lc) in
  wr(w4, 7908, (active == 1) ? 0 : tok2);

// Phase: 0=ws/start, 1=keyword, 2=ws before arg1, 3=arg1, 4=rest of line (arg2+),
//        5=comment-only line, 6=comment after directive, 7=ws after arg1
fn scan_step(s:ints, i:int, ln:int) -> ints =
  let err0 = rd(s, 7900) in
  let ph0 = rd(s, 7901) in
  let pcr0 = rd(s, 7902) in
  let kl0 = rd(s, 7904) in
  let al0 = rd(s, 7905) in
  let tok2 = rd(s, 7908) in
  let c = rd(s, i) in

  let active = ((i < ln) && (err0 == 0)) ? 1 : 0 in
  let bad_byte = ((active == 1) && (is_valid_byte(c) == 0)) ? 1 : 0 in
  let stray_cr = ((active == 1) && (pcr0 == 1) && (c != 10)) ? 1 : 0 in
  let is_cr = ((active == 1) && (bad_byte == 0) && (stray_cr == 0) && (c == 13)) ? 1 : 0 in
  let is_lf = ((active == 1) && (bad_byte == 0) && (stray_cr == 0) && (c == 10)) ? 1 : 0 in
  let norm = ((active == 1) && (bad_byte == 0) && (stray_cr == 0) && (c != 13) && (c != 10)) ? 1 : 0 in

  let ws = is_ws(c) in
  let cmt = (c == 35) ? 1 : 0 in

  let p0_kw = ((norm == 1) && (ph0 == 0) && (ws == 0) && (cmt == 0)) ? 1 : 0 in
  let p1_kw = ((norm == 1) && (ph0 == 1) && (ws == 0) && (cmt == 0)) ? 1 : 0 in
  let p1_cmt = ((norm == 1) && (ph0 == 1) && (cmt == 1)) ? 1 : 0 in
  let p2_bad = ((norm == 1) && (ph0 == 2) && (cmt == 1)) ? 1 : 0 in
  let p2_arg = ((norm == 1) && (ph0 == 2) && (ws == 0) && (cmt == 0)) ? 1 : 0 in
  let p3_arg = ((norm == 1) && (ph0 == 3) && (ws == 0) && (cmt == 0)) ? 1 : 0 in
  let p7_tok2 = ((norm == 1) && (ph0 == 7) && (ws == 0) && (cmt == 0)) ? 1 : 0 in

  let k_ovf = (((p0_kw == 1) || (p1_kw == 1)) && (kl0 >= 32)) ? 1 : 0 in
  let a_ovf = (((p2_arg == 1) || (p3_arg == 1)) && (al0 >= 64)) ? 1 : 0 in

  let next_err =
    (active == 0) ? err0 :
    (((bad_byte == 1) || (stray_cr == 1) || (p1_cmt == 1) || (p2_bad == 1) || (k_ovf == 1) || (a_ovf == 1)) ? 1 : 0) in
  let next_pcr = (active == 0) ? pcr0 : ((is_cr == 1) ? 1 : 0) in

  let next_ph =
    (norm == 0) ? ph0 :
    (((ph0 == 5) || (ph0 == 6)) ? ph0 :
    ((ph0 == 0) ? ((ws == 1) ? 0 : ((cmt == 1) ? 5 : 1)) :
    ((ph0 == 1) ? ((ws == 1) ? 2 : 1) :
    ((ph0 == 2) ? ((ws == 1) ? 2 : 3) :
    ((ph0 == 3) ? ((cmt == 1) ? 6 : ((ws == 1) ? 7 : 3)) :
    ((ph0 == 7) ? ((cmt == 1) ? 6 : ((ws == 1) ? 7 : 4)) :
    ((ph0 == 4) ? ((cmt == 1) ? 6 : 4) : ph0))))))) in

  let do_kwr = (((p0_kw == 1) || (p1_kw == 1)) && (kl0 < 32)) ? 1 : 0 in
  let k_idx = (do_kwr == 1) ? (7700 + kl0) : 7739 in
  let k_val = (do_kwr == 1) ? c : 0 in
  let next_kl = (do_kwr == 1) ? (kl0 + 1) : kl0 in

  let do_awr = (((p2_arg == 1) || (p3_arg == 1)) && (al0 < 64)) ? 1 : 0 in
  let a_idx = (do_awr == 1) ? (7740 + al0) : 7807 in
  let a_val = (do_awr == 1) ? c : 0 in
  let next_al = (do_awr == 1) ? (al0 + 1) : al0 in

  let next_tok2 = (p7_tok2 == 1) ? 1 : tok2 in

  let w0 = wr(s, 7900, next_err) in
  let w1 = wr(w0, 7901, next_ph) in
  let w2 = wr(w1, 7902, next_pcr) in
  let w3 = wr(w2, k_idx, k_val) in
  let w4 = wr(w3, 7904, next_kl) in
  let w5 = wr(w4, a_idx, a_val) in
  let w6 = wr(w5, 7905, next_al) in
  let w7 = wr(w6, 7908, next_tok2) in
  finalize_line_do(w7, is_lf);

fn reset_state(s:ints, ln:int) -> ints =
  let bad_ln = ((ln <= 0) || (ln > 4096)) ? 1 : 0 in
  let s0 = wr(s, 7900, bad_ln) in
  let s1 = wr(s0, 7901, 0) in
  let s2 = wr(s1, 7902, 0) in
  let s3 = wr(s2, 7904, 0) in
  let s4 = wr(s3, 7905, 0) in
  let s5 = wr(s4, 7906, 0) in
  let s6 = wr(s5, 7907, ln) in
  wr(s6, 7908, 0);

fn validate(s:ints, ln:int) -> ints =
  let bad_ln = ((ln <= 0) || (ln > 4096)) ? 1 : 0 in
  let s0 = reset_state(s, ln) in
  let run_ln = (bad_ln == 0) ? ln : 0 in
  let s1 = iterate(scan_step, run_ln, s0, ln) in
  let err_after = rd(s1, 7900) in
  let pcr_after = rd(s1, 7902) in
  let s2 = wr(s1, 7900, ((err_after == 0) && (pcr_after == 1)) ? 1 : err_after) in
  let s3 = finalize_line_do(s2, (rd(s2, 7900) == 0) ? 1 : 0) in
  let err_f = rd(s3, 7900) in
  let lc_f = rd(s3, 7906) in
  let final_err = ((err_f == 0) && (lc_f <= 0)) ? 1 : err_f in
  wr(s3, 7900, final_err);

fn wb(s:ints, idx:int, val:int) -> ints = wr(s, idx, val);

fn run_case(s:ints, idx:int, ln:int, expect_ok:int) -> ints =
  let sv = validate(s, ln) in
  let ok = (rd(sv, 7900) == 0) ? 1 : 0 in
  let pass = (ok == expect_ok) ? 1 : 0 in
  wr(sv, 8000 + idx, pass);

fn sum47(s:ints) -> int =
  rd(s,8000)+rd(s,8001)+rd(s,8002)+rd(s,8003)+rd(s,8004)+rd(s,8005)+rd(s,8006)+rd(s,8007)+rd(s,8008)+rd(s,8009)+rd(s,8010)+rd(s,8011)+rd(s,8012)+rd(s,8013)+rd(s,8014)+rd(s,8015)+rd(s,8016)+rd(s,8017)+rd(s,8018)+rd(s,8019)+rd(s,8020)+rd(s,8021)+rd(s,8022)+rd(s,8023)+rd(s,8024)+rd(s,8025)+rd(s,8026)+rd(s,8027)+rd(s,8028)+rd(s,8029)+rd(s,8030)+rd(s,8031)+rd(s,8032)+rd(s,8033)+rd(s,8034)+rd(s,8035)+rd(s,8036)+rd(s,8037)+rd(s,8038)+rd(s,8039)+rd(s,8040)+rd(s,8041)+rd(s,8042)+rd(s,8043)+rd(s,8044)+rd(s,8045)+rd(s,8046);

fn run_tests(s:ints) -> ints =
  let c0_0 = wb(wb(wb(wb(wb(wb(wb(wb(s,0,104),1,116),2,116),3,112),4,95),5,112),6,111),7,114) in
  let c0_1 = wb(wb(wb(wb(wb(wb(wb(c0_0,8,116),9,32),10,51),11,49),12,50),13,56),14,10) in
  let t0 = run_case(c0_1, 0, 15, 1) in
  let sv_lc = rd(t0, 7906) in
  let c1_0 = wb(wb(wb(wb(wb(wb(wb(wb(t0,0,104),1,116),2,116),3,112),4,95),5,112),6,111),7,114) in
  let c1_1 = wb(wb(wb(wb(c1_0,8,116),9,32),10,49),11,10) in
  let t1 = run_case(c1_1, 1, 12, 1) in
  let c2_0 = wb(wb(wb(wb(wb(wb(wb(wb(t1,0,104),1,116),2,116),3,112),4,95),5,112),6,111),7,114) in
  let c2_1 = wb(wb(wb(wb(wb(wb(wb(wb(c2_0,8,116),9,32),10,54),11,53),12,53),13,51),14,53),15,10) in
  let t2 = run_case(c2_1, 2, 16, 1) in
  let c3_0 = wb(wb(wb(wb(wb(wb(wb(wb(t2,0,104),1,116),2,116),3,112),4,95),5,112),6,111),7,114) in
  let c3_1 = wb(wb(wb(wb(wb(wb(c3_0,8,116),9,32),10,51),11,49),12,50),13,56) in
  let t3 = run_case(c3_1, 3, 14, 1) in
  let c4_0 = wb(wb(wb(wb(wb(wb(wb(wb(t3,0,104),1,116),2,116),3,112),4,95),5,112),6,111),7,114) in
  let c4_1 = wb(wb(wb(wb(wb(wb(wb(wb(c4_0,8,116),9,32),10,51),11,49),12,50),13,56),14,13),15,10) in
  let t4 = run_case(c4_1, 4, 16, 1) in
  let c5_0 = wb(wb(wb(wb(wb(wb(wb(wb(t4,0,35),1,32),2,99),3,111),4,109),5,109),6,101),7,110) in
  let c5_1 = wb(wb(wb(wb(wb(wb(wb(wb(c5_0,8,116),9,10),10,104),11,116),12,116),13,112),14,95),15,112) in
  let c5_2 = wb(wb(wb(wb(wb(wb(wb(wb(c5_1,16,111),17,114),18,116),19,32),20,51),21,49),22,50),23,56) in
  let c5_3 = wb(c5_2,24,10) in
  let t5 = run_case(c5_3, 5, 25, 1) in
  let c6_0 = wb(wb(wb(wb(wb(wb(wb(wb(t5,0,32),1,32),2,9),3,104),4,116),5,116),6,112),7,95) in
  let c6_1 = wb(wb(wb(wb(wb(wb(wb(wb(c6_0,8,112),9,111),10,114),11,116),12,32),13,51),14,49),15,50) in
  let c6_2 = wb(wb(wb(wb(wb(wb(wb(wb(c6_1,16,56),17,32),18,35),19,32),20,112),21,111),22,114),23,116) in
  let c6_3 = wb(c6_2,24,10) in
  let t6 = run_case(c6_3, 6, 25, 1) in
  let c7_0 = wb(wb(wb(wb(wb(wb(wb(wb(t6,0,10),1,104),2,116),3,116),4,112),5,95),6,112),7,111) in
  let c7_1 = wb(wb(wb(wb(wb(wb(wb(wb(c7_0,8,114),9,116),10,32),11,56),12,48),13,56),14,48),15,10) in
  let c7_2 = wb(c7_1,16,10) in
  let t7 = run_case(c7_2, 7, 17, 1) in
  let c8_0 = wb(wb(wb(wb(wb(wb(wb(wb(t7,0,97),1,99),2,108),3,32),4,108),5,111),6,99),7,97) in
  let c8_1 = wb(wb(wb(wb(wb(wb(wb(wb(c8_0,8,108),9,110),10,101),11,116),12,32),13,115),14,114),15,99) in
  let c8_2 = wb(c8_1,16,10) in
  let t8 = run_case(c8_2, 8, 17, 1) in
  let c9_0 = wb(wb(wb(wb(wb(wb(wb(wb(t8,0,104),1,116),2,116),3,112),4,95),5,97),6,99),7,99) in
  let c9_1 = wb(wb(wb(wb(wb(wb(wb(wb(c9_0,8,101),9,115),10,115),11,32),12,97),13,108),14,108),15,111) in
  let c9_2 = wb(wb(wb(wb(wb(wb(c9_1,16,119),17,32),18,97),19,108),20,108),21,10) in
  let t9 = run_case(c9_2, 9, 22, 1) in
  let c10_0 = wb(wb(wb(wb(wb(wb(wb(wb(t9,0,104),1,116),2,116),3,112),4,95),5,97),6,99),7,99) in
  let c10_1 = wb(wb(wb(wb(wb(wb(wb(wb(c10_0,8,101),9,115),10,115),11,32),12,100),13,101),14,110),15,121) in
  let c10_2 = wb(wb(wb(wb(wb(c10_1,16,32),17,98),18,97),19,100),20,10) in
  let t10 = run_case(c10_2, 10, 21, 1) in
  let c11_0 = wb(wb(wb(wb(wb(wb(wb(wb(t10,0,99),1,97),2,99),3,104),4,101),5,95),6,100),7,105) in
  let c11_1 = wb(wb(wb(wb(wb(wb(wb(wb(c11_0,8,114),9,32),10,117),11,102),12,115),13,32),14,47),15,118) in
  let c11_2 = wb(c11_1,16,10) in
  let t11 = run_case(c11_2, 11, 17, 1) in
  let c12_0 = wb(wb(wb(wb(wb(wb(wb(wb(t11,0,99),1,97),2,99),3,104),4,101),5,95),6,100),7,105) in
  let c12_1 = wb(wb(wb(wb(wb(wb(wb(wb(c12_0,8,114),9,32),10,97),11,117),12,102),13,115),14,32),15,47) in
  let c12_2 = wb(wb(c12_1,16,118),17,10) in
  let t12 = run_case(c12_2, 12, 18, 1) in
  let c13_0 = wb(wb(wb(wb(wb(wb(wb(wb(t12,0,99),1,97),2,99),3,104),4,101),5,95),6,100),7,105) in
  let c13_1 = wb(wb(wb(wb(wb(wb(wb(wb(c13_0,8,114),9,32),10,100),11,105),12,115),13,107),14,100),15,32) in
  let c13_2 = wb(wb(wb(c13_1,16,47),17,118),18,10) in
  let t13 = run_case(c13_2, 13, 19, 1) in
  let c14_0 = wb(wb(wb(wb(wb(wb(wb(wb(t13,0,99),1,97),2,99),3,104),4,101),5,95),6,109),7,101) in
  let c14_1 = wb(wb(wb(wb(wb(wb(wb(wb(c14_0,8,109),9,32),10,50),11,53),12,54),13,77),14,66),15,10) in
  let t14 = run_case(c14_1, 14, 16, 1) in
  let c15_0 = wb(wb(wb(wb(wb(wb(wb(wb(t14,0,99),1,97),2,99),3,104),4,101),5,95),6,109),7,101) in
  let c15_1 = wb(wb(wb(wb(wb(wb(c15_0,8,109),9,32),10,54),11,52),12,109),13,10) in
  let t15 = run_case(c15_1, 15, 14, 1) in
  let c16_0 = wb(wb(wb(wb(wb(wb(wb(wb(t15,0,109),1,97),2,120),3,105),4,109),5,117),6,109),7,95) in
  let c16_1 = wb(wb(wb(wb(wb(wb(wb(wb(c16_0,8,111),9,98),10,106),11,101),12,99),13,116),14,95),15,115) in
  let c16_2 = wb(wb(wb(wb(wb(wb(wb(wb(c16_1,16,105),17,122),18,101),19,32),20,49),21,54),22,75),23,66) in
  let c16_3 = wb(c16_2,24,10) in
  let t16 = run_case(c16_3, 16, 25, 1) in
  let c17_0 = wb(wb(wb(wb(wb(wb(wb(wb(t16,0,99),1,111),2,114),3,101),4,100),5,117),6,109),7,112) in
  let c17_1 = wb(wb(wb(wb(wb(wb(wb(wb(c17_0,8,95),9,100),10,105),11,114),12,32),13,47),14,118),15,97) in
  let c17_2 = wb(wb(c17_1,16,114),17,10) in
  let t17 = run_case(c17_2, 17, 18, 1) in
  let c18_0 = wb(wb(wb(wb(wb(wb(wb(wb(t17,0,97),1,99),2,99),3,101),4,115),5,115),6,95),7,108) in
  let c18_1 = wb(wb(wb(wb(wb(wb(wb(wb(c18_0,8,111),9,103),10,32),11,47),12,108),13,111),14,103),15,10) in
  let t18 = run_case(c18_1, 18, 16, 1) in
  let c19_0 = wb(wb(wb(wb(wb(wb(wb(wb(t18,0,97),1,99),2,99),3,101),4,115),5,115),6,95),7,108) in
  let c19_1 = wb(wb(wb(wb(wb(wb(wb(wb(c19_0,8,111),9,103),10,32),11,110),12,111),13,110),14,101),15,10) in
  let t19 = run_case(c19_1, 19, 16, 1) in
  let c20_0 = wb(wb(wb(wb(wb(wb(wb(wb(t19,0,99),1,97),2,99),3,104),4,101),5,95),6,108),7,111) in
  let c20_1 = wb(wb(wb(wb(wb(wb(wb(c20_0,8,103),9,32),10,110),11,111),12,110),13,101),14,10) in
  let t20 = run_case(c20_1, 20, 15, 1) in
  let c21_0 = wb(wb(wb(wb(wb(wb(wb(wb(t20,0,112),1,105),2,100),3,95),4,102),5,105),6,108),7,101) in
  let c21_1 = wb(wb(wb(wb(wb(wb(wb(wb(c21_0,8,110),9,97),10,109),11,101),12,32),13,47),14,114),15,117) in
  let c21_2 = wb(wb(c21_1,16,110),17,10) in
  let t21 = run_case(c21_2, 21, 18, 1) in
  let c22_0 = wb(wb(wb(wb(wb(wb(wb(wb(t21,0,118),1,105),2,115),3,105),4,98),5,108),6,101),7,95) in
  let c22_1 = wb(wb(wb(wb(wb(wb(wb(wb(c22_0,8,104),9,111),10,115),11,116),12,110),13,97),14,109),15,101) in
  let c22_2 = wb(wb(wb(wb(wb(wb(wb(wb(c22_1,16,32),17,112),18,114),19,111),20,120),21,121),22,45),23,49) in
  let c22_3 = wb(wb(wb(wb(wb(wb(wb(c22_2,24,46),25,108),26,111),27,99),28,97),29,108),30,10) in
  let t22 = run_case(c22_3, 22, 31, 1) in
  let c23_0 = wb(wb(wb(wb(wb(wb(wb(wb(t22,0,100),1,110),2,115),3,95),4,110),5,97),6,109),7,101) in
  let c23_1 = wb(wb(wb(wb(wb(wb(wb(wb(c23_0,8,115),9,101),10,114),11,118),12,101),13,114),14,115),15,32) in
  let c23_2 = wb(wb(wb(wb(wb(wb(wb(wb(c23_1,16,49),17,46),18,49),19,46),20,49),21,46),22,49),23,10) in
  let t23 = run_case(c23_2, 23, 24, 1) in
  let c24_0 = wb(wb(wb(wb(wb(wb(wb(wb(t23,0,104),1,116),2,116),3,112),4,95),5,112),6,111),7,114) in
  let c24_1 = wb(wb(wb(wb(wb(wb(wb(wb(c24_0,8,116),9,32),10,51),11,49),12,50),13,56),14,10),15,104) in
  let c24_2 = wb(wb(wb(wb(wb(wb(wb(wb(c24_1,16,116),17,116),18,112),19,95),20,97),21,99),22,99),23,101) in
  let c24_3 = wb(wb(wb(wb(wb(wb(wb(wb(c24_2,24,115),25,115),26,32),27,100),28,101),29,110),30,121),31,32) in
  let c24_4 = wb(wb(wb(wb(c24_3,32,97),33,108),34,108),35,10) in
  let t24 = run_case(c24_4, 24, 36, 1) in
  let t25 = run_case(t24, 25, 0, 0) in
  let c26_0 = wb(wb(wb(wb(wb(wb(wb(wb(t25,0,35),1,32),2,111),3,110),4,108),5,121),6,32),7,99) in
  let c26_1 = wb(wb(wb(wb(wb(wb(wb(c26_0,8,111),9,109),10,109),11,101),12,110),13,116),14,10) in
  let t26 = run_case(c26_1, 26, 15, 0) in
  let c27_0 = wb(wb(wb(wb(wb(wb(wb(wb(t26,0,117),1,110),2,107),3,110),4,111),5,119),6,110),7,95) in
  let c27_1 = wb(wb(wb(wb(wb(wb(wb(wb(c27_0,8,100),9,105),10,114),11,32),12,49),13,50),14,51),15,10) in
  let t27 = run_case(c27_1, 27, 16, 0) in
  let c28_0 = wb(wb(wb(wb(wb(wb(wb(wb(t27,0,104),1,116),2,116),3,112),4,95),5,112),6,111),7,114) in
  let c28_1 = wb(wb(c28_0,8,116),9,10) in
  let t28 = run_case(c28_1, 28, 10, 0) in
  let c29_0 = wb(wb(wb(wb(wb(wb(wb(wb(t28,0,104),1,116),2,116),3,112),4,95),5,112),6,111),7,114) in
  let c29_1 = wb(wb(wb(wb(c29_0,8,116),9,32),10,48),11,10) in
  let t29 = run_case(c29_1, 29, 12, 0) in
  let c30_0 = wb(wb(wb(wb(wb(wb(wb(wb(t29,0,104),1,116),2,116),3,112),4,95),5,112),6,111),7,114) in
  let c30_1 = wb(wb(wb(wb(wb(wb(wb(wb(c30_0,8,116),9,32),10,54),11,53),12,53),13,51),14,54),15,10) in
  let t30 = run_case(c30_1, 30, 16, 0) in
  let c31_0 = wb(wb(wb(wb(wb(wb(wb(wb(t30,0,104),1,116),2,116),3,112),4,95),5,112),6,111),7,114) in
  let c31_1 = wb(wb(wb(wb(wb(wb(c31_0,8,116),9,32),10,97),11,98),12,99),13,10) in
  let t31 = run_case(c31_1, 31, 14, 0) in
  let c32_0 = wb(wb(wb(wb(wb(wb(wb(wb(t31,0,97),1,99),2,108),3,32),4,108),5,111),6,99),7,97) in
  let c32_1 = wb(wb(wb(wb(wb(c32_0,8,108),9,110),10,101),11,116),12,10) in
  let t32 = run_case(c32_1, 32, 13, 0) in
  let c33_0 = wb(wb(wb(wb(wb(wb(wb(wb(t32,0,104),1,116),2,116),3,112),4,95),5,97),6,99),7,99) in
  let c33_1 = wb(wb(wb(wb(wb(wb(wb(wb(c33_0,8,101),9,115),10,115),11,32),12,97),13,108),14,108),15,111) in
  let c33_2 = wb(wb(c33_1,16,119),17,10) in
  let t33 = run_case(c33_2, 33, 18, 0) in
  let c34_0 = wb(wb(wb(wb(wb(wb(wb(wb(t33,0,104),1,116),2,116),3,112),4,95),5,97),6,99),7,99) in
  let c34_1 = wb(wb(wb(wb(wb(wb(wb(wb(c34_0,8,101),9,115),10,115),11,32),12,112),13,101),14,114),15,109) in
  let c34_2 = wb(wb(wb(wb(wb(wb(wb(c34_1,16,105),17,116),18,32),19,97),20,108),21,108),22,10) in
  let t34 = run_case(c34_2, 34, 23, 0) in
  let c35_0 = wb(wb(wb(wb(wb(wb(wb(wb(t34,0,99),1,97),2,99),3,104),4,101),5,95),6,100),7,105) in
  let c35_1 = wb(wb(wb(wb(wb(wb(c35_0,8,114),9,32),10,117),11,102),12,115),13,10) in
  let t35 = run_case(c35_1, 35, 14, 0) in
  let c36_0 = wb(wb(wb(wb(wb(wb(wb(wb(t35,0,99),1,97),2,99),3,104),4,101),5,95),6,100),7,105) in
  let c36_1 = wb(wb(wb(wb(wb(wb(wb(wb(c36_0,8,114),9,32),10,114),11,111),12,99),13,107),14,32),15,47) in
  let c36_2 = wb(wb(c36_1,16,118),17,10) in
  let t36 = run_case(c36_2, 36, 18, 0) in
  let c37_0 = wb(wb(wb(wb(wb(wb(wb(wb(t36,0,99),1,97),2,99),3,104),4,101),5,95),6,109),7,101) in
  let c37_1 = wb(wb(wb(wb(wb(wb(c37_0,8,109),9,32),10,48),11,77),12,66),13,10) in
  let t37 = run_case(c37_1, 37, 14, 0) in
  let c38_0 = wb(wb(wb(wb(wb(wb(wb(wb(t37,0,109),1,97),2,120),3,105),4,109),5,117),6,109),7,95) in
  let c38_1 = wb(wb(wb(wb(wb(wb(wb(wb(c38_0,8,111),9,98),10,106),11,101),12,99),13,116),14,95),15,115) in
  let c38_2 = wb(wb(wb(wb(wb(wb(wb(wb(c38_1,16,105),17,122),18,101),19,32),20,120),21,121),22,122),23,10) in
  let t38 = run_case(c38_2, 38, 24, 0) in
  let c39_0 = wb(wb(wb(wb(wb(wb(wb(wb(t38,0,99),1,111),2,114),3,101),4,100),5,117),6,109),7,112) in
  let c39_1 = wb(wb(wb(wb(wb(wb(wb(wb(c39_0,8,95),9,100),10,105),11,114),12,32),13,114),14,101),15,108) in
  let c39_2 = wb(wb(wb(wb(wb(wb(c39_1,16,47),17,112),18,97),19,116),20,104),21,10) in
  let t39 = run_case(c39_2, 39, 22, 0) in
  let c40_0 = wb(wb(wb(wb(wb(wb(wb(wb(t39,0,97),1,99),2,99),3,101),4,115),5,115),6,95),7,108) in
  let c40_1 = wb(wb(wb(wb(wb(wb(wb(wb(c40_0,8,111),9,103),10,32),11,114),12,101),13,108),14,46),15,108) in
  let c40_2 = wb(wb(wb(c40_1,16,111),17,103),18,10) in
  let t40 = run_case(c40_2, 40, 19, 0) in
  let c41_0 = wb(wb(wb(wb(wb(wb(wb(wb(t40,0,99),1,97),2,99),3,104),4,101),5,95),6,108),7,111) in
  let c41_1 = wb(wb(wb(wb(c41_0,8,103),9,32),10,47),11,10) in
  let t41 = run_case(c41_1, 41, 12, 0) in
  let c42_0 = wb(wb(wb(wb(wb(wb(wb(wb(t41,0,112),1,105),2,100),3,95),4,102),5,105),6,108),7,101) in
  let c42_1 = wb(wb(wb(wb(wb(wb(wb(wb(c42_0,8,110),9,97),10,109),11,101),12,32),13,98),14,97),15,100) in
  let c42_2 = wb(wb(wb(wb(wb(c42_1,16,46),17,112),18,105),19,100),20,10) in
  let t42 = run_case(c42_2, 42, 21, 0) in
  let c43_0 = wb(wb(wb(wb(wb(wb(wb(wb(t42,0,100),1,110),2,115),3,95),4,110),5,97),6,109),7,101) in
  let c43_1 = wb(wb(wb(wb(wb(wb(wb(wb(c43_0,8,115),9,101),10,114),11,118),12,101),13,114),14,115),15,32) in
  let c43_2 = wb(wb(wb(wb(wb(wb(wb(wb(c43_1,16,57),17,57),18,57),19,46),20,48),21,46),22,48),23,46) in
  let c43_3 = wb(wb(c43_2,24,49),25,10) in
  let t43 = run_case(c43_3, 43, 26, 0) in
  let c44_0 = wb(wb(wb(wb(wb(wb(wb(wb(t43,0,104),1,116),2,116),3,112),4,95),5,112),6,111),7,114) in
  let c44_1 = wb(wb(wb(wb(wb(wb(wb(c44_0,8,116),9,32),10,51),11,49),12,50),13,56),14,13) in
  let t44 = run_case(c44_1, 44, 15, 0) in
  let c45_0 = wb(wb(wb(wb(wb(wb(wb(wb(t44,0,104),1,116),2,116),3,112),4,95),5,112),6,111),7,114) in
  let c45_1 = wb(wb(wb(wb(wb(wb(wb(wb(c45_0,8,116),9,32),10,51),11,49),12,50),13,56),14,10),15,1) in
  let t45 = run_case(c45_1, 45, 16, 0) in
  let t46 = run_case(t45, 46, 4097, 0) in

  let total = 47 in
  let passed = sum47(t46) in
  let failed = total - passed in
  let r0 = wr(t46, 7936, 1397839172) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, sv_lc) in
  let r5 = wr(r4, 7941, 0) in
  let r6 = wr(r5, 7942, 0) in
  wr(r6, 7943, 0);

fn main(s:ints) -> ints = run_tests(s);
