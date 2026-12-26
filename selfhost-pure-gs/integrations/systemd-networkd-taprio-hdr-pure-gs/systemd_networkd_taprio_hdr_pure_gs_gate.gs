// Pure-GS zero-libc systemd.network(5) [TimeAwareShaper] (TAPRIO) qdisc INI validator gate.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x54415052 ("TAPR"), pass_count, total_tests=52, ok_flag, err_flag]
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

fn lookup_sec(h:int, l:int) -> int = ((l == 15 && h == 30549236) ? 1 : 0);
fn lookup_key_bit(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 1 : ((l == 6 && h == 6775816) ? 2 : ((l == 11 && h == 9482782) ? 4 : ((l == 5 && h == 31648789) ? 8 : ((l == 12 && h == 2273907) ? 16 : ((l == 11 && h == 16645780) ? 32 : ((l == 5 && h == 851637) ? 64 : 0)))))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 10 : ((l == 6 && h == 6775816) ? 11 : ((l == 11 && h == 9482782) ? 12 : ((l == 5 && h == 31648789) ? 13 : ((l == 12 && h == 2273907) ? 14 : ((l == 11 && h == 16645780) ? 15 : ((l == 5 && h == 851637) ? 16 : 0)))))));
fn is_parent_kw(h:int, l:int) -> int = ((l == 4 && h == 3506402) ? 1 : ((l == 7 && h == 387211) ? 1 : ((l == 6 && h == 18316393) ? 1 : ((l == 6 && h == 3822852) ? 1 : 0))));
fn is_clock_kw(h:int, l:int) -> int = ((l == 3 && h == 114588) ? 1 : ((l == 9 && h == 22844562) ? 1 : ((l == 8 && h == 3892323) ? 1 : ((l == 8 && h == 16970101) ? 1 : 0))));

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
  (typ == 13) ? is_clock_kw(vh, vl) :
  ((typ == 12 || typ == 14 || typ == 15 || typ == 16) ? is_uint : 0);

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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 114), 1050, 111), 1051, 111) in
  let a7 = wr(wr(a6, 1052, 116), 1053, 10) in
  wr(a7, 2055, 30);
fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 105), 1050, 110), 1051, 103) in
  let a7 = wr(wr(wr(wr(a6, 1052, 114), 1053, 101), 1054, 115), 1055, 115) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 99), 1050, 108), 1051, 115) in
  let a7 = wr(wr(wr(wr(a6, 1052, 97), 1053, 99), 1054, 116), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 101), 1050, 103), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 115), 1054, 115), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 49), 1050, 58), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 49), 1050, 58), 1051, 50) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);
fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 102), 1050, 102), 1051, 102) in
  let a7 = wr(wr(wr(wr(a6, 1052, 102), 1053, 58), 1054, 48), 1055, 48) in
  let a8 = wr(wr(wr(a7, 1056, 48), 1057, 49), 1058, 10) in
  wr(a8, 2055, 35);
fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 72), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 100), 1046, 108), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 49), 1050, 58), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 72), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 100), 1046, 108), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 49), 1050, 48), 1051, 58) in
  let a7 = wr(wr(wr(a6, 1052, 50), 1053, 48), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 72), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 100), 1046, 108), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 97), 1050, 98), 1051, 58) in
  let a7 = wr(wr(wr(a6, 1052, 99), 1053, 100), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 66), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 84), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 109), 1049, 101), 1050, 83), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 99), 1053, 61), 1054, 48), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 66), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 84), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 109), 1049, 101), 1050, 83), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 99), 1053, 61), 1054, 49), 1055, 48) in
  let a8 = wr(wr(wr(a7, 1056, 48), 1057, 48), 1058, 10) in
  wr(a8, 2055, 35);
fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 66), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 84), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 109), 1049, 101), 1050, 83), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 99), 1053, 61), 1054, 49), 1055, 50) in
  let a8 = wr(wr(wr(wr(a7, 1056, 51), 1057, 52), 1058, 53), 1059, 54) in
  let a9 = wr(wr(wr(wr(a8, 1060, 55), 1061, 56), 1062, 57), 1063, 10) in
  wr(a9, 2055, 40);
fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 67), 1043, 108) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 99), 1046, 107), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 97), 1050, 105), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 67), 1043, 108) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 99), 1046, 107), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 109), 1049, 111), 1050, 110), 1051, 111) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 111), 1054, 110), 1055, 105) in
  let a8 = wr(wr(a7, 1056, 99), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 67), 1043, 108) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 99), 1046, 107), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 98), 1049, 111), 1050, 111), 1051, 116) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 105), 1054, 109), 1055, 101) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 67), 1043, 108) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 99), 1046, 107), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 101), 1050, 97), 1051, 108) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 105), 1054, 109), 1055, 101) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 84), 1043, 114) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 102), 1046, 102), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 99), 1049, 67), 1050, 108), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 115), 1053, 115), 1054, 61), 1055, 50) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 84), 1043, 114) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 102), 1046, 102), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 99), 1049, 67), 1050, 108), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 115), 1053, 115), 1054, 61), 1055, 56) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 114) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 111), 1046, 114), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 121), 1050, 77), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 112), 1053, 61), 1054, 48), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 114) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 111), 1046, 114), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 121), 1050, 77), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 112), 1053, 61), 1054, 49), 1055, 53) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 70), 1043, 108) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 103), 1046, 115), 1047, 61) in
  let a6 = wr(wr(a5, 1048, 48), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 70), 1043, 108) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 103), 1046, 115), 1047, 61) in
  let a6 = wr(wr(a5, 1048, 49), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 70), 1043, 108) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 103), 1046, 115), 1047, 61) in
  let a6 = wr(wr(a5, 1048, 50), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 10), 1034, 59), 1035, 32) in
  let a3 = wr(wr(wr(wr(a2, 1036, 115), 1037, 101), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 91), 1042, 84), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 109), 1045, 101), 1046, 65), 1047, 119) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 114), 1050, 101), 1051, 83) in
  let a7 = wr(wr(wr(wr(a6, 1052, 104), 1053, 97), 1054, 112), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 93), 1058, 10), 1059, 80) in
  let a9 = wr(wr(wr(wr(a8, 1060, 97), 1061, 114), 1062, 101), 1063, 110) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 61), 1066, 114), 1067, 111) in
  let a11 = wr(wr(wr(wr(a10, 1068, 111), 1069, 116), 1070, 10), 1071, 72) in
  let a12 = wr(wr(wr(wr(a11, 1072, 97), 1073, 110), 1074, 100), 1075, 108) in
  let a13 = wr(wr(wr(wr(a12, 1076, 101), 1077, 61), 1078, 49), 1079, 58) in
  let a14 = wr(wr(wr(wr(a13, 1080, 48), 1081, 10), 1082, 66), 1083, 97) in
  let a15 = wr(wr(wr(wr(a14, 1084, 115), 1085, 101), 1086, 84), 1087, 105) in
  let a16 = wr(wr(wr(wr(a15, 1088, 109), 1089, 101), 1090, 83), 1091, 101) in
  let a17 = wr(wr(wr(wr(a16, 1092, 99), 1093, 61), 1094, 53), 1095, 48) in
  let a18 = wr(wr(wr(wr(a17, 1096, 48), 1097, 10), 1098, 67), 1099, 108) in
  let a19 = wr(wr(wr(wr(a18, 1100, 111), 1101, 99), 1102, 107), 1103, 61) in
  let a20 = wr(wr(wr(wr(a19, 1104, 116), 1105, 97), 1106, 105), 1107, 10) in
  let a21 = wr(wr(wr(wr(a20, 1108, 84), 1109, 114), 1110, 97), 1111, 102) in
  let a22 = wr(wr(wr(wr(a21, 1112, 102), 1113, 105), 1114, 99), 1115, 67) in
  let a23 = wr(wr(wr(wr(a22, 1116, 108), 1117, 97), 1118, 115), 1119, 115) in
  let a24 = wr(wr(wr(wr(a23, 1120, 61), 1121, 52), 1122, 10), 1123, 80) in
  let a25 = wr(wr(wr(wr(a24, 1124, 114), 1125, 105), 1126, 111), 1127, 114) in
  let a26 = wr(wr(wr(wr(a25, 1128, 105), 1129, 116), 1130, 121), 1131, 77) in
  let a27 = wr(wr(wr(wr(a26, 1132, 97), 1133, 112), 1134, 61), 1135, 49) in
  let a28 = wr(wr(wr(wr(a27, 1136, 10), 1137, 70), 1138, 108), 1139, 97) in
  let a29 = wr(wr(wr(wr(a28, 1140, 103), 1141, 115), 1142, 61), 1143, 48) in
  let a30 = wr(a29, 1144, 10) in
  wr(a30, 2055, 121);
fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 13), 1042, 10), 1043, 80) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 114), 1046, 101), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 32), 1050, 61), 1051, 32) in
  let a7 = wr(wr(wr(wr(a6, 1052, 114), 1053, 111), 1054, 111), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 13), 1057, 10), 1058, 72), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 100), 1062, 108), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 32), 1065, 61), 1066, 32), 1067, 49) in
  let a11 = wr(wr(wr(wr(a10, 1068, 58), 1069, 49), 1070, 13), 1071, 10) in
  let a12 = wr(wr(wr(wr(a11, 1072, 67), 1073, 108), 1074, 111), 1075, 99) in
  let a13 = wr(wr(wr(wr(a12, 1076, 107), 1077, 32), 1078, 61), 1079, 32) in
  let a14 = wr(wr(wr(wr(a13, 1080, 109), 1081, 111), 1082, 110), 1083, 111) in
  let a15 = wr(wr(wr(wr(a14, 1084, 116), 1085, 111), 1086, 110), 1087, 105) in
  let a16 = wr(wr(wr(wr(a15, 1088, 99), 1089, 13), 1090, 10), 1091, 84) in
  let a17 = wr(wr(wr(wr(a16, 1092, 114), 1093, 97), 1094, 102), 1095, 102) in
  let a18 = wr(wr(wr(wr(a17, 1096, 105), 1097, 99), 1098, 67), 1099, 108) in
  let a19 = wr(wr(wr(wr(a18, 1100, 97), 1101, 115), 1102, 115), 1103, 32) in
  let a20 = wr(wr(wr(wr(a19, 1104, 61), 1105, 32), 1106, 51), 1107, 13) in
  let a21 = wr(wr(wr(wr(a20, 1108, 10), 1109, 70), 1110, 108), 1111, 97) in
  let a22 = wr(wr(wr(wr(a21, 1112, 103), 1113, 115), 1114, 32), 1115, 61) in
  let a23 = wr(wr(wr(wr(a22, 1116, 32), 1117, 49), 1118, 13), 1119, 10) in
  wr(a23, 2055, 96);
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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 114), 1050, 111), 1051, 111) in
  let a7 = wr(wr(wr(a6, 1052, 116), 1053, 0), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 114), 1050, 111), 1051, 111) in
  let a7 = wr(wr(wr(a6, 1052, 116), 1053, 7), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t30(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 13), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 114), 1050, 111), 1051, 111) in
  let a7 = wr(wr(a6, 1052, 116), 1053, 10) in
  wr(a7, 2055, 30);
fn load_t31(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 114), 1050, 111), 1051, 111) in
  let a7 = wr(wr(a6, 1052, 116), 1053, 13) in
  wr(a7, 2055, 30);
fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10), 1027, 80) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 114), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 61), 1034, 114), 1035, 111) in
  let a3 = wr(wr(wr(a2, 1036, 111), 1037, 116), 1038, 10) in
  wr(a3, 2055, 15);
fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 80), 1042, 97), 1043, 114) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 110), 1046, 116), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 111), 1050, 111), 1051, 116) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);
fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 120), 1042, 10), 1043, 80) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 114), 1046, 101), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 61), 1050, 114), 1051, 111) in
  let a7 = wr(wr(wr(a6, 1052, 111), 1053, 116), 1054, 10) in
  wr(a7, 2055, 31);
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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 114), 1050, 111), 1051, 111) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 10), 1054, 91), 1055, 84) in
  let a8 = wr(wr(wr(wr(a7, 1056, 105), 1057, 109), 1058, 101), 1059, 65) in
  let a9 = wr(wr(wr(wr(a8, 1060, 119), 1061, 97), 1062, 114), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 83), 1065, 104), 1066, 97), 1067, 112) in
  let a11 = wr(wr(wr(wr(a10, 1068, 101), 1069, 114), 1070, 93), 1071, 10) in
  let a12 = wr(wr(wr(wr(a11, 1072, 72), 1073, 97), 1074, 110), 1075, 100) in
  let a13 = wr(wr(wr(wr(a12, 1076, 108), 1077, 101), 1078, 61), 1079, 49) in
  let a14 = wr(wr(a13, 1080, 58), 1081, 10) in
  wr(a14, 2055, 58);
fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 80), 1025, 97), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 110), 1029, 116), 1030, 61), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 111), 1033, 111), 1034, 116), 1035, 10) in
  wr(a2, 2055, 12);
fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 66), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 100), 1045, 32), 1046, 75), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 121), 1049, 61), 1050, 49), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 114), 1050, 111), 1051, 111) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 10), 1054, 80), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 101), 1058, 110), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 105), 1062, 110), 1063, 103) in
  let a10 = wr(wr(wr(wr(a9, 1064, 114), 1065, 101), 1066, 115), 1067, 115) in
  let a11 = wr(a10, 1068, 10) in
  wr(a11, 2055, 45);
fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 67), 1043, 108) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 99), 1046, 107), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 97), 1050, 105), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 67), 1053, 108), 1054, 111), 1055, 99) in
  let a8 = wr(wr(wr(wr(a7, 1056, 107), 1057, 61), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 97), 1061, 108), 1062, 116), 1063, 105) in
  let a10 = wr(wr(wr(a9, 1064, 109), 1065, 101), 1066, 10) in
  wr(a10, 2055, 43);
fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 85), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 107), 1045, 110), 1046, 111), 1047, 119) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 61), 1050, 49), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(a5, 1048, 61), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 67), 1043, 108) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 99), 1046, 107), 1047, 61) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 80), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 110), 1050, 111), 1051, 119) in
  let a7 = wr(wr(wr(wr(a6, 1052, 104), 1053, 101), 1054, 114), 1055, 101) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 72), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 100), 1046, 108), 1047, 101) in
  let a6 = wr(wr(wr(a5, 1048, 61), 1049, 122), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 66), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 84), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 109), 1049, 101), 1050, 83), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 99), 1053, 61), 1054, 45), 1055, 53) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 66), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 84), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 109), 1049, 101), 1050, 83), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 99), 1053, 61), 1054, 97), 1055, 98) in
  let a8 = wr(wr(a7, 1056, 99), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 67), 1043, 108) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 99), 1046, 107), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 117), 1049, 116), 1050, 99), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 10), 1042, 84), 1043, 114) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 102), 1046, 102), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 99), 1049, 67), 1050, 108), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 115), 1053, 115), 1054, 61), 1055, 120) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 84), 1026, 105), 1027, 109) in
  let a1 = wr(wr(wr(wr(a0, 1028, 101), 1029, 65), 1030, 119), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 101), 1034, 83), 1035, 104) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 112), 1038, 101), 1039, 114) in
  let a4 = wr(wr(a3, 1040, 93), 1041, 10) in
  wr(a4, 2055, 18);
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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1413566546), 1, 0), 2, 52), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 52, s0, 52) in
  let passed = rd(s1, 1) in
  let ok = (passed == 52) ? 1 : 0 in
  let err = (passed == 52) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
