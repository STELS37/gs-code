// Pure-GS zero-libc systemd.network(5) [EnhancedTransmissionSelection] (ETS) qdisc INI validator gate.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x45545331 ("ETS1"), pass_count, total_tests=52, ok_flag, err_flag]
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

fn lookup_sec(h:int, l:int) -> int = ((l == 29 && h == 26091954) ? 1 : 0);
fn lookup_key_bit(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 1 : ((l == 6 && h == 6775816) ? 2 : ((l == 5 && h == 30396645) ? 4 : ((l == 11 && h == 6565271) ? 8 : ((l == 12 && h == 1907673) ? 16 : ((l == 11 && h == 16645780) ? 32 : 0))))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 10 : ((l == 6 && h == 6775816) ? 11 : ((l == 5 && h == 30396645) ? 12 : ((l == 11 && h == 6565271) ? 13 : ((l == 12 && h == 1907673) ? 14 : ((l == 11 && h == 16645780) ? 15 : 0))))));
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
  let is_uint = (d_bad == 0 && vl >= 1 && vl <= 16) ? 1 : 0 in
  (vl <= 0 || bw != 0) ? 0 :
  (typ == 10) ? ((is_parent_kw(vh, vl) == 1 || (is_hdl == 1 && hcol == 1)) ? 1 : 0) :
  (typ == 11) ? is_hdl :
  ((typ == 12 || typ == 13 || typ == 14 || typ == 15) ? is_uint : 0);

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
    let fv_fd = (d == 1) ? 1 : 0 in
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
  let i0 = wr(wr(wr(wr(wr(wr(s, 2048, 0), 2049, 0), 2050, 0), 2051, 0), 2052, 0), 2056, 0) in
  let i1 = (len <= 0 || len > 256) ? wr(i0, 2054, 1) : (
    let done = iterate(step_byte, 128, i0, len) in
    let p = rd(done, 2048) in
    let err = p / 65536 in
    let seen = (p / 2048) % 2 in
    let kc = p % 256 in
    let rc = (err != 0) ? err : ((seen == 0 || kc == 0) ? 11 : 0) in
    wr(done, 2054, rc)
  ) in
  i1;

fn load_t0(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 111), 1065, 111), 1066, 116), 1067, 10) in
  wr(a10, 2055, 44);
fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 105) in
  let a10 = wr(wr(wr(wr(a9, 1064, 110), 1065, 103), 1066, 114), 1067, 101) in
  let a11 = wr(wr(wr(a10, 1068, 115), 1069, 115), 1070, 10) in
  wr(a11, 2055, 47);
fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 99) in
  let a10 = wr(wr(wr(wr(a9, 1064, 108), 1065, 115), 1066, 97), 1067, 99) in
  let a11 = wr(wr(a10, 1068, 116), 1069, 10) in
  wr(a11, 2055, 46);
fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 103), 1065, 114), 1066, 101), 1067, 115) in
  let a11 = wr(wr(a10, 1068, 115), 1069, 10) in
  wr(a11, 2055, 46);
fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 49) in
  let a10 = wr(wr(a9, 1064, 58), 1065, 10) in
  wr(a10, 2055, 42);
fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 49) in
  let a10 = wr(wr(wr(a9, 1064, 58), 1065, 50), 1066, 10) in
  wr(a10, 2055, 43);
fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 102) in
  let a10 = wr(wr(wr(wr(a9, 1064, 102), 1065, 102), 1066, 102), 1067, 58) in
  let a11 = wr(wr(wr(wr(a10, 1068, 48), 1069, 48), 1070, 48), 1071, 49) in
  let a12 = wr(a11, 1072, 10) in
  wr(a12, 2055, 49);
fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 72), 1057, 97), 1058, 110), 1059, 100) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 101), 1062, 61), 1063, 49) in
  let a10 = wr(wr(a9, 1064, 58), 1065, 10) in
  wr(a10, 2055, 42);
fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 72), 1057, 97), 1058, 110), 1059, 100) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 101), 1062, 61), 1063, 49) in
  let a10 = wr(wr(wr(wr(a9, 1064, 48), 1065, 58), 1066, 50), 1067, 48) in
  let a11 = wr(a10, 1068, 10) in
  wr(a11, 2055, 45);
fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 72), 1057, 97), 1058, 110), 1059, 100) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 101), 1062, 61), 1063, 97) in
  let a10 = wr(wr(wr(wr(a9, 1064, 98), 1065, 58), 1066, 99), 1067, 100) in
  let a11 = wr(a10, 1068, 10) in
  wr(a11, 2055, 45);
fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 66), 1057, 97), 1058, 110), 1059, 100) in
  let a9 = wr(wr(wr(wr(a8, 1060, 115), 1061, 61), 1062, 51), 1063, 10) in
  wr(a9, 2055, 40);
fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 66), 1057, 97), 1058, 110), 1059, 100) in
  let a9 = wr(wr(wr(wr(a8, 1060, 115), 1061, 61), 1062, 56), 1063, 10) in
  wr(a9, 2055, 40);
fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 66), 1057, 97), 1058, 110), 1059, 100) in
  let a9 = wr(wr(wr(wr(a8, 1060, 115), 1061, 61), 1062, 49), 1063, 54) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);
fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 83), 1057, 116), 1058, 114), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 116), 1062, 66), 1063, 97) in
  let a10 = wr(wr(wr(wr(a9, 1064, 110), 1065, 100), 1066, 115), 1067, 61) in
  let a11 = wr(wr(a10, 1068, 48), 1069, 10) in
  wr(a11, 2055, 46);
fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 83), 1057, 116), 1058, 114), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 116), 1062, 66), 1063, 97) in
  let a10 = wr(wr(wr(wr(a9, 1064, 110), 1065, 100), 1066, 115), 1067, 61) in
  let a11 = wr(wr(a10, 1068, 50), 1069, 10) in
  wr(a11, 2055, 46);
fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 83), 1057, 116), 1058, 114), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 116), 1062, 66), 1063, 97) in
  let a10 = wr(wr(wr(wr(a9, 1064, 110), 1065, 100), 1066, 115), 1067, 61) in
  let a11 = wr(wr(a10, 1068, 52), 1069, 10) in
  wr(a11, 2055, 46);
fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 81), 1057, 117), 1058, 97), 1059, 110) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 117), 1062, 109), 1063, 66) in
  let a10 = wr(wr(wr(wr(a9, 1064, 121), 1065, 116), 1066, 101), 1067, 115) in
  let a11 = wr(wr(wr(wr(a10, 1068, 61), 1069, 49), 1070, 53), 1071, 48) in
  let a12 = wr(wr(a11, 1072, 48), 1073, 10) in
  wr(a12, 2055, 50);
fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 81), 1057, 117), 1058, 97), 1059, 110) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 117), 1062, 109), 1063, 66) in
  let a10 = wr(wr(wr(wr(a9, 1064, 121), 1065, 116), 1066, 101), 1067, 115) in
  let a11 = wr(wr(wr(wr(a10, 1068, 61), 1069, 52), 1070, 48), 1071, 57) in
  let a12 = wr(wr(a11, 1072, 54), 1073, 10) in
  wr(a12, 2055, 50);
fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 81), 1057, 117), 1058, 97), 1059, 110) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 117), 1062, 109), 1063, 66) in
  let a10 = wr(wr(wr(wr(a9, 1064, 121), 1065, 116), 1066, 101), 1067, 115) in
  let a11 = wr(wr(wr(wr(a10, 1068, 61), 1069, 54), 1070, 53), 1071, 53) in
  let a12 = wr(wr(wr(a11, 1072, 51), 1073, 54), 1074, 10) in
  wr(a12, 2055, 51);
fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 114), 1058, 105), 1059, 111) in
  let a9 = wr(wr(wr(wr(a8, 1060, 114), 1061, 105), 1062, 116), 1063, 121) in
  let a10 = wr(wr(wr(wr(a9, 1064, 77), 1065, 97), 1066, 112), 1067, 61) in
  let a11 = wr(wr(a10, 1068, 48), 1069, 10) in
  wr(a11, 2055, 46);
fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 114), 1058, 105), 1059, 111) in
  let a9 = wr(wr(wr(wr(a8, 1060, 114), 1061, 105), 1062, 116), 1063, 121) in
  let a10 = wr(wr(wr(wr(a9, 1064, 77), 1065, 97), 1066, 112), 1067, 61) in
  let a11 = wr(wr(a10, 1068, 55), 1069, 10) in
  wr(a11, 2055, 46);
fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 114), 1058, 105), 1059, 111) in
  let a9 = wr(wr(wr(wr(a8, 1060, 114), 1061, 105), 1062, 116), 1063, 121) in
  let a10 = wr(wr(wr(wr(a9, 1064, 77), 1065, 97), 1066, 112), 1067, 61) in
  let a11 = wr(wr(wr(a10, 1068, 49), 1069, 53), 1070, 10) in
  wr(a11, 2055, 47);
fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 111), 1065, 111), 1066, 116), 1067, 10) in
  let a11 = wr(wr(wr(wr(a10, 1068, 66), 1069, 97), 1070, 110), 1071, 100) in
  let a12 = wr(wr(wr(wr(a11, 1072, 115), 1073, 61), 1074, 52), 1075, 10) in
  let a13 = wr(wr(wr(wr(a12, 1076, 83), 1077, 116), 1078, 114), 1079, 105) in
  let a14 = wr(wr(wr(wr(a13, 1080, 99), 1081, 116), 1082, 66), 1083, 97) in
  let a15 = wr(wr(wr(wr(a14, 1084, 110), 1085, 100), 1086, 115), 1087, 61) in
  let a16 = wr(wr(a15, 1088, 50), 1089, 10) in
  wr(a16, 2055, 66);
fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 72), 1057, 97), 1058, 110), 1059, 100) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 101), 1062, 61), 1063, 49) in
  let a10 = wr(wr(wr(wr(a9, 1064, 58), 1065, 48), 1066, 10), 1067, 81) in
  let a11 = wr(wr(wr(wr(a10, 1068, 117), 1069, 97), 1070, 110), 1071, 116) in
  let a12 = wr(wr(wr(wr(a11, 1072, 117), 1073, 109), 1074, 66), 1075, 121) in
  let a13 = wr(wr(wr(wr(a12, 1076, 116), 1077, 101), 1078, 115), 1079, 61) in
  let a14 = wr(wr(wr(wr(a13, 1080, 49), 1081, 53), 1082, 49), 1083, 52) in
  let a15 = wr(wr(wr(wr(a14, 1084, 10), 1085, 80), 1086, 114), 1087, 105) in
  let a16 = wr(wr(wr(wr(a15, 1088, 111), 1089, 114), 1090, 105), 1091, 116) in
  let a17 = wr(wr(wr(wr(a16, 1092, 121), 1093, 77), 1094, 97), 1095, 112) in
  let a18 = wr(wr(wr(a17, 1096, 61), 1097, 51), 1098, 10) in
  wr(a18, 2055, 75);
fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 10), 1034, 59), 1035, 32) in
  let a3 = wr(wr(wr(wr(a2, 1036, 115), 1037, 101), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 91), 1042, 69), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 104), 1045, 97), 1046, 110), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 100), 1050, 84), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 97), 1053, 110), 1054, 115), 1055, 109) in
  let a8 = wr(wr(wr(wr(a7, 1056, 105), 1057, 115), 1058, 115), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 111), 1061, 110), 1062, 83), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 108), 1065, 101), 1066, 99), 1067, 116) in
  let a11 = wr(wr(wr(wr(a10, 1068, 105), 1069, 111), 1070, 110), 1071, 93) in
  let a12 = wr(wr(wr(wr(a11, 1072, 10), 1073, 80), 1074, 97), 1075, 114) in
  let a13 = wr(wr(wr(wr(a12, 1076, 101), 1077, 110), 1078, 116), 1079, 61) in
  let a14 = wr(wr(wr(wr(a13, 1080, 114), 1081, 111), 1082, 111), 1083, 116) in
  let a15 = wr(wr(wr(wr(a14, 1084, 10), 1085, 72), 1086, 97), 1087, 110) in
  let a16 = wr(wr(wr(wr(a15, 1088, 100), 1089, 108), 1090, 101), 1091, 61) in
  let a17 = wr(wr(wr(wr(a16, 1092, 49), 1093, 58), 1094, 48), 1095, 10) in
  let a18 = wr(wr(wr(wr(a17, 1096, 66), 1097, 97), 1098, 110), 1099, 100) in
  let a19 = wr(wr(wr(wr(a18, 1100, 115), 1101, 61), 1102, 52), 1103, 10) in
  let a20 = wr(wr(wr(wr(a19, 1104, 83), 1105, 116), 1106, 114), 1107, 105) in
  let a21 = wr(wr(wr(wr(a20, 1108, 99), 1109, 116), 1110, 66), 1111, 97) in
  let a22 = wr(wr(wr(wr(a21, 1112, 110), 1113, 100), 1114, 115), 1115, 61) in
  let a23 = wr(wr(wr(wr(a22, 1116, 49), 1117, 10), 1118, 81), 1119, 117) in
  let a24 = wr(wr(wr(wr(a23, 1120, 97), 1121, 110), 1122, 116), 1123, 117) in
  let a25 = wr(wr(wr(wr(a24, 1124, 109), 1125, 66), 1126, 121), 1127, 116) in
  let a26 = wr(wr(wr(wr(a25, 1128, 101), 1129, 115), 1130, 61), 1131, 49) in
  let a27 = wr(wr(wr(wr(a26, 1132, 53), 1133, 48), 1134, 48), 1135, 10) in
  let a28 = wr(wr(wr(wr(a27, 1136, 80), 1137, 114), 1138, 105), 1139, 111) in
  let a29 = wr(wr(wr(wr(a28, 1140, 114), 1141, 105), 1142, 116), 1143, 121) in
  let a30 = wr(wr(wr(wr(a29, 1144, 77), 1145, 97), 1146, 112), 1147, 61) in
  let a31 = wr(wr(a30, 1148, 50), 1149, 10) in
  wr(a31, 2055, 126);
fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 13) in
  let a8 = wr(wr(wr(wr(a7, 1056, 10), 1057, 80), 1058, 97), 1059, 114) in
  let a9 = wr(wr(wr(wr(a8, 1060, 101), 1061, 110), 1062, 116), 1063, 32) in
  let a10 = wr(wr(wr(wr(a9, 1064, 61), 1065, 32), 1066, 114), 1067, 111) in
  let a11 = wr(wr(wr(wr(a10, 1068, 111), 1069, 116), 1070, 13), 1071, 10) in
  let a12 = wr(wr(wr(wr(a11, 1072, 72), 1073, 97), 1074, 110), 1075, 100) in
  let a13 = wr(wr(wr(wr(a12, 1076, 108), 1077, 101), 1078, 32), 1079, 61) in
  let a14 = wr(wr(wr(wr(a13, 1080, 32), 1081, 49), 1082, 58), 1083, 49) in
  let a15 = wr(wr(wr(wr(a14, 1084, 13), 1085, 10), 1086, 66), 1087, 97) in
  let a16 = wr(wr(wr(wr(a15, 1088, 110), 1089, 100), 1090, 115), 1091, 32) in
  let a17 = wr(wr(wr(wr(a16, 1092, 61), 1093, 32), 1094, 51), 1095, 13) in
  let a18 = wr(wr(wr(wr(a17, 1096, 10), 1097, 83), 1098, 116), 1099, 114) in
  let a19 = wr(wr(wr(wr(a18, 1100, 105), 1101, 99), 1102, 116), 1103, 66) in
  let a20 = wr(wr(wr(wr(a19, 1104, 97), 1105, 110), 1106, 100), 1107, 115) in
  let a21 = wr(wr(wr(wr(a20, 1108, 32), 1109, 61), 1110, 32), 1111, 49) in
  let a22 = wr(wr(a21, 1112, 13), 1113, 10) in
  wr(a22, 2055, 90);
fn load_t26(s:ints) -> ints =
  wr(s, 2055, 0);
fn load_t27(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 111), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 121), 1030, 32), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 111), 1033, 109), 1034, 109), 1035, 101) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 116), 1038, 10), 1039, 59) in
  let a4 = wr(wr(wr(wr(a3, 1040, 32), 1041, 97), 1042, 110), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 104), 1046, 101), 1047, 114) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t28(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 111), 1065, 111), 1066, 116), 1067, 0) in
  let a11 = wr(a10, 1068, 10) in
  wr(a11, 2055, 45);
fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 111), 1065, 111), 1066, 116), 1067, 7) in
  let a11 = wr(a10, 1068, 10) in
  wr(a11, 2055, 45);
fn load_t30(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 13) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 111), 1065, 111), 1066, 116), 1067, 10) in
  wr(a10, 2055, 44);
fn load_t31(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 111), 1065, 111), 1066, 116), 1067, 13) in
  wr(a10, 2055, 44);
fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10), 1027, 80) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 114), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 61), 1034, 114), 1035, 111) in
  let a3 = wr(wr(wr(a2, 1036, 111), 1037, 116), 1038, 10) in
  wr(a3, 2055, 15);
fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 10), 1055, 80) in
  let a8 = wr(wr(wr(wr(a7, 1056, 97), 1057, 114), 1058, 101), 1059, 110) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 61), 1062, 114), 1063, 111) in
  let a10 = wr(wr(wr(a9, 1064, 111), 1065, 116), 1066, 10) in
  wr(a10, 2055, 43);
fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 120) in
  let a8 = wr(wr(wr(wr(a7, 1056, 10), 1057, 80), 1058, 97), 1059, 114) in
  let a9 = wr(wr(wr(wr(a8, 1060, 101), 1061, 110), 1062, 116), 1063, 61) in
  let a10 = wr(wr(wr(wr(a9, 1064, 114), 1065, 111), 1066, 111), 1067, 116) in
  let a11 = wr(a10, 1068, 10) in
  wr(a11, 2055, 45);
fn load_t35(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 79), 1026, 116), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 114), 1030, 83), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 116), 1034, 105), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 93), 1038, 10), 1039, 80) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 114), 1042, 101), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 114), 1047, 111) in
  let a6 = wr(wr(wr(a5, 1048, 111), 1049, 116), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t36(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 111), 1065, 111), 1066, 116), 1067, 10) in
  let a11 = wr(wr(wr(wr(a10, 1068, 91), 1069, 69), 1070, 110), 1071, 104) in
  let a12 = wr(wr(wr(wr(a11, 1072, 97), 1073, 110), 1074, 99), 1075, 101) in
  let a13 = wr(wr(wr(wr(a12, 1076, 100), 1077, 84), 1078, 114), 1079, 97) in
  let a14 = wr(wr(wr(wr(a13, 1080, 110), 1081, 115), 1082, 109), 1083, 105) in
  let a15 = wr(wr(wr(wr(a14, 1084, 115), 1085, 115), 1086, 105), 1087, 111) in
  let a16 = wr(wr(wr(wr(a15, 1088, 110), 1089, 83), 1090, 101), 1091, 108) in
  let a17 = wr(wr(wr(wr(a16, 1092, 101), 1093, 99), 1094, 116), 1095, 105) in
  let a18 = wr(wr(wr(wr(a17, 1096, 111), 1097, 110), 1098, 93), 1099, 10) in
  let a19 = wr(wr(wr(wr(a18, 1100, 72), 1101, 97), 1102, 110), 1103, 100) in
  let a20 = wr(wr(wr(wr(a19, 1104, 108), 1105, 101), 1106, 61), 1107, 49) in
  let a21 = wr(wr(a20, 1108, 58), 1109, 10) in
  wr(a21, 2055, 86);
fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 80), 1025, 97), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 110), 1029, 116), 1030, 61), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 111), 1033, 111), 1034, 116), 1035, 10) in
  wr(a2, 2055, 12);
fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 10) in
  wr(a9, 2055, 39);
fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 66), 1057, 97), 1058, 100), 1059, 32) in
  let a9 = wr(wr(wr(wr(a8, 1060, 75), 1061, 101), 1062, 121), 1063, 61) in
  let a10 = wr(wr(a9, 1064, 49), 1065, 10) in
  wr(a10, 2055, 42);
fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 111), 1065, 111), 1066, 116), 1067, 10) in
  let a11 = wr(wr(wr(wr(a10, 1068, 80), 1069, 97), 1070, 114), 1071, 101) in
  let a12 = wr(wr(wr(wr(a11, 1072, 110), 1073, 116), 1074, 61), 1075, 105) in
  let a13 = wr(wr(wr(wr(a12, 1076, 110), 1077, 103), 1078, 114), 1079, 101) in
  let a14 = wr(wr(wr(a13, 1080, 115), 1081, 115), 1082, 10) in
  wr(a14, 2055, 59);
fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 66), 1057, 97), 1058, 110), 1059, 100) in
  let a9 = wr(wr(wr(wr(a8, 1060, 115), 1061, 61), 1062, 50), 1063, 10) in
  let a10 = wr(wr(wr(wr(a9, 1064, 66), 1065, 97), 1066, 110), 1067, 100) in
  let a11 = wr(wr(wr(wr(a10, 1068, 115), 1069, 61), 1070, 52), 1071, 10) in
  wr(a11, 2055, 48);
fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 85), 1057, 110), 1058, 107), 1059, 110) in
  let a9 = wr(wr(wr(wr(a8, 1060, 111), 1061, 119), 1062, 110), 1063, 61) in
  let a10 = wr(wr(a9, 1064, 49), 1065, 10) in
  wr(a10, 2055, 42);
fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 10) in
  wr(a9, 2055, 40);
fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 66), 1057, 97), 1058, 110), 1059, 100) in
  let a9 = wr(wr(wr(a8, 1060, 115), 1061, 61), 1062, 10) in
  wr(a9, 2055, 39);
fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 110) in
  let a10 = wr(wr(wr(wr(a9, 1064, 111), 1065, 119), 1066, 104), 1067, 101) in
  let a11 = wr(wr(wr(a10, 1068, 114), 1069, 101), 1070, 10) in
  wr(a11, 2055, 47);
fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 72), 1057, 97), 1058, 110), 1059, 100) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 101), 1062, 61), 1063, 122) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);
fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 66), 1057, 97), 1058, 110), 1059, 100) in
  let a9 = wr(wr(wr(wr(a8, 1060, 115), 1061, 61), 1062, 45), 1063, 49) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);
fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 66), 1057, 97), 1058, 110), 1059, 100) in
  let a9 = wr(wr(wr(wr(a8, 1060, 115), 1061, 61), 1062, 97), 1063, 98) in
  let a10 = wr(wr(a9, 1064, 99), 1065, 10) in
  wr(a10, 2055, 42);
fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 83), 1057, 116), 1058, 114), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 116), 1062, 66), 1063, 97) in
  let a10 = wr(wr(wr(wr(a9, 1064, 110), 1065, 100), 1066, 115), 1067, 61) in
  let a11 = wr(wr(a10, 1068, 120), 1069, 10) in
  wr(a11, 2055, 46);
fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 81), 1057, 117), 1058, 97), 1059, 110) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 117), 1062, 109), 1063, 66) in
  let a10 = wr(wr(wr(wr(a9, 1064, 121), 1065, 116), 1066, 101), 1067, 115) in
  let a11 = wr(wr(wr(wr(a10, 1068, 61), 1069, 98), 1070, 97), 1071, 100) in
  let a12 = wr(wr(a11, 1072, 33), 1073, 10) in
  wr(a12, 2055, 50);
fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 69), 1026, 110), 1027, 104) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 99), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 84), 1034, 114), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 115), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 83), 1046, 101), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 110), 1054, 93), 1055, 10) in
  wr(a7, 2055, 32);
fn load_test(s:ints, t:int) -> ints = ((t <= 25) ? ((t <= 12) ? ((t <= 5) ? ((t <= 2) ? ((t <= 0) ? load_t0(s) : ((t <= 1) ? load_t1(s) : load_t2(s))) : ((t <= 3) ? load_t3(s) : ((t <= 4) ? load_t4(s) : load_t5(s)))) : ((t <= 8) ? ((t <= 6) ? load_t6(s) : ((t <= 7) ? load_t7(s) : load_t8(s))) : ((t <= 10) ? ((t <= 9) ? load_t9(s) : load_t10(s)) : ((t <= 11) ? load_t11(s) : load_t12(s))))) : ((t <= 18) ? ((t <= 15) ? ((t <= 13) ? load_t13(s) : ((t <= 14) ? load_t14(s) : load_t15(s))) : ((t <= 16) ? load_t16(s) : ((t <= 17) ? load_t17(s) : load_t18(s)))) : ((t <= 21) ? ((t <= 19) ? load_t19(s) : ((t <= 20) ? load_t20(s) : load_t21(s))) : ((t <= 23) ? ((t <= 22) ? load_t22(s) : load_t23(s)) : ((t <= 24) ? load_t24(s) : load_t25(s)))))) : ((t <= 38) ? ((t <= 31) ? ((t <= 28) ? ((t <= 26) ? load_t26(s) : ((t <= 27) ? load_t27(s) : load_t28(s))) : ((t <= 29) ? load_t29(s) : ((t <= 30) ? load_t30(s) : load_t31(s)))) : ((t <= 34) ? ((t <= 32) ? load_t32(s) : ((t <= 33) ? load_t33(s) : load_t34(s))) : ((t <= 36) ? ((t <= 35) ? load_t35(s) : load_t36(s)) : ((t <= 37) ? load_t37(s) : load_t38(s))))) : ((t <= 44) ? ((t <= 41) ? ((t <= 39) ? load_t39(s) : ((t <= 40) ? load_t40(s) : load_t41(s))) : ((t <= 42) ? load_t42(s) : ((t <= 43) ? load_t43(s) : load_t44(s)))) : ((t <= 47) ? ((t <= 45) ? load_t45(s) : ((t <= 46) ? load_t46(s) : load_t47(s))) : ((t <= 49) ? ((t <= 48) ? load_t48(s) : load_t49(s)) : ((t <= 50) ? load_t50(s) : load_t51(s)))))));
fn exp_code(t:int) -> int = ((t <= 25) ? ((t <= 12) ? ((t <= 5) ? ((t <= 2) ? ((t <= 0) ? 0 : ((t <= 1) ? 0 : 0)) : ((t <= 3) ? 0 : ((t <= 4) ? 0 : 0))) : ((t <= 8) ? ((t <= 6) ? 0 : ((t <= 7) ? 0 : 0)) : ((t <= 10) ? ((t <= 9) ? 0 : 0) : ((t <= 11) ? 0 : 0)))) : ((t <= 18) ? ((t <= 15) ? ((t <= 13) ? 0 : ((t <= 14) ? 0 : 0)) : ((t <= 16) ? 0 : ((t <= 17) ? 0 : 0))) : ((t <= 21) ? ((t <= 19) ? 0 : ((t <= 20) ? 0 : 0)) : ((t <= 23) ? ((t <= 22) ? 0 : 0) : ((t <= 24) ? 0 : 0))))) : ((t <= 38) ? ((t <= 31) ? ((t <= 28) ? ((t <= 26) ? 1 : ((t <= 27) ? 11 : 2)) : ((t <= 29) ? 2 : ((t <= 30) ? 2 : 2))) : ((t <= 34) ? ((t <= 32) ? 3 : ((t <= 33) ? 3 : 3)) : ((t <= 36) ? ((t <= 35) ? 4 : 5) : ((t <= 37) ? 6 : 6)))) : ((t <= 44) ? ((t <= 41) ? ((t <= 39) ? 7 : ((t <= 40) ? 8 : 8)) : ((t <= 42) ? 7 : ((t <= 43) ? 9 : 9))) : ((t <= 47) ? ((t <= 45) ? 10 : ((t <= 46) ? 10 : 10)) : ((t <= 49) ? ((t <= 48) ? 10 : 10) : ((t <= 50) ? 10 : 11))))));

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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1163154225), 1, 0), 2, 52), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 52, s0, 52) in
  let passed = rd(s1, 1) in
  let ok = (passed == 52) ? 1 : 0 in
  let err = (passed == 52) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
