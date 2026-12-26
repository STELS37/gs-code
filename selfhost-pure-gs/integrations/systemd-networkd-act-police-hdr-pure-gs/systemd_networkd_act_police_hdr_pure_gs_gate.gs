// Pure-GS zero-libc systemd.network(5) [Police] (tc-plug) qdisc INI validator gate.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x504C5547 ("0x504F4C43"), pass_count, total_tests=52, ok_flag, err_flag]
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

fn lookup_sec(h:int, l:int) -> int = ((l == 6 && h == 13802511) ? 1 : 0);
fn lookup_key_bit(h:int, l:int) -> int = ((l == 4 && h == 2338740) ? 1 : ((l == 4 && h == 2539776) ? 2 : ((l == 5 && h == 30996775) ? 4 : ((l == 3 && h == 76686) ? 8 : ((l == 8 && h == 15514495) ? 16 : ((l == 8 && h == 26565099) ? 32 : ((l == 9 && h == 4185426) ? 64 : ((l == 12 && h == 5766357) ? 128 : ((l == 15 && h == 16796621) ? 256 : ((l == 13 && h == 25888037) ? 512 : ((l == 5 && h == 3684608) ? 1024 : ((l == 6 && h == 26255275) ? 2048 : 0))))))))))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 4 && h == 2338740) ? 13 : ((l == 4 && h == 2539776) ? 12 : ((l == 5 && h == 30996775) ? 12 : ((l == 3 && h == 76686) ? 12 : ((l == 8 && h == 15514495) ? 12 : ((l == 8 && h == 26565099) ? 12 : ((l == 9 && h == 4185426) ? 13 : ((l == 12 && h == 5766357) ? 13 : ((l == 15 && h == 16796621) ? 13 : ((l == 13 && h == 25888037) ? 13 : ((l == 5 && h == 3684608) ? 12 : ((l == 6 && h == 26255275) ? 12 : 0))))))))))));
fn is_parent_kw(h:int, l:int) -> int = ((l == 4 && h == 3506402) ? 1 : ((l == 7 && h == 387211) ? 1 : ((l == 6 && h == 18316393) ? 1 : ((l == 6 && h == 3822852) ? 1 : 0))));
fn is_bool_kw(h:int, l:int) -> int = ((l == 6 && h == 23966732) ? 1 : ((l == 8 && h == 26835274) ? 1 : ((l == 3 && h == 96922) ? 1 : ((l == 4 && h == 3092207) ? 1 : ((l == 4 && h == 3433489) ? 1 : ((l == 2 && h == 3548) ? 1 : ((l == 10 && h == 32747660) ? 1 : ((l == 4 && h == 3441070) ? 1 : ((l == 8 && h == 6506768) ? 1 : ((l == 4 && h == 3529466) ? 1 : ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : 0))))))))))))))));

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
  (typ == 12) ? is_uint :
  ((typ == 13) ? is_bool_kw(vh, vl) : 0);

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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 75), 1034, 105), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 100), 1037, 61), 1038, 112), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 105), 1042, 99), 1043, 101) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 82), 1034, 97), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 61), 1038, 49), 1039, 48) in
  let a4 = wr(wr(wr(wr(a3, 1040, 48), 1041, 48), 1042, 48), 1043, 48) in
  let a5 = wr(wr(a4, 1044, 48), 1045, 10) in
  wr(a5, 2055, 22);
fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 82), 1034, 97), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 61), 1038, 48), 1039, 10) in
  wr(a3, 2055, 16);
fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 66), 1034, 117), 1035, 114) in
  let a3 = wr(wr(wr(wr(a2, 1036, 115), 1037, 116), 1038, 61), 1039, 51) in
  let a4 = wr(wr(wr(wr(a3, 1040, 50), 1041, 55), 1042, 54), 1043, 56) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 77), 1034, 84), 1035, 85) in
  let a3 = wr(wr(wr(wr(a2, 1036, 61), 1037, 49), 1038, 53), 1039, 48) in
  let a4 = wr(wr(a3, 1040, 48), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 80), 1034, 101), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 82), 1038, 97), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 61), 1042, 50), 1043, 48) in
  let a5 = wr(wr(wr(wr(a4, 1044, 48), 1045, 48), 1046, 48), 1047, 48) in
  let a6 = wr(wr(a5, 1048, 48), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 79), 1034, 118), 1035, 101) in
  let a3 = wr(wr(wr(wr(a2, 1036, 114), 1037, 104), 1038, 101), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 61), 1042, 49), 1043, 52) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 76), 1034, 105), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 76), 1038, 97), 1039, 121) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 61), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 104), 1046, 101), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 101), 1050, 116), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 76), 1034, 105), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 76), 1038, 97), 1039, 121) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 61), 1043, 97) in
  let a5 = wr(wr(wr(a4, 1044, 116), 1045, 109), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 69), 1034, 120), 1035, 99) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 101), 1038, 100), 1039, 65) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 116), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 61), 1046, 100), 1047, 114) in
  let a6 = wr(wr(wr(a5, 1048, 111), 1049, 112), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 69), 1034, 120), 1035, 99) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 101), 1038, 100), 1039, 65) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 116), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 61), 1046, 115), 1047, 104) in
  let a6 = wr(wr(wr(a5, 1048, 111), 1049, 116), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 78), 1034, 111), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 69), 1037, 120), 1038, 99), 1039, 101) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 100), 1042, 65), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 105), 1046, 111), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 112), 1050, 97), 1051, 115) in
  let a7 = wr(wr(a6, 1052, 115), 1053, 10) in
  wr(a7, 2055, 30);
fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 78), 1034, 111), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 69), 1037, 120), 1038, 99), 1039, 101) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 100), 1042, 65), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 105), 1046, 111), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 111), 1050, 107), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 67), 1034, 111), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 102), 1037, 111), 1038, 114), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 65), 1041, 99), 1042, 116), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 61), 1047, 112) in
  let a6 = wr(wr(wr(wr(a5, 1048, 105), 1049, 112), 1050, 101), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 67), 1034, 111), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 102), 1037, 111), 1038, 114), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 65), 1041, 99), 1042, 116), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 61), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 108), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 115), 1053, 115), 1054, 105), 1055, 102) in
  let a8 = wr(wr(a7, 1056, 121), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 67), 1034, 111), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 102), 1037, 111), 1038, 114), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 65), 1041, 99), 1042, 116), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 61), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 111), 1049, 110), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 110), 1053, 117), 1054, 101), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 73), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 120), 1038, 61), 1039, 49) in
  let a4 = wr(a3, 1040, 10) in
  wr(a4, 2055, 17);
fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 73), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 120), 1038, 61), 1039, 52) in
  let a4 = wr(wr(a3, 1040, 50), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 65), 1034, 118), 1035, 82) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 116), 1038, 101), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 53), 1041, 48), 1042, 48), 1043, 48) in
  let a5 = wr(wr(wr(a4, 1044, 48), 1045, 48), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 75), 1034, 105), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 100), 1037, 61), 1038, 112), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 105), 1042, 99), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 82), 1046, 97), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 61), 1050, 49), 1051, 48) in
  let a7 = wr(wr(wr(wr(a6, 1052, 48), 1053, 48), 1054, 10), 1055, 66) in
  let a8 = wr(wr(wr(wr(a7, 1056, 117), 1057, 114), 1058, 115), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 49), 1062, 48), 1063, 48) in
  let a10 = wr(wr(wr(wr(a9, 1064, 10), 1065, 77), 1066, 84), 1067, 85) in
  let a11 = wr(wr(wr(wr(a10, 1068, 61), 1069, 49), 1070, 53), 1071, 48) in
  let a12 = wr(wr(a11, 1072, 48), 1073, 10) in
  wr(a12, 2055, 50);
fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 13), 1033, 10), 1034, 75), 1035, 105) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 100), 1038, 61), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 108), 1042, 105), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 13), 1046, 10), 1047, 82) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 116), 1050, 101), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 53), 1053, 48), 1054, 48), 1055, 48) in
  let a8 = wr(wr(wr(wr(a7, 1056, 13), 1057, 10), 1058, 69), 1059, 120) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 101), 1062, 101), 1063, 100) in
  let a10 = wr(wr(wr(wr(a9, 1064, 65), 1065, 99), 1066, 116), 1067, 105) in
  let a11 = wr(wr(wr(wr(a10, 1068, 111), 1069, 110), 1070, 61), 1071, 100) in
  let a12 = wr(wr(wr(wr(a11, 1072, 114), 1073, 111), 1074, 112), 1075, 13) in
  let a13 = wr(a12, 1076, 10) in
  wr(a13, 2055, 53);
fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 10), 1034, 91), 1035, 80) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 108), 1038, 105), 1039, 99) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 93), 1042, 10), 1043, 59) in
  let a5 = wr(wr(wr(wr(a4, 1044, 32), 1045, 115), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 111), 1049, 110), 1050, 100), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 82), 1053, 97), 1054, 116), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 32), 1057, 61), 1058, 32), 1059, 49) in
  let a9 = wr(wr(wr(wr(a8, 1060, 48), 1061, 48), 1062, 48), 1063, 10) in
  let a10 = wr(wr(wr(wr(a9, 1064, 66), 1065, 117), 1066, 114), 1067, 115) in
  let a11 = wr(wr(wr(wr(a10, 1068, 116), 1069, 32), 1070, 61), 1071, 32) in
  let a12 = wr(wr(wr(wr(a11, 1072, 54), 1073, 52), 1074, 10), 1075, 73) in
  let a13 = wr(wr(wr(wr(a12, 1076, 110), 1077, 100), 1078, 101), 1079, 120) in
  let a14 = wr(wr(wr(wr(a13, 1080, 32), 1081, 61), 1082, 32), 1083, 55) in
  let a15 = wr(a14, 1084, 10) in
  wr(a15, 2055, 61);
fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 76), 1034, 105), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 76), 1038, 97), 1039, 121) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 61), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 104), 1046, 101), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 101), 1050, 116), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 69), 1053, 120), 1054, 99), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 101), 1057, 100), 1058, 65), 1059, 99) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 105), 1062, 111), 1063, 110) in
  let a10 = wr(wr(wr(wr(a9, 1064, 61), 1065, 100), 1066, 114), 1067, 111) in
  let a11 = wr(wr(wr(wr(a10, 1068, 112), 1069, 10), 1070, 78), 1071, 111) in
  let a12 = wr(wr(wr(wr(a11, 1072, 116), 1073, 69), 1074, 120), 1075, 99) in
  let a13 = wr(wr(wr(wr(a12, 1076, 101), 1077, 101), 1078, 100), 1079, 65) in
  let a14 = wr(wr(wr(wr(a13, 1080, 99), 1081, 116), 1082, 105), 1083, 111) in
  let a15 = wr(wr(wr(wr(a14, 1084, 110), 1085, 61), 1086, 111), 1087, 107) in
  let a16 = wr(a15, 1088, 10) in
  wr(a16, 2055, 65);
fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 80), 1034, 101), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 82), 1038, 97), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 61), 1042, 57), 1043, 57) in
  let a5 = wr(wr(wr(wr(a4, 1044, 57), 1045, 57), 1046, 57), 1047, 57) in
  let a6 = wr(wr(wr(wr(a5, 1048, 57), 1049, 10), 1050, 65), 1051, 118) in
  let a7 = wr(wr(wr(wr(a6, 1052, 82), 1053, 97), 1054, 116), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 50), 1059, 51) in
  let a9 = wr(wr(wr(wr(a8, 1060, 52), 1061, 53), 1062, 54), 1063, 10) in
  let a10 = wr(wr(wr(wr(a9, 1064, 79), 1065, 118), 1066, 101), 1067, 114) in
  let a11 = wr(wr(wr(wr(a10, 1068, 104), 1069, 101), 1070, 97), 1071, 100) in
  let a12 = wr(wr(wr(a11, 1072, 61), 1073, 52), 1074, 10) in
  wr(a12, 2055, 51);
fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 67), 1034, 111), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 102), 1037, 111), 1038, 114), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 65), 1041, 99), 1042, 116), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 61), 1047, 112) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 115), 1050, 115), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 69), 1053, 120), 1054, 99), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 101), 1057, 100), 1058, 65), 1059, 99) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 105), 1062, 111), 1063, 110) in
  let a10 = wr(wr(wr(wr(a9, 1064, 61), 1065, 114), 1066, 101), 1067, 99) in
  let a11 = wr(wr(wr(wr(a10, 1068, 108), 1069, 97), 1070, 115), 1071, 115) in
  let a12 = wr(wr(wr(wr(a11, 1072, 105), 1073, 102), 1074, 121), 1075, 10) in
  wr(a12, 2055, 52);
fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 75), 1034, 105), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 100), 1037, 61), 1038, 112), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 105), 1042, 99), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 73), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 120), 1050, 61), 1051, 48) in
  let a7 = wr(wr(wr(wr(a6, 1052, 10), 1053, 77), 1054, 84), 1055, 85) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 57), 1058, 48), 1059, 48) in
  let a9 = wr(wr(a8, 1060, 48), 1061, 10) in
  wr(a9, 2055, 38);
fn load_t26(s:ints) -> ints =
  wr(s, 2055, 0);
fn load_t27(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 111), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 121), 1030, 32), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 111), 1033, 109), 1034, 109), 1035, 101) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 116), 1038, 10), 1039, 59) in
  let a4 = wr(wr(wr(wr(a3, 1040, 32), 1041, 115), 1042, 101), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 100), 1047, 32) in
  let a6 = wr(wr(wr(wr(a5, 1048, 99), 1049, 111), 1050, 109), 1051, 109) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 110), 1054, 116), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t28(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 0), 1033, 10), 1034, 82), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 116), 1037, 101), 1038, 61), 1039, 49) in
  let a4 = wr(wr(wr(wr(a3, 1040, 48), 1041, 48), 1042, 48), 1043, 10) in
  wr(a4, 2055, 20);
fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 13), 1033, 82), 1034, 97), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 61), 1038, 49), 1039, 48) in
  let a4 = wr(wr(wr(a3, 1040, 48), 1041, 48), 1042, 10) in
  wr(a4, 2055, 19);
fn load_t30(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 82), 1034, 97), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 61), 1038, 49), 1039, 48) in
  let a4 = wr(wr(wr(a3, 1040, 48), 1041, 48), 1042, 13) in
  wr(a4, 2055, 19);
fn load_t31(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 7), 1033, 10), 1034, 82), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 116), 1037, 101), 1038, 61), 1039, 49) in
  let a4 = wr(wr(wr(wr(a3, 1040, 48), 1041, 48), 1042, 48), 1043, 10) in
  wr(a4, 2055, 20);
fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 10) in
  let a2 = wr(wr(wr(wr(a1, 1032, 82), 1033, 97), 1034, 116), 1035, 101) in
  let a3 = wr(wr(wr(wr(a2, 1036, 61), 1037, 49), 1038, 48), 1039, 48) in
  let a4 = wr(wr(a3, 1040, 48), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 120), 1033, 10), 1034, 82), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 116), 1037, 101), 1038, 61), 1039, 49) in
  let a4 = wr(wr(wr(wr(a3, 1040, 48), 1041, 48), 1042, 48), 1043, 10) in
  wr(a4, 2055, 20);
fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10), 1027, 82) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 116), 1030, 101), 1031, 61) in
  let a2 = wr(wr(wr(wr(a1, 1032, 49), 1033, 48), 1034, 48), 1035, 48) in
  let a3 = wr(a2, 1036, 10) in
  wr(a3, 2055, 13);
fn load_t35(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 85), 1026, 110), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 110), 1029, 111), 1030, 119), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 82), 1035, 97) in
  let a3 = wr(wr(wr(wr(a2, 1036, 116), 1037, 101), 1038, 61), 1039, 49) in
  let a4 = wr(wr(wr(wr(a3, 1040, 48), 1041, 48), 1042, 48), 1043, 10) in
  wr(a4, 2055, 20);
fn load_t36(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 82), 1034, 97), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 61), 1038, 49), 1039, 48) in
  let a4 = wr(wr(wr(wr(a3, 1040, 48), 1041, 48), 1042, 10), 1043, 91) in
  let a5 = wr(wr(wr(wr(a4, 1044, 80), 1045, 111), 1046, 108), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 99), 1049, 101), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 66), 1053, 117), 1054, 114), 1055, 115) in
  let a8 = wr(wr(wr(wr(a7, 1056, 116), 1057, 61), 1058, 49), 1059, 48) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);
fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 82), 1034, 97), 1035, 116) in
  let a3 = wr(wr(a2, 1036, 101), 1037, 10) in
  wr(a3, 2055, 14);
fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 61), 1034, 49), 1035, 48) in
  let a3 = wr(wr(wr(a2, 1036, 48), 1037, 48), 1038, 10) in
  wr(a3, 2055, 15);
fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 66), 1034, 97), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 75), 1037, 101), 1038, 121), 1039, 61) in
  let a4 = wr(wr(a3, 1040, 49), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 82), 1034, 97), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 61), 1038, 49), 1039, 48) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 82), 1042, 97), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 61), 1046, 50), 1047, 48) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 73), 1034, 110), 1035, 100) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 120), 1038, 61), 1039, 49) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 73), 1042, 110), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 120), 1046, 61), 1047, 50) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 66), 1034, 117), 1035, 102) in
  let a3 = wr(wr(wr(wr(a2, 1036, 102), 1037, 101), 1038, 114), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 121), 1041, 101), 1042, 115), 1043, 10) in
  wr(a4, 2055, 20);
fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 82), 1034, 97), 1035, 116) in
  let a3 = wr(wr(wr(a2, 1036, 101), 1037, 61), 1038, 10) in
  wr(a3, 2055, 15);
fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 66), 1034, 117), 1035, 114) in
  let a3 = wr(wr(wr(wr(a2, 1036, 115), 1037, 116), 1038, 61), 1039, 32) in
  let a4 = wr(wr(wr(a3, 1040, 32), 1041, 32), 1042, 10) in
  wr(a4, 2055, 19);
fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 82), 1034, 97), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 61), 1038, 45), 1039, 49) in
  let a4 = wr(a3, 1040, 10) in
  wr(a4, 2055, 17);
fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 82), 1034, 97), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 61), 1038, 97), 1039, 98) in
  let a4 = wr(wr(a3, 1040, 99), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 77), 1034, 84), 1035, 85) in
  let a3 = wr(wr(wr(wr(a2, 1036, 61), 1037, 120), 1038, 121), 1039, 122) in
  let a4 = wr(a3, 1040, 10) in
  wr(a4, 2055, 17);
fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 69), 1034, 120), 1035, 99) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 101), 1038, 100), 1039, 65) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 116), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 61), 1046, 105), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 118), 1049, 97), 1050, 108), 1051, 105) in
  let a7 = wr(wr(a6, 1052, 100), 1053, 10) in
  wr(a7, 2055, 30);
fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 76), 1034, 105), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 76), 1038, 97), 1039, 121) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 61), 1043, 98) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 103), 1046, 117), 1047, 115) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 75), 1034, 105), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 100), 1037, 61), 1038, 111), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 104), 1041, 101), 1042, 114), 1043, 10) in
  wr(a4, 2055, 20);
fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 80), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 99), 1030, 101), 1031, 93) in
  let a2 = wr(a1, 1032, 10) in
  wr(a2, 2055, 9);
fn load_test(s:ints, t:int) -> ints = ((t <= 25) ? ((t <= 12) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? load_t0(s) : load_t1(s)) : ((t <= 2) ? load_t2(s) : load_t3(s))) : ((t <= 5) ? ((t <= 4) ? load_t4(s) : load_t5(s)) : load_t6(s))) : ((t <= 9) ? ((t <= 8) ? ((t <= 7) ? load_t7(s) : load_t8(s)) : load_t9(s)) : ((t <= 11) ? ((t <= 10) ? load_t10(s) : load_t11(s)) : load_t12(s)))) : ((t <= 19) ? ((t <= 16) ? ((t <= 14) ? ((t <= 13) ? load_t13(s) : load_t14(s)) : ((t <= 15) ? load_t15(s) : load_t16(s))) : ((t <= 18) ? ((t <= 17) ? load_t17(s) : load_t18(s)) : load_t19(s))) : ((t <= 22) ? ((t <= 21) ? ((t <= 20) ? load_t20(s) : load_t21(s)) : load_t22(s)) : ((t <= 24) ? ((t <= 23) ? load_t23(s) : load_t24(s)) : load_t25(s))))) : ((t <= 38) ? ((t <= 32) ? ((t <= 29) ? ((t <= 27) ? ((t <= 26) ? load_t26(s) : load_t27(s)) : ((t <= 28) ? load_t28(s) : load_t29(s))) : ((t <= 31) ? ((t <= 30) ? load_t30(s) : load_t31(s)) : load_t32(s))) : ((t <= 35) ? ((t <= 34) ? ((t <= 33) ? load_t33(s) : load_t34(s)) : load_t35(s)) : ((t <= 37) ? ((t <= 36) ? load_t36(s) : load_t37(s)) : load_t38(s)))) : ((t <= 45) ? ((t <= 42) ? ((t <= 40) ? ((t <= 39) ? load_t39(s) : load_t40(s)) : ((t <= 41) ? load_t41(s) : load_t42(s))) : ((t <= 44) ? ((t <= 43) ? load_t43(s) : load_t44(s)) : load_t45(s))) : ((t <= 48) ? ((t <= 47) ? ((t <= 46) ? load_t46(s) : load_t47(s)) : load_t48(s)) : ((t <= 50) ? ((t <= 49) ? load_t49(s) : load_t50(s)) : load_t51(s))))));
fn exp_code(t:int) -> int = ((t <= 25) ? ((t <= 12) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? 0 : 0) : ((t <= 2) ? 0 : 0)) : ((t <= 5) ? ((t <= 4) ? 0 : 0) : 0)) : ((t <= 9) ? ((t <= 8) ? ((t <= 7) ? 0 : 0) : 0) : ((t <= 11) ? ((t <= 10) ? 0 : 0) : 0))) : ((t <= 19) ? ((t <= 16) ? ((t <= 14) ? ((t <= 13) ? 0 : 0) : ((t <= 15) ? 0 : 0)) : ((t <= 18) ? ((t <= 17) ? 0 : 0) : 0)) : ((t <= 22) ? ((t <= 21) ? ((t <= 20) ? 0 : 0) : 0) : ((t <= 24) ? ((t <= 23) ? 0 : 0) : 0)))) : ((t <= 38) ? ((t <= 32) ? ((t <= 29) ? ((t <= 27) ? ((t <= 26) ? 1 : 11) : ((t <= 28) ? 2 : 2)) : ((t <= 31) ? ((t <= 30) ? 2 : 2) : 3)) : ((t <= 35) ? ((t <= 34) ? ((t <= 33) ? 3 : 3) : 4) : ((t <= 37) ? ((t <= 36) ? 5 : 6) : 6))) : ((t <= 45) ? ((t <= 42) ? ((t <= 40) ? ((t <= 39) ? 7 : 8) : ((t <= 41) ? 8 : 7)) : ((t <= 44) ? ((t <= 43) ? 9 : 9) : 10)) : ((t <= 48) ? ((t <= 47) ? ((t <= 46) ? 10 : 10) : 10) : ((t <= 50) ? ((t <= 49) ? 10 : 10) : 11)))));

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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1347374147), 1, 0), 2, 52), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 52, s0, 52) in
  let passed = rd(s1, 1) in
  let ok = (passed == 52) ? 1 : 0 in
  let err = (passed == 52) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
