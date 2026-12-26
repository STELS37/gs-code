// Pure-GS zero-libc systemd.network(5) [HierarchyTokenBucket]/[HierarchyTokenBucketClass] validator.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x48544231 ("HTB1"), pass_count, total_tests=52, ok_flag, err_flag]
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

fn lookup_sec(h:int, l:int) -> int = ((l == 20 && h == 3703467) ? 1 : ((l == 25 && h == 30446162) ? 2 : 0));
fn lookup_key_bit(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 1 : ((l == 6 && h == 6775816) ? 2 : ((l == 12 && h == 2800658) ? 4 : ((l == 13 && h == 7363114) ? 8 : ((l == 7 && h == 1763584) ? 16 : ((l == 8 && h == 9158717) ? 32 : ((l == 12 && h == 1907673) ? 64 : ((l == 8 && h == 22257022) ? 128 : ((l == 13 && h == 6827586) ? 256 : ((l == 4 && h == 2539776) ? 512 : ((l == 4 && h == 2096421) ? 1024 : ((l == 11 && h == 14980969) ? 2048 : 0))))))))))));
fn lookup_key_sec(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 3 : ((l == 6 && h == 6775816) ? 1 : ((l == 12 && h == 2800658) ? 1 : ((l == 13 && h == 7363114) ? 1 : ((l == 7 && h == 1763584) ? 2 : ((l == 8 && h == 9158717) ? 2 : ((l == 12 && h == 1907673) ? 2 : ((l == 8 && h == 22257022) ? 2 : ((l == 13 && h == 6827586) ? 2 : ((l == 4 && h == 2539776) ? 2 : ((l == 4 && h == 2096421) ? 2 : ((l == 11 && h == 14980969) ? 2 : 0))))))))))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 6 && h == 1048475) ? 10 : ((l == 6 && h == 6775816) ? 11 : ((l == 12 && h == 2800658) ? 12 : ((l == 13 && h == 7363114) ? 13 : ((l == 7 && h == 1763584) ? 11 : ((l == 8 && h == 9158717) ? 13 : ((l == 12 && h == 1907673) ? 14 : ((l == 8 && h == 22257022) ? 14 : ((l == 13 && h == 6827586) ? 14 : ((l == 4 && h == 2539776) ? 14 : ((l == 4 && h == 2096421) ? 14 : ((l == 11 && h == 14980969) ? 14 : 0))))))))))));
fn is_parent_kw(h:int, l:int) -> int = ((l == 4 && h == 3506402) ? 1 : ((l == 7 && h == 387211) ? 1 : ((l == 6 && h == 18316393) ? 1 : ((l == 6 && h == 3822852) ? 1 : 0))));

fn pack_fsm(err:int, st:int, csec:int, seen:int, cr:int, wsp:int, bw:int, kc:int) -> int =
  err * 131072 + st * 16384 + csec * 4096 + seen * 1024 + cr * 512 + wsp * 256 + bw * 128 + kc;

fn pack_meta(kl:int, vl:int, fl:int) -> int = kl * 65536 + vl * 256 + fl;

// flags: 1=hexcol_bad, 2=qty_bad, 4=first_digit, 8=has_colon, 16=dig_bad
fn check_val(typ:int, vh:int, vl:int, fl:int, bw:int) -> int =
  let hc_bad = fl % 2 in
  let q_bad = (fl / 2) % 2 in
  let fdig = (fl / 4) % 2 in
  let hcol = (fl / 8) % 2 in
  let d_bad = (fl / 16) % 2 in
  let is_hdl = (hc_bad == 0 && vl >= 2 && vl <= 9) ? 1 : 0 in
  (vl <= 0 || bw != 0) ? 0 :
  (typ == 10) ? ((is_parent_kw(vh, vl) == 1 || (is_hdl == 1 && hcol == 1)) ? 1 : 0) :
  (typ == 11) ? is_hdl :
  (typ == 12) ? ((hc_bad == 0 && vl >= 1 && vl <= 9) ? 1 : 0) :
  (typ == 13) ? ((d_bad == 0 && vl >= 1 && vl <= 10) ? 1 : 0) :
  (typ == 14) ? ((q_bad == 0 && fdig == 1 && vl >= 1 && vl <= 16) ? 1 : 0) : 0;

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
  let err = p / 131072 in
  let seen = (p / 1024) % 4 in
  let kc = p % 128 in
  let final_err = (len <= 0 || len > 256) ? 1 : ((err != 0) ? err : ((seen == 0 || kc == 0) ? 11 : 0)) in
  wr(r1, 2054, final_err);

fn load_t0(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 80) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 114), 1050, 101), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 61), 1054, 114), 1055, 111) in
  let a8 = wr(wr(wr(a7, 1056, 111), 1057, 116), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 80) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 114), 1050, 101), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 61), 1054, 105), 1055, 110) in
  let a8 = wr(wr(wr(wr(a7, 1056, 103), 1057, 114), 1058, 101), 1059, 115) in
  let a9 = wr(wr(a8, 1060, 115), 1061, 10) in
  wr(a9, 2055, 38);

fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 80) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 114), 1050, 101), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 61), 1054, 49), 1055, 58) in
  let a8 = wr(wr(a7, 1056, 48), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 72) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 110), 1050, 100), 1051, 108) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 48), 1055, 48) in
  let a8 = wr(wr(wr(a7, 1056, 48), 1057, 49), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 72) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 110), 1050, 100), 1051, 108) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 49), 1055, 58) in
  let a8 = wr(wr(a7, 1056, 48), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 68) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 102), 1050, 97), 1051, 117) in
  let a7 = wr(wr(wr(wr(a6, 1052, 108), 1053, 116), 1054, 67), 1055, 108) in
  let a8 = wr(wr(wr(wr(a7, 1056, 97), 1057, 115), 1058, 115), 1059, 61) in
  let a9 = wr(wr(wr(a8, 1060, 49), 1061, 48), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 68) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 102), 1050, 97), 1051, 117) in
  let a7 = wr(wr(wr(wr(a6, 1052, 108), 1053, 116), 1054, 67), 1055, 108) in
  let a8 = wr(wr(wr(wr(a7, 1056, 97), 1057, 115), 1058, 115), 1059, 61) in
  let a9 = wr(wr(wr(wr(a8, 1060, 49), 1061, 58), 1062, 49), 1063, 48) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);

fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 82) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 116), 1050, 101), 1051, 84) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 81), 1054, 117), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 116), 1058, 117), 1059, 109) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 49), 1062, 48), 1063, 10) in
  wr(a9, 2055, 40);

fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 80) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 114), 1050, 101), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 61), 1054, 114), 1055, 111) in
  let a8 = wr(wr(wr(wr(a7, 1056, 111), 1057, 116), 1058, 10), 1059, 72) in
  let a9 = wr(wr(wr(wr(a8, 1060, 97), 1061, 110), 1062, 100), 1063, 108) in
  let a10 = wr(wr(wr(wr(a9, 1064, 101), 1065, 61), 1066, 49), 1067, 58) in
  let a11 = wr(wr(wr(wr(a10, 1068, 10), 1069, 68), 1070, 101), 1071, 102) in
  let a12 = wr(wr(wr(wr(a11, 1072, 97), 1073, 117), 1074, 108), 1075, 116) in
  let a13 = wr(wr(wr(wr(a12, 1076, 67), 1077, 108), 1078, 97), 1079, 115) in
  let a14 = wr(wr(wr(wr(a13, 1080, 115), 1081, 61), 1082, 49), 1083, 58) in
  let a15 = wr(wr(a14, 1084, 50), 1085, 10) in
  wr(a15, 2055, 62);

fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 67), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 80), 1053, 97), 1054, 114), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 116), 1058, 61), 1059, 114) in
  let a9 = wr(wr(wr(wr(a8, 1060, 111), 1061, 111), 1062, 116), 1063, 10) in
  wr(a9, 2055, 40);

fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 67), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 80), 1053, 97), 1054, 114), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 116), 1058, 61), 1059, 49) in
  let a9 = wr(wr(wr(a8, 1060, 58), 1061, 48), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 67), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 67), 1053, 108), 1054, 97), 1055, 115) in
  let a8 = wr(wr(wr(wr(a7, 1056, 115), 1057, 73), 1058, 100), 1059, 61) in
  let a9 = wr(wr(wr(wr(a8, 1060, 49), 1061, 58), 1062, 49), 1063, 48) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);

fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 67), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 80), 1053, 114), 1054, 105), 1055, 111) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 105), 1058, 116), 1059, 121) in
  let a9 = wr(wr(wr(a8, 1060, 61), 1061, 49), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 67), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 81), 1053, 117), 1054, 97), 1055, 110) in
  let a8 = wr(wr(wr(wr(a7, 1056, 116), 1057, 117), 1058, 109), 1059, 66) in
  let a9 = wr(wr(wr(wr(a8, 1060, 121), 1061, 116), 1062, 101), 1063, 115) in
  let a10 = wr(wr(wr(wr(a9, 1064, 61), 1065, 49), 1066, 53), 1067, 48) in
  let a11 = wr(wr(a10, 1068, 48), 1069, 10) in
  wr(a11, 2055, 46);

fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 67), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 77), 1053, 84), 1054, 85), 1055, 66) in
  let a8 = wr(wr(wr(wr(a7, 1056, 121), 1057, 116), 1058, 101), 1059, 115) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 49), 1062, 53), 1063, 48) in
  let a10 = wr(wr(a9, 1064, 48), 1065, 10) in
  wr(a10, 2055, 42);

fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 67), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 79), 1053, 118), 1054, 101), 1055, 114) in
  let a8 = wr(wr(wr(wr(a7, 1056, 104), 1057, 101), 1058, 97), 1059, 100) in
  let a9 = wr(wr(wr(wr(a8, 1060, 66), 1061, 121), 1062, 116), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 115), 1065, 61), 1066, 49), 1067, 56) in
  let a11 = wr(a10, 1068, 10) in
  wr(a11, 2055, 45);

fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 67), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 82), 1053, 97), 1054, 116), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 48), 1059, 77) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 67), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 67), 1053, 101), 1054, 105), 1055, 108) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 53), 1058, 48), 1059, 77) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 67), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 66), 1053, 117), 1054, 102), 1055, 102) in
  let a8 = wr(wr(wr(wr(a7, 1056, 101), 1057, 114), 1058, 66), 1059, 121) in
  let a9 = wr(wr(wr(wr(a8, 1060, 116), 1061, 101), 1062, 115), 1063, 61) in
  let a10 = wr(wr(wr(wr(a9, 1064, 51), 1065, 50), 1066, 75), 1067, 10) in
  wr(a10, 2055, 44);

fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 67), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 67), 1053, 108), 1054, 97), 1055, 115) in
  let a8 = wr(wr(wr(wr(a7, 1056, 115), 1057, 73), 1058, 100), 1059, 61) in
  let a9 = wr(wr(wr(wr(a8, 1060, 49), 1061, 58), 1062, 49), 1063, 10) in
  let a10 = wr(wr(wr(wr(a9, 1064, 82), 1065, 97), 1066, 116), 1067, 101) in
  let a11 = wr(wr(wr(wr(a10, 1068, 61), 1069, 49), 1070, 48), 1071, 77) in
  let a12 = wr(wr(wr(wr(a11, 1072, 10), 1073, 67), 1074, 101), 1075, 105) in
  let a13 = wr(wr(wr(wr(a12, 1076, 108), 1077, 61), 1078, 50), 1079, 48) in
  let a14 = wr(wr(a13, 1080, 77), 1081, 10) in
  wr(a14, 2055, 58);

fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 80) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 114), 1050, 101), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 61), 1054, 114), 1055, 111) in
  let a8 = wr(wr(wr(wr(a7, 1056, 111), 1057, 116), 1058, 10), 1059, 91) in
  let a9 = wr(wr(wr(wr(a8, 1060, 72), 1061, 105), 1062, 101), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 97), 1065, 114), 1066, 99), 1067, 104) in
  let a11 = wr(wr(wr(wr(a10, 1068, 121), 1069, 84), 1070, 111), 1071, 107) in
  let a12 = wr(wr(wr(wr(a11, 1072, 101), 1073, 110), 1074, 66), 1075, 117) in
  let a13 = wr(wr(wr(wr(a12, 1076, 99), 1077, 107), 1078, 101), 1079, 116) in
  let a14 = wr(wr(wr(wr(a13, 1080, 67), 1081, 108), 1082, 97), 1083, 115) in
  let a15 = wr(wr(wr(wr(a14, 1084, 115), 1085, 93), 1086, 10), 1087, 82) in
  let a16 = wr(wr(wr(wr(a15, 1088, 97), 1089, 116), 1090, 101), 1091, 61) in
  let a17 = wr(wr(wr(a16, 1092, 53), 1093, 77), 1094, 10) in
  wr(a17, 2055, 71);

fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 10), 1034, 91), 1035, 72) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 101), 1038, 114), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 99), 1042, 104), 1043, 121) in
  let a5 = wr(wr(wr(wr(a4, 1044, 84), 1045, 111), 1046, 107), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 66), 1050, 117), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 107), 1053, 101), 1054, 116), 1055, 93) in
  let a8 = wr(wr(wr(wr(a7, 1056, 10), 1057, 72), 1058, 97), 1059, 110) in
  let a9 = wr(wr(wr(wr(a8, 1060, 100), 1061, 108), 1062, 101), 1063, 61) in
  let a10 = wr(wr(wr(wr(a9, 1064, 49), 1065, 58), 1066, 48), 1067, 10) in
  wr(a10, 2055, 44);

fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 59), 1025, 32), 1026, 115), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 105), 1030, 99), 1031, 111) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 111), 1034, 110), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 91), 1037, 72), 1038, 105), 1039, 101) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 97), 1042, 114), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 104), 1045, 121), 1046, 84), 1047, 111) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 101), 1050, 110), 1051, 66) in
  let a7 = wr(wr(wr(wr(a6, 1052, 117), 1053, 99), 1054, 107), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 116), 1057, 67), 1058, 108), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 115), 1061, 115), 1062, 93), 1063, 10) in
  let a10 = wr(wr(wr(wr(a9, 1064, 80), 1065, 114), 1066, 105), 1067, 111) in
  let a11 = wr(wr(wr(wr(a10, 1068, 114), 1069, 105), 1070, 116), 1071, 121) in
  let a12 = wr(wr(wr(a11, 1072, 61), 1073, 48), 1074, 10) in
  wr(a12, 2055, 51);

fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 13), 1047, 10) in
  let a6 = wr(wr(wr(wr(a5, 1048, 80), 1049, 97), 1050, 114), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 110), 1053, 116), 1054, 61), 1055, 114) in
  let a8 = wr(wr(wr(wr(a7, 1056, 111), 1057, 111), 1058, 116), 1059, 13) in
  let a9 = wr(wr(wr(wr(a8, 1060, 10), 1061, 82), 1062, 97), 1063, 116) in
  let a10 = wr(wr(wr(wr(a9, 1064, 101), 1065, 84), 1066, 111), 1067, 81) in
  let a11 = wr(wr(wr(wr(a10, 1068, 117), 1069, 97), 1070, 110), 1071, 116) in
  let a12 = wr(wr(wr(wr(a11, 1072, 117), 1073, 109), 1074, 61), 1075, 49) in
  let a13 = wr(wr(wr(a12, 1076, 48), 1077, 13), 1078, 10) in
  wr(a13, 2055, 55);

fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 32), 1025, 32), 1026, 91), 1027, 72) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 101), 1030, 114), 1031, 97) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 99), 1034, 104), 1035, 121) in
  let a3 = wr(wr(wr(wr(a2, 1036, 84), 1037, 111), 1038, 107), 1039, 101) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 66), 1042, 117), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 107), 1045, 101), 1046, 116), 1047, 93) in
  let a6 = wr(wr(wr(wr(a5, 1048, 32), 1049, 32), 1050, 10), 1051, 32) in
  let a7 = wr(wr(wr(wr(a6, 1052, 32), 1053, 72), 1054, 97), 1055, 110) in
  let a8 = wr(wr(wr(wr(a7, 1056, 100), 1057, 108), 1058, 101), 1059, 32) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 32), 1062, 49), 1063, 58) in
  let a10 = wr(wr(wr(wr(a9, 1064, 48), 1065, 32), 1066, 32), 1067, 10) in
  wr(a10, 2055, 44);

fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 80) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 114), 1050, 101), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 61), 1054, 114), 1055, 111) in
  let a8 = wr(wr(wr(wr(a7, 1056, 111), 1057, 116), 1058, 10), 1059, 10) in
  let a9 = wr(wr(wr(wr(a8, 1060, 35), 1061, 32), 1062, 116), 1063, 97) in
  let a10 = wr(wr(wr(a9, 1064, 105), 1065, 108), 1066, 10) in
  wr(a10, 2055, 43);

fn load_t26(s:ints) -> ints =
  wr(s, 2055, 0);

fn load_t27(s:ints) -> ints =
  wr(s, 2055, 287);

fn load_t28(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 72) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 110), 1050, 100), 1051, 108) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 49), 1055, 58) in
  let a8 = wr(wr(wr(a7, 1056, 48), 1057, 1), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 72) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 110), 1050, 100), 1051, 108) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 49), 1055, 58) in
  let a8 = wr(wr(wr(a7, 1056, 48), 1057, 127), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t30(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 13), 1047, 72) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 110), 1050, 100), 1051, 108) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 49), 1055, 58) in
  let a8 = wr(wr(a7, 1056, 48), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t31(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 72) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 110), 1050, 100), 1051, 108) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 49), 1055, 58) in
  let a8 = wr(wr(a7, 1056, 48), 1057, 13) in
  wr(a8, 2055, 34);

fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 10), 1046, 72), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 100), 1050, 108), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 49), 1054, 58), 1055, 48) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 101), 1047, 120) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 114), 1050, 97), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 72), 1053, 97), 1054, 110), 1055, 100) in
  let a8 = wr(wr(wr(wr(a7, 1056, 108), 1057, 101), 1058, 61), 1059, 49) in
  let a9 = wr(wr(wr(a8, 1060, 58), 1061, 48), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10), 1027, 72) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 110), 1030, 100), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 61), 1034, 49), 1035, 58) in
  let a3 = wr(wr(a2, 1036, 48), 1037, 10) in
  wr(a3, 2055, 14);

fn load_t35(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 65), 1027, 75) in
  let a1 = wr(wr(wr(wr(a0, 1028, 69), 1029, 93), 1030, 10), 1031, 80) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 114), 1034, 101), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 116), 1037, 61), 1038, 114), 1039, 111) in
  let a4 = wr(wr(wr(a3, 1040, 111), 1041, 116), 1042, 10) in
  wr(a4, 2055, 19);

fn load_t36(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 80) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 114), 1050, 101), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 61), 1054, 114), 1055, 111) in
  let a8 = wr(wr(wr(wr(a7, 1056, 111), 1057, 116), 1058, 10), 1059, 91) in
  let a9 = wr(wr(wr(wr(a8, 1060, 72), 1061, 105), 1062, 101), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 97), 1065, 114), 1066, 99), 1067, 104) in
  let a11 = wr(wr(wr(wr(a10, 1068, 121), 1069, 84), 1070, 111), 1071, 107) in
  let a12 = wr(wr(wr(wr(a11, 1072, 101), 1073, 110), 1074, 66), 1075, 117) in
  let a13 = wr(wr(wr(wr(a12, 1076, 99), 1077, 107), 1078, 101), 1079, 116) in
  let a14 = wr(wr(a13, 1080, 93), 1081, 10) in
  wr(a14, 2055, 58);

fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 80), 1025, 97), 1026, 114), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 110), 1029, 116), 1030, 61), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 111), 1033, 111), 1034, 116), 1035, 10) in
  wr(a2, 2055, 12);

fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 80) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 114), 1050, 101), 1051, 110) in
  let a7 = wr(wr(a6, 1052, 116), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 111), 1050, 111), 1051, 116) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);

fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 85) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 107), 1050, 110), 1051, 111) in
  let a7 = wr(wr(wr(wr(a6, 1052, 119), 1053, 110), 1054, 75), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 121), 1057, 61), 1058, 49), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 82) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 116), 1050, 101), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 49), 1053, 48), 1054, 77), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 80) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 114), 1050, 101), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 61), 1054, 114), 1055, 111) in
  let a8 = wr(wr(wr(wr(a7, 1056, 111), 1057, 116), 1058, 10), 1059, 80) in
  let a9 = wr(wr(wr(wr(a8, 1060, 97), 1061, 114), 1062, 101), 1063, 110) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 61), 1066, 105), 1067, 110) in
  let a11 = wr(wr(wr(wr(a10, 1068, 103), 1069, 114), 1070, 101), 1071, 115) in
  let a12 = wr(wr(a11, 1072, 115), 1073, 10) in
  wr(a12, 2055, 50);

fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 80) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 114), 1050, 101), 1051, 110) in
  let a7 = wr(wr(wr(a6, 1052, 116), 1053, 61), 1054, 10) in
  wr(a7, 2055, 31);

fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 80) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 114), 1050, 101), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 61), 1054, 98), 1055, 97) in
  let a8 = wr(wr(wr(a7, 1056, 100), 1057, 33), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 72) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 110), 1050, 100), 1051, 108) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 122), 1055, 122) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 72) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 110), 1050, 100), 1051, 108) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 49), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10), 1047, 82) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 116), 1050, 101), 1051, 84) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 81), 1054, 117), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 116), 1058, 117), 1059, 109) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 97), 1062, 98), 1063, 99) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);

fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 67), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 80), 1053, 114), 1054, 105), 1055, 111) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 105), 1058, 116), 1059, 121) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 104), 1062, 105), 1063, 103) in
  let a10 = wr(wr(a9, 1064, 104), 1065, 10) in
  wr(a10, 2055, 42);

fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 67), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 82), 1053, 97), 1054, 116), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 102), 1058, 97), 1059, 115) in
  let a9 = wr(wr(a8, 1060, 116), 1061, 10) in
  wr(a9, 2055, 38);

fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 67), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 67), 1053, 101), 1054, 105), 1055, 108) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 109), 1058, 97), 1059, 120) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 72), 1026, 105), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 97), 1030, 114), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 104), 1033, 121), 1034, 84), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 101), 1038, 110), 1039, 66) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 99), 1042, 107), 1043, 101) in
  let a5 = wr(wr(wr(a4, 1044, 116), 1045, 93), 1046, 10) in
  wr(a5, 2055, 23);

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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1213481521), 1, 0), 2, 52), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 52, s0, 52) in
  let passed = rd(s1, 1) in
  let ok = (passed == 52) ? 1 : 0 in
  let err = (passed == 52) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
