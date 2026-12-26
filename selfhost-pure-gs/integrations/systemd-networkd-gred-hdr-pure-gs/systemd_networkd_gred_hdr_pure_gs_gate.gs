// Pure-GS zero-libc systemd.network(5) [GenericRandomEarlyDetection] qdisc INI validator gate.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x47524544 ("GRED"), pass_count, total_tests=52, ok_flag, err_flag]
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

fn lookup_sec(h:int, l:int) -> int = (l == 27 && h == 1577025) ? 1 : 0;
fn lookup_key_bit(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 1 : ((l == 6 && h == 6775816) ? 2 : ((l == 13 && h == 27187743) ? 4 : ((l == 19 && h == 28007483) ? 8 : ((l == 10 && h == 28241177) ? 16 : 0)))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 10 : ((l == 6 && h == 6775816) ? 11 : ((l == 13 && h == 27187743) ? 12 : ((l == 19 && h == 28007483) ? 12 : ((l == 10 && h == 28241177) ? 14 : 0)))));
fn is_bool_val(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : 0))))));
fn is_parent_kw(h:int, l:int) -> int = ((l == 4 && h == 3506402) ? 1 : ((l == 7 && h == 387211) ? 1 : ((l == 6 && h == 18316393) ? 1 : ((l == 6 && h == 3822852) ? 1 : 0))));

fn pack_fsm(err:int, st:int, csec:int, seen:int, cr:int, wsp:int, bw:int, kc:int) -> int =
  err * 65536 + st * 8192 + csec * 4096 + seen * 2048 + cr * 1024 + wsp * 512 + bw * 256 + kc;

fn pack_meta(kl:int, vl:int, fl:int) -> int = kl * 65536 + vl * 256 + fl;

// flags: 1=hexcol_bad, 2=qty_bad, 4=first_digit, 8=has_colon, 16=dig_bad
fn check_val(typ:int, vh:int, vl:int, fl:int, bw:int) -> int =
  let hc_bad = fl % 2 in
  let hcol = (fl / 8) % 2 in
  let d_bad = (fl / 16) % 2 in
  let is_hdl = (hc_bad == 0 && vl >= 2 && vl <= 9) ? 1 : 0 in
  (vl <= 0 || bw != 0) ? 0 :
  (typ == 10) ? ((is_parent_kw(vh, vl) == 1 || (is_hdl == 1 && hcol == 1)) ? 1 : 0) :
  (typ == 11) ? is_hdl :
  (typ == 12) ? ((d_bad == 0 && vl >= 1 && vl <= 10) ? 1 : 0) :
  (typ == 14) ? is_bool_val(vh, vl) : 0;

// States: 0=LINE_START, 1=COMMENT, 2=IN_SEC, 3=AFTER_SEC, 4=IN_KEY, 5=AFTER_KEY, 6=VAL_LEAD, 7=IN_VAL
fn step_byte(s:ints, i:int, len:int) -> ints =
  let p = rd(s, 2048) in
  let err = p / 65536 in
  let st = (p / 8192) % 8 in
  let csec = (p / 4096) % 2 in
  let seen = (p / 2048) % 2 in
  let cr = (p / 1024) % 2 in
  let wsp = (p / 512) % 2 in
  let bw = (p / 256) % 2 in
  let kc = p % 256 in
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
  let fin_kc = (st == 7 && e_fin == 0) ? (kc + 1) : kc in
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
  let s2_ok = (s2_close == 1) ? lookup_sec(kh, kl) : 1 in
  let s2_err = (s2_close == 1) ? ((kl == 0) ? 3 : ((s2_ok == 0) ? 4 : ((seen == 1) ? 5 : 0))) : ((is_alpha(b) == 1 || is_digit(b) == 1) ? 0 : 3) in
  let s2_st = (s2_close == 1) ? 3 : 2 in
  let s2_csec = (s2_close == 1 && s2_err == 0) ? 1 : csec in
  let s2_seen = (s2_close == 1 && s2_err == 0) ? 1 : seen in
  let s2_kh = (s2_close == 0) ? hstep(kh, b) : 0 in
  let s2_kl = (s2_close == 0) ? (kl + 1) : 0 in

  let s3_err = (ws == 1) ? 0 : 3 in

  let s4_eq = (b == 61) ? 1 : 0 in
  let s4_bit = (s4_eq == 1 || ws == 1) ? lookup_key_bit(kh, kl) : 0 in
  let s4_dup = (s4_bit > 0 && ((mask / s4_bit) % 2) == 1) ? 1 : 0 in
  let s4_err = (s4_eq == 1 || ws == 1) ? ((s4_bit == 0) ? 7 : ((s4_dup == 1) ? 8 : 0)) : ((a == 1) ? 0 : 6) in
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
    let fv_d = (d == 1) ? 0 : 1 in
    fv_hc + fv_q * 2 + fv_fd * 4 + fv_col * 8 + fv_d * 16
  ) : 0 in

  let hc_bad = fl % 2 in
  let q_bad = (fl / 2) % 2 in
  let fdig = (fl / 4) % 2 in
  let hcol = (fl / 8) % 2 in
  let d_bad = (fl / 16) % 2 in
  let v_fl =
    ((hc_bad == 0 && (hx == 1 || b == 58)) ? 0 : 1) +
    ((q_bad == 0 && a == 1) ? 0 : 1) * 2 +
    fdig * 4 +
    ((hcol == 1 || b == 58) ? 1 : 0) * 8 +
    ((d_bad == 0 && d == 1) ? 0 : 1) * 16 in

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
  let err = p / 65536 in
  let seen = (p / 2048) % 2 in
  let kc = p % 256 in
  let final_err = (len <= 0 || len > 256) ? 1 : ((err != 0) ? err : ((seen == 0 || kc == 0) ? 11 : 0)) in
  wr(r1, 2054, final_err);

fn load_t0(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 80), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 101), 1058, 110), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 114), 1062, 111), 1063, 111) in
  let a10 = wr(wr(a9, 1064, 116), 1065, 10) in
  wr(a10, 2055, 42);

fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 80), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 101), 1058, 110), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 105), 1062, 110), 1063, 103) in
  let a10 = wr(wr(wr(wr(a9, 1064, 114), 1065, 101), 1066, 115), 1067, 115) in
  let a11 = wr(a10, 1068, 10) in
  wr(a11, 2055, 45);

fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 80), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 101), 1058, 110), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 99), 1062, 108), 1063, 115) in
  let a10 = wr(wr(wr(wr(a9, 1064, 97), 1065, 99), 1066, 116), 1067, 10) in
  wr(a10, 2055, 44);

fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 80), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 101), 1058, 110), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 101), 1062, 103), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 101), 1065, 115), 1066, 115), 1067, 10) in
  wr(a10, 2055, 44);

fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 80), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 101), 1058, 110), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 49), 1062, 58), 1063, 48) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);

fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 80), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 101), 1058, 110), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 49), 1062, 97), 1063, 58) in
  let a10 = wr(wr(wr(a9, 1064, 50), 1065, 98), 1066, 10) in
  wr(a10, 2055, 43);

fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 72), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 100), 1058, 108), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 49), 1062, 48), 1063, 58) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);

fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 72), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 100), 1058, 108), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 49), 1062, 58), 1063, 48) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);

fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 72), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 100), 1058, 108), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 102), 1062, 102), 1063, 58) in
  let a10 = wr(wr(wr(a9, 1064, 49), 1065, 97), 1066, 10) in
  wr(a10, 2055, 43);

fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 86), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 116), 1058, 117), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 81), 1062, 117), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 117), 1065, 101), 1066, 115), 1067, 61) in
  let a11 = wr(wr(a10, 1068, 52), 1069, 10) in
  wr(a11, 2055, 46);

fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 86), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 116), 1058, 117), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 81), 1062, 117), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 117), 1065, 101), 1066, 115), 1067, 61) in
  let a11 = wr(wr(wr(a10, 1068, 49), 1069, 54), 1070, 10) in
  wr(a11, 2055, 47);

fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 68), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 102), 1057, 97), 1058, 117), 1059, 108) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 86), 1062, 105), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 117), 1066, 97), 1067, 108) in
  let a11 = wr(wr(wr(wr(a10, 1068, 81), 1069, 117), 1070, 101), 1071, 117) in
  let a12 = wr(wr(wr(wr(a11, 1072, 101), 1073, 61), 1074, 48), 1075, 10) in
  wr(a12, 2055, 52);

fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 68), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 102), 1057, 97), 1058, 117), 1059, 108) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 86), 1062, 105), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 117), 1066, 97), 1067, 108) in
  let a11 = wr(wr(wr(wr(a10, 1068, 81), 1069, 117), 1070, 101), 1071, 117) in
  let a12 = wr(wr(wr(wr(a11, 1072, 101), 1073, 61), 1074, 51), 1075, 10) in
  wr(a12, 2055, 52);

fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 71), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 101), 1058, 114), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 82), 1062, 73), 1063, 79) in
  let a10 = wr(wr(wr(wr(a9, 1064, 61), 1065, 121), 1066, 101), 1067, 115) in
  let a11 = wr(a10, 1068, 10) in
  wr(a11, 2055, 45);

fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 71), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 101), 1058, 114), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 82), 1062, 73), 1063, 79) in
  let a10 = wr(wr(wr(wr(a9, 1064, 61), 1065, 110), 1066, 111), 1067, 10) in
  wr(a10, 2055, 44);

fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 71), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 101), 1058, 114), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 82), 1062, 73), 1063, 79) in
  let a10 = wr(wr(wr(wr(a9, 1064, 61), 1065, 116), 1066, 114), 1067, 117) in
  let a11 = wr(wr(a10, 1068, 101), 1069, 10) in
  wr(a11, 2055, 46);

fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 71), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 101), 1058, 114), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 82), 1062, 73), 1063, 79) in
  let a10 = wr(wr(wr(wr(a9, 1064, 61), 1065, 102), 1066, 97), 1067, 108) in
  let a11 = wr(wr(wr(a10, 1068, 115), 1069, 101), 1070, 10) in
  wr(a11, 2055, 47);

fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 71), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 101), 1058, 114), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 82), 1062, 73), 1063, 79) in
  let a10 = wr(wr(wr(a9, 1064, 61), 1065, 49), 1066, 10) in
  wr(a10, 2055, 43);

fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 71), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 101), 1058, 114), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 82), 1062, 73), 1063, 79) in
  let a10 = wr(wr(wr(a9, 1064, 61), 1065, 48), 1066, 10) in
  wr(a10, 2055, 43);

fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 13), 1054, 10), 1055, 80) in
  let a8 = wr(wr(wr(wr(a7, 1056, 97), 1057, 114), 1058, 101), 1059, 110) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 61), 1062, 114), 1063, 111) in
  let a10 = wr(wr(wr(wr(a9, 1064, 111), 1065, 116), 1066, 13), 1067, 10) in
  let a11 = wr(wr(wr(wr(a10, 1068, 71), 1069, 101), 1070, 110), 1071, 101) in
  let a12 = wr(wr(wr(wr(a11, 1072, 114), 1073, 105), 1074, 99), 1075, 82) in
  let a13 = wr(wr(wr(wr(a12, 1076, 73), 1077, 79), 1078, 61), 1079, 121) in
  let a14 = wr(wr(wr(wr(a13, 1080, 101), 1081, 115), 1082, 13), 1083, 10) in
  wr(a14, 2055, 60);

fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 10), 1034, 91), 1035, 71) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 110), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 99), 1042, 82), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 100), 1046, 111), 1047, 109) in
  let a6 = wr(wr(wr(wr(a5, 1048, 69), 1049, 97), 1050, 114), 1051, 108) in
  let a7 = wr(wr(wr(wr(a6, 1052, 121), 1053, 68), 1054, 101), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 101), 1057, 99), 1058, 116), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 111), 1061, 110), 1062, 93), 1063, 10) in
  let a10 = wr(wr(wr(wr(a9, 1064, 59), 1065, 32), 1066, 115), 1067, 101) in
  let a11 = wr(wr(wr(wr(a10, 1068, 109), 1069, 105), 1070, 10), 1071, 86) in
  let a12 = wr(wr(wr(wr(a11, 1072, 105), 1073, 114), 1074, 116), 1075, 117) in
  let a13 = wr(wr(wr(wr(a12, 1076, 97), 1077, 108), 1078, 81), 1079, 117) in
  let a14 = wr(wr(wr(wr(a13, 1080, 101), 1081, 117), 1082, 101), 1083, 115) in
  let a15 = wr(wr(wr(a14, 1084, 61), 1085, 56), 1086, 10) in
  wr(a15, 2055, 63);

fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 80), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 101), 1058, 110), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 114), 1062, 111), 1063, 111) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 10), 1066, 72), 1067, 97) in
  let a11 = wr(wr(wr(wr(a10, 1068, 110), 1069, 100), 1070, 108), 1071, 101) in
  let a12 = wr(wr(wr(wr(a11, 1072, 61), 1073, 49), 1074, 58), 1075, 10) in
  let a13 = wr(wr(wr(wr(a12, 1076, 86), 1077, 105), 1078, 114), 1079, 116) in
  let a14 = wr(wr(wr(wr(a13, 1080, 117), 1081, 97), 1082, 108), 1083, 81) in
  let a15 = wr(wr(wr(wr(a14, 1084, 117), 1085, 101), 1086, 117), 1087, 101) in
  let a16 = wr(wr(wr(wr(a15, 1088, 115), 1089, 61), 1090, 56), 1091, 10) in
  let a17 = wr(wr(wr(wr(a16, 1092, 68), 1093, 101), 1094, 102), 1095, 97) in
  let a18 = wr(wr(wr(wr(a17, 1096, 117), 1097, 108), 1098, 116), 1099, 86) in
  let a19 = wr(wr(wr(wr(a18, 1100, 105), 1101, 114), 1102, 116), 1103, 117) in
  let a20 = wr(wr(wr(wr(a19, 1104, 97), 1105, 108), 1106, 81), 1107, 117) in
  let a21 = wr(wr(wr(wr(a20, 1108, 101), 1109, 117), 1110, 101), 1111, 61) in
  let a22 = wr(wr(wr(wr(a21, 1112, 49), 1113, 10), 1114, 71), 1115, 101) in
  let a23 = wr(wr(wr(wr(a22, 1116, 110), 1117, 101), 1118, 114), 1119, 105) in
  let a24 = wr(wr(wr(wr(a23, 1120, 99), 1121, 82), 1122, 73), 1123, 79) in
  let a25 = wr(wr(wr(wr(a24, 1124, 61), 1125, 116), 1126, 114), 1127, 117) in
  let a26 = wr(wr(a25, 1128, 101), 1129, 10) in
  wr(a26, 2055, 106);

fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 86), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 116), 1058, 117), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 81), 1062, 117), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 117), 1065, 101), 1066, 115), 1067, 61) in
  let a11 = wr(wr(wr(wr(a10, 1068, 49), 1069, 50), 1070, 10), 1071, 68) in
  let a12 = wr(wr(wr(wr(a11, 1072, 101), 1073, 102), 1074, 97), 1075, 117) in
  let a13 = wr(wr(wr(wr(a12, 1076, 108), 1077, 116), 1078, 86), 1079, 105) in
  let a14 = wr(wr(wr(wr(a13, 1080, 114), 1081, 116), 1082, 117), 1083, 97) in
  let a15 = wr(wr(wr(wr(a14, 1084, 108), 1085, 81), 1086, 117), 1087, 101) in
  let a16 = wr(wr(wr(wr(a15, 1088, 117), 1089, 101), 1090, 61), 1091, 48) in
  let a17 = wr(a16, 1092, 10) in
  wr(a17, 2055, 69);

fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 86), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 116), 1058, 117), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 81), 1062, 117), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 117), 1065, 101), 1066, 115), 1067, 32) in
  let a11 = wr(wr(wr(wr(a10, 1068, 61), 1069, 32), 1070, 52), 1071, 32) in
  let a12 = wr(a11, 1072, 10) in
  wr(a12, 2055, 49);

fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 32), 1025, 32), 1026, 91), 1027, 71) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 110), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 99), 1034, 82), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 100), 1038, 111), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 69), 1041, 97), 1042, 114), 1043, 108) in
  let a5 = wr(wr(wr(wr(a4, 1044, 121), 1045, 68), 1046, 101), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 32) in
  let a8 = wr(wr(wr(wr(a7, 1056, 32), 1057, 10), 1058, 9), 1059, 71) in
  let a9 = wr(wr(wr(wr(a8, 1060, 101), 1061, 110), 1062, 101), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 105), 1065, 99), 1066, 82), 1067, 73) in
  let a11 = wr(wr(wr(wr(a10, 1068, 79), 1069, 61), 1070, 110), 1071, 111) in
  let a12 = wr(a11, 1072, 10) in
  wr(a12, 2055, 49);

fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 72), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 100), 1058, 108), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 97), 1062, 58), 1063, 98) in
  let a10 = wr(wr(wr(wr(a9, 1064, 10), 1065, 35), 1066, 32), 1067, 116) in
  let a11 = wr(wr(wr(wr(a10, 1068, 114), 1069, 97), 1070, 105), 1071, 108) in
  let a12 = wr(wr(wr(wr(a11, 1072, 105), 1073, 110), 1074, 103), 1075, 10) in
  wr(a12, 2055, 52);

fn load_t26(s:ints) -> ints =
  wr(s, 2055, 0);

fn load_t27(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 111), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 121), 1030, 32), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 111), 1033, 109), 1034, 109), 1035, 101) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 116), 1038, 10), 1039, 59) in
  let a4 = wr(wr(wr(wr(a3, 1040, 32), 1041, 110), 1042, 111), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 104), 1045, 105), 1046, 110), 1047, 103) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t28(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 86), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 116), 1058, 117), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 81), 1062, 117), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 117), 1065, 101), 1066, 115), 1067, 61) in
  let a11 = wr(wr(wr(a10, 1068, 52), 1069, 0), 1070, 10) in
  wr(a11, 2055, 47);

fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 86), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 116), 1058, 117), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 81), 1062, 117), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 117), 1065, 101), 1066, 115), 1067, 61) in
  let a11 = wr(wr(wr(a10, 1068, 52), 1069, 1), 1070, 10) in
  wr(a11, 2055, 47);

fn load_t30(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 86), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 116), 1058, 117), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 81), 1062, 117), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 117), 1065, 101), 1066, 115), 1067, 61) in
  let a11 = wr(wr(wr(wr(a10, 1068, 52), 1069, 13), 1070, 71), 1071, 101) in
  let a12 = wr(wr(wr(wr(a11, 1072, 110), 1073, 101), 1074, 114), 1075, 105) in
  let a13 = wr(wr(wr(wr(a12, 1076, 99), 1077, 82), 1078, 73), 1079, 79) in
  let a14 = wr(wr(wr(wr(a13, 1080, 61), 1081, 121), 1082, 101), 1083, 115) in
  let a15 = wr(a14, 1084, 10) in
  wr(a15, 2055, 61);

fn load_t31(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 86), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 116), 1058, 117), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 81), 1062, 117), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 117), 1065, 101), 1066, 115), 1067, 61) in
  let a11 = wr(wr(a10, 1068, 52), 1069, 13) in
  wr(a11, 2055, 46);

fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 10), 1053, 86), 1054, 105), 1055, 114) in
  let a8 = wr(wr(wr(wr(a7, 1056, 116), 1057, 117), 1058, 97), 1059, 108) in
  let a9 = wr(wr(wr(wr(a8, 1060, 81), 1061, 117), 1062, 101), 1063, 117) in
  let a10 = wr(wr(wr(wr(a9, 1064, 101), 1065, 115), 1066, 61), 1067, 52) in
  let a11 = wr(a10, 1068, 10) in
  wr(a11, 2055, 45);

fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 120), 1054, 10), 1055, 86) in
  let a8 = wr(wr(wr(wr(a7, 1056, 105), 1057, 114), 1058, 116), 1059, 117) in
  let a9 = wr(wr(wr(wr(a8, 1060, 97), 1061, 108), 1062, 81), 1063, 117) in
  let a10 = wr(wr(wr(wr(a9, 1064, 101), 1065, 117), 1066, 101), 1067, 115) in
  let a11 = wr(wr(wr(a10, 1068, 61), 1069, 52), 1070, 10) in
  wr(a11, 2055, 47);

fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10), 1027, 86) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 114), 1030, 116), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 108), 1034, 81), 1035, 117) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 117), 1038, 101), 1039, 115) in
  let a4 = wr(wr(wr(a3, 1040, 61), 1041, 52), 1042, 10) in
  wr(a4, 2055, 19);

fn load_t35(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 70), 1026, 97), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 81), 1030, 117), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 117), 1033, 101), 1034, 105), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 103), 1037, 93), 1038, 10), 1039, 86) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 114), 1042, 116), 1043, 117) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 108), 1046, 81), 1047, 117) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 117), 1050, 101), 1051, 115) in
  let a7 = wr(wr(wr(a6, 1052, 61), 1053, 52), 1054, 10) in
  wr(a7, 2055, 31);

fn load_t36(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 86), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 116), 1058, 117), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 81), 1062, 117), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 117), 1065, 101), 1066, 115), 1067, 61) in
  let a11 = wr(wr(wr(wr(a10, 1068, 52), 1069, 10), 1070, 91), 1071, 71) in
  let a12 = wr(wr(wr(wr(a11, 1072, 101), 1073, 110), 1074, 101), 1075, 114) in
  let a13 = wr(wr(wr(wr(a12, 1076, 105), 1077, 99), 1078, 82), 1079, 97) in
  let a14 = wr(wr(wr(wr(a13, 1080, 110), 1081, 100), 1082, 111), 1083, 109) in
  let a15 = wr(wr(wr(wr(a14, 1084, 69), 1085, 97), 1086, 114), 1087, 108) in
  let a16 = wr(wr(wr(wr(a15, 1088, 121), 1089, 68), 1090, 101), 1091, 116) in
  let a17 = wr(wr(wr(wr(a16, 1092, 101), 1093, 99), 1094, 116), 1095, 105) in
  let a18 = wr(wr(wr(wr(a17, 1096, 111), 1097, 110), 1098, 93), 1099, 10) in
  wr(a18, 2055, 76);

fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 86), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 116), 1058, 117), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 81), 1062, 117), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 117), 1065, 101), 1066, 115), 1067, 10) in
  wr(a10, 2055, 44);

fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 61), 1055, 52) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 66), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 100), 1057, 32), 1058, 75), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 121), 1061, 61), 1062, 52), 1063, 10) in
  wr(a9, 2055, 40);

fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 86), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 116), 1058, 117), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 81), 1062, 117), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 117), 1065, 101), 1066, 115), 1067, 61) in
  let a11 = wr(wr(wr(wr(a10, 1068, 52), 1069, 10), 1070, 86), 1071, 105) in
  let a12 = wr(wr(wr(wr(a11, 1072, 114), 1073, 116), 1074, 117), 1075, 97) in
  let a13 = wr(wr(wr(wr(a12, 1076, 108), 1077, 81), 1078, 117), 1079, 101) in
  let a14 = wr(wr(wr(wr(a13, 1080, 117), 1081, 101), 1082, 115), 1083, 61) in
  let a15 = wr(wr(a14, 1084, 56), 1085, 10) in
  wr(a15, 2055, 62);

fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 71), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 101), 1058, 114), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 82), 1062, 73), 1063, 79) in
  let a10 = wr(wr(wr(wr(a9, 1064, 61), 1065, 121), 1066, 101), 1067, 115) in
  let a11 = wr(wr(wr(wr(a10, 1068, 10), 1069, 71), 1070, 101), 1071, 110) in
  let a12 = wr(wr(wr(wr(a11, 1072, 101), 1073, 114), 1074, 105), 1075, 99) in
  let a13 = wr(wr(wr(wr(a12, 1076, 82), 1077, 73), 1078, 79), 1079, 61) in
  let a14 = wr(wr(wr(a13, 1080, 110), 1081, 111), 1082, 10) in
  wr(a14, 2055, 59);

fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 85), 1055, 110) in
  let a8 = wr(wr(wr(wr(a7, 1056, 107), 1057, 110), 1058, 111), 1059, 119) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 61), 1062, 49), 1063, 10) in
  wr(a9, 2055, 40);

fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 86), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 116), 1058, 117), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 81), 1062, 117), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 117), 1065, 101), 1066, 115), 1067, 61) in
  let a11 = wr(a10, 1068, 10) in
  wr(a11, 2055, 45);

fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 80), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 101), 1058, 110), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 110), 1062, 111), 1063, 119) in
  let a10 = wr(wr(wr(wr(a9, 1064, 104), 1065, 101), 1066, 114), 1067, 101) in
  let a11 = wr(a10, 1068, 10) in
  wr(a11, 2055, 45);

fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 72), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 100), 1058, 108), 1059, 101) in
  let a9 = wr(wr(wr(a8, 1060, 61), 1061, 122), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 86), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 116), 1058, 117), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 81), 1062, 117), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 117), 1065, 101), 1066, 115), 1067, 61) in
  let a11 = wr(wr(wr(wr(a10, 1068, 97), 1069, 98), 1070, 99), 1071, 10) in
  wr(a11, 2055, 48);

fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 86), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 116), 1058, 117), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 81), 1062, 117), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 117), 1065, 101), 1066, 115), 1067, 61) in
  let a11 = wr(wr(wr(a10, 1068, 45), 1069, 49), 1070, 10) in
  wr(a11, 2055, 47);

fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 68), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 102), 1057, 97), 1058, 117), 1059, 108) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 86), 1062, 105), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 117), 1066, 97), 1067, 108) in
  let a11 = wr(wr(wr(wr(a10, 1068, 81), 1069, 117), 1070, 101), 1071, 117) in
  let a12 = wr(wr(wr(wr(a11, 1072, 101), 1073, 61), 1074, 116), 1075, 101) in
  let a13 = wr(wr(a12, 1076, 110), 1077, 10) in
  wr(a13, 2055, 54);

fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 71), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 101), 1058, 114), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 82), 1062, 73), 1063, 79) in
  let a10 = wr(wr(wr(wr(a9, 1064, 61), 1065, 109), 1066, 97), 1067, 121) in
  let a11 = wr(wr(wr(a10, 1068, 98), 1069, 101), 1070, 10) in
  wr(a11, 2055, 47);

fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 71), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 101), 1058, 114), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 82), 1062, 73), 1063, 79) in
  let a10 = wr(wr(wr(a9, 1064, 61), 1065, 50), 1066, 10) in
  wr(a10, 2055, 43);

fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 71), 1026, 101), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 105), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 109), 1038, 69), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 108), 1042, 121), 1043, 68) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 111), 1051, 110) in
  let a7 = wr(wr(a6, 1052, 93), 1053, 10) in
  wr(a7, 2055, 30);

fn load_test(s:ints, t:int) -> ints = ((t <= 25) ? ((t <= 12) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? load_t0(s) : load_t1(s)) : ((t <= 2) ? load_t2(s) : load_t3(s))) : ((t <= 5) ? ((t <= 4) ? load_t4(s) : load_t5(s)) : load_t6(s))) : ((t <= 9) ? ((t <= 8) ? ((t <= 7) ? load_t7(s) : load_t8(s)) : load_t9(s)) : ((t <= 11) ? ((t <= 10) ? load_t10(s) : load_t11(s)) : load_t12(s)))) : ((t <= 19) ? ((t <= 16) ? ((t <= 14) ? ((t <= 13) ? load_t13(s) : load_t14(s)) : ((t <= 15) ? load_t15(s) : load_t16(s))) : ((t <= 18) ? ((t <= 17) ? load_t17(s) : load_t18(s)) : load_t19(s))) : ((t <= 22) ? ((t <= 21) ? ((t <= 20) ? load_t20(s) : load_t21(s)) : load_t22(s)) : ((t <= 24) ? ((t <= 23) ? load_t23(s) : load_t24(s)) : load_t25(s))))) : ((t <= 38) ? ((t <= 32) ? ((t <= 29) ? ((t <= 27) ? ((t <= 26) ? load_t26(s) : load_t27(s)) : ((t <= 28) ? load_t28(s) : load_t29(s))) : ((t <= 31) ? ((t <= 30) ? load_t30(s) : load_t31(s)) : load_t32(s))) : ((t <= 35) ? ((t <= 34) ? ((t <= 33) ? load_t33(s) : load_t34(s)) : load_t35(s)) : ((t <= 37) ? ((t <= 36) ? load_t36(s) : load_t37(s)) : load_t38(s)))) : ((t <= 45) ? ((t <= 42) ? ((t <= 40) ? ((t <= 39) ? load_t39(s) : load_t40(s)) : ((t <= 41) ? load_t41(s) : load_t42(s))) : ((t <= 44) ? ((t <= 43) ? load_t43(s) : load_t44(s)) : load_t45(s))) : ((t <= 48) ? ((t <= 47) ? ((t <= 46) ? load_t46(s) : load_t47(s)) : load_t48(s)) : ((t <= 50) ? ((t <= 49) ? load_t49(s) : load_t50(s)) : load_t51(s))))));
fn exp_code(t:int) -> int = ((t <= 25) ? ((t <= 12) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? 0 : 0) : ((t <= 2) ? 0 : 0)) : ((t <= 5) ? ((t <= 4) ? 0 : 0) : 0)) : ((t <= 9) ? ((t <= 8) ? ((t <= 7) ? 0 : 0) : 0) : ((t <= 11) ? ((t <= 10) ? 0 : 0) : 0))) : ((t <= 19) ? ((t <= 16) ? ((t <= 14) ? ((t <= 13) ? 0 : 0) : ((t <= 15) ? 0 : 0)) : ((t <= 18) ? ((t <= 17) ? 0 : 0) : 0)) : ((t <= 22) ? ((t <= 21) ? ((t <= 20) ? 0 : 0) : 0) : ((t <= 24) ? ((t <= 23) ? 0 : 0) : 0)))) : ((t <= 38) ? ((t <= 32) ? ((t <= 29) ? ((t <= 27) ? ((t <= 26) ? 1 : 11) : ((t <= 28) ? 2 : 2)) : ((t <= 31) ? ((t <= 30) ? 2 : 2) : 3)) : ((t <= 35) ? ((t <= 34) ? ((t <= 33) ? 3 : 3) : 4) : ((t <= 37) ? ((t <= 36) ? 5 : 6) : 6))) : ((t <= 45) ? ((t <= 42) ? ((t <= 40) ? ((t <= 39) ? 7 : 8) : ((t <= 41) ? 8 : 7)) : ((t <= 44) ? ((t <= 43) ? 9 : 10) : 10)) : ((t <= 48) ? ((t <= 47) ? ((t <= 46) ? 10 : 10) : 10) : ((t <= 50) ? ((t <= 49) ? 10 : 10) : 11)))));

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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1196574020), 1, 0), 2, 52), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 52, s0, 52) in
  let passed = rd(s1, 1) in
  let ok = (passed == 52) ? 1 : 0 in
  let err = (passed == 52) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
