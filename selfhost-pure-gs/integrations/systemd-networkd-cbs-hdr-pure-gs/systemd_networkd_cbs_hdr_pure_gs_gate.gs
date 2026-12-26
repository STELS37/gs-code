// Pure-GS zero-libc systemd.network(5) [CreditBasedShaper] qdisc INI validator gate.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x43425331 ("CBS1"), pass_count, total_tests=52, ok_flag, err_flag]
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

fn lookup_sec(h:int, l:int) -> int = ((l == 17 && h == 15627569) ? 1 : 0);
fn lookup_key_bit(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 1 : ((l == 6 && h == 6775816) ? 2 : ((l == 9 && h == 3853262) ? 4 : ((l == 9 && h == 24622165) ? 8 : ((l == 8 && h == 11687281) ? 16 : ((l == 8 && h == 27162677) ? 32 : ((l == 7 && h == 15468202) ? 64 : 0)))))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 10 : ((l == 6 && h == 6775816) ? 11 : ((l == 9 && h == 3853262) ? 12 : ((l == 9 && h == 24622165) ? 13 : ((l == 8 && h == 11687281) ? 14 : ((l == 8 && h == 27162677) ? 15 : ((l == 7 && h == 15468202) ? 16 : 0)))))));
fn is_parent_kw(h:int, l:int) -> int = ((l == 4 && h == 3506402) ? 1 : ((l == 7 && h == 387211) ? 1 : ((l == 6 && h == 18316393) ? 1 : ((l == 6 && h == 3822852) ? 1 : 0))));
fn is_bool_kw(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : ((l == 2 && h == 3551) ? 1 : ((l == 3 && h == 109935) ? 1 : 0))))))));

fn pack_fsm(err:int, st:int, csec:int, seen:int, cr:int, wsp:int, bw:int, kc:int) -> int =
  err * 65536 + st * 8192 + csec * 4096 + seen * 2048 + cr * 1024 + wsp * 512 + bw * 256 + kc;

fn pack_meta(kl:int, vl:int, fl:int) -> int = kl * 65536 + vl * 256 + fl;

// flags: 1=hexcol_bad, 2=qty_bad, 4=first_digit, 8=has_colon, 16=dig_bad, 32=sdig_bad, 64=first_minus
fn check_val(typ:int, vh:int, vl:int, fl:int, bw:int) -> int =
  let hc_bad = fl % 2 in
  let hcol = (fl / 8) % 2 in
  let d_bad = (fl / 16) % 2 in
  let sd_bad = (fl / 32) % 2 in
  let fm = (fl / 64) % 2 in
  let is_hdl = (hc_bad == 0 && vl >= 2 && vl <= 9) ? 1 : 0 in
  let is_uint = (d_bad == 0 && vl >= 1 && vl <= 16) ? 1 : 0 in
  let is_sint = (sd_bad == 0 && vl >= 1 && vl <= 16 && (fm == 0 || vl >= 2)) ? 1 : 0 in
  (vl <= 0 || bw != 0) ? 0 :
  (typ == 10) ? ((is_parent_kw(vh, vl) == 1 || (is_hdl == 1 && hcol == 1)) ? 1 : 0) :
  (typ == 11) ? is_hdl :
  (typ == 12) ? is_uint :
  ((typ == 13 || typ == 14 || typ == 15) ? is_sint :
  ((typ == 16) ? is_bool_kw(vh, vl) : 0));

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
    let fv_sd = (d == 1 || b == 45) ? 0 : 1 in
    let fv_fm = (b == 45) ? 1 : 0 in
    fv_hc + fv_q * 2 + fv_fd * 4 + fv_col * 8 + fv_d * 16 + fv_sd * 32 + fv_fm * 64
  ) : 0 in

  let hc_bad = fl % 2 in
  let q_bad = (fl / 2) % 2 in
  let fdig = (fl / 4) % 2 in
  let hcol = (fl / 8) % 2 in
  let d_bad = (fl / 16) % 2 in
  let sd_bad = (fl / 32) % 2 in
  let fm = (fl / 64) % 2 in
  let v_fl =
    ((hc_bad == 0 && (hx == 1 || b == 58)) ? 0 : 1) +
    ((q_bad == 0 && a == 1) ? 0 : 1) * 2 +
    fdig * 4 +
    ((hcol == 1 || b == 58) ? 1 : 0) * 8 +
    ((d_bad == 0 && d == 1) ? 0 : 1) * 16 +
    ((sd_bad == 0 && d == 1) ? 0 : 1) * 32 +
    fm * 64 in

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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 111), 1054, 116), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 110), 1053, 103), 1054, 114), 1055, 101) in
  let a8 = wr(wr(wr(a7, 1056, 115), 1057, 115), 1058, 10) in
  wr(a8, 2055, 35);
fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 108), 1053, 115), 1054, 97), 1055, 99) in
  let a8 = wr(wr(a7, 1056, 116), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 103), 1053, 114), 1054, 101), 1055, 115) in
  let a8 = wr(wr(a7, 1056, 115), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 49) in
  let a7 = wr(wr(a6, 1052, 58), 1053, 10) in
  wr(a7, 2055, 30);
fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 49) in
  let a7 = wr(wr(wr(a6, 1052, 58), 1053, 50), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 102) in
  let a7 = wr(wr(wr(wr(a6, 1052, 102), 1053, 102), 1054, 102), 1055, 58) in
  let a8 = wr(wr(wr(wr(a7, 1056, 48), 1057, 48), 1058, 48), 1059, 49) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);
fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 97), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 101), 1050, 61), 1051, 49) in
  let a7 = wr(wr(a6, 1052, 58), 1053, 10) in
  wr(a7, 2055, 30);
fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 97), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 101), 1050, 61), 1051, 49) in
  let a7 = wr(wr(wr(wr(a6, 1052, 48), 1053, 58), 1054, 50), 1055, 48) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 97), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 101), 1050, 61), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 98), 1053, 58), 1054, 99), 1055, 100) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 73), 1045, 100), 1046, 108), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 83), 1049, 108), 1050, 111), 1051, 112) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 49), 1055, 48) in
  let a8 = wr(wr(wr(a7, 1056, 48), 1057, 48), 1058, 10) in
  wr(a8, 2055, 35);
fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 73), 1045, 100), 1046, 108), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 83), 1049, 108), 1050, 111), 1051, 112) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 48), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 83), 1045, 101), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 83), 1049, 108), 1050, 111), 1051, 112) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 45), 1055, 53) in
  let a8 = wr(wr(wr(a7, 1056, 48), 1057, 48), 1058, 10) in
  wr(a8, 2055, 35);
fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 83), 1045, 101), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 83), 1049, 108), 1050, 111), 1051, 112) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 48), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 83), 1045, 101), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 83), 1049, 108), 1050, 111), 1051, 112) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 50), 1055, 53) in
  let a8 = wr(wr(a7, 1056, 48), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 105), 1046, 67), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 100), 1050, 105), 1051, 116) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 49), 1054, 53), 1055, 48) in
  let a8 = wr(wr(a7, 1056, 48), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 105), 1046, 67), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 100), 1050, 105), 1051, 116) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 45), 1054, 49), 1055, 48) in
  let a8 = wr(wr(a7, 1056, 48), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 111), 1046, 67), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 100), 1050, 105), 1051, 116) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 45), 1054, 49), 1055, 53) in
  let a8 = wr(wr(wr(a7, 1056, 48), 1057, 48), 1058, 10) in
  wr(a8, 2055, 35);
fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 111), 1046, 67), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 100), 1050, 105), 1051, 116) in
  let a7 = wr(wr(wr(a6, 1052, 61), 1053, 48), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 79), 1045, 102), 1046, 102), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 111), 1049, 97), 1050, 100), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 121), 1053, 101), 1054, 115), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 79), 1045, 102), 1046, 102), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 111), 1049, 97), 1050, 100), 1051, 61) in
  let a7 = wr(wr(wr(a6, 1052, 110), 1053, 111), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 79), 1045, 102), 1046, 102), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 111), 1049, 97), 1050, 100), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 114), 1054, 117), 1055, 101) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 79), 1045, 102), 1046, 102), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 111), 1049, 97), 1050, 100), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 102), 1053, 97), 1054, 108), 1055, 115) in
  let a8 = wr(wr(a7, 1056, 101), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 79), 1045, 102), 1046, 102), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 111), 1049, 97), 1050, 100), 1051, 61) in
  let a7 = wr(wr(a6, 1052, 49), 1053, 10) in
  wr(a7, 2055, 30);
fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 10), 1034, 59), 1035, 32) in
  let a3 = wr(wr(wr(wr(a2, 1036, 115), 1037, 101), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 91), 1042, 67), 1043, 114) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 100), 1046, 105), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 66), 1049, 97), 1050, 115), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 100), 1053, 83), 1054, 104), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 112), 1057, 101), 1058, 114), 1059, 93) in
  let a9 = wr(wr(wr(wr(a8, 1060, 10), 1061, 80), 1062, 97), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 101), 1065, 110), 1066, 116), 1067, 61) in
  let a11 = wr(wr(wr(wr(a10, 1068, 114), 1069, 111), 1070, 111), 1071, 116) in
  let a12 = wr(wr(wr(wr(a11, 1072, 10), 1073, 72), 1074, 97), 1075, 110) in
  let a13 = wr(wr(wr(wr(a12, 1076, 100), 1077, 108), 1078, 101), 1079, 61) in
  let a14 = wr(wr(wr(wr(a13, 1080, 49), 1081, 58), 1082, 48), 1083, 10) in
  let a15 = wr(wr(wr(wr(a14, 1084, 73), 1085, 100), 1086, 108), 1087, 101) in
  let a16 = wr(wr(wr(wr(a15, 1088, 83), 1089, 108), 1090, 111), 1091, 112) in
  let a17 = wr(wr(wr(wr(a16, 1092, 101), 1093, 61), 1094, 49), 1095, 48) in
  let a18 = wr(wr(wr(wr(a17, 1096, 48), 1097, 48), 1098, 10), 1099, 83) in
  let a19 = wr(wr(wr(wr(a18, 1100, 101), 1101, 110), 1102, 100), 1103, 83) in
  let a20 = wr(wr(wr(wr(a19, 1104, 108), 1105, 111), 1106, 112), 1107, 101) in
  let a21 = wr(wr(wr(wr(a20, 1108, 61), 1109, 45), 1110, 57), 1111, 48) in
  let a22 = wr(wr(wr(wr(a21, 1112, 48), 1113, 10), 1114, 72), 1115, 105) in
  let a23 = wr(wr(wr(wr(a22, 1116, 67), 1117, 114), 1118, 101), 1119, 100) in
  let a24 = wr(wr(wr(wr(a23, 1120, 105), 1121, 116), 1122, 61), 1123, 50) in
  let a25 = wr(wr(wr(wr(a24, 1124, 48), 1125, 48), 1126, 48), 1127, 10) in
  let a26 = wr(wr(wr(wr(a25, 1128, 76), 1129, 111), 1130, 67), 1131, 114) in
  let a27 = wr(wr(wr(wr(a26, 1132, 101), 1133, 100), 1134, 105), 1135, 116) in
  let a28 = wr(wr(wr(wr(a27, 1136, 61), 1137, 45), 1138, 50), 1139, 48) in
  let a29 = wr(wr(wr(wr(a28, 1140, 48), 1141, 48), 1142, 10), 1143, 79) in
  let a30 = wr(wr(wr(wr(a29, 1144, 102), 1145, 102), 1146, 108), 1147, 111) in
  let a31 = wr(wr(wr(wr(a30, 1148, 97), 1149, 100), 1150, 61), 1151, 111) in
  let a32 = wr(wr(a31, 1152, 110), 1153, 10) in
  wr(a32, 2055, 130);
fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 13) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 32) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 32), 1054, 114), 1055, 111) in
  let a8 = wr(wr(wr(wr(a7, 1056, 111), 1057, 116), 1058, 13), 1059, 10) in
  let a9 = wr(wr(wr(wr(a8, 1060, 72), 1061, 97), 1062, 110), 1063, 100) in
  let a10 = wr(wr(wr(wr(a9, 1064, 108), 1065, 101), 1066, 32), 1067, 61) in
  let a11 = wr(wr(wr(wr(a10, 1068, 32), 1069, 49), 1070, 58), 1071, 49) in
  let a12 = wr(wr(wr(wr(a11, 1072, 13), 1073, 10), 1074, 73), 1075, 100) in
  let a13 = wr(wr(wr(wr(a12, 1076, 108), 1077, 101), 1078, 83), 1079, 108) in
  let a14 = wr(wr(wr(wr(a13, 1080, 111), 1081, 112), 1082, 101), 1083, 32) in
  let a15 = wr(wr(wr(wr(a14, 1084, 61), 1085, 32), 1086, 53), 1087, 48) in
  let a16 = wr(wr(wr(wr(a15, 1088, 48), 1089, 13), 1090, 10), 1091, 83) in
  let a17 = wr(wr(wr(wr(a16, 1092, 101), 1093, 110), 1094, 100), 1095, 83) in
  let a18 = wr(wr(wr(wr(a17, 1096, 108), 1097, 111), 1098, 112), 1099, 101) in
  let a19 = wr(wr(wr(wr(a18, 1100, 32), 1101, 61), 1102, 32), 1103, 45) in
  let a20 = wr(wr(wr(wr(a19, 1104, 53), 1105, 48), 1106, 48), 1107, 13) in
  let a21 = wr(wr(wr(wr(a20, 1108, 10), 1109, 79), 1110, 102), 1111, 102) in
  let a22 = wr(wr(wr(wr(a21, 1112, 108), 1113, 111), 1114, 97), 1115, 100) in
  let a23 = wr(wr(wr(wr(a22, 1116, 32), 1117, 61), 1118, 32), 1119, 111) in
  let a24 = wr(wr(wr(wr(a23, 1120, 102), 1121, 102), 1122, 13), 1123, 10) in
  wr(a24, 2055, 100);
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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 111), 1054, 116), 1055, 0) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 111), 1054, 116), 1055, 7) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t30(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 13) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 111), 1054, 116), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t31(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 111), 1054, 116), 1055, 13) in
  wr(a7, 2055, 32);
fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10), 1027, 80) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 114), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 61), 1034, 114), 1035, 111) in
  let a3 = wr(wr(wr(a2, 1036, 111), 1037, 116), 1038, 10) in
  wr(a3, 2055, 15);
fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 10), 1043, 80) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 114), 1046, 101), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 61), 1050, 114), 1051, 111) in
  let a7 = wr(wr(wr(a6, 1052, 111), 1053, 116), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 120) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 114), 1053, 111), 1054, 111), 1055, 116) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 111), 1054, 116), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 91), 1057, 67), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 100), 1061, 105), 1062, 116), 1063, 66) in
  let a10 = wr(wr(wr(wr(a9, 1064, 97), 1065, 115), 1066, 101), 1067, 100) in
  let a11 = wr(wr(wr(wr(a10, 1068, 83), 1069, 104), 1070, 97), 1071, 112) in
  let a12 = wr(wr(wr(wr(a11, 1072, 101), 1073, 114), 1074, 93), 1075, 10) in
  let a13 = wr(wr(wr(wr(a12, 1076, 72), 1077, 97), 1078, 110), 1079, 100) in
  let a14 = wr(wr(wr(wr(a13, 1080, 108), 1081, 101), 1082, 61), 1083, 49) in
  let a15 = wr(wr(a14, 1084, 58), 1085, 10) in
  wr(a15, 2055, 62);
fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 80), 1025, 97), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 110), 1029, 116), 1030, 61), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 111), 1033, 111), 1034, 116), 1035, 10) in
  wr(a2, 2055, 12);
fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 66), 1045, 97), 1046, 100), 1047, 32) in
  let a6 = wr(wr(wr(wr(a5, 1048, 75), 1049, 101), 1050, 121), 1051, 61) in
  let a7 = wr(wr(a6, 1052, 49), 1053, 10) in
  wr(a7, 2055, 30);
fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 111), 1054, 116), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 114), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 110), 1061, 116), 1062, 61), 1063, 105) in
  let a10 = wr(wr(wr(wr(a9, 1064, 110), 1065, 103), 1066, 114), 1067, 101) in
  let a11 = wr(wr(wr(a10, 1068, 115), 1069, 115), 1070, 10) in
  wr(a11, 2055, 47);
fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 73), 1045, 100), 1046, 108), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 83), 1049, 108), 1050, 111), 1051, 112) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 49), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 73), 1057, 100), 1058, 108), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 83), 1061, 108), 1062, 111), 1063, 112) in
  let a10 = wr(wr(wr(wr(a9, 1064, 101), 1065, 61), 1066, 50), 1067, 10) in
  wr(a10, 2055, 44);
fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 85), 1045, 110), 1046, 107), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 111), 1049, 119), 1050, 110), 1051, 61) in
  let a7 = wr(wr(a6, 1052, 49), 1053, 10) in
  wr(a7, 2055, 30);
fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 83), 1045, 101), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 83), 1049, 108), 1050, 111), 1051, 112) in
  let a7 = wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 61), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 119), 1054, 104), 1055, 101) in
  let a8 = wr(wr(wr(a7, 1056, 114), 1057, 101), 1058, 10) in
  wr(a8, 2055, 35);
fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 97), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 101), 1050, 61), 1051, 122) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);
fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 73), 1045, 100), 1046, 108), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 83), 1049, 108), 1050, 111), 1051, 112) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 45), 1055, 49) in
  let a8 = wr(wr(a7, 1056, 48), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 73), 1045, 100), 1046, 108), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 83), 1049, 108), 1050, 111), 1051, 112) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 97), 1055, 98) in
  let a8 = wr(wr(a7, 1056, 99), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 83), 1045, 101), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 83), 1049, 108), 1050, 111), 1051, 112) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 45), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 79), 1045, 102), 1046, 102), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 111), 1049, 97), 1050, 100), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 109), 1053, 97), 1054, 121), 1055, 98) in
  let a8 = wr(wr(a7, 1056, 101), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 105), 1030, 116), 1031, 66) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 101), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 83), 1037, 104), 1038, 97), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 93), 1043, 10) in
  wr(a4, 2055, 20);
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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1128420145), 1, 0), 2, 52), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 52, s0, 52) in
  let passed = rd(s1, 1) in
  let ok = (passed == 52) ? 1 : 0 in
  let err = (passed == 52) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
