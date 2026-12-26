// Pure-GS zero-libc systemd.network(5) [BridgeFDB] INI validator gate.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x42464442 ("BFDB"), pass_count, total_tests=52, ok_flag, err_flag]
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

fn lookup_sec(h:int, l:int) -> int = (l == 9 && h == 16227122) ? 1 : 0;
fn lookup_key_bit(h:int, l:int) -> int = ((l == 10 && h == 20531102) ? 1 : ((l == 6 && h == 17728843) ? 2 : ((l == 11 && h == 23488805) ? 4 : ((l == 3 && h == 85137) ? 8 : ((l == 14 && h == 29553616) ? 16 : ((l == 17 && h == 32069250) ? 32 : ((l == 17 && h == 7324084) ? 64 : 0)))))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 10 && h == 20531102) ? 10 : ((l == 6 && h == 17728843) ? 11 : ((l == 11 && h == 23488805) ? 12 : ((l == 3 && h == 85137) ? 13 : ((l == 14 && h == 29553616) ? 14 : ((l == 17 && h == 32069250) ? 15 : ((l == 17 && h == 7324084) ? 15 : 0)))))));
fn is_assoc_val(h:int, l:int) -> int = ((l == 3 && h == 116103) ? 1 : ((l == 4 && h == 3526476) ? 1 : ((l == 6 && h == 26032347) ? 1 : ((l == 6 && h == 14395013) ? 1 : 0))));

fn pack_fsm(err:int, st:int, csec:int, seen:int, cr:int, wsp:int, bw:int, kc:int) -> int =
  err * 65536 + st * 8192 + csec * 4096 + seen * 2048 + cr * 1024 + wsp * 512 + bw * 256 + kc;

fn pack_meta(kl:int, vl:int, fl:int) -> int = kl * 65536 + vl * 256 + fl;

// flags: 1=vp(non-digit), 2=ip_bad, 4=if_bad, 8=mac_bad, 16=has_sep
fn check_val(typ:int, vh:int, vl:int, fl:int, vn:int, bw:int) -> int =
  let vp = fl % 2 in
  let ip_bad = (fl / 2) % 2 in
  let if_bad = (fl / 4) % 2 in
  let mac_bad = (fl / 8) % 2 in
  let hsep = (fl / 16) % 2 in
  (vl <= 0 || bw != 0) ? 0 :
  (typ == 10) ? ((mac_bad == 0 && vl == 17) ? 1 : 0) :
  (typ == 11) ? ((vp == 0 && vl >= 1 && vl <= 4 && vn >= 0 && vn <= 4094) ? 1 : 0) :
  (typ == 12) ? ((ip_bad == 0 && hsep == 1 && vl >= 3 && vl <= 45) ? 1 : 0) :
  (typ == 13) ? ((vp == 0 && vl >= 1 && vl <= 8 && vn >= 1 && vn <= 16777215) ? 1 : 0) :
  (typ == 14) ? is_assoc_val(vh, vl) :
  (typ == 15) ? ((if_bad == 0 && vl >= 1 && vl <= 15) ? 1 : 0) : 0;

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
  let vn = rd(s, 2053) in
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
      (check_val(typ, vh, vl, fl, vn, bw) == 1) ? 0 : 10
    ) : 0 in
  let fin_kc = (st == 7 && e_fin == 0) ? (kc + 1) : kc in
  let fin_mask = (st == 7 && e_fin == 0 && pbit > 0) ? (mask + pbit) : mask in

  let vp = fl % 2 in
  let ip_bad = (fl / 2) % 2 in
  let if_bad = (fl / 4) % 2 in
  let mac_bad = (fl / 8) % 2 in
  let hsep = (fl / 16) % 2 in

  let d = is_digit(b) in
  let a = is_alnum(b) in
  let hx = is_hex(b) in
  let need_colon = (vl == 2 || vl == 5 || vl == 8 || vl == 11 || vl == 14) ? 1 : 0 in
  let mac_ch_ok = (vl < 17 && ((need_colon == 1 && b == 58) || (need_colon == 0 && hx == 1))) ? 1 : 0 in
  let v_vp = (vp == 0 && d == 1) ? 0 : 1 in
  let v_ip_bad = (ip_bad == 0 && (hx == 1 || b == 46 || b == 58)) ? 0 : 1 in
  let v_if_bad = (if_bad == 0 && (a == 1 || b == 95 || b == 46 || b == 45)) ? 0 : 1 in
  let v_mac_bad = (mac_bad == 0 && mac_ch_ok == 1) ? 0 : 1 in
  let v_hsep = (hsep == 1 || b == 46 || b == 58) ? 1 : 0 in
  let v_fl = v_vp + v_ip_bad * 2 + v_if_bad * 4 + v_mac_bad * 8 + v_hsep * 16 in
  let v_vn = (vl < 9 && d == 1 && vn < 20000000) ? (vn * 10 + (b - 48)) : vn in

  let ws = is_ws(b) in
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
    let fv_vp = (d == 1) ? 0 : 1 in
    let fv_ip = (hx == 1 || b == 46 || b == 58) ? 0 : 1 in
    let fv_if = (a == 1 || b == 95 || b == 46 || b == 45) ? 0 : 1 in
    let fv_mac = (hx == 1) ? 0 : 1 in
    let fv_hs = (b == 46 || b == 58) ? 1 : 0 in
    fv_vp + fv_ip * 2 + fv_if * 4 + fv_mac * 8 + fv_hs * 16
  ) : 0 in
  let s6_vn = (ws == 0 && d == 1) ? (b - 48) : 0 in

  let s7_wsp = (ws == 1) ? 1 : wsp in
  let s7_bw = (ws == 0 && wsp == 1) ? 1 : bw in
  let s7_vh = (ws == 0) ? hstep(vh, b) : vh in
  let s7_vl = (ws == 0) ? (vl + 1) : vl in
  let s7_fl = (ws == 0) ? v_fl : fl in
  let s7_vn = (ws == 0) ? v_vn : vn in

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
  let r_vn = (st == 6) ? s6_vn : ((st == 7) ? s7_vn : 0) in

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
  let n_vn = (do_skip == 1 || is_cr == 1) ? vn : ((is_lf == 1) ? 0 : r_vn) in

  let w0 = wr(s, 2048, pack_fsm(n_err, n_st, n_csec, n_seen, n_cr, n_wsp, n_bw, n_kc)) in
  let w1 = wr(w0, 2049, n_mask) in
  let w2 = wr(w1, 2050, n_kh) in
  let w3 = wr(w2, 2051, n_vh) in
  let w4 = wr(w3, 2052, pack_meta(n_kl, n_vl, n_fl)) in
  let w5 = wr(w4, 2053, n_vn) in
  wr(w5, 2056, n_pbit);

fn validate(s:ints) -> ints =
  let len = rd(s, 2055) in
  let r0 = wr(wr(wr(wr(wr(wr(wr(s, 2048, 0), 2049, 0), 2050, 0), 2051, 0), 2052, 0), 2053, 0), 2056, 0) in
  let rlen = (len <= 0 || len > 256) ? 0 : len in
  let r1 = iterate(step_byte, 128, r0, rlen) in
  let p = rd(r1, 2048) in
  let err = p / 65536 in
  let seen = (p / 2048) % 2 in
  let kc = p % 256 in
  let final_err = (len <= 0 || len > 256) ? 1 : ((err != 0) ? err : ((seen == 0 || kc == 0) ? 11 : 0)) in
  wr(r1, 2054, final_err);

fn load_t0(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 77), 1037, 65), 1038, 67), 1039, 65) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 100), 1042, 114), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 115), 1046, 61), 1047, 48) in
  let a6 = wr(wr(wr(wr(a5, 1048, 48), 1049, 58), 1050, 49), 1051, 49) in
  let a7 = wr(wr(wr(wr(a6, 1052, 58), 1053, 50), 1054, 50), 1055, 58) in
  let a8 = wr(wr(wr(wr(a7, 1056, 51), 1057, 51), 1058, 58), 1059, 52) in
  let a9 = wr(wr(wr(wr(a8, 1060, 52), 1061, 58), 1062, 53), 1063, 53) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);

fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 77), 1037, 65), 1038, 67), 1039, 65) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 100), 1042, 114), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 115), 1046, 61), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 58), 1050, 98), 1051, 98) in
  let a7 = wr(wr(wr(wr(a6, 1052, 58), 1053, 99), 1054, 99), 1055, 58) in
  let a8 = wr(wr(wr(wr(a7, 1056, 100), 1057, 100), 1058, 58), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 101), 1061, 58), 1062, 102), 1063, 102) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);

fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 77), 1037, 65), 1038, 67), 1039, 65) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 100), 1042, 114), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 115), 1046, 61), 1047, 65) in
  let a6 = wr(wr(wr(wr(a5, 1048, 65), 1049, 58), 1050, 66), 1051, 66) in
  let a7 = wr(wr(wr(wr(a6, 1052, 58), 1053, 67), 1054, 67), 1055, 58) in
  let a8 = wr(wr(wr(wr(a7, 1056, 68), 1057, 68), 1058, 58), 1059, 69) in
  let a9 = wr(wr(wr(wr(a8, 1060, 69), 1061, 58), 1062, 70), 1063, 70) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);

fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 48) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);

fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 49) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);

fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 49) in
  let a5 = wr(wr(wr(a4, 1044, 48), 1045, 48), 1046, 10) in
  wr(a5, 2055, 23);

fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 52) in
  let a5 = wr(wr(wr(wr(a4, 1044, 48), 1045, 57), 1046, 52), 1047, 10) in
  wr(a5, 2055, 24);

fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 101), 1038, 115), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 110), 1042, 97), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 111), 1046, 110), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 49), 1049, 48), 1050, 46), 1051, 48) in
  let a7 = wr(wr(wr(wr(a6, 1052, 46), 1053, 48), 1054, 46), 1055, 49) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 101), 1038, 115), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 110), 1042, 97), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 111), 1046, 110), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 49), 1049, 57), 1050, 50), 1051, 46) in
  let a7 = wr(wr(wr(wr(a6, 1052, 49), 1053, 54), 1054, 56), 1055, 46) in
  let a8 = wr(wr(wr(wr(a7, 1056, 49), 1057, 48), 1058, 48), 1059, 46) in
  let a9 = wr(wr(wr(wr(a8, 1060, 50), 1061, 53), 1062, 52), 1063, 10) in
  wr(a9, 2055, 40);

fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 101), 1038, 115), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 110), 1042, 97), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 111), 1046, 110), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 50), 1049, 48), 1050, 48), 1051, 49) in
  let a7 = wr(wr(wr(wr(a6, 1052, 58), 1053, 100), 1054, 98), 1055, 56) in
  let a8 = wr(wr(wr(wr(a7, 1056, 58), 1057, 58), 1058, 49), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 78), 1038, 73), 1039, 61) in
  let a4 = wr(wr(a3, 1040, 49), 1041, 10) in
  wr(a4, 2055, 18);

fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 78), 1038, 73), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 49), 1041, 48), 1042, 48), 1043, 48) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);

fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 78), 1038, 73), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 49), 1041, 54), 1042, 55), 1043, 55) in
  let a5 = wr(wr(wr(wr(a4, 1044, 55), 1045, 50), 1046, 49), 1047, 53) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 65), 1037, 115), 1038, 115), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 105), 1042, 97), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 100), 1046, 87), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 104), 1050, 61), 1051, 117) in
  let a7 = wr(wr(wr(a6, 1052, 115), 1053, 101), 1054, 10) in
  wr(a7, 2055, 31);

fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 65), 1037, 115), 1038, 115), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 105), 1042, 97), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 100), 1046, 87), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 104), 1050, 61), 1051, 115) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 108), 1054, 102), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 65), 1037, 115), 1038, 115), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 105), 1042, 97), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 100), 1046, 87), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 104), 1050, 61), 1051, 109) in
  let a7 = wr(wr(wr(wr(a6, 1052, 97), 1053, 115), 1054, 116), 1055, 101) in
  let a8 = wr(wr(a7, 1056, 114), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 65), 1037, 115), 1038, 115), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 105), 1042, 97), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 100), 1046, 87), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 104), 1050, 61), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 117), 1054, 116), 1055, 101) in
  let a8 = wr(wr(a7, 1056, 114), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 79), 1037, 117), 1038, 116), 1039, 103) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 105), 1042, 110), 1043, 103) in
  let a5 = wr(wr(wr(wr(a4, 1044, 73), 1045, 110), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 102), 1050, 97), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 118), 1055, 120) in
  let a8 = wr(wr(wr(wr(a7, 1056, 108), 1057, 97), 1058, 110), 1059, 48) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 73), 1037, 110), 1038, 99), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 109), 1041, 105), 1042, 110), 1043, 103) in
  let a5 = wr(wr(wr(wr(a4, 1044, 73), 1045, 110), 1046, 116), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 102), 1050, 97), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 98), 1055, 114) in
  let a8 = wr(wr(wr(wr(a7, 1056, 45), 1057, 108), 1058, 97), 1059, 110) in
  let a9 = wr(wr(wr(wr(a8, 1060, 46), 1061, 49), 1062, 48), 1063, 10) in
  wr(a9, 2055, 40);

fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 77), 1037, 65), 1038, 67), 1039, 65) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 100), 1042, 114), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 115), 1046, 61), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 58), 1050, 97), 1051, 100) in
  let a7 = wr(wr(wr(wr(a6, 1052, 58), 1053, 98), 1054, 101), 1055, 58) in
  let a8 = wr(wr(wr(wr(a7, 1056, 101), 1057, 102), 1058, 58), 1059, 48) in
  let a9 = wr(wr(wr(wr(a8, 1060, 48), 1061, 58), 1062, 48), 1063, 49) in
  let a10 = wr(wr(wr(wr(a9, 1064, 10), 1065, 86), 1066, 76), 1067, 65) in
  let a11 = wr(wr(wr(wr(a10, 1068, 78), 1069, 73), 1070, 100), 1071, 61) in
  let a12 = wr(wr(wr(wr(a11, 1072, 52), 1073, 50), 1074, 10), 1075, 68) in
  let a13 = wr(wr(wr(wr(a12, 1076, 101), 1077, 115), 1078, 116), 1079, 105) in
  let a14 = wr(wr(wr(wr(a13, 1080, 110), 1081, 97), 1082, 116), 1083, 105) in
  let a15 = wr(wr(wr(wr(a14, 1084, 111), 1085, 110), 1086, 61), 1087, 49) in
  let a16 = wr(wr(wr(wr(a15, 1088, 48), 1089, 46), 1090, 49), 1091, 46) in
  let a17 = wr(wr(wr(wr(a16, 1092, 50), 1093, 46), 1094, 51), 1095, 10) in
  wr(a17, 2055, 72);

fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 32), 1034, 108), 1035, 105) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 101), 1038, 10), 1039, 91) in
  let a4 = wr(wr(wr(wr(a3, 1040, 66), 1041, 114), 1042, 105), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 103), 1045, 101), 1046, 70), 1047, 68) in
  let a6 = wr(wr(wr(wr(a5, 1048, 66), 1049, 93), 1050, 10), 1051, 77) in
  let a7 = wr(wr(wr(wr(a6, 1052, 65), 1053, 67), 1054, 65), 1055, 100) in
  let a8 = wr(wr(wr(wr(a7, 1056, 100), 1057, 114), 1058, 101), 1059, 115) in
  let a9 = wr(wr(wr(wr(a8, 1060, 115), 1061, 61), 1062, 48), 1063, 48) in
  let a10 = wr(wr(wr(wr(a9, 1064, 58), 1065, 49), 1066, 49), 1067, 58) in
  let a11 = wr(wr(wr(wr(a10, 1068, 50), 1069, 50), 1070, 58), 1071, 51) in
  let a12 = wr(wr(wr(wr(a11, 1072, 51), 1073, 58), 1074, 52), 1075, 52) in
  let a13 = wr(wr(wr(wr(a12, 1076, 58), 1077, 53), 1078, 53), 1079, 10) in
  wr(a13, 2055, 56);

fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 59), 1025, 32), 1026, 115), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 105), 1030, 99), 1031, 111) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 111), 1034, 110), 1035, 32) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 111), 1038, 109), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 91), 1045, 66), 1046, 114), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 100), 1049, 103), 1050, 101), 1051, 70) in
  let a7 = wr(wr(wr(wr(a6, 1052, 68), 1053, 66), 1054, 93), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 86), 1057, 76), 1058, 65), 1059, 78) in
  let a9 = wr(wr(wr(wr(a8, 1060, 73), 1061, 100), 1062, 61), 1063, 49) in
  let a10 = wr(wr(a9, 1064, 48), 1065, 10) in
  wr(a10, 2055, 42);

fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 13) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 86), 1038, 76), 1039, 65) in
  let a4 = wr(wr(wr(wr(a3, 1040, 78), 1041, 73), 1042, 100), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 49), 1045, 48), 1046, 13), 1047, 10) in
  let a6 = wr(wr(wr(wr(a5, 1048, 86), 1049, 78), 1050, 73), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 49), 1053, 48), 1054, 48), 1055, 13) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 32), 1025, 32), 1026, 91), 1027, 66) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 105), 1030, 100), 1031, 103) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 70), 1034, 68), 1035, 66) in
  let a3 = wr(wr(wr(wr(a2, 1036, 93), 1037, 32), 1038, 32), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 32), 1041, 32), 1042, 86), 1043, 76) in
  let a5 = wr(wr(wr(wr(a4, 1044, 65), 1045, 78), 1046, 73), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 32), 1049, 61), 1050, 32), 1051, 50) in
  let a7 = wr(wr(wr(wr(a6, 1052, 48), 1053, 32), 1054, 32), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 49) in
  let a5 = wr(wr(wr(wr(a4, 1044, 48), 1045, 10), 1046, 10), 1047, 35) in
  let a6 = wr(wr(wr(wr(a5, 1048, 32), 1049, 116), 1050, 97), 1051, 105) in
  let a7 = wr(wr(a6, 1052, 108), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 77), 1037, 65), 1038, 67), 1039, 65) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 100), 1042, 114), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 115), 1046, 61), 1047, 48) in
  let a6 = wr(wr(wr(wr(a5, 1048, 50), 1049, 58), 1050, 52), 1051, 50) in
  let a7 = wr(wr(wr(wr(a6, 1052, 58), 1053, 97), 1054, 99), 1055, 58) in
  let a8 = wr(wr(wr(wr(a7, 1056, 49), 1057, 49), 1058, 58), 1059, 48) in
  let a9 = wr(wr(wr(wr(a8, 1060, 48), 1061, 58), 1062, 48), 1063, 50) in
  let a10 = wr(wr(wr(wr(a9, 1064, 10), 1065, 65), 1066, 115), 1067, 115) in
  let a11 = wr(wr(wr(wr(a10, 1068, 111), 1069, 99), 1070, 105), 1071, 97) in
  let a12 = wr(wr(wr(wr(a11, 1072, 116), 1073, 101), 1074, 100), 1075, 87) in
  let a13 = wr(wr(wr(wr(a12, 1076, 105), 1077, 116), 1078, 104), 1079, 61) in
  let a14 = wr(wr(wr(wr(a13, 1080, 115), 1081, 101), 1082, 108), 1083, 102) in
  let a15 = wr(a14, 1084, 10) in
  wr(a15, 2055, 61);

fn load_t26(s:ints) -> ints =
  wr(s, 2055, 0);

fn load_t27(s:ints) -> ints =
  wr(s, 2055, 276);

fn load_t28(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 49) in
  let a5 = wr(wr(wr(a4, 1044, 48), 1045, 1), 1046, 10) in
  wr(a5, 2055, 23);

fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 49) in
  let a5 = wr(wr(wr(a4, 1044, 48), 1045, 127), 1046, 10) in
  wr(a5, 2055, 23);

fn load_t30(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 13) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 49) in
  let a5 = wr(wr(a4, 1044, 48), 1045, 10) in
  wr(a5, 2055, 22);

fn load_t31(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 49) in
  let a5 = wr(wr(a4, 1044, 48), 1045, 13) in
  wr(a5, 2055, 22);

fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 10), 1035, 86) in
  let a3 = wr(wr(wr(wr(a2, 1036, 76), 1037, 65), 1038, 78), 1039, 73) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 61), 1042, 49), 1043, 48) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);

fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 101) in
  let a3 = wr(wr(wr(wr(a2, 1036, 120), 1037, 116), 1038, 114), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 86), 1042, 76), 1043, 65) in
  let a5 = wr(wr(wr(wr(a4, 1044, 78), 1045, 73), 1046, 100), 1047, 61) in
  let a6 = wr(wr(wr(a5, 1048, 49), 1049, 48), 1050, 10) in
  wr(a6, 2055, 27);

fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10), 1027, 86) in
  let a1 = wr(wr(wr(wr(a0, 1028, 76), 1029, 65), 1030, 78), 1031, 73) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 61), 1034, 49), 1035, 48) in
  let a3 = wr(a2, 1036, 10) in
  wr(a3, 2055, 13);

fn load_t35(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 101), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 103), 1029, 104), 1030, 98), 1031, 111) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 93), 1034, 10), 1035, 86) in
  let a3 = wr(wr(wr(wr(a2, 1036, 76), 1037, 65), 1038, 78), 1039, 73) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 61), 1042, 49), 1043, 48) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);

fn load_t36(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 49) in
  let a5 = wr(wr(wr(wr(a4, 1044, 48), 1045, 10), 1046, 91), 1047, 66) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 105), 1050, 100), 1051, 103) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 70), 1054, 68), 1055, 66) in
  let a8 = wr(wr(a7, 1056, 93), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 86), 1025, 76), 1026, 65), 1027, 78) in
  let a1 = wr(wr(wr(wr(a0, 1028, 73), 1029, 100), 1030, 61), 1031, 49) in
  let a2 = wr(wr(a1, 1032, 48), 1033, 10) in
  wr(a2, 2055, 10);

fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 10) in
  wr(a4, 2055, 19);

fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 61), 1037, 49), 1038, 48), 1039, 10) in
  wr(a3, 2055, 16);

fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 85), 1037, 110), 1038, 107), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 119), 1042, 110), 1043, 75) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 121), 1046, 61), 1047, 49) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 49) in
  let a5 = wr(wr(wr(wr(a4, 1044, 48), 1045, 10), 1046, 86), 1047, 76) in
  let a6 = wr(wr(wr(wr(a5, 1048, 65), 1049, 78), 1050, 73), 1051, 100) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 50), 1054, 48), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 10) in
  wr(a4, 2055, 20);

fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 77), 1037, 65), 1038, 67), 1039, 65) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 100), 1042, 114), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 115), 1046, 61), 1047, 48) in
  let a6 = wr(wr(wr(wr(a5, 1048, 48), 1049, 58), 1050, 49), 1051, 49) in
  let a7 = wr(wr(wr(wr(a6, 1052, 58), 1053, 50), 1054, 50), 1055, 58) in
  let a8 = wr(wr(wr(wr(a7, 1056, 51), 1057, 51), 1058, 58), 1059, 52) in
  let a9 = wr(wr(a8, 1060, 52), 1061, 10) in
  wr(a9, 2055, 38);

fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 77), 1037, 65), 1038, 67), 1039, 65) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 100), 1042, 114), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 115), 1046, 61), 1047, 103) in
  let a6 = wr(wr(wr(wr(a5, 1048, 103), 1049, 58), 1050, 49), 1051, 49) in
  let a7 = wr(wr(wr(wr(a6, 1052, 58), 1053, 50), 1054, 50), 1055, 58) in
  let a8 = wr(wr(wr(wr(a7, 1056, 51), 1057, 51), 1058, 58), 1059, 52) in
  let a9 = wr(wr(wr(wr(a8, 1060, 52), 1061, 58), 1062, 53), 1063, 53) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);

fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 52) in
  let a5 = wr(wr(wr(wr(a4, 1044, 48), 1045, 57), 1046, 53), 1047, 10) in
  wr(a5, 2055, 24);

fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 76), 1038, 65), 1039, 78) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 97) in
  let a5 = wr(wr(wr(a4, 1044, 98), 1045, 99), 1046, 10) in
  wr(a5, 2055, 23);

fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 68), 1037, 101), 1038, 115), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 110), 1042, 97), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 111), 1046, 110), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 111), 1050, 116), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 110), 1053, 105), 1054, 112), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 78), 1038, 73), 1039, 61) in
  let a4 = wr(wr(a3, 1040, 48), 1041, 10) in
  wr(a4, 2055, 18);

fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 86), 1037, 78), 1038, 73), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 49), 1041, 54), 1042, 55), 1043, 55) in
  let a5 = wr(wr(wr(wr(a4, 1044, 55), 1045, 50), 1046, 49), 1047, 54) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 65), 1037, 115), 1038, 115), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 105), 1042, 97), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 100), 1046, 87), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 104), 1050, 61), 1051, 98) in
  let a7 = wr(wr(wr(wr(a6, 1052, 114), 1053, 105), 1054, 100), 1055, 103) in
  let a8 = wr(wr(a7, 1056, 101), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 66), 1026, 114), 1027, 105) in
  let a1 = wr(wr(wr(wr(a0, 1028, 100), 1029, 103), 1030, 101), 1031, 70) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 66), 1034, 93), 1035, 10) in
  wr(a2, 2055, 12);

fn load_test(s:ints, t:int) -> ints = ((t <= 25) ? ((t <= 12) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? load_t0(s) : load_t1(s)) : ((t <= 2) ? load_t2(s) : load_t3(s))) : ((t <= 5) ? ((t <= 4) ? load_t4(s) : load_t5(s)) : load_t6(s))) : ((t <= 9) ? ((t <= 8) ? ((t <= 7) ? load_t7(s) : load_t8(s)) : load_t9(s)) : ((t <= 11) ? ((t <= 10) ? load_t10(s) : load_t11(s)) : load_t12(s)))) : ((t <= 19) ? ((t <= 16) ? ((t <= 14) ? ((t <= 13) ? load_t13(s) : load_t14(s)) : ((t <= 15) ? load_t15(s) : load_t16(s))) : ((t <= 18) ? ((t <= 17) ? load_t17(s) : load_t18(s)) : load_t19(s))) : ((t <= 22) ? ((t <= 21) ? ((t <= 20) ? load_t20(s) : load_t21(s)) : load_t22(s)) : ((t <= 24) ? ((t <= 23) ? load_t23(s) : load_t24(s)) : load_t25(s))))) : ((t <= 38) ? ((t <= 32) ? ((t <= 29) ? ((t <= 27) ? ((t <= 26) ? load_t26(s) : load_t27(s)) : ((t <= 28) ? load_t28(s) : load_t29(s))) : ((t <= 31) ? ((t <= 30) ? load_t30(s) : load_t31(s)) : load_t32(s))) : ((t <= 35) ? ((t <= 34) ? ((t <= 33) ? load_t33(s) : load_t34(s)) : load_t35(s)) : ((t <= 37) ? ((t <= 36) ? load_t36(s) : load_t37(s)) : load_t38(s)))) : ((t <= 45) ? ((t <= 42) ? ((t <= 40) ? ((t <= 39) ? load_t39(s) : load_t40(s)) : ((t <= 41) ? load_t41(s) : load_t42(s))) : ((t <= 44) ? ((t <= 43) ? load_t43(s) : load_t44(s)) : load_t45(s))) : ((t <= 48) ? ((t <= 47) ? ((t <= 46) ? load_t46(s) : load_t47(s)) : load_t48(s)) : ((t <= 50) ? ((t <= 49) ? load_t49(s) : load_t50(s)) : load_t51(s))))));
fn exp_code(t:int) -> int = ((t <= 25) ? ((t <= 12) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? 0 : 0) : ((t <= 2) ? 0 : 0)) : ((t <= 5) ? ((t <= 4) ? 0 : 0) : 0)) : ((t <= 9) ? ((t <= 8) ? ((t <= 7) ? 0 : 0) : 0) : ((t <= 11) ? ((t <= 10) ? 0 : 0) : 0))) : ((t <= 19) ? ((t <= 16) ? ((t <= 14) ? ((t <= 13) ? 0 : 0) : ((t <= 15) ? 0 : 0)) : ((t <= 18) ? ((t <= 17) ? 0 : 0) : 0)) : ((t <= 22) ? ((t <= 21) ? ((t <= 20) ? 0 : 0) : 0) : ((t <= 24) ? ((t <= 23) ? 0 : 0) : 0)))) : ((t <= 38) ? ((t <= 32) ? ((t <= 29) ? ((t <= 27) ? ((t <= 26) ? 1 : 1) : ((t <= 28) ? 2 : 2)) : ((t <= 31) ? ((t <= 30) ? 2 : 2) : 3)) : ((t <= 35) ? ((t <= 34) ? ((t <= 33) ? 3 : 3) : 4) : ((t <= 37) ? ((t <= 36) ? 5 : 6) : 6))) : ((t <= 45) ? ((t <= 42) ? ((t <= 40) ? ((t <= 39) ? 6 : 7) : ((t <= 41) ? 8 : 9)) : ((t <= 44) ? ((t <= 43) ? 10 : 10) : 10)) : ((t <= 48) ? ((t <= 47) ? ((t <= 46) ? 10 : 10) : 10) : ((t <= 50) ? ((t <= 49) ? 10 : 10) : 11)))));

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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1111901250), 1, 0), 2, 52), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 52, s0, 52) in
  let passed = rd(s1, 1) in
  let ok = (passed == 52) ? 1 : 0 in
  let err = (passed == 52) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
