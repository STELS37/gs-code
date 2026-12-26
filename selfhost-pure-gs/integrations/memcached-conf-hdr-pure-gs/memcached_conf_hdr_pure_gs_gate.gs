// Memcached /etc/memcached.conf validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, flat iterate, zero recursion, no bit-31 shifts.
// All state writes are eager-safe (no conditional wr() in nested ternaries).
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Magic: 0x4D434143 ("MCAC" = 1296253251), 46 self-test vectors.

fn rd(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn wr(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);

fn is_ws(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;
fn is_digit(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_alpha(c:int) -> int = (((c >= 65) && (c <= 90)) || ((c >= 97) && (c <= 122))) ? 1 : 0;
fn is_user_start(c:int) -> int = ((is_alpha(c) == 1) || (c == 95)) ? 1 : 0;
fn is_user_char(c:int) -> int = ((is_alpha(c) == 1) || (is_digit(c) == 1) || (c == 95) || (c == 45)) ? 1 : 0;
fn is_slab_unit(c:int) -> int = ((c == 107) || (c == 75) || (c == 109) || (c == 77)) ? 1 : 0;
fn is_valid_byte(c:int) -> int =
  ((c == 9) || (c == 10) || (c == 13) || ((c >= 32) && (c <= 126))) ? 1 : 0;

fn ab(s:ints, k:int) -> int = rd(s, 7740 + k);

// Flag classification: 1=d, 2=v, 3=m, 4=p, 5=U, 6=u, 7=l, 8=c, 9=P, 10=t, 11=I, 0=unknown
fn flag_id(c:int) -> int =
  (c == 100) ? 1 :
  ((c == 118) ? 2 :
  ((c == 109) ? 3 :
  ((c == 112) ? 4 :
  ((c == 85) ? 5 :
  ((c == 117) ? 6 :
  ((c == 108) ? 7 :
  ((c == 99) ? 8 :
  ((c == 80) ? 9 :
  ((c == 116) ? 10 :
  ((c == 73) ? 11 : 0))))))))));

fn flag_needs_arg(fid:int) -> int = (fid >= 3) ? 1 : 0;

fn flag_pow2(fid:int) -> int =
  (fid == 1) ? 1 :
  ((fid == 2) ? 2 :
  ((fid == 3) ? 4 :
  ((fid == 4) ? 8 :
  ((fid == 5) ? 16 :
  ((fid == 6) ? 32 :
  ((fid == 7) ? 64 :
  ((fid == 8) ? 128 :
  ((fid == 9) ? 256 :
  ((fid == 10) ? 512 :
  ((fid == 11) ? 1024 : 0))))))))));

fn flag_seen(mask:int, fid:int) -> int =
  let p = flag_pow2(fid) in
  let q = (p == 0) ? 0 : (mask / p) in
  ((q - ((q / 2) * 2)) == 1) ? 1 : 0;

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

fn is_valid_range(s:ints, al:int, lo:int, hi:int) -> int =
  let v = parse_uint_val(s, al) in
  ((v >= lo) && (v <= hi)) ? 1 : 0;

fn uc_ok(s:ints, al:int, k:int) -> int =
  (k >= al) ? 1 : ((k == 0) ? is_user_start(ab(s, 0)) : is_user_char(ab(s, k)));

fn is_valid_user(s:ints, al:int) -> int =
  ((al >= 1) && (al <= 32)
   && (uc_ok(s,al,0)==1) && (uc_ok(s,al,1)==1) && (uc_ok(s,al,2)==1) && (uc_ok(s,al,3)==1)
   && (uc_ok(s,al,4)==1) && (uc_ok(s,al,5)==1) && (uc_ok(s,al,6)==1) && (uc_ok(s,al,7)==1)
   && (uc_ok(s,al,8)==1) && (uc_ok(s,al,9)==1) && (uc_ok(s,al,10)==1) && (uc_ok(s,al,11)==1)
   && (uc_ok(s,al,12)==1) && (uc_ok(s,al,13)==1) && (uc_ok(s,al,14)==1) && (uc_ok(s,al,15)==1)) ? 1 : 0;

fn is_valid_pidfile(s:ints, al:int) -> int =
  ((al >= 2) && (al <= 64) && (ab(s, 0) == 47)) ? 1 : 0;

fn is_valid_slab(s:ints, al:int) -> int =
  let has_u = ((al >= 2) && (is_slab_unit(ab(s, al - 1)) == 1)) ? 1 : 0 in
  let dl = (has_u == 1) ? (al - 1) : al in
  let v = parse_uint_val(s, dl) in
  (v >= 1) ? 1 : 0;

// Packed pure-scalar IPv4 FSM (no nested iterate!):
// state = err*10000000 + dots*1000000 + olen*10000 + oval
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

fn check_flag_arg(s:ints, fid:int, al:int) -> int =
  (fid == 3) ? is_valid_range(s, al, 1, 1048576) :
  ((fid == 4) ? is_valid_range(s, al, 0, 65535) :
  ((fid == 5) ? is_valid_range(s, al, 0, 65535) :
  ((fid == 6) ? is_valid_user(s, al) :
  ((fid == 7) ? is_valid_ipv4(s, al) :
  ((fid == 8) ? is_valid_range(s, al, 1, 65535) :
  ((fid == 9) ? is_valid_pidfile(s, al) :
  ((fid == 10) ? is_valid_range(s, al, 1, 256) :
  ((fid == 11) ? is_valid_slab(s, al) : 0))))))));

fn finalize_line_do(s:ints, active:int) -> ints =
  let err0 = rd(s, 7900) in
  let ph0 = rd(s, 7901) in
  let fid0 = rd(s, 7904) in
  let al0 = rd(s, 7905) in
  let lc0 = rd(s, 7906) in
  let mask0 = rd(s, 7908) in

  let do_eval = ((active == 1) && (err0 == 0)) ? 1 : 0 in
  let is_empty_ln = ((do_eval == 1) && ((ph0 == 0) || (ph0 == 6))) ? 1 : 0 in
  let is_bool_ok = ((do_eval == 1) && ((ph0 == 2) || (ph0 == 7)) && ((fid0 == 1) || (fid0 == 2))) ? 1 : 0 in
  let is_val_end = ((do_eval == 1) && ((ph0 == 4) || (ph0 == 5) || (ph0 == 8)) && (fid0 >= 3)) ? 1 : 0 in
  let is_bad_ph = ((do_eval == 1) && (is_empty_ln == 0) && (is_bool_ok == 0) && (is_val_end == 0)) ? 1 : 0 in

  let dup = ((do_eval == 1) && ((is_bool_ok == 1) || (is_val_end == 1)) && (flag_seen(mask0, fid0) == 1)) ? 1 : 0 in
  let arg_ok = (is_val_end == 1) ? check_flag_arg(s, fid0, al0) : 1 in
  let dir_ok = (((is_bool_ok == 1) || (is_val_end == 1)) && (dup == 0) && (arg_ok == 1)) ? 1 : 0 in

  let new_err =
    (err0 != 0) ? err0 :
    (((is_bad_ph == 1) || (dup == 1) || ((is_val_end == 1) && (arg_ok == 0))) ? 1 : 0) in
  let new_lc = (dir_ok == 1) ? (lc0 + 1) : lc0 in
  let new_mask = (dir_ok == 1) ? (mask0 + flag_pow2(fid0)) : mask0 in

  let w0 = wr(s, 7900, new_err) in
  let w1 = wr(w0, 7901, (active == 1) ? 0 : ph0) in
  let w2 = wr(w1, 7904, (active == 1) ? 0 : fid0) in
  let w3 = wr(w2, 7905, (active == 1) ? 0 : al0) in
  let w4 = wr(w3, 7906, new_lc) in
  wr(w4, 7908, new_mask);

// Phase: 0=ws/start, 1=saw '-', 2=after bool flag, 3=ws before arg, 4=reading arg, 5=after arg,
//        6=comment-only line, 7=comment after bool flag, 8=comment after value arg
fn scan_step(s:ints, i:int, ln:int) -> ints =
  let err0 = rd(s, 7900) in
  let ph0 = rd(s, 7901) in
  let pcr0 = rd(s, 7902) in
  let fid0 = rd(s, 7904) in
  let al0 = rd(s, 7905) in
  let c = rd(s, i) in

  let active = ((i < ln) && (err0 == 0)) ? 1 : 0 in
  let bad_byte = ((active == 1) && (is_valid_byte(c) == 0)) ? 1 : 0 in
  let stray_cr = ((active == 1) && (pcr0 == 1) && (c != 10)) ? 1 : 0 in
  let is_cr = ((active == 1) && (bad_byte == 0) && (stray_cr == 0) && (c == 13)) ? 1 : 0 in
  let is_lf = ((active == 1) && (bad_byte == 0) && (stray_cr == 0) && (c == 10)) ? 1 : 0 in
  let norm = ((active == 1) && (bad_byte == 0) && (stray_cr == 0) && (c != 13) && (c != 10)) ? 1 : 0 in

  let ws = is_ws(c) in
  let cmt = (c == 35) ? 1 : 0 in
  let dash = (c == 45) ? 1 : 0 in
  let cfid = flag_id(c) in

  let p0_bad = ((norm == 1) && (ph0 == 0) && (ws == 0) && (cmt == 0) && (dash == 0)) ? 1 : 0 in
  let p1_bad = ((norm == 1) && (ph0 == 1) && (cfid == 0)) ? 1 : 0 in
  let p2_bad = ((norm == 1) && (ph0 == 2) && (ws == 0) && (cmt == 0)) ? 1 : 0 in
  let p3_bad = ((norm == 1) && (ph0 == 3) && (ws == 0) && (cmt == 1)) ? 1 : 0 in
  let p4_app = ((norm == 1) && (ph0 == 4) && (ws == 0) && (cmt == 0)) ? 1 : 0 in
  let p3_start = ((norm == 1) && (ph0 == 3) && (ws == 0) && (cmt == 0)) ? 1 : 0 in
  let p4_cmt = ((norm == 1) && (ph0 == 4) && (cmt == 1)) ? 1 : 0 in
  let p5_bad = ((norm == 1) && (ph0 == 5) && (ws == 0) && (cmt == 0)) ? 1 : 0 in
  let arg_ovf = (((p3_start == 1) || (p4_app == 1)) && (al0 >= 64)) ? 1 : 0 in

  let next_err =
    (active == 0) ? err0 :
    (((bad_byte == 1) || (stray_cr == 1) || (p0_bad == 1) || (p1_bad == 1)
      || (p2_bad == 1) || (p3_bad == 1) || (p4_cmt == 1) || (p5_bad == 1)
      || (arg_ovf == 1)) ? 1 : 0) in

  let next_pcr = (active == 0) ? pcr0 : ((is_cr == 1) ? 1 : 0) in

  let next_ph =
    (norm == 0) ? ph0 :
    (((ph0 == 6) || (ph0 == 7) || (ph0 == 8)) ? ph0 :
    ((ph0 == 0) ? ((ws == 1) ? 0 : ((cmt == 1) ? 6 : ((dash == 1) ? 1 : 0))) :
    ((ph0 == 1) ? ((flag_needs_arg(cfid) == 1) ? 3 : 2) :
    ((ph0 == 2) ? ((cmt == 1) ? 7 : 2) :
    ((ph0 == 3) ? ((ws == 1) ? 3 : 4) :
    ((ph0 == 4) ? ((ws == 1) ? 5 : 4) :
    ((ph0 == 5) ? ((cmt == 1) ? 8 : 5) : ph0))))))) in

  let next_fid = ((norm == 1) && (ph0 == 1) && (cfid != 0)) ? cfid : fid0 in
  let do_awr = (((p3_start == 1) || (p4_app == 1)) && (al0 < 64)) ? 1 : 0 in
  let a_idx = (do_awr == 1) ? (7740 + al0) : 7807 in
  let a_val = (do_awr == 1) ? c : 0 in
  let next_al = (do_awr == 1) ? (al0 + 1) : al0 in

  let w0 = wr(s, 7900, next_err) in
  let w1 = wr(w0, 7901, next_ph) in
  let w2 = wr(w1, 7902, next_pcr) in
  let w3 = wr(w2, 7904, next_fid) in
  let w4 = wr(w3, a_idx, a_val) in
  let w5 = wr(w4, 7905, next_al) in
  finalize_line_do(w5, is_lf);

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

fn w_flag_b(s:ints, p:int, ch:int) -> ints =
  wb(wb(wb(s, p, 45), p+1, ch), p+2, 10);

fn w_flag_sp(s:ints, p:int, ch:int) -> ints =
  wb(wb(wb(s, p, 45), p+1, ch), p+2, 32);

fn w_127(s:ints, p:int) -> ints =
  let a = wb(wb(wb(wb(wb(s, p, 49), p+1, 50), p+2, 55), p+3, 46), p+4, 48) in
  wb(wb(wb(wb(a, p+5, 46), p+6, 48), p+7, 46), p+8, 49);

fn w_pid(s:ints, p:int) -> ints =
  wb(wb(wb(wb(wb(s, p, 47), p+1, 114), p+2, 117), p+3, 110), p+4, 112);

fn sum46(s:ints) -> int =
  rd(s,8000)+rd(s,8001)+rd(s,8002)+rd(s,8003)+rd(s,8004)+rd(s,8005)+rd(s,8006)+rd(s,8007)
  +rd(s,8008)+rd(s,8009)+rd(s,8010)+rd(s,8011)+rd(s,8012)+rd(s,8013)+rd(s,8014)+rd(s,8015)
  +rd(s,8016)+rd(s,8017)+rd(s,8018)+rd(s,8019)+rd(s,8020)+rd(s,8021)+rd(s,8022)+rd(s,8023)
  +rd(s,8024)+rd(s,8025)+rd(s,8026)+rd(s,8027)+rd(s,8028)+rd(s,8029)+rd(s,8030)+rd(s,8031)
  +rd(s,8032)+rd(s,8033)+rd(s,8034)+rd(s,8035)+rd(s,8036)+rd(s,8037)+rd(s,8038)+rd(s,8039)
  +rd(s,8040)+rd(s,8041)+rd(s,8042)+rd(s,8043)+rd(s,8044)+rd(s,8045);

fn run_tests(s:ints) -> ints =
  // T0: Valid -d\n
  let t0 = run_case(w_flag_b(s, 0, 100), 0, 3, 1) in
  let sv_lc = rd(t0, 7906) in
  let sv_mask = rd(t0, 7908) in

  // T1: Valid -v\n
  let t1 = run_case(w_flag_b(t0, 0, 118), 1, 3, 1) in

  // T2: Valid -d without trailing LF
  let t2 = run_case(w_flag_b(t1, 0, 100), 2, 2, 1) in

  // T3: Valid -d with CRLF
  let s3 = wb(wb(wb(wb(t2, 0, 45), 1, 100), 2, 13), 3, 10) in
  let t3 = run_case(s3, 3, 4, 1) in

  // T4: Valid # comment + -d\n
  let s4 = w_flag_b(wb(wb(wb(t3, 0, 35), 1, 99), 2, 10), 3, 100) in
  let t4 = run_case(s4, 4, 6, 1) in

  // T5: Valid leading ws + -d + trailing # comment
  let s5 = wb(wb(wb(wb(wb(wb(wb(t4, 0, 32), 1, 9), 2, 45), 3, 100), 4, 32), 5, 35), 6, 10) in
  let t5 = run_case(s5, 5, 7, 1) in

  // T6: Valid blank lines around -v\n
  let s6 = wb(w_flag_b(wb(t5, 0, 10), 1, 118), 4, 10) in
  let t6 = run_case(s6, 6, 5, 1) in

  // T7: Valid -m 64\n
  let s7 = wb(wb(wb(w_flag_sp(t6, 0, 109), 3, 54), 4, 52), 5, 10) in
  let t7 = run_case(s7, 7, 6, 1) in

  // T8: Valid -m 1\n (lower bound)
  let s8 = wb(wb(w_flag_sp(t7, 0, 109), 3, 49), 4, 10) in
  let t8 = run_case(s8, 8, 5, 1) in

  // T9: Valid -p 11211\n
  let s9 = wb(wb(wb(wb(wb(wb(w_flag_sp(t8, 0, 112), 3, 49), 4, 49), 5, 50), 6, 49), 7, 49), 8, 10) in
  let t9 = run_case(s9, 9, 9, 1) in

  // T10: Valid -p 0\n (disable TCP)
  let s10 = wb(wb(w_flag_sp(t9, 0, 112), 3, 48), 4, 10) in
  let t10 = run_case(s10, 10, 5, 1) in

  // T11: Valid -U 0\n (disable UDP)
  let s11 = wb(wb(w_flag_sp(t10, 0, 85), 3, 48), 4, 10) in
  let t11 = run_case(s11, 11, 5, 1) in

  // T12: Valid -U 65535\n (upper bound)
  let s12 = wb(wb(wb(wb(wb(wb(w_flag_sp(t11, 0, 85), 3, 54), 4, 53), 5, 53), 6, 51), 7, 53), 8, 10) in
  let t12 = run_case(s12, 12, 9, 1) in

  // T13: Valid -u memcache\n
  let s13a = wb(wb(wb(wb(w_flag_sp(t12, 0, 117), 3, 109), 4, 101), 5, 109), 6, 99) in
  let s13b = wb(wb(wb(wb(wb(s13a, 7, 97), 8, 99), 9, 104), 10, 101), 11, 10) in
  let t13 = run_case(s13b, 13, 12, 1) in

  // T14: Valid -u _mc-1\n
  let s14 = wb(wb(wb(wb(wb(wb(w_flag_sp(t13, 0, 117), 3, 95), 4, 109), 5, 99), 6, 45), 7, 49), 8, 10) in
  let t14 = run_case(s14, 14, 9, 1) in

  // T15: Valid -l 127.0.0.1\n
  let s15 = wb(w_127(w_flag_sp(t14, 0, 108), 3), 12, 10) in
  let t15 = run_case(s15, 15, 13, 1) in

  // T16: Valid -l 0.0.0.0\n
  let s16 = wb(wb(wb(wb(wb(wb(wb(wb(w_flag_sp(t15, 0, 108), 3, 48), 4, 46), 5, 48), 6, 46), 7, 48), 8, 46), 9, 48), 10, 10) in
  let t16 = run_case(s16, 16, 11, 1) in

  // T17: Valid -c 1024\n
  let s17 = wb(wb(wb(wb(wb(w_flag_sp(t16, 0, 99), 3, 49), 4, 48), 5, 50), 6, 52), 7, 10) in
  let t17 = run_case(s17, 17, 8, 1) in

  // T18: Valid -P /runp\n
  let s18 = wb(w_pid(w_flag_sp(t17, 0, 80), 3), 8, 10) in
  let t18 = run_case(s18, 18, 9, 1) in

  // T19: Valid -t 4\n
  let s19 = wb(wb(w_flag_sp(t18, 0, 116), 3, 52), 4, 10) in
  let t19 = run_case(s19, 19, 5, 1) in

  // T20: Valid -I 2m\n
  let s20 = wb(wb(wb(w_flag_sp(t19, 0, 73), 3, 50), 4, 109), 5, 10) in
  let t20 = run_case(s20, 20, 6, 1) in

  // T21: Valid -I 512K\n
  let s21 = wb(wb(wb(wb(wb(w_flag_sp(t20, 0, 73), 3, 53), 4, 49), 5, 50), 6, 75), 7, 10) in
  let t21 = run_case(s21, 21, 8, 1) in

  // T22: Valid multi-flag (-d, -m 64, -p 11211)
  let s22a = w_flag_b(t21, 0, 100) in
  let s22b = wb(wb(wb(w_flag_sp(s22a, 3, 109), 6, 54), 7, 52), 8, 10) in
  let s22c = wb(wb(wb(wb(wb(wb(w_flag_sp(s22b, 9, 112), 12, 49), 13, 49), 14, 50), 15, 49), 16, 49), 17, 10) in
  let t22 = run_case(s22c, 22, 18, 1) in

  // --- Negative cases (expect_ok = 0) ---
  // T23: Empty input
  let t23 = run_case(t22, 23, 0, 0) in

  // T24: Oversized input (4097)
  let t24 = run_case(t23, 24, 4097, 0) in

  // T25: Comment only
  let s25 = wb(wb(wb(t24, 0, 35), 1, 104), 2, 10) in
  let t25 = run_case(s25, 25, 3, 0) in

  // T26: Bare line without '-'
  let s26 = wb(wb(wb(t25, 0, 109), 1, 10), 2, 10) in
  let t26 = run_case(s26, 26, 2, 0) in

  // T27: Bare '-' without flag
  let s27 = wb(wb(t26, 0, 45), 1, 10) in
  let t27 = run_case(s27, 27, 2, 0) in

  // T28: Unknown flag -z
  let t28 = run_case(w_flag_b(t27, 0, 122), 28, 3, 0) in

  // T29: Duplicate boolean flag -d\n-d\n
  let s29 = w_flag_b(w_flag_b(t28, 0, 100), 3, 100) in
  let t29 = run_case(s29, 29, 6, 0) in

  // T30: Duplicate value flag -m 64\n-m 128\n
  let s30a = wb(wb(wb(w_flag_sp(t29, 0, 109), 3, 54), 4, 52), 5, 10) in
  let s30b = wb(wb(wb(wb(w_flag_sp(s30a, 6, 109), 9, 49), 10, 50), 11, 56), 12, 10) in
  let t30 = run_case(s30b, 30, 13, 0) in

  // T31: Missing arg for -m
  let t31 = run_case(w_flag_b(t30, 0, 109), 31, 3, 0) in

  // T32: Missing arg for -p (spaces only)
  let s32 = wb(w_flag_sp(t31, 0, 112), 3, 10) in
  let t32 = run_case(s32, 32, 4, 0) in

  // T33: Extra arg for boolean flag -d 1
  let s33 = wb(wb(w_flag_sp(t32, 0, 100), 3, 49), 4, 10) in
  let t33 = run_case(s33, 33, 5, 0) in

  // T34: -m 0 (below min 1)
  let s34 = wb(wb(w_flag_sp(t33, 0, 109), 3, 48), 4, 10) in
  let t34 = run_case(s34, 34, 5, 0) in

  // T35: -p 65536 (above max 65535)
  let s35 = wb(wb(wb(wb(wb(wb(w_flag_sp(t34, 0, 112), 3, 54), 4, 53), 5, 53), 6, 51), 7, 54), 8, 10) in
  let t35 = run_case(s35, 35, 9, 0) in

  // T36: -U 70000 (above max 65535)
  let s36 = wb(wb(wb(wb(wb(wb(w_flag_sp(t35, 0, 85), 3, 55), 4, 48), 5, 48), 6, 48), 7, 48), 8, 10) in
  let t36 = run_case(s36, 36, 9, 0) in

  // T37: -c 0 (below min 1)
  let s37 = wb(wb(w_flag_sp(t36, 0, 99), 3, 48), 4, 10) in
  let t37 = run_case(s37, 37, 5, 0) in

  // T38: -t 257 (above max 256)
  let s38 = wb(wb(wb(wb(w_flag_sp(t37, 0, 116), 3, 50), 4, 53), 5, 55), 6, 10) in
  let t38 = run_case(s38, 38, 7, 0) in

  // T39: -u 1abc (starts with digit)
  let s39 = wb(wb(wb(wb(wb(w_flag_sp(t38, 0, 117), 3, 49), 4, 97), 5, 98), 6, 99), 7, 10) in
  let t39 = run_case(s39, 39, 8, 0) in

  // T40: -l 999.0.0.1 (octet > 255)
  let s40 = wb(wb(wb(wb(wb(wb(wb(wb(wb(wb(w_flag_sp(t39, 0, 108), 3, 57), 4, 57), 5, 57), 6, 46), 7, 48), 8, 46), 9, 48), 10, 46), 11, 49), 12, 10) in
  let t40 = run_case(s40, 40, 13, 0) in

  // T41: -P run.pid (relative path)
  let s41 = wb(wb(wb(wb(wb(wb(w_flag_sp(t40, 0, 80), 3, 114), 4, 117), 5, 110), 6, 46), 7, 112), 8, 10) in
  let t41 = run_case(s41, 41, 9, 0) in

  // T42: -I 0m (zero slab size)
  let s42 = wb(wb(wb(w_flag_sp(t41, 0, 73), 3, 48), 4, 109), 5, 10) in
  let t42 = run_case(s42, 42, 6, 0) in

  // T43: Stray CR without LF
  let s43 = wb(wb(wb(t42, 0, 45), 1, 100), 2, 13) in
  let t43 = run_case(s43, 43, 3, 0) in

  // T44: Control byte (0x01)
  let s44 = wb(w_flag_b(t43, 0, 100), 3, 1) in
  let t44 = run_case(s44, 44, 4, 0) in

  // T45: Non-ASCII byte (0x80)
  let s45 = wb(w_flag_b(t44, 0, 100), 3, 128) in
  let t45 = run_case(s45, 45, 4, 0) in

  let total = 46 in
  let passed = sum46(t45) in
  let failed = total - passed in
  let r0 = wr(t45, 7936, 1296253251) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, sv_lc) in
  let r5 = wr(r4, 7941, sv_mask) in
  let r6 = wr(r5, 7942, 0) in
  wr(r6, 7943, 0);

fn main(s:ints) -> ints = run_tests(s);
