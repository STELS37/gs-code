// Pure-GS zero-libc systemd.network(5) [LLDP]/[Network] LLDP INI validator gate.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x4c4c4450 ("LLDP"), pass_count, total_tests=56, ok_flag, err_flag]
//   16..71     : per-test actual error code (0=valid, 1..11=error)
//   1024..1279 : scratch config input buffer (max 256 bytes)
//   2048..2056 : packed FSM state slots (2056=staged pending key bit)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_alpha(b:int) -> int = ((b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;
fn is_alnum(b:int) -> int = (is_alpha(b) == 1 || is_digit(b) == 1) ? 1 : 0;
fn is_url_ch(b:int) -> int =
  (is_alnum(b) == 1 || b == 58 || b == 47 || b == 46 || b == 95 || b == 63 || b == 61 || b == 38 || b == 37 || b == 43 || b == 45) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;
fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

fn lookup_sec(h:int, l:int) -> int = ((l == 4 && h == 2339340) ? 1 : ((l == 7 && h == 18561510) ? 2 : 0));
fn lookup_key_bit(h:int, l:int) -> int = ((l == 8 && h == 26145976) ? 1 : ((l == 6 && h == 3355279) ? 2 : ((l == 4 && h == 2339340) ? 4 : ((l == 5 && h == 5419423) ? 8 : ((l == 12 && h == 15598772) ? 16 : ((l == 9 && h == 20332368) ? 32 : ((l == 12 && h == 843894) ? 64 : ((l == 12 && h == 25020170) ? 128 : ((l == 4 && h == 2097137) ? 256 : ((l == 19 && h == 12507014) ? 512 : ((l == 23 && h == 21395262) ? 1024 : ((l == 20 && h == 21103576) ? 2048 : 0))))))))))));
fn lookup_key_sec(h:int, l:int) -> int = ((l == 8 && h == 26145976) ? 1 : ((l == 6 && h == 3355279) ? 1 : ((l == 4 && h == 2339340) ? 2 : ((l == 5 && h == 5419423) ? 2 : ((l == 12 && h == 15598772) ? 2 : ((l == 9 && h == 20332368) ? 2 : ((l == 12 && h == 843894) ? 2 : ((l == 12 && h == 25020170) ? 2 : ((l == 4 && h == 2097137) ? 2 : ((l == 19 && h == 12507014) ? 2 : ((l == 23 && h == 21395262) ? 2 : ((l == 20 && h == 21103576) ? 2 : 0))))))))))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 8 && h == 26145976) ? 11 : ((l == 6 && h == 3355279) ? 12 : ((l == 4 && h == 2339340) ? 13 : ((l == 5 && h == 5419423) ? 14 : ((l == 12 && h == 15598772) ? 14 : ((l == 9 && h == 20332368) ? 15 : ((l == 12 && h == 843894) ? 16 : ((l == 12 && h == 25020170) ? 10 : ((l == 4 && h == 2097137) ? 15 : ((l == 19 && h == 12507014) ? 17 : ((l == 23 && h == 21395262) ? 10 : ((l == 20 && h == 21103576) ? 10 : 0))))))))))));
fn is_bool_val(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : 0))))));
fn is_emitlldp_val(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : ((l == 14 && h == 27921039) ? 1 : ((l == 15 && h == 31768997) ? 1 : ((l == 15 && h == 32930555) ? 1 : 0)))))))));
fn is_lldp_val(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : ((l == 12 && h == 10580122) ? 1 : 0)))))));
fn is_res_val(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : ((l == 7 && h == 23747276) ? 1 : 0)))))));
fn is_ip46_val(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : ((l == 4 && h == 3239397) ? 1 : ((l == 4 && h == 3239399) ? 1 : 0))))))));
fn is_masq_val(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : ((l == 4 && h == 3239397) ? 1 : ((l == 4 && h == 3239399) ? 1 : ((l == 4 && h == 3029889) ? 1 : 0)))))))));
fn is_lla_val(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : ((l == 4 && h == 3239397) ? 1 : ((l == 4 && h == 3239399) ? 1 : ((l == 8 && h == 26411324) ? 1 : ((l == 13 && h == 32602746) ? 1 : 0))))))))));

// csec: 0..3 (0=none, 1=LLDP, 2=Network), seen: 0..3 bitmask
fn pack_fsm(err:int, st:int, csec:int, seen:int, cr:int, wsp:int, bw:int, kc:int) -> int =
  err * 131072 + st * 16384 + csec * 4096 + seen * 1024 + cr * 512 + wsp * 256 + bw * 128 + kc;

fn pack_meta(kl:int, vl:int, fl:int) -> int = kl * 65536 + vl * 256 + fl;

// flags: 1=url_bad
fn check_val(typ:int, vh:int, vl:int, fl:int, bw:int) -> int =
  let url_bad = fl % 2 in
  (vl <= 0 || bw != 0) ? 0 :
  (typ == 10) ? is_bool_val(vh, vl) :
  (typ == 11) ? is_emitlldp_val(vh, vl) :
  (typ == 12) ? ((url_bad == 0 && vl >= 7 && vl <= 63) ? 1 : 0) :
  (typ == 13) ? is_lldp_val(vh, vl) :
  (typ == 14) ? is_res_val(vh, vl) :
  (typ == 15) ? is_ip46_val(vh, vl) :
  (typ == 16) ? is_masq_val(vh, vl) :
  (typ == 17) ? is_lla_val(vh, vl) : 0;

// States: 0=LINE_START, 1=COMMENT, 2=IN_SEC, 3=AFTER_SEC, 4=IN_KEY, 5=AFTER_KEY, 6=VAL_LEAD, 7=IN_VAL
fn step_byte(s:ints, i:int, len:int) -> ints =
  let p = rd(s, 2048) in
  let err = p / 131072 in
  let st = (p / 16384) % 8 in
  let csec = (p / 4096) % 4 in
  let seen = (p / 1024) % 4 in
  let cr = (p / 512) % 2 in
  let wsp = (p / 256) % 2 in
  let bw = (p / 128) % 2 in
  let kc = p % 128 in
  let mask = rd(s, 2049) in
  let kh = rd(s, 2050) in
  let vh = rd(s, 2051) in
  let m = rd(s, 2052) in
  let kl = m / 65536 in
  let vl = (m / 256) % 256 in
  let fl = m % 256 in
  let pbit = rd(s, 2056) in
  let active = (err == 0 && i < len) ? 1 : 0 in
  let is_eof = (err == 0 && i == len) ? 1 : 0 in
  let b = (active == 1) ? rdi(s, i) : 10 in
  let bad_ctrl = (active == 1 && is_ctrl_bad(b) == 1) ? 1 : 0 in
  let bad_cr = (active == 1 && cr == 1 && b != 10) ? 1 : 0 in
  let eof_cr = (is_eof == 1 && cr == 1) ? 1 : 0 in
  let is_cr = (active == 1 && b == 13) ? 1 : 0 in
  let is_lf = (b == 10 && (active == 1 || is_eof == 1)) ? 1 : 0 in
  let n_err0 = (bad_ctrl == 1 || bad_cr == 1 || eof_cr == 1) ? 2 : 0 in

  let e_fin =
    (st == 0 || st == 1 || st == 3) ? 0 :
    (st == 2) ? 3 :
    (st == 4 || st == 5) ? 6 :
    (st == 6) ? 9 :
    (st == 7) ? (
      let typ = lookup_key_typ(kh, kl) in
      (check_val(typ, vh, vl, fl, bw) == 1) ? 0 : 10
    ) : 0 in
  let fin_kc = (st == 7 && e_fin == 0 && kc < 127) ? (kc + 1) : kc in
  let fin_mask = (st == 7 && e_fin == 0 && pbit > 0) ? (mask + pbit) : mask in

  let ws = is_ws(b) in
  let a = is_alnum(b) in
  let s0_err = (ws == 1 || b == 35 || b == 59 || b == 91) ? 0 : ((csec == 0) ? 6 : 0) in
  let s0_st = (ws == 1) ? 0 : ((b == 35 || b == 59) ? 1 : ((b == 91) ? 2 : 4)) in
  let s0_kh = (s0_st == 4) ? hstep(0, b) : 0 in
  let s0_kl = (s0_st == 4) ? 1 : 0 in

  let s2_close = (b == 93) ? 1 : 0 in
  let s2_sid = (s2_close == 1) ? lookup_sec(kh, kl) : 0 in
  let s2_sbit = (s2_sid == 1) ? 1 : ((s2_sid == 2) ? 2 : 0) in
  let s2_dup = (s2_sbit > 0 && ((seen / s2_sbit) % 2) == 1) ? 1 : 0 in
  let s2_err = (s2_close == 1) ? ((kl == 0) ? 3 : ((s2_sid == 0) ? 4 : ((s2_dup == 1) ? 5 : 0))) : ((is_alpha(b) == 1 || is_digit(b) == 1) ? 0 : 3) in
  let s2_st = (s2_close == 1) ? 3 : 2 in
  let s2_csec = (s2_close == 1 && s2_err == 0) ? s2_sid : csec in
  let s2_seen = (s2_close == 1 && s2_err == 0) ? (seen + s2_sbit) : seen in
  let s2_kh = (s2_close == 0) ? hstep(kh, b) : 0 in
  let s2_kl = (s2_close == 0) ? (kl + 1) : 0 in

  let s3_err = (ws == 1) ? 0 : 3 in

  // Stage pending key bit in slot 2056 before flushing into seen mask
  let s4_eq = (b == 61) ? 1 : 0 in
  let s4_bit = (s4_eq == 1 || ws == 1) ? lookup_key_bit(kh, kl) : 0 in
  let s4_ksec = (s4_eq == 1 || ws == 1) ? lookup_key_sec(kh, kl) : 0 in
  let s4_dup = (s4_bit > 0 && ((mask / s4_bit) % 2) == 1) ? 1 : 0 in
  let s4_err = (s4_eq == 1 || ws == 1) ? ((s4_bit == 0 || s4_ksec != csec) ? 7 : ((s4_dup == 1) ? 8 : 0)) : ((a == 1) ? 0 : 6) in
  let s4_st = (s4_eq == 1) ? 6 : ((ws == 1) ? 5 : 4) in
  let s4_pbit = ((s4_eq == 1 || ws == 1) && s4_err == 0) ? s4_bit : pbit in
  let s4_kh = (s4_eq == 0 && ws == 0) ? hstep(kh, b) : kh in
  let s4_kl = (s4_eq == 0 && ws == 0) ? (kl + 1) : kl in

  let s5_err = (ws == 1 || b == 61) ? 0 : 6 in
  let s5_st = (b == 61) ? 6 : 5 in

  let s6_st = (ws == 1) ? 6 : 7 in
  let s6_vh = (ws == 0) ? hstep(0, b) : 0 in
  let s6_vl = (ws == 0) ? 1 : 0 in
  let s6_fl = (ws == 0) ? ((is_url_ch(b) == 1) ? 0 : 1) : 0 in

  let s7_wsp = (ws == 1) ? 1 : wsp in
  let s7_bw = (ws == 0 && wsp == 1) ? 1 : bw in
  let s7_vh = (ws == 0) ? hstep(vh, b) : vh in
  let s7_vl = (ws == 0) ? (vl + 1) : vl in
  let s7_fl = (ws == 0) ? (((fl % 2) == 0 && is_url_ch(b) == 1) ? 0 : 1) : fl in

  let r_err = (st == 0) ? s0_err : ((st == 2) ? s2_err : ((st == 3) ? s3_err : ((st == 4) ? s4_err : ((st == 5) ? s5_err : 0)))) in
  let r_st = (st == 0) ? s0_st : ((st == 1) ? 1 : ((st == 2) ? s2_st : ((st == 3) ? 3 : ((st == 4) ? s4_st : ((st == 5) ? s5_st : ((st == 6) ? s6_st : 7)))))) in
  let r_csec = (st == 2) ? s2_csec : csec in
  let r_seen = (st == 2) ? s2_seen : seen in
  let r_wsp = (st == 7) ? s7_wsp : 0 in
  let r_bw = (st == 7) ? s7_bw : 0 in
  let r_pbit = (st == 4) ? s4_pbit : pbit in
  let r_kh = (st == 0) ? s0_kh : ((st == 2) ? s2_kh : ((st == 4) ? s4_kh : kh)) in
  let r_kl = (st == 0) ? s0_kl : ((st == 2) ? s2_kl : ((st == 4) ? s4_kl : kl)) in
  let r_vh = (st == 6) ? s6_vh : ((st == 7) ? s7_vh : 0) in
  let r_vl = (st == 6) ? s6_vl : ((st == 7) ? s7_vl : 0) in
  let r_fl = (st == 6) ? s6_fl : ((st == 7) ? s7_fl : 0) in

  let do_skip = (active == 0 && is_eof == 0) ? 1 : 0 in
  let n_err = (do_skip == 1) ? err : ((n_err0 != 0) ? n_err0 : ((is_cr == 1) ? 0 : ((is_lf == 1) ? e_fin : r_err))) in
  let n_st = (do_skip == 1) ? st : ((is_cr == 1) ? st : ((is_lf == 1) ? 0 : r_st)) in
  let n_csec = (do_skip == 1 || is_cr == 1 || is_lf == 1) ? csec : r_csec in
  let n_seen = (do_skip == 1 || is_cr == 1 || is_lf == 1) ? seen : r_seen in
  let n_cr = (do_skip == 1) ? cr : ((is_cr == 1) ? 1 : 0) in
  let n_wsp = (do_skip == 1 || is_cr == 1 || is_lf == 1) ? 0 : r_wsp in
  let n_bw = (do_skip == 1 || is_cr == 1 || is_lf == 1) ? 0 : r_bw in
  let n_kc = (do_skip == 1 || is_cr == 1) ? kc : ((is_lf == 1) ? fin_kc : kc) in
  let n_mask = (do_skip == 1 || is_cr == 1) ? mask : ((is_lf == 1) ? fin_mask : mask) in
  let n_pbit = (do_skip == 1 || is_cr == 1) ? pbit : ((is_lf == 1) ? 0 : r_pbit) in
  let n_kh = (do_skip == 1 || is_cr == 1) ? kh : ((is_lf == 1) ? 0 : r_kh) in
  let n_kl = (do_skip == 1 || is_cr == 1) ? kl : ((is_lf == 1) ? 0 : r_kl) in
  let n_vh = (do_skip == 1 || is_cr == 1) ? vh : ((is_lf == 1) ? 0 : r_vh) in
  let n_vl = (do_skip == 1 || is_cr == 1) ? vl : ((is_lf == 1) ? 0 : r_vl) in
  let n_fl = (do_skip == 1 || is_cr == 1) ? fl : ((is_lf == 1) ? 0 : r_fl) in

  let w0 = wr(s, 2048, pack_fsm(n_err, n_st, n_csec, n_seen, n_cr, n_wsp, n_bw, n_kc)) in
  let w1 = wr(w0, 2049, n_mask) in
  let w2 = wr(w1, 2050, n_kh) in
  let w3 = wr(w2, 2051, n_vh) in
  let w4 = wr(w3, 2052, pack_meta(n_kl, n_vl, n_fl)) in
  wr(w4, 2056, n_pbit);

fn validate(s:ints) -> ints =
  let len = rd(s, 2055) in
  let r0 = wr(wr(wr(wr(wr(wr(s, 2048, 0), 2049, 0), 2050, 0), 2051, 0), 2052, 0), 2056, 0) in
  let rlen = (len <= 0 || len > 256) ? 0 : len in
  let r1 = iterate(step_byte, 128, r0, rlen) in
  let p = rd(r1, 2048) in
  let err = p / 131072 in
  let seen = (p / 1024) % 4 in
  let kc = p % 128 in
  let final_err = (len <= 0 || len > 256) ? 1 : ((err != 0) ? err : ((seen == 0 || kc == 0) ? 11 : 0)) in
  wr(r1, 2054, final_err);

fn load_t0(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 76), 1026, 76), 1027, 68) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 93), 1030, 10), 1031, 69) in
  let a2 = wr(wr(wr(wr(a1, 1032, 109), 1033, 105), 1034, 116), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 76), 1037, 68), 1038, 80), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 121), 1041, 101), 1042, 115), 1043, 10) in
  wr(a4, 2055, 20);

fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 76), 1026, 76), 1027, 68) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 93), 1030, 10), 1031, 69) in
  let a2 = wr(wr(wr(wr(a1, 1032, 109), 1033, 105), 1034, 116), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 76), 1037, 68), 1038, 80), 1039, 61) in
  let a4 = wr(wr(wr(a3, 1040, 110), 1041, 111), 1042, 10) in
  wr(a4, 2055, 19);

fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 76), 1026, 76), 1027, 68) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 93), 1030, 10), 1031, 69) in
  let a2 = wr(wr(wr(wr(a1, 1032, 109), 1033, 105), 1034, 116), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 76), 1037, 68), 1038, 80), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 101), 1042, 97), 1043, 114) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 115), 1046, 116), 1047, 45) in
  let a6 = wr(wr(wr(wr(a5, 1048, 98), 1049, 114), 1050, 105), 1051, 100) in
  let a7 = wr(wr(wr(a6, 1052, 103), 1053, 101), 1054, 10) in
  wr(a7, 2055, 31);

fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 76), 1026, 76), 1027, 68) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 93), 1030, 10), 1031, 69) in
  let a2 = wr(wr(wr(wr(a1, 1032, 109), 1033, 105), 1034, 116), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 76), 1037, 68), 1038, 80), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 111), 1042, 110), 1043, 45) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 112), 1046, 109), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 45), 1049, 98), 1050, 114), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 100), 1053, 103), 1054, 101), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 76), 1026, 76), 1027, 68) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 93), 1030, 10), 1031, 69) in
  let a2 = wr(wr(wr(wr(a1, 1032, 109), 1033, 105), 1034, 116), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 76), 1037, 68), 1038, 80), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 117), 1042, 115), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 109), 1046, 101), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 45), 1049, 98), 1050, 114), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 100), 1053, 103), 1054, 101), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 76), 1026, 76), 1027, 68) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 93), 1030, 10), 1031, 77) in
  let a2 = wr(wr(wr(wr(a1, 1032, 85), 1033, 68), 1034, 85), 1035, 82) in
  let a3 = wr(wr(wr(wr(a2, 1036, 76), 1037, 61), 1038, 104), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 112), 1042, 115), 1043, 58) in
  let a5 = wr(wr(wr(wr(a4, 1044, 47), 1045, 47), 1046, 101), 1047, 120) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 109), 1050, 112), 1051, 108) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 46), 1054, 111), 1055, 114) in
  let a8 = wr(wr(wr(wr(a7, 1056, 103), 1057, 47), 1058, 109), 1059, 117) in
  let a9 = wr(wr(a8, 1060, 100), 1061, 10) in
  wr(a9, 2055, 38);

fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 80), 1038, 61), 1039, 121) in
  let a4 = wr(wr(wr(a3, 1040, 101), 1041, 115), 1042, 10) in
  wr(a4, 2055, 19);

fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 80), 1038, 61), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 117), 1042, 116), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 115), 1046, 45), 1047, 111) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 108), 1050, 121), 1051, 10) in
  wr(a6, 2055, 28);

fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 77), 1037, 78), 1038, 82), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 121), 1041, 101), 1042, 115), 1043, 10) in
  wr(a4, 2055, 20);

fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 77), 1037, 78), 1038, 82), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 101), 1042, 115), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 108), 1045, 118), 1046, 101), 1047, 10) in
  wr(a5, 2055, 24);

fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 77), 1035, 117) in
  let a3 = wr(wr(wr(wr(a2, 1036, 108), 1037, 116), 1038, 105), 1039, 99) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 115), 1042, 116), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 78), 1045, 83), 1046, 61), 1047, 110) in
  let a6 = wr(wr(a5, 1048, 111), 1049, 10) in
  wr(a6, 2055, 26);

fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 77), 1035, 117) in
  let a3 = wr(wr(wr(wr(a2, 1036, 108), 1037, 116), 1038, 105), 1039, 99) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 115), 1042, 116), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 78), 1045, 83), 1046, 61), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 115), 1050, 111), 1051, 108) in
  let a7 = wr(wr(wr(a6, 1052, 118), 1053, 101), 1054, 10) in
  wr(a7, 2055, 31);

fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 73), 1035, 80) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 111), 1038, 114), 1039, 119) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 114), 1042, 100), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 121), 1045, 101), 1046, 115), 1047, 10) in
  wr(a5, 2055, 24);

fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 73), 1035, 80) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 111), 1038, 114), 1039, 119) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 114), 1042, 100), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 112), 1046, 118), 1047, 52) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 73), 1035, 80) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 111), 1038, 114), 1039, 119) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 114), 1042, 100), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 112), 1046, 118), 1047, 54) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 73), 1035, 80) in
  let a3 = wr(wr(wr(wr(a2, 1036, 77), 1037, 97), 1038, 115), 1039, 113) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 101), 1042, 114), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 100), 1045, 101), 1046, 61), 1047, 98) in
  let a6 = wr(wr(wr(wr(a5, 1048, 111), 1049, 116), 1050, 104), 1051, 10) in
  wr(a6, 2055, 28);

fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 73), 1035, 80) in
  let a3 = wr(wr(wr(wr(a2, 1036, 77), 1037, 97), 1038, 115), 1039, 113) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 101), 1042, 114), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 100), 1045, 101), 1046, 61), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 112), 1049, 118), 1050, 52), 1051, 10) in
  wr(a6, 2055, 28);

fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 73), 1035, 80) in
  let a3 = wr(wr(wr(wr(a2, 1036, 118), 1037, 54), 1038, 65), 1039, 99) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 101), 1042, 112), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 82), 1045, 65), 1046, 61), 1047, 102) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 108), 1050, 115), 1051, 101) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);

fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 68), 1035, 72) in
  let a3 = wr(wr(wr(wr(a2, 1036, 67), 1037, 80), 1038, 61), 1039, 121) in
  let a4 = wr(wr(wr(a3, 1040, 101), 1041, 115), 1042, 10) in
  wr(a4, 2055, 19);

fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 68), 1035, 72) in
  let a3 = wr(wr(wr(wr(a2, 1036, 67), 1037, 80), 1038, 61), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 112), 1041, 118), 1042, 52), 1043, 10) in
  wr(a4, 2055, 20);

fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 68), 1035, 72) in
  let a3 = wr(wr(wr(wr(a2, 1036, 67), 1037, 80), 1038, 61), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 112), 1041, 118), 1042, 54), 1043, 10) in
  wr(a4, 2055, 20);

fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 105) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 107), 1038, 76), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 97), 1042, 108), 1043, 65) in
  let a5 = wr(wr(wr(wr(a4, 1044, 100), 1045, 100), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 105), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 103), 1053, 61), 1054, 102), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 108), 1057, 108), 1058, 98), 1059, 97) in
  let a9 = wr(wr(wr(a8, 1060, 99), 1061, 107), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 67), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 102), 1038, 105), 1039, 103) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 114), 1042, 101), 1043, 87) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 116), 1046, 104), 1047, 111) in
  let a6 = wr(wr(wr(wr(a5, 1048, 117), 1049, 116), 1050, 67), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 114), 1053, 114), 1054, 105), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 61), 1058, 49), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 68), 1035, 101) in
  let a3 = wr(wr(wr(wr(a2, 1036, 102), 1037, 97), 1038, 117), 1039, 108) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 82), 1042, 111), 1043, 117) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 101), 1046, 79), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 68), 1049, 101), 1050, 118), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 99), 1053, 101), 1054, 61), 1055, 48) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 76), 1026, 76), 1027, 68) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 93), 1030, 10), 1031, 69) in
  let a2 = wr(wr(wr(wr(a1, 1032, 109), 1033, 105), 1034, 116), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 76), 1037, 68), 1038, 80), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 121), 1041, 101), 1042, 115), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 91), 1045, 78), 1046, 101), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 119), 1049, 111), 1050, 114), 1051, 107) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 76), 1055, 76) in
  let a8 = wr(wr(wr(wr(a7, 1056, 68), 1057, 80), 1058, 61), 1059, 121) in
  let a9 = wr(wr(wr(wr(a8, 1060, 101), 1061, 115), 1062, 10), 1063, 68) in
  let a10 = wr(wr(wr(wr(a9, 1064, 72), 1065, 67), 1066, 80), 1067, 61) in
  let a11 = wr(wr(wr(wr(a10, 1068, 121), 1069, 101), 1070, 115), 1071, 10) in
  wr(a11, 2055, 48);

fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 10), 1034, 91), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 76), 1037, 68), 1038, 80), 1039, 93) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 69), 1042, 109), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 76), 1046, 76), 1047, 68) in
  let a6 = wr(wr(wr(wr(a5, 1048, 80), 1049, 61), 1050, 116), 1051, 114) in
  let a7 = wr(wr(wr(a6, 1052, 117), 1053, 101), 1054, 10) in
  wr(a7, 2055, 31);

fn load_t26(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 59), 1025, 32), 1026, 115), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 105), 1030, 99), 1031, 111) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 111), 1034, 110), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 91), 1037, 78), 1038, 101), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 119), 1041, 111), 1042, 114), 1043, 107) in
  let a5 = wr(wr(wr(wr(a4, 1044, 93), 1045, 10), 1046, 73), 1047, 80) in
  let a6 = wr(wr(wr(wr(a5, 1048, 118), 1049, 54), 1050, 65), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 99), 1053, 101), 1054, 112), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 82), 1057, 65), 1058, 61), 1059, 121) in
  let a9 = wr(wr(wr(a8, 1060, 101), 1061, 115), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t27(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 13), 1034, 10), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 76), 1037, 68), 1038, 80), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 111), 1042, 13), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 76), 1046, 77), 1047, 78) in
  let a6 = wr(wr(wr(wr(a5, 1048, 82), 1049, 61), 1050, 110), 1051, 111) in
  let a7 = wr(wr(a6, 1052, 13), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t28(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 32), 1025, 32), 1026, 91), 1027, 78) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 116), 1030, 119), 1031, 111) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 107), 1034, 93), 1035, 32) in
  let a3 = wr(wr(wr(wr(a2, 1036, 32), 1037, 10), 1038, 32), 1039, 32) in
  let a4 = wr(wr(wr(wr(a3, 1040, 68), 1041, 72), 1042, 67), 1043, 80) in
  let a5 = wr(wr(wr(wr(a4, 1044, 32), 1045, 61), 1046, 32), 1047, 121) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 115), 1050, 32), 1051, 32) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);

fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 80), 1038, 61), 1039, 121) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 115), 1042, 10), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 35), 1045, 32), 1046, 116), 1047, 97) in
  let a6 = wr(wr(wr(a5, 1048, 105), 1049, 108), 1050, 10) in
  wr(a6, 2055, 27);

fn load_t30(s:ints) -> ints =
  wr(s, 2055, 0);

fn load_t31(s:ints) -> ints =
  wr(s, 2055, 262);

fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 80), 1038, 61), 1039, 121) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 115), 1042, 1), 1043, 10) in
  wr(a4, 2055, 20);

fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 80), 1038, 61), 1039, 121) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 115), 1042, 127), 1043, 10) in
  wr(a4, 2055, 20);

fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 13), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 80), 1038, 61), 1039, 121) in
  let a4 = wr(wr(wr(a3, 1040, 101), 1041, 115), 1042, 10) in
  wr(a4, 2055, 19);

fn load_t35(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 80), 1038, 61), 1039, 121) in
  let a4 = wr(wr(wr(a3, 1040, 101), 1041, 115), 1042, 13) in
  wr(a4, 2055, 19);

fn load_t36(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 76), 1026, 76), 1027, 68) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 10), 1030, 69), 1031, 109) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 116), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 80), 1038, 61), 1039, 121) in
  let a4 = wr(wr(wr(a3, 1040, 101), 1041, 115), 1042, 10) in
  wr(a4, 2055, 19);

fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 76), 1026, 76), 1027, 68) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 93), 1030, 101), 1031, 120) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 114), 1034, 97), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 69), 1037, 109), 1038, 105), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 76), 1042, 68), 1043, 80) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 121), 1046, 101), 1047, 115) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10), 1027, 69) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 105), 1030, 116), 1031, 76) in
  let a2 = wr(wr(wr(wr(a1, 1032, 76), 1033, 68), 1034, 80), 1035, 61) in
  let a3 = wr(wr(wr(wr(a2, 1036, 121), 1037, 101), 1038, 115), 1039, 10) in
  wr(a3, 2055, 16);

fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 118), 1030, 52), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 76), 1034, 76), 1035, 68) in
  let a3 = wr(wr(wr(wr(a2, 1036, 80), 1037, 61), 1038, 121), 1039, 101) in
  let a4 = wr(wr(a3, 1040, 115), 1041, 10) in
  wr(a4, 2055, 18);

fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 76), 1026, 76), 1027, 68) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 93), 1030, 10), 1031, 69) in
  let a2 = wr(wr(wr(wr(a1, 1032, 109), 1033, 105), 1034, 116), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 76), 1037, 68), 1038, 80), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 121), 1041, 101), 1042, 115), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 91), 1045, 76), 1046, 76), 1047, 68) in
  let a6 = wr(wr(wr(a5, 1048, 80), 1049, 93), 1050, 10) in
  wr(a6, 2055, 27);

fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 69), 1025, 109), 1026, 105), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 76), 1029, 76), 1030, 68), 1031, 80) in
  let a2 = wr(wr(wr(wr(a1, 1032, 61), 1033, 121), 1034, 101), 1035, 115) in
  let a3 = wr(a2, 1036, 10) in
  wr(a3, 2055, 13);

fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(a2, 1036, 68), 1037, 80), 1038, 10) in
  wr(a3, 2055, 15);

fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 61), 1035, 121) in
  let a3 = wr(wr(wr(a2, 1036, 101), 1037, 115), 1038, 10) in
  wr(a3, 2055, 15);

fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 85), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 110), 1038, 111), 1039, 119) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 75), 1042, 101), 1043, 121) in
  let a5 = wr(wr(wr(a4, 1044, 61), 1045, 49), 1046, 10) in
  wr(a5, 2055, 23);

fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 69), 1035, 109) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 116), 1038, 76), 1039, 76) in
  let a4 = wr(wr(wr(wr(a3, 1040, 68), 1041, 80), 1042, 61), 1043, 121) in
  let a5 = wr(wr(wr(a4, 1044, 101), 1045, 115), 1046, 10) in
  wr(a5, 2055, 23);

fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 80), 1038, 61), 1039, 121) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 115), 1042, 10), 1043, 76) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 68), 1046, 80), 1047, 61) in
  let a6 = wr(wr(wr(a5, 1048, 110), 1049, 111), 1050, 10) in
  wr(a6, 2055, 27);

fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 80), 1038, 61), 1039, 10) in
  wr(a3, 2055, 16);

fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 76), 1026, 76), 1027, 68) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 93), 1030, 10), 1031, 69) in
  let a2 = wr(wr(wr(wr(a1, 1032, 109), 1033, 105), 1034, 116), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 76), 1037, 68), 1038, 80), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 109), 1041, 97), 1042, 121), 1043, 98) in
  let a5 = wr(wr(a4, 1044, 101), 1045, 10) in
  wr(a5, 2055, 22);

fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 76), 1026, 76), 1027, 68) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 93), 1030, 10), 1031, 77) in
  let a2 = wr(wr(wr(wr(a1, 1032, 85), 1033, 68), 1034, 85), 1035, 82) in
  let a3 = wr(wr(wr(wr(a2, 1036, 76), 1037, 61), 1038, 115), 1039, 104) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 114), 1042, 116), 1043, 10) in
  wr(a4, 2055, 20);

fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 80), 1038, 61), 1039, 97) in
  let a4 = wr(wr(wr(a3, 1040, 108), 1041, 108), 1042, 10) in
  wr(a4, 2055, 19);

fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 76) in
  let a3 = wr(wr(wr(wr(a2, 1036, 77), 1037, 78), 1038, 82), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 98), 1041, 111), 1042, 116), 1043, 104) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);

fn load_t52(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 73), 1035, 80) in
  let a3 = wr(wr(wr(wr(a2, 1036, 77), 1037, 97), 1038, 115), 1039, 113) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 101), 1042, 114), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 100), 1045, 101), 1046, 61), 1047, 109) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 121), 1050, 98), 1051, 101) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);

fn load_t53(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 73), 1035, 80) in
  let a3 = wr(wr(wr(wr(a2, 1036, 118), 1037, 54), 1038, 65), 1039, 99) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 101), 1042, 112), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 82), 1045, 65), 1046, 61), 1047, 109) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 121), 1050, 98), 1051, 101) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);

fn load_t54(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 119), 1029, 111), 1030, 114), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 76), 1035, 105) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 107), 1038, 76), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 97), 1042, 108), 1043, 65) in
  let a5 = wr(wr(wr(wr(a4, 1044, 100), 1045, 100), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 105), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 103), 1053, 61), 1054, 110), 1055, 111) in
  let a8 = wr(wr(wr(a7, 1056, 110), 1057, 101), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t55(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 76), 1026, 76), 1027, 68) in
  let a1 = wr(wr(wr(a0, 1028, 80), 1029, 93), 1030, 10) in
  wr(a1, 2055, 7);

fn load_test(s:ints, t:int) -> ints = ((t <= 27) ? ((t <= 13) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? load_t0(s) : load_t1(s)) : ((t <= 2) ? load_t2(s) : load_t3(s))) : ((t <= 5) ? ((t <= 4) ? load_t4(s) : load_t5(s)) : load_t6(s))) : ((t <= 10) ? ((t <= 8) ? ((t <= 7) ? load_t7(s) : load_t8(s)) : ((t <= 9) ? load_t9(s) : load_t10(s))) : ((t <= 12) ? ((t <= 11) ? load_t11(s) : load_t12(s)) : load_t13(s)))) : ((t <= 20) ? ((t <= 17) ? ((t <= 15) ? ((t <= 14) ? load_t14(s) : load_t15(s)) : ((t <= 16) ? load_t16(s) : load_t17(s))) : ((t <= 19) ? ((t <= 18) ? load_t18(s) : load_t19(s)) : load_t20(s))) : ((t <= 24) ? ((t <= 22) ? ((t <= 21) ? load_t21(s) : load_t22(s)) : ((t <= 23) ? load_t23(s) : load_t24(s))) : ((t <= 26) ? ((t <= 25) ? load_t25(s) : load_t26(s)) : load_t27(s))))) : ((t <= 41) ? ((t <= 34) ? ((t <= 31) ? ((t <= 29) ? ((t <= 28) ? load_t28(s) : load_t29(s)) : ((t <= 30) ? load_t30(s) : load_t31(s))) : ((t <= 33) ? ((t <= 32) ? load_t32(s) : load_t33(s)) : load_t34(s))) : ((t <= 38) ? ((t <= 36) ? ((t <= 35) ? load_t35(s) : load_t36(s)) : ((t <= 37) ? load_t37(s) : load_t38(s))) : ((t <= 40) ? ((t <= 39) ? load_t39(s) : load_t40(s)) : load_t41(s)))) : ((t <= 48) ? ((t <= 45) ? ((t <= 43) ? ((t <= 42) ? load_t42(s) : load_t43(s)) : ((t <= 44) ? load_t44(s) : load_t45(s))) : ((t <= 47) ? ((t <= 46) ? load_t46(s) : load_t47(s)) : load_t48(s))) : ((t <= 52) ? ((t <= 50) ? ((t <= 49) ? load_t49(s) : load_t50(s)) : ((t <= 51) ? load_t51(s) : load_t52(s))) : ((t <= 54) ? ((t <= 53) ? load_t53(s) : load_t54(s)) : load_t55(s))))));
fn exp_code(t:int) -> int = ((t <= 27) ? ((t <= 13) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? 0 : 0) : ((t <= 2) ? 0 : 0)) : ((t <= 5) ? ((t <= 4) ? 0 : 0) : 0)) : ((t <= 10) ? ((t <= 8) ? ((t <= 7) ? 0 : 0) : ((t <= 9) ? 0 : 0)) : ((t <= 12) ? ((t <= 11) ? 0 : 0) : 0))) : ((t <= 20) ? ((t <= 17) ? ((t <= 15) ? ((t <= 14) ? 0 : 0) : ((t <= 16) ? 0 : 0)) : ((t <= 19) ? ((t <= 18) ? 0 : 0) : 0)) : ((t <= 24) ? ((t <= 22) ? ((t <= 21) ? 0 : 0) : ((t <= 23) ? 0 : 0)) : ((t <= 26) ? ((t <= 25) ? 0 : 0) : 0)))) : ((t <= 41) ? ((t <= 34) ? ((t <= 31) ? ((t <= 29) ? ((t <= 28) ? 0 : 0) : ((t <= 30) ? 1 : 1)) : ((t <= 33) ? ((t <= 32) ? 2 : 2) : 2)) : ((t <= 38) ? ((t <= 36) ? ((t <= 35) ? 2 : 3) : ((t <= 37) ? 3 : 3)) : ((t <= 40) ? ((t <= 39) ? 4 : 5) : 6))) : ((t <= 48) ? ((t <= 45) ? ((t <= 43) ? ((t <= 42) ? 6 : 6) : ((t <= 44) ? 7 : 7)) : ((t <= 47) ? ((t <= 46) ? 8 : 9) : 10)) : ((t <= 52) ? ((t <= 50) ? ((t <= 49) ? 10 : 10) : ((t <= 51) ? 10 : 10)) : ((t <= 54) ? ((t <= 53) ? 10 : 10) : 11)))));

fn run_test(s:ints, t:int, total:int) -> ints =
  let s1 = load_test(s, t) in
  let s2 = validate(s1) in
  let actual = rd(s2, 2054) in
  let exp = exp_code(t) in
  let pc = rd(s2, 1) in
  let npc = (actual == exp) ? (pc + 1) : pc in
  let s3 = wr(s2, 16 + t, actual) in
  wr(s3, 1, npc);

fn main(s:ints) -> ints =
  let s0 = wr(wr(wr(wr(wr(s, 0, 1280066640), 1, 0), 2, 56), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 56, s0, 56) in
  let passed = rd(s1, 1) in
  let ok = (passed == 56) ? 1 : 0 in
  let err = (passed == 56) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
