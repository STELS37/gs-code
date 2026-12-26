// Pure-GS zero-libc systemd.network(5) [StochasticFairBlue] qdisc INI validator gate.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x53464251 ("SFBQ"), pass_count, total_tests=52, ok_flag, err_flag]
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

fn lookup_sec(h:int, l:int) -> int = (l == 18 && h == 26517199) ? 1 : 0;
fn lookup_key_bit(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 1 : ((l == 6 && h == 6775816) ? 2 : ((l == 11 && h == 5741527) ? 4 : 0)));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 10 : ((l == 6 && h == 6775816) ? 11 : ((l == 11 && h == 5741527) ? 12 : 0)));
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
  (typ == 12) ? ((d_bad == 0 && vl >= 1 && vl <= 10) ? 1 : 0) : 0;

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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 114), 1053, 111), 1054, 111), 1055, 116) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 110), 1054, 103), 1055, 114) in
  let a8 = wr(wr(wr(wr(a7, 1056, 101), 1057, 115), 1058, 115), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 99), 1053, 108), 1054, 115), 1055, 97) in
  let a8 = wr(wr(wr(a7, 1056, 99), 1057, 116), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 103), 1054, 114), 1055, 101) in
  let a8 = wr(wr(wr(a7, 1056, 115), 1057, 115), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 49), 1053, 58), 1054, 48), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 49), 1053, 97), 1054, 58), 1055, 50) in
  let a8 = wr(wr(a7, 1056, 98), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 102), 1053, 102), 1054, 102), 1055, 102) in
  let a8 = wr(wr(wr(wr(a7, 1056, 58), 1057, 48), 1058, 48), 1059, 48) in
  let a9 = wr(wr(a8, 1060, 49), 1061, 10) in
  wr(a9, 2055, 38);

fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 72), 1046, 97), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 100), 1049, 108), 1050, 101), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 49), 1053, 48), 1054, 58), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 72), 1046, 97), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 100), 1049, 108), 1050, 101), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 49), 1053, 58), 1054, 48), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 72), 1046, 97), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 100), 1049, 108), 1050, 101), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 102), 1053, 102), 1054, 58), 1055, 49) in
  let a8 = wr(wr(a7, 1056, 97), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 72), 1046, 97), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 100), 1049, 108), 1050, 101), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 48), 1053, 48), 1054, 48), 1055, 49) in
  let a8 = wr(wr(a7, 1056, 58), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(a7, 1056, 61), 1057, 48), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 48), 1059, 48) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 48), 1059, 48) in
  let a9 = wr(wr(a8, 1060, 48), 1061, 10) in
  wr(a9, 2055, 38);

fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 48), 1059, 48) in
  let a9 = wr(wr(wr(a8, 1060, 48), 1061, 48), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 54), 1058, 53), 1059, 53) in
  let a9 = wr(wr(wr(a8, 1060, 51), 1061, 53), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 48), 1059, 52) in
  let a9 = wr(wr(wr(wr(a8, 1060, 56), 1061, 53), 1062, 55), 1063, 54) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);

fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 13), 1045, 10), 1046, 80), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 101), 1050, 110), 1051, 116) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 114), 1054, 111), 1055, 111) in
  let a8 = wr(wr(wr(wr(a7, 1056, 116), 1057, 13), 1058, 10), 1059, 80) in
  let a9 = wr(wr(wr(wr(a8, 1060, 97), 1061, 99), 1062, 107), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 76), 1066, 105), 1067, 109) in
  let a11 = wr(wr(wr(wr(a10, 1068, 105), 1069, 116), 1070, 61), 1071, 53) in
  let a12 = wr(wr(wr(wr(a11, 1072, 48), 1073, 48), 1074, 13), 1075, 10) in
  wr(a12, 2055, 52);

fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 10), 1034, 91), 1035, 83) in
  let a3 = wr(wr(wr(wr(a2, 1036, 116), 1037, 111), 1038, 99), 1039, 104) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 115), 1042, 116), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 99), 1045, 70), 1046, 97), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 66), 1050, 108), 1051, 117) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 93), 1054, 10), 1055, 59) in
  let a8 = wr(wr(wr(wr(a7, 1056, 32), 1057, 115), 1058, 101), 1059, 109) in
  let a9 = wr(wr(wr(wr(a8, 1060, 105), 1061, 10), 1062, 80), 1063, 97) in
  let a10 = wr(wr(wr(wr(a9, 1064, 99), 1065, 107), 1066, 101), 1067, 116) in
  let a11 = wr(wr(wr(wr(a10, 1068, 76), 1069, 105), 1070, 109), 1071, 105) in
  let a12 = wr(wr(wr(wr(a11, 1072, 116), 1073, 61), 1074, 50), 1075, 53) in
  let a13 = wr(wr(a12, 1076, 54), 1077, 10) in
  wr(a13, 2055, 54);

fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 114), 1053, 111), 1054, 111), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 10), 1057, 72), 1058, 97), 1059, 110) in
  let a9 = wr(wr(wr(wr(a8, 1060, 100), 1061, 108), 1062, 101), 1063, 61) in
  let a10 = wr(wr(wr(wr(a9, 1064, 49), 1065, 58), 1066, 10), 1067, 80) in
  let a11 = wr(wr(wr(wr(a10, 1068, 97), 1069, 99), 1070, 107), 1071, 101) in
  let a12 = wr(wr(wr(wr(a11, 1072, 116), 1073, 76), 1074, 105), 1075, 109) in
  let a13 = wr(wr(wr(wr(a12, 1076, 105), 1077, 116), 1078, 61), 1079, 49) in
  let a14 = wr(wr(wr(wr(a13, 1080, 48), 1081, 50), 1082, 52), 1083, 10) in
  wr(a14, 2055, 60);

fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 110), 1054, 103), 1055, 114) in
  let a8 = wr(wr(wr(wr(a7, 1056, 101), 1057, 115), 1058, 115), 1059, 10) in
  let a9 = wr(wr(wr(wr(a8, 1060, 72), 1061, 97), 1062, 110), 1063, 100) in
  let a10 = wr(wr(wr(wr(a9, 1064, 108), 1065, 101), 1066, 61), 1067, 50) in
  let a11 = wr(wr(wr(a10, 1068, 58), 1069, 48), 1070, 10) in
  wr(a11, 2055, 47);

fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 72), 1046, 97), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 100), 1049, 108), 1050, 101), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 97), 1053, 58), 1054, 98), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 80), 1057, 97), 1058, 99), 1059, 107) in
  let a9 = wr(wr(wr(wr(a8, 1060, 101), 1061, 116), 1062, 76), 1063, 105) in
  let a10 = wr(wr(wr(wr(a9, 1064, 109), 1065, 105), 1066, 116), 1067, 61) in
  let a11 = wr(wr(wr(wr(a10, 1068, 52), 1069, 48), 1070, 57), 1071, 54) in
  let a12 = wr(a11, 1072, 10) in
  wr(a12, 2055, 49);

fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 32), 1057, 61), 1058, 32), 1059, 49) in
  let a9 = wr(wr(wr(wr(a8, 1060, 50), 1061, 56), 1062, 32), 1063, 10) in
  wr(a9, 2055, 40);

fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 32), 1025, 32), 1026, 91), 1027, 83) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 111), 1030, 99), 1031, 104) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 115), 1034, 116), 1035, 105) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 70), 1038, 97), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 66), 1042, 108), 1043, 117) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 93), 1046, 32), 1047, 32) in
  let a6 = wr(wr(wr(wr(a5, 1048, 10), 1049, 9), 1050, 80), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 99), 1053, 107), 1054, 101), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 76), 1057, 105), 1058, 109), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 61), 1062, 54), 1063, 52) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);

fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 32) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 32), 1054, 99), 1055, 108) in
  let a8 = wr(wr(wr(wr(a7, 1056, 115), 1057, 97), 1058, 99), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 10), 1061, 72), 1062, 97), 1063, 110) in
  let a10 = wr(wr(wr(wr(a9, 1064, 100), 1065, 108), 1066, 101), 1067, 32) in
  let a11 = wr(wr(wr(wr(a10, 1068, 61), 1069, 32), 1070, 49), 1071, 48) in
  let a12 = wr(wr(wr(a11, 1072, 58), 1073, 49), 1074, 10) in
  wr(a12, 2055, 51);

fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 57), 1058, 57), 1059, 57) in
  let a9 = wr(wr(wr(wr(a8, 1060, 57), 1061, 57), 1062, 57), 1063, 10) in
  let a10 = wr(wr(wr(wr(a9, 1064, 35), 1065, 32), 1066, 116), 1067, 114) in
  let a11 = wr(wr(wr(wr(a10, 1068, 97), 1069, 105), 1070, 108), 1071, 105) in
  let a12 = wr(wr(wr(a11, 1072, 110), 1073, 103), 1074, 10) in
  wr(a12, 2055, 51);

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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 0), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 1), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t30(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 13), 1059, 80) in
  let a9 = wr(wr(wr(wr(a8, 1060, 97), 1061, 99), 1062, 107), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 76), 1066, 105), 1067, 109) in
  let a11 = wr(wr(wr(wr(a10, 1068, 105), 1069, 116), 1070, 61), 1071, 50) in
  let a12 = wr(a11, 1072, 10) in
  wr(a12, 2055, 49);

fn load_t31(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 13) in
  wr(a8, 2055, 35);

fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 97), 1046, 99), 1047, 107) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 116), 1050, 76), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 109), 1053, 105), 1054, 116), 1055, 61) in
  let a8 = wr(wr(a7, 1056, 49), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 120), 1045, 10), 1046, 80), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 99), 1049, 107), 1050, 101), 1051, 116) in
  let a7 = wr(wr(wr(wr(a6, 1052, 76), 1053, 105), 1054, 109), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 116), 1057, 61), 1058, 49), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10), 1027, 80) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 99), 1030, 107), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 76), 1034, 105), 1035, 109) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 116), 1038, 61), 1039, 49) in
  let a4 = wr(a3, 1040, 10) in
  wr(a4, 2055, 17);

fn load_t35(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 70), 1026, 97), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 81), 1030, 117), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 117), 1033, 101), 1034, 105), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 103), 1037, 93), 1038, 10), 1039, 80) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 76), 1046, 105), 1047, 109) in
  let a6 = wr(wr(wr(wr(a5, 1048, 105), 1049, 116), 1050, 61), 1051, 49) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);

fn load_t36(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 10), 1059, 91) in
  let a9 = wr(wr(wr(wr(a8, 1060, 83), 1061, 116), 1062, 111), 1063, 99) in
  let a10 = wr(wr(wr(wr(a9, 1064, 104), 1065, 97), 1066, 115), 1067, 116) in
  let a11 = wr(wr(wr(wr(a10, 1068, 105), 1069, 99), 1070, 70), 1071, 97) in
  let a12 = wr(wr(wr(wr(a11, 1072, 105), 1073, 114), 1074, 66), 1075, 108) in
  let a13 = wr(wr(wr(wr(a12, 1076, 117), 1077, 101), 1078, 93), 1079, 10) in
  wr(a13, 2055, 56);

fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 61), 1046, 49), 1047, 10) in
  wr(a5, 2055, 24);

fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 66), 1046, 97), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 32), 1049, 75), 1050, 101), 1051, 121) in
  let a7 = wr(wr(wr(a6, 1052, 61), 1053, 49), 1054, 10) in
  wr(a7, 2055, 31);

fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 10), 1059, 80) in
  let a9 = wr(wr(wr(wr(a8, 1060, 97), 1061, 99), 1062, 107), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 76), 1066, 105), 1067, 109) in
  let a11 = wr(wr(wr(wr(a10, 1068, 105), 1069, 116), 1070, 61), 1071, 50) in
  let a12 = wr(a11, 1072, 10) in
  wr(a12, 2055, 49);

fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 114), 1053, 111), 1054, 111), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 10), 1057, 80), 1058, 97), 1059, 114) in
  let a9 = wr(wr(wr(wr(a8, 1060, 101), 1061, 110), 1062, 116), 1063, 61) in
  let a10 = wr(wr(wr(wr(a9, 1064, 105), 1065, 110), 1066, 103), 1067, 114) in
  let a11 = wr(wr(wr(wr(a10, 1068, 101), 1069, 115), 1070, 115), 1071, 10) in
  wr(a11, 2055, 48);

fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 85), 1046, 110), 1047, 107) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 111), 1050, 119), 1051, 110) in
  let a7 = wr(wr(wr(a6, 1052, 61), 1053, 49), 1054, 10) in
  wr(a7, 2055, 31);

fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(a7, 1056, 61), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 110), 1053, 111), 1054, 119), 1055, 104) in
  let a8 = wr(wr(wr(wr(a7, 1056, 101), 1057, 114), 1058, 101), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 97), 1053, 98), 1054, 99), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 72), 1046, 97), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 100), 1049, 108), 1050, 101), 1051, 61) in
  let a7 = wr(wr(a6, 1052, 122), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 72), 1046, 97), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 100), 1049, 108), 1050, 101), 1051, 61) in
  let a7 = wr(wr(a6, 1052, 49), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 97), 1058, 98), 1059, 99) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 45), 1058, 49), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 116), 1051, 76) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 109), 1054, 105), 1055, 116) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 48), 1059, 75) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 83), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 99), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 105), 1038, 114), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 117), 1042, 101), 1043, 93) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);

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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1397113425), 1, 0), 2, 52), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 52, s0, 52) in
  let passed = rd(s1, 1) in
  let ok = (passed == 52) ? 1 : 0 in
  let err = (passed == 52) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
