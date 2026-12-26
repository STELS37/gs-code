// Pure-GS zero-libc systemd.network(5) [MultiQueue] (tc-multiq) qdisc INI validator gate.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x4D554C51 ("MULQ"), pass_count, total_tests=52, ok_flag, err_flag]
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

fn lookup_sec(h:int, l:int) -> int = ((l == 10 && h == 11733598) ? 1 : 0);
fn lookup_key_bit(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 1 : ((l == 6 && h == 6775816) ? 2 : ((l == 5 && h == 30396645) ? 4 : 0)));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 10 : ((l == 6 && h == 6775816) ? 11 : ((l == 5 && h == 30396645) ? 12 : 0)));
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
  ((typ == 12) ? is_uint : 0);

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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 111), 1046, 111), 1047, 116) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 110), 1046, 103), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 115), 1050, 115), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 99), 1045, 108), 1046, 115), 1047, 97) in
  let a6 = wr(wr(wr(a5, 1048, 99), 1049, 116), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 103), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(a4, 1044, 49), 1045, 58), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 49), 1045, 58), 1046, 50), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 102), 1045, 102), 1046, 102), 1047, 102) in
  let a6 = wr(wr(wr(wr(a5, 1048, 58), 1049, 48), 1050, 48), 1051, 48) in
  let a7 = wr(wr(a6, 1052, 49), 1053, 10) in
  wr(a7, 2055, 30);
fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 48), 1045, 58), 1046, 48), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 108), 1042, 101), 1043, 61) in
  let a5 = wr(wr(wr(a4, 1044, 49), 1045, 58), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 108), 1042, 101), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 49), 1045, 48), 1046, 58), 1047, 50) in
  let a6 = wr(wr(a5, 1048, 48), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 108), 1042, 101), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 98), 1046, 58), 1047, 99) in
  let a6 = wr(wr(a5, 1048, 100), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 108), 1042, 101), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 102), 1045, 102), 1046, 102), 1047, 102) in
  let a6 = wr(wr(a5, 1048, 58), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 66), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 115), 1042, 61), 1043, 48) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 66), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 115), 1042, 61), 1043, 49) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 66), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 115), 1042, 61), 1043, 50) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 66), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 115), 1042, 61), 1043, 52) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 66), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 115), 1042, 61), 1043, 56) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 66), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 115), 1042, 61), 1043, 49) in
  let a5 = wr(wr(a4, 1044, 54), 1045, 10) in
  wr(a5, 2055, 22);
fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 111), 1046, 111), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 10), 1049, 72), 1050, 97), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 100), 1053, 108), 1054, 101), 1055, 61) in
  let a8 = wr(wr(wr(wr(a7, 1056, 49), 1057, 58), 1058, 48), 1059, 10) in
  wr(a8, 2055, 36);
fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 99), 1045, 108), 1046, 115), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 99), 1049, 116), 1050, 10), 1051, 66) in
  let a7 = wr(wr(wr(wr(a6, 1052, 97), 1053, 110), 1054, 100), 1055, 115) in
  let a8 = wr(wr(wr(a7, 1056, 61), 1057, 56), 1058, 10) in
  wr(a8, 2055, 35);
fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 108), 1042, 101), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 50), 1045, 58), 1046, 48), 1047, 10) in
  let a6 = wr(wr(wr(wr(a5, 1048, 66), 1049, 97), 1050, 110), 1051, 100) in
  let a7 = wr(wr(wr(wr(a6, 1052, 115), 1053, 61), 1054, 52), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 10), 1034, 59), 1035, 32) in
  let a3 = wr(wr(wr(wr(a2, 1036, 115), 1037, 101), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 91), 1042, 77), 1043, 117) in
  let a5 = wr(wr(wr(wr(a4, 1044, 108), 1045, 116), 1046, 105), 1047, 81) in
  let a6 = wr(wr(wr(wr(a5, 1048, 117), 1049, 101), 1050, 117), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 93), 1053, 10), 1054, 80), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 101), 1058, 110), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 114), 1062, 111), 1063, 111) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 10), 1066, 72), 1067, 97) in
  let a11 = wr(wr(wr(wr(a10, 1068, 110), 1069, 100), 1070, 108), 1071, 101) in
  let a12 = wr(wr(wr(wr(a11, 1072, 61), 1073, 49), 1074, 58), 1075, 48) in
  let a13 = wr(wr(wr(wr(a12, 1076, 10), 1077, 66), 1078, 97), 1079, 110) in
  let a14 = wr(wr(wr(wr(a13, 1080, 100), 1081, 115), 1082, 61), 1083, 56) in
  let a15 = wr(a14, 1084, 10) in
  wr(a15, 2055, 61);
fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 13), 1037, 10), 1038, 80), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 101), 1042, 110), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 32), 1045, 61), 1046, 32), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 111), 1049, 111), 1050, 116), 1051, 13) in
  let a7 = wr(wr(wr(wr(a6, 1052, 10), 1053, 72), 1054, 97), 1055, 110) in
  let a8 = wr(wr(wr(wr(a7, 1056, 100), 1057, 108), 1058, 101), 1059, 32) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 32), 1062, 49), 1063, 58) in
  let a10 = wr(wr(wr(wr(a9, 1064, 49), 1065, 13), 1066, 10), 1067, 66) in
  let a11 = wr(wr(wr(wr(a10, 1068, 97), 1069, 110), 1070, 100), 1071, 115) in
  let a12 = wr(wr(wr(wr(a11, 1072, 32), 1073, 61), 1074, 32), 1075, 52) in
  let a13 = wr(wr(a12, 1076, 13), 1077, 10) in
  wr(a13, 2055, 54);
fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 32), 1025, 32), 1026, 91), 1027, 77) in
  let a1 = wr(wr(wr(wr(a0, 1028, 117), 1029, 108), 1030, 116), 1031, 105) in
  let a2 = wr(wr(wr(wr(a1, 1032, 81), 1033, 117), 1034, 101), 1035, 117) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 93), 1038, 32), 1039, 32) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 32), 1042, 32), 1043, 66) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 110), 1046, 100), 1047, 115) in
  let a6 = wr(wr(wr(wr(a5, 1048, 32), 1049, 61), 1050, 32), 1051, 49) in
  let a7 = wr(wr(a6, 1052, 54), 1053, 10) in
  wr(a7, 2055, 30);
fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 59), 1025, 32), 1026, 116), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 112), 1029, 10), 1030, 10), 1031, 91) in
  let a2 = wr(wr(wr(wr(a1, 1032, 77), 1033, 117), 1034, 108), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 81), 1038, 117), 1039, 101) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 101), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 80), 1046, 97), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 110), 1050, 116), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 103), 1054, 114), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 115), 1057, 115), 1058, 10), 1059, 10) in
  let a9 = wr(wr(wr(wr(a8, 1060, 72), 1061, 97), 1062, 110), 1063, 100) in
  let a10 = wr(wr(wr(wr(a9, 1064, 108), 1065, 101), 1066, 61), 1067, 97) in
  let a11 = wr(wr(wr(a10, 1068, 58), 1069, 98), 1070, 10) in
  wr(a11, 2055, 47);
fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 110), 1046, 103), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 115), 1050, 115), 1051, 10) in
  wr(a6, 2055, 28);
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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 111), 1046, 111), 1047, 116) in
  let a6 = wr(wr(a5, 1048, 0), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 111), 1046, 111), 1047, 116) in
  let a6 = wr(wr(a5, 1048, 7), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t30(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 13), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 111), 1046, 111), 1047, 116) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t31(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 111), 1046, 111), 1047, 116) in
  let a6 = wr(a5, 1048, 13) in
  wr(a6, 2055, 25);
fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10), 1027, 80) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 114), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 61), 1034, 114), 1035, 111) in
  let a3 = wr(wr(wr(a2, 1036, 111), 1037, 116), 1038, 10) in
  wr(a3, 2055, 15);
fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 80), 1037, 97), 1038, 114), 1039, 101) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 116), 1042, 61), 1043, 114) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 111), 1046, 116), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 120), 1037, 10), 1038, 80), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 101), 1042, 110), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 114), 1046, 111), 1047, 111) in
  let a6 = wr(wr(a5, 1048, 116), 1049, 10) in
  wr(a6, 2055, 26);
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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 111), 1046, 111), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 10), 1049, 91), 1050, 77), 1051, 117) in
  let a7 = wr(wr(wr(wr(a6, 1052, 108), 1053, 116), 1054, 105), 1055, 81) in
  let a8 = wr(wr(wr(wr(a7, 1056, 117), 1057, 101), 1058, 117), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 93), 1061, 10), 1062, 72), 1063, 97) in
  let a10 = wr(wr(wr(wr(a9, 1064, 110), 1065, 100), 1066, 108), 1067, 101) in
  let a11 = wr(wr(wr(wr(a10, 1068, 61), 1069, 49), 1070, 58), 1071, 10) in
  wr(a11, 2055, 48);
fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 80), 1025, 97), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 110), 1029, 116), 1030, 61), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 111), 1033, 111), 1034, 116), 1035, 10) in
  wr(a2, 2055, 12);
fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 10) in
  wr(a4, 2055, 20);
fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 66), 1038, 97), 1039, 100) in
  let a4 = wr(wr(wr(wr(a3, 1040, 32), 1041, 75), 1042, 101), 1043, 121) in
  let a5 = wr(wr(wr(a4, 1044, 61), 1045, 49), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 111), 1046, 111), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 10), 1049, 80), 1050, 97), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 110), 1054, 116), 1055, 61) in
  let a8 = wr(wr(wr(wr(a7, 1056, 105), 1057, 110), 1058, 103), 1059, 114) in
  let a9 = wr(wr(wr(wr(a8, 1060, 101), 1061, 115), 1062, 115), 1063, 10) in
  wr(a9, 2055, 40);
fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 108), 1042, 101), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 49), 1045, 58), 1046, 10), 1047, 72) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 110), 1050, 100), 1051, 108) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 50), 1055, 58) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 66), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 115), 1042, 61), 1043, 49) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 66), 1046, 97), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 100), 1049, 115), 1050, 61), 1051, 50) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);
fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 85), 1038, 110), 1039, 107) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 111), 1042, 119), 1043, 110) in
  let a5 = wr(wr(wr(a4, 1044, 61), 1045, 49), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 66), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 115), 1042, 61), 1043, 10) in
  wr(a4, 2055, 20);
fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 111), 1046, 119), 1047, 104) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 114), 1050, 101), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 49), 1045, 50), 1046, 51), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 108), 1042, 101), 1043, 61) in
  let a5 = wr(wr(a4, 1044, 122), 1045, 10) in
  wr(a5, 2055, 22);
fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 66), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 115), 1042, 61), 1043, 45) in
  let a5 = wr(wr(a4, 1044, 49), 1045, 10) in
  wr(a5, 2055, 22);
fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 66), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 115), 1042, 61), 1043, 97) in
  let a5 = wr(wr(wr(a4, 1044, 98), 1045, 99), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 117), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 116), 1029, 105), 1030, 81), 1031, 117) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 117), 1034, 101), 1035, 93) in
  let a3 = wr(a2, 1036, 10) in
  wr(a3, 2055, 13);
fn load_test(s:ints, t:int) -> ints = ((t <= 25) ? ((t <= 12) ? ((t <= 5) ? ((t <= 2) ? ((t <= 0) ? load_t0(s) : ((t <= 1) ? load_t1(s) : load_t2(s))) : ((t <= 3) ? load_t3(s) : ((t <= 4) ? load_t4(s) : load_t5(s)))) : ((t <= 8) ? ((t <= 6) ? load_t6(s) : ((t <= 7) ? load_t7(s) : load_t8(s))) : ((t <= 10) ? ((t <= 9) ? load_t9(s) : load_t10(s)) : ((t <= 11) ? load_t11(s) : load_t12(s))))) : ((t <= 18) ? ((t <= 15) ? ((t <= 13) ? load_t13(s) : ((t <= 14) ? load_t14(s) : load_t15(s))) : ((t <= 16) ? load_t16(s) : ((t <= 17) ? load_t17(s) : load_t18(s)))) : ((t <= 21) ? ((t <= 19) ? load_t19(s) : ((t <= 20) ? load_t20(s) : load_t21(s))) : ((t <= 23) ? ((t <= 22) ? load_t22(s) : load_t23(s)) : ((t <= 24) ? load_t24(s) : load_t25(s)))))) : ((t <= 38) ? ((t <= 31) ? ((t <= 28) ? ((t <= 26) ? load_t26(s) : ((t <= 27) ? load_t27(s) : load_t28(s))) : ((t <= 29) ? load_t29(s) : ((t <= 30) ? load_t30(s) : load_t31(s)))) : ((t <= 34) ? ((t <= 32) ? load_t32(s) : ((t <= 33) ? load_t33(s) : load_t34(s))) : ((t <= 36) ? ((t <= 35) ? load_t35(s) : load_t36(s)) : ((t <= 37) ? load_t37(s) : load_t38(s))))) : ((t <= 44) ? ((t <= 41) ? ((t <= 39) ? load_t39(s) : ((t <= 40) ? load_t40(s) : load_t41(s))) : ((t <= 42) ? load_t42(s) : ((t <= 43) ? load_t43(s) : load_t44(s)))) : ((t <= 47) ? ((t <= 45) ? load_t45(s) : ((t <= 46) ? load_t46(s) : load_t47(s))) : ((t <= 49) ? ((t <= 48) ? load_t48(s) : load_t49(s)) : ((t <= 50) ? load_t50(s) : load_t51(s)))))));
fn exp_code(t:int) -> int = ((t <= 25) ? ((t <= 12) ? ((t <= 5) ? ((t <= 2) ? ((t <= 0) ? 0 : ((t <= 1) ? 0 : 0)) : ((t <= 3) ? 0 : ((t <= 4) ? 0 : 0))) : ((t <= 8) ? ((t <= 6) ? 0 : ((t <= 7) ? 0 : 0)) : ((t <= 10) ? ((t <= 9) ? 0 : 0) : ((t <= 11) ? 0 : 0)))) : ((t <= 18) ? ((t <= 15) ? ((t <= 13) ? 0 : ((t <= 14) ? 0 : 0)) : ((t <= 16) ? 0 : ((t <= 17) ? 0 : 0))) : ((t <= 21) ? ((t <= 19) ? 0 : ((t <= 20) ? 0 : 0)) : ((t <= 23) ? ((t <= 22) ? 0 : 0) : ((t <= 24) ? 0 : 0))))) : ((t <= 38) ? ((t <= 31) ? ((t <= 28) ? ((t <= 26) ? 1 : ((t <= 27) ? 11 : 2)) : ((t <= 29) ? 2 : ((t <= 30) ? 2 : 2))) : ((t <= 34) ? ((t <= 32) ? 3 : ((t <= 33) ? 3 : 3)) : ((t <= 36) ? ((t <= 35) ? 4 : 5) : ((t <= 37) ? 6 : 6)))) : ((t <= 44) ? ((t <= 41) ? ((t <= 39) ? 7 : ((t <= 40) ? 8 : 8)) : ((t <= 42) ? 8 : ((t <= 43) ? 7 : 9))) : ((t <= 47) ? ((t <= 45) ? 9 : ((t <= 46) ? 10 : 10)) : ((t <= 49) ? ((t <= 48) ? 10 : 10) : ((t <= 50) ? 10 : 11))))));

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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1297435729), 1, 0), 2, 52), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 52, s0, 52) in
  let passed = rd(s1, 1) in
  let ok = (passed == 52) ? 1 : 0 in
  let err = (passed == 52) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
