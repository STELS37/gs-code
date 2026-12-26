// Pure-GS zero-libc systemd.network(5) [TokenBucketFilter]/[TrafficControlQueueingDiscipline] validator.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x54435442 ("TCTB"), pass_count, total_tests=52, ok_flag, err_flag]
//   16..67     : per-test actual error code (0=valid, 1..11=error)
//   1024..1279 : scratch config input buffer (max 256 bytes)
//   2048..2056 : packed FSM state slots (2056=staged pending key bit)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_alpha(b:int) -> int = ((b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;
fn is_alnum(b:int) -> int = (is_alpha(b) == 1 || is_digit(b) == 1) ? 1 : 0;
fn is_hex(b:int) -> int = (is_digit(b) == 1 || (b >= 65 && b <= 70) || (b >= 97 && b <= 102)) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;
fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

fn lookup_sec(h:int, l:int) -> int = ((l == 17 && h == 31484782) ? 1 : ((l == 32 && h == 19995156) ? 2 : 0));
fn lookup_key_bit(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 1 : ((l == 6 && h == 6775816) ? 2 : ((l == 4 && h == 2539776) ? 4 : ((l == 5 && h == 30996775) ? 8 : ((l == 10 && h == 19170768) ? 16 : ((l == 10 && h == 10150297) ? 32 : ((l == 8 && h == 15514495) ? 64 : ((l == 8 && h == 22257022) ? 128 : 0))))))));
fn lookup_key_sec(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 3 : ((l == 6 && h == 6775816) ? 3 : ((l == 4 && h == 2539776) ? 1 : ((l == 5 && h == 30996775) ? 1 : ((l == 10 && h == 19170768) ? 1 : ((l == 10 && h == 10150297) ? 1 : ((l == 8 && h == 15514495) ? 1 : ((l == 8 && h == 22257022) ? 1 : 0))))))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 10 : ((l == 6 && h == 6775816) ? 11 : ((l == 4 && h == 2539776) ? 12 : ((l == 5 && h == 30996775) ? 12 : ((l == 10 && h == 19170768) ? 12 : ((l == 10 && h == 10150297) ? 12 : ((l == 8 && h == 15514495) ? 12 : ((l == 8 && h == 22257022) ? 12 : 0))))))));
fn is_parent_kw(h:int, l:int) -> int = ((l == 4 && h == 3506402) ? 1 : ((l == 7 && h == 387211) ? 1 : ((l == 6 && h == 18316393) ? 1 : ((l == 6 && h == 3822852) ? 1 : 0))));

fn pack_fsm(err:int, st:int, csec:int, seen:int, cr:int, wsp:int, bw:int, kc:int) -> int =
  err * 131072 + st * 16384 + csec * 4096 + seen * 1024 + cr * 512 + wsp * 256 + bw * 128 + kc;

fn pack_meta(kl:int, vl:int, fl:int) -> int = kl * 65536 + vl * 256 + fl;

// flags: 1=hexcol_bad, 2=qty_bad, 4=first_digit, 8=has_colon
fn check_val(typ:int, vh:int, vl:int, fl:int, bw:int) -> int =
  let hc_bad = fl % 2 in
  let q_bad = (fl / 2) % 2 in
  let fdig = (fl / 4) % 2 in
  let hcol = (fl / 8) % 2 in
  let is_hdl = (hc_bad == 0 && vl >= 2 && vl <= 9) ? 1 : 0 in
  (vl <= 0 || bw != 0) ? 0 :
  (typ == 10) ? ((is_parent_kw(vh, vl) == 1 || (is_hdl == 1 && hcol == 1)) ? 1 : 0) :
  (typ == 11) ? is_hdl :
  (typ == 12) ? ((q_bad == 0 && fdig == 1 && vl >= 1 && vl <= 16) ? 1 : 0) : 0;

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
  let d = is_digit(b) in
  let a = is_alnum(b) in
  let hx = is_hex(b) in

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

  let s4_eq = (b == 61) ? 1 : 0 in
  let s4_bit = (s4_eq == 1 || ws == 1) ? lookup_key_bit(kh, kl) : 0 in
  let s4_ksec = (s4_eq == 1 || ws == 1) ? lookup_key_sec(kh, kl) : 0 in
  let s4_sec_ok = (s4_ksec == 3 || s4_ksec == csec) ? 1 : 0 in
  let s4_dup = (s4_bit > 0 && ((mask / s4_bit) % 2) == 1) ? 1 : 0 in
  let s4_err = (s4_eq == 1 || ws == 1) ? ((s4_bit == 0 || s4_sec_ok == 0) ? 7 : ((s4_dup == 1) ? 8 : 0)) : ((a == 1) ? 0 : 6) in
  let s4_st = (s4_eq == 1) ? 6 : ((ws == 1) ? 5 : 4) in
  let s4_pbit = ((s4_eq == 1 || ws == 1) && s4_err == 0) ? s4_bit : pbit in
  let s4_kh = (s4_eq == 0 && ws == 0) ? hstep(kh, b) : kh in
  let s4_kl = (s4_eq == 0 && ws == 0) ? (kl + 1) : kl in

  let s5_err = (ws == 1 || b == 61) ? 0 : 6 in
  let s5_st = (b == 61) ? 6 : 5 in

  let s6_st = (ws == 1) ? 6 : 7 in
  let s6_vh = (ws == 0) ? hstep(0, b) : 0 in
  let s6_vl = (ws == 0) ? 1 : 0 in
  let s6_fl = (ws == 0) ? (
    let fv_hc = (hx == 1 || b == 58) ? 0 : 1 in
    let fv_q = (a == 1) ? 0 : 1 in
    let fv_fd = d in
    let fv_col = (b == 58) ? 1 : 0 in
    fv_hc + fv_q * 2 + fv_fd * 4 + fv_col * 8
  ) : 0 in

  let hc_bad = fl % 2 in
  let q_bad = (fl / 2) % 2 in
  let fdig = (fl / 4) % 2 in
  let hcol = (fl / 8) % 2 in
  let v_fl =
    ((hc_bad == 0 && (hx == 1 || b == 58)) ? 0 : 1) +
    ((q_bad == 0 && a == 1) ? 0 : 1) * 2 +
    fdig * 4 +
    ((hcol == 1 || b == 58) ? 1 : 0) * 8 in

  let s7_wsp = (ws == 1) ? 1 : wsp in
  let s7_bw = (ws == 0 && wsp == 1) ? 1 : bw in
  let s7_vh = (ws == 0) ? hstep(vh, b) : vh in
  let s7_vl = (ws == 0) ? (vl + 1) : vl in
  let s7_fl = (ws == 0) ? v_fl : fl in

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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 111), 1054, 116), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 110), 1053, 103), 1054, 114), 1055, 101) in
  let a8 = wr(wr(wr(a7, 1056, 115), 1057, 115), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 108), 1053, 115), 1054, 97), 1055, 99) in
  let a8 = wr(wr(a7, 1056, 116), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 103), 1053, 114), 1054, 101), 1055, 115) in
  let a8 = wr(wr(a7, 1056, 115), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 49) in
  let a7 = wr(wr(wr(a6, 1052, 58), 1053, 48), 1054, 10) in
  wr(a7, 2055, 31);

fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 97), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 101), 1050, 61), 1051, 48) in
  let a7 = wr(wr(wr(wr(a6, 1052, 48), 1053, 48), 1054, 49), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 97), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 101), 1050, 61), 1051, 49) in
  let a7 = wr(wr(wr(a6, 1052, 58), 1053, 48), 1054, 10) in
  wr(a7, 2055, 31);

fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 82), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 49), 1050, 48), 1051, 77) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);

fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 82), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 49), 1050, 48), 1051, 48) in
  let a7 = wr(wr(wr(wr(a6, 1052, 48), 1053, 48), 1054, 48), 1055, 48) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 66), 1045, 117), 1046, 114), 1047, 115) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 61), 1050, 51), 1051, 50) in
  let a7 = wr(wr(a6, 1052, 75), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 99), 1050, 121), 1051, 83) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 99), 1054, 61), 1055, 53) in
  let a8 = wr(wr(wr(wr(a7, 1056, 48), 1057, 109), 1058, 115), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 99), 1050, 121), 1051, 83) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 99), 1054, 61), 1055, 49) in
  let a8 = wr(wr(a7, 1056, 115), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 105), 1046, 109), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 66), 1050, 121), 1051, 116) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 115), 1054, 61), 1055, 49) in
  let a8 = wr(wr(wr(wr(a7, 1056, 50), 1057, 56), 1058, 75), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 101), 1046, 97), 1047, 107) in
  let a6 = wr(wr(wr(wr(a5, 1048, 82), 1049, 97), 1050, 116), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 50), 1054, 48), 1055, 77) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 77), 1045, 84), 1046, 85), 1047, 66) in
  let a6 = wr(wr(wr(wr(a5, 1048, 121), 1049, 116), 1050, 101), 1051, 115) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 49), 1054, 53), 1055, 48) in
  let a8 = wr(wr(a7, 1056, 48), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 111), 1054, 116), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 82), 1057, 97), 1058, 116), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 49), 1062, 48), 1063, 77) in
  let a10 = wr(wr(wr(wr(a9, 1064, 10), 1065, 66), 1066, 117), 1067, 114) in
  let a11 = wr(wr(wr(wr(a10, 1068, 115), 1069, 116), 1070, 61), 1071, 51) in
  let a12 = wr(wr(wr(a11, 1072, 50), 1073, 75), 1074, 10) in
  wr(a12, 2055, 51);

fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 111), 1054, 116), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 82), 1057, 97), 1058, 116), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 53), 1062, 77), 1063, 10) in
  let a10 = wr(wr(wr(wr(a9, 1064, 76), 1065, 97), 1066, 116), 1067, 101) in
  let a11 = wr(wr(wr(wr(a10, 1068, 110), 1069, 99), 1070, 121), 1071, 83) in
  let a12 = wr(wr(wr(wr(a11, 1072, 101), 1073, 99), 1074, 61), 1075, 50) in
  let a13 = wr(wr(wr(wr(a12, 1076, 48), 1077, 109), 1078, 115), 1079, 10) in
  let a14 = wr(wr(wr(wr(a13, 1080, 80), 1081, 101), 1082, 97), 1083, 107) in
  let a15 = wr(wr(wr(wr(a14, 1084, 82), 1085, 97), 1086, 116), 1087, 101) in
  let a16 = wr(wr(wr(wr(a15, 1088, 61), 1089, 49), 1090, 48), 1091, 77) in
  let a17 = wr(a16, 1092, 10) in
  wr(a17, 2055, 69);

fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 97), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 101), 1050, 61), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 58), 1053, 49), 1054, 10), 1055, 76) in
  let a8 = wr(wr(wr(wr(a7, 1056, 105), 1057, 109), 1058, 105), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 66), 1061, 121), 1062, 116), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 115), 1065, 61), 1066, 54), 1067, 52) in
  let a11 = wr(wr(wr(wr(a10, 1068, 75), 1069, 10), 1070, 77), 1071, 84) in
  let a12 = wr(wr(wr(wr(a11, 1072, 85), 1073, 66), 1074, 121), 1075, 116) in
  let a13 = wr(wr(wr(wr(a12, 1076, 101), 1077, 115), 1078, 61), 1079, 57) in
  let a14 = wr(wr(wr(wr(a13, 1080, 48), 1081, 48), 1082, 48), 1083, 10) in
  wr(a14, 2055, 60);

fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 114), 1027, 97) in
  let a1 = wr(wr(wr(wr(a0, 1028, 102), 1029, 102), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 67), 1033, 111), 1034, 110), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 114), 1037, 111), 1038, 108), 1039, 81) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 101), 1042, 117), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 110), 1046, 103), 1047, 68) in
  let a6 = wr(wr(wr(wr(a5, 1048, 105), 1049, 115), 1050, 99), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 112), 1053, 108), 1054, 105), 1055, 110) in
  let a8 = wr(wr(wr(wr(a7, 1056, 101), 1057, 93), 1058, 10), 1059, 80) in
  let a9 = wr(wr(wr(wr(a8, 1060, 97), 1061, 114), 1062, 101), 1063, 110) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 61), 1066, 114), 1067, 111) in
  let a11 = wr(wr(wr(a10, 1068, 111), 1069, 116), 1070, 10) in
  wr(a11, 2055, 47);

fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 114), 1027, 97) in
  let a1 = wr(wr(wr(wr(a0, 1028, 102), 1029, 102), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 67), 1033, 111), 1034, 110), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 114), 1037, 111), 1038, 108), 1039, 81) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 101), 1042, 117), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 110), 1046, 103), 1047, 68) in
  let a6 = wr(wr(wr(wr(a5, 1048, 105), 1049, 115), 1050, 99), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 112), 1053, 108), 1054, 105), 1055, 110) in
  let a8 = wr(wr(wr(wr(a7, 1056, 101), 1057, 93), 1058, 10), 1059, 72) in
  let a9 = wr(wr(wr(wr(a8, 1060, 97), 1061, 110), 1062, 100), 1063, 108) in
  let a10 = wr(wr(wr(wr(a9, 1064, 101), 1065, 61), 1066, 48), 1067, 48) in
  let a11 = wr(wr(wr(a10, 1068, 48), 1069, 50), 1070, 10) in
  wr(a11, 2055, 47);

fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 114), 1027, 97) in
  let a1 = wr(wr(wr(wr(a0, 1028, 102), 1029, 102), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 67), 1033, 111), 1034, 110), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 114), 1037, 111), 1038, 108), 1039, 81) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 101), 1042, 117), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 110), 1046, 103), 1047, 68) in
  let a6 = wr(wr(wr(wr(a5, 1048, 105), 1049, 115), 1050, 99), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 112), 1053, 108), 1054, 105), 1055, 110) in
  let a8 = wr(wr(wr(wr(a7, 1056, 101), 1057, 93), 1058, 10), 1059, 80) in
  let a9 = wr(wr(wr(wr(a8, 1060, 97), 1061, 114), 1062, 101), 1063, 110) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 61), 1066, 114), 1067, 111) in
  let a11 = wr(wr(wr(wr(a10, 1068, 111), 1069, 116), 1070, 10), 1071, 72) in
  let a12 = wr(wr(wr(wr(a11, 1072, 97), 1073, 110), 1074, 100), 1075, 108) in
  let a13 = wr(wr(wr(wr(a12, 1076, 101), 1077, 61), 1078, 49), 1079, 48) in
  let a14 = wr(wr(a13, 1080, 58), 1081, 10) in
  wr(a14, 2055, 58);

fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 10), 1034, 91), 1035, 84) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 107), 1038, 101), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 66), 1041, 117), 1042, 99), 1043, 107) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 70), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 116), 1050, 101), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 82), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 116), 1057, 101), 1058, 61), 1059, 49) in
  let a9 = wr(wr(wr(a8, 1060, 48), 1061, 77), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 59), 1025, 32), 1026, 115), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 105), 1030, 99), 1031, 111) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 111), 1034, 110), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 91), 1037, 84), 1038, 111), 1039, 107) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 66), 1043, 117) in
  let a5 = wr(wr(wr(wr(a4, 1044, 99), 1045, 107), 1046, 101), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 70), 1049, 105), 1050, 108), 1051, 116) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 114), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 66), 1057, 117), 1058, 114), 1059, 115) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 61), 1062, 49), 1063, 54) in
  let a10 = wr(wr(a9, 1064, 75), 1065, 10) in
  wr(a10, 2055, 42);

fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 13) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 114), 1053, 111), 1054, 111), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 13), 1057, 10), 1058, 82), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 101), 1062, 61), 1063, 49) in
  let a10 = wr(wr(wr(wr(a9, 1064, 48), 1065, 77), 1066, 13), 1067, 10) in
  wr(a10, 2055, 44);

fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 32), 1025, 32), 1026, 91), 1027, 84) in
  let a1 = wr(wr(wr(wr(a0, 1028, 111), 1029, 107), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 66), 1033, 117), 1034, 99), 1035, 107) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 116), 1038, 70), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 116), 1042, 101), 1043, 114) in
  let a5 = wr(wr(wr(wr(a4, 1044, 93), 1045, 32), 1046, 32), 1047, 10) in
  let a6 = wr(wr(wr(wr(a5, 1048, 32), 1049, 32), 1050, 82), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 101), 1054, 32), 1055, 61) in
  let a8 = wr(wr(wr(wr(a7, 1056, 32), 1057, 49), 1058, 48), 1059, 77) in
  let a9 = wr(wr(wr(a8, 1060, 32), 1061, 32), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 82), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 49), 1050, 48), 1051, 77) in
  let a7 = wr(wr(wr(wr(a6, 1052, 10), 1053, 10), 1054, 35), 1055, 32) in
  let a8 = wr(wr(wr(wr(a7, 1056, 116), 1057, 97), 1058, 105), 1059, 108) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t26(s:ints) -> ints =
  wr(s, 2055, 0);

fn load_t27(s:ints) -> ints =
  wr(s, 2055, 272);

fn load_t28(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 82), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 49), 1050, 48), 1051, 77) in
  let a7 = wr(wr(a6, 1052, 1), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 82), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 49), 1050, 48), 1051, 77) in
  let a7 = wr(wr(a6, 1052, 127), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t30(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 13) in
  let a5 = wr(wr(wr(wr(a4, 1044, 82), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 49), 1050, 48), 1051, 77) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);

fn load_t31(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 82), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 49), 1050, 48), 1051, 77) in
  let a7 = wr(a6, 1052, 13) in
  wr(a7, 2055, 29);

fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 10), 1043, 82) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 116), 1046, 101), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 49), 1049, 48), 1050, 77), 1051, 10) in
  wr(a6, 2055, 28);

fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 120), 1045, 116), 1046, 114), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 10), 1049, 82), 1050, 97), 1051, 116) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 49), 1055, 48) in
  let a8 = wr(wr(a7, 1056, 77), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10), 1027, 82) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 116), 1030, 101), 1031, 61) in
  let a2 = wr(wr(wr(wr(a1, 1032, 49), 1033, 48), 1034, 77), 1035, 10) in
  wr(a2, 2055, 12);

fn load_t35(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 81), 1026, 68), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 115), 1029, 99), 1030, 93), 1031, 10) in
  let a2 = wr(wr(wr(wr(a1, 1032, 80), 1033, 97), 1034, 114), 1035, 101) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 116), 1038, 61), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 111), 1042, 116), 1043, 10) in
  wr(a4, 2055, 20);

fn load_t36(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 82), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 49), 1050, 48), 1051, 77) in
  let a7 = wr(wr(wr(wr(a6, 1052, 10), 1053, 91), 1054, 84), 1055, 111) in
  let a8 = wr(wr(wr(wr(a7, 1056, 107), 1057, 101), 1058, 110), 1059, 66) in
  let a9 = wr(wr(wr(wr(a8, 1060, 117), 1061, 99), 1062, 107), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 70), 1066, 105), 1067, 108) in
  let a11 = wr(wr(wr(wr(a10, 1068, 116), 1069, 101), 1070, 114), 1071, 93) in
  let a12 = wr(a11, 1072, 10) in
  wr(a12, 2055, 49);

fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 82), 1025, 97), 1026, 116), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 61), 1029, 49), 1030, 48), 1031, 77) in
  let a2 = wr(a1, 1032, 10) in
  wr(a2, 2055, 9);

fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 82), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 49), 1046, 48), 1047, 77) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 85), 1045, 110), 1046, 107), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 111), 1049, 119), 1050, 110), 1051, 75) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 121), 1054, 61), 1055, 49) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 114), 1027, 97) in
  let a1 = wr(wr(wr(wr(a0, 1028, 102), 1029, 102), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 67), 1033, 111), 1034, 110), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 114), 1037, 111), 1038, 108), 1039, 81) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 101), 1042, 117), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 110), 1046, 103), 1047, 68) in
  let a6 = wr(wr(wr(wr(a5, 1048, 105), 1049, 115), 1050, 99), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 112), 1053, 108), 1054, 105), 1055, 110) in
  let a8 = wr(wr(wr(wr(a7, 1056, 101), 1057, 93), 1058, 10), 1059, 82) in
  let a9 = wr(wr(wr(wr(a8, 1060, 97), 1061, 116), 1062, 101), 1063, 61) in
  let a10 = wr(wr(wr(wr(a9, 1064, 49), 1065, 48), 1066, 77), 1067, 10) in
  wr(a10, 2055, 44);

fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 82), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 49), 1050, 48), 1051, 77) in
  let a7 = wr(wr(wr(wr(a6, 1052, 10), 1053, 82), 1054, 97), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 101), 1057, 61), 1058, 50), 1059, 48) in
  let a9 = wr(wr(a8, 1060, 77), 1061, 10) in
  wr(a9, 2055, 38);

fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 82), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(wr(a5, 1048, 61), 1049, 10) in
  wr(a6, 2055, 26);

fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 98) in
  let a7 = wr(wr(wr(wr(a6, 1052, 97), 1053, 100), 1054, 33), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 97), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 101), 1050, 61), 1051, 122) in
  let a7 = wr(wr(a6, 1052, 122), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 97), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 101), 1050, 61), 1051, 49) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);

fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 82), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 102), 1050, 97), 1051, 115) in
  let a7 = wr(wr(a6, 1052, 116), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 66), 1045, 117), 1046, 114), 1047, 115) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 61), 1050, 98), 1051, 105) in
  let a7 = wr(wr(a6, 1052, 103), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 97), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 99), 1050, 121), 1051, 83) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 99), 1054, 61), 1055, 97) in
  let a8 = wr(wr(wr(a7, 1056, 98), 1057, 99), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 77), 1045, 84), 1046, 85), 1047, 66) in
  let a6 = wr(wr(wr(wr(a5, 1048, 121), 1049, 116), 1050, 101), 1051, 115) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 97), 1054, 117), 1055, 116) in
  let a8 = wr(wr(a7, 1056, 111), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 111), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 66), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 107), 1034, 101), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 70), 1037, 105), 1038, 108), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  wr(a4, 2055, 20);

fn load_test(s:ints, t:int) -> ints = ((t <= 25) ? ((t <= 12) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? load_t0(s) : load_t1(s)) : ((t <= 2) ? load_t2(s) : load_t3(s))) : ((t <= 5) ? ((t <= 4) ? load_t4(s) : load_t5(s)) : load_t6(s))) : ((t <= 9) ? ((t <= 8) ? ((t <= 7) ? load_t7(s) : load_t8(s)) : load_t9(s)) : ((t <= 11) ? ((t <= 10) ? load_t10(s) : load_t11(s)) : load_t12(s)))) : ((t <= 19) ? ((t <= 16) ? ((t <= 14) ? ((t <= 13) ? load_t13(s) : load_t14(s)) : ((t <= 15) ? load_t15(s) : load_t16(s))) : ((t <= 18) ? ((t <= 17) ? load_t17(s) : load_t18(s)) : load_t19(s))) : ((t <= 22) ? ((t <= 21) ? ((t <= 20) ? load_t20(s) : load_t21(s)) : load_t22(s)) : ((t <= 24) ? ((t <= 23) ? load_t23(s) : load_t24(s)) : load_t25(s))))) : ((t <= 38) ? ((t <= 32) ? ((t <= 29) ? ((t <= 27) ? ((t <= 26) ? load_t26(s) : load_t27(s)) : ((t <= 28) ? load_t28(s) : load_t29(s))) : ((t <= 31) ? ((t <= 30) ? load_t30(s) : load_t31(s)) : load_t32(s))) : ((t <= 35) ? ((t <= 34) ? ((t <= 33) ? load_t33(s) : load_t34(s)) : load_t35(s)) : ((t <= 37) ? ((t <= 36) ? load_t36(s) : load_t37(s)) : load_t38(s)))) : ((t <= 45) ? ((t <= 42) ? ((t <= 40) ? ((t <= 39) ? load_t39(s) : load_t40(s)) : ((t <= 41) ? load_t41(s) : load_t42(s))) : ((t <= 44) ? ((t <= 43) ? load_t43(s) : load_t44(s)) : load_t45(s))) : ((t <= 48) ? ((t <= 47) ? ((t <= 46) ? load_t46(s) : load_t47(s)) : load_t48(s)) : ((t <= 50) ? ((t <= 49) ? load_t49(s) : load_t50(s)) : load_t51(s))))));
fn exp_code(t:int) -> int = ((t <= 25) ? ((t <= 12) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? 0 : 0) : ((t <= 2) ? 0 : 0)) : ((t <= 5) ? ((t <= 4) ? 0 : 0) : 0)) : ((t <= 9) ? ((t <= 8) ? ((t <= 7) ? 0 : 0) : 0) : ((t <= 11) ? ((t <= 10) ? 0 : 0) : 0))) : ((t <= 19) ? ((t <= 16) ? ((t <= 14) ? ((t <= 13) ? 0 : 0) : ((t <= 15) ? 0 : 0)) : ((t <= 18) ? ((t <= 17) ? 0 : 0) : 0)) : ((t <= 22) ? ((t <= 21) ? ((t <= 20) ? 0 : 0) : 0) : ((t <= 24) ? ((t <= 23) ? 0 : 0) : 0)))) : ((t <= 38) ? ((t <= 32) ? ((t <= 29) ? ((t <= 27) ? ((t <= 26) ? 1 : 1) : ((t <= 28) ? 2 : 2)) : ((t <= 31) ? ((t <= 30) ? 2 : 2) : 3)) : ((t <= 35) ? ((t <= 34) ? ((t <= 33) ? 3 : 3) : 4) : ((t <= 37) ? ((t <= 36) ? 5 : 6) : 6))) : ((t <= 45) ? ((t <= 42) ? ((t <= 40) ? ((t <= 39) ? 6 : 7) : ((t <= 41) ? 7 : 8)) : ((t <= 44) ? ((t <= 43) ? 9 : 10) : 10)) : ((t <= 48) ? ((t <= 47) ? ((t <= 46) ? 10 : 10) : 10) : ((t <= 50) ? ((t <= 49) ? 10 : 10) : 11)))));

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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1413698626), 1, 0), 2, 52), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 52, s0, 52) in
  let passed = rd(s1, 1) in
  let ok = (passed == 52) ? 1 : 0 in
  let err = (passed == 52) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
