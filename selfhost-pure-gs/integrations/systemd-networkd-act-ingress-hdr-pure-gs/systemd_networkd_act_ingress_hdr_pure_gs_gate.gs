// Pure-GS zero-libc Linux tc ingress action [IngressAct] INI validator gate.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x494E4752 ("INGR"), pass_count, total_tests=52, ok_flag, err_flag]
//   16..67     : per-test actual error code (0=valid, 1..10=error)
//   1024..1279 : scratch config input buffer (max 256 bytes)
//   2048..2056 : packed FSM state slots (2056=staged pending key bit)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_alpha(b:int) -> int = ((b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;
fn is_alnum(b:int) -> int = (is_alpha(b) == 1 || is_digit(b) == 1 || b == 95) ? 1 : 0;
fn is_hex_ch(b:int) -> int = (is_digit(b) == 1 || (b >= 65 && b <= 70) || (b >= 97 && b <= 102) || b == 120 || b == 88) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;
fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

fn lookup_sec(h:int, l:int) -> int = ((l == 10 && h == 29765754) ? 1 : 0);
fn lookup_key_bit(h:int, l:int) -> int = ((l == 4 && h == 2338740) ? 1 : ((l == 6 && h == 9728812) ? 2 : ((l == 5 && h == 3684608) ? 4 : ((l == 7 && h == 32578040) ? 8 : ((l == 4 && h == 2070621) ? 16 : ((l == 8 && h == 17962921) ? 32 : ((l == 6 && h == 28803597) ? 64 : ((l == 6 && h == 28803938) ? 128 : ((l == 5 && h == 851637) ? 256 : ((l == 8 && h == 9158717) ? 512 : ((l == 6 && h == 10813352) ? 1024 : ((l == 6 && h == 1048475) ? 2048 : 0))))))))))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 4 && h == 2338740) ? 14 : ((l == 6 && h == 9728812) ? 17 : ((l == 5 && h == 3684608) ? 12 : ((l == 7 && h == 32578040) ? 17 : ((l == 4 && h == 2070621) ? 12 : ((l == 8 && h == 17962921) ? 12 : ((l == 6 && h == 28803597) ? 13 : ((l == 6 && h == 28803938) ? 13 : ((l == 5 && h == 851637) ? 15 : ((l == 8 && h == 9158717) ? 12 : ((l == 6 && h == 10813352) ? 15 : ((l == 6 && h == 1048475) ? 12 : 0))))))))))));
fn is_bool_kw(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : ((l == 2 && h == 3551) ? 1 : ((l == 3 && h == 109935) ? 1 : 0))))))));
fn is_kind_kw(h:int, l:int) -> int = (((l == 7 && h == 387211) ? 1 : (l == 6 && h == 19382779) ? 1 : ((l == 5 && h == 26399868) ? 1 : ((l == 6 && h == 3442705) ? 1 : ((l == 6 && h == 13683005) ? 1 : ((l == 5 && h == 8041150) ? 1 : ((l == 3 && h == 114068) ? 1 : ((l == 7 && h == 20949096) ? 1 : ((l == 4 && h == 3195150) ? 1 : ((l == 2 && h == 3281) ? 1 : ((l == 4 && h == 3178851) ? 1 : ((l == 8 && h == 6506768) ? 1 : ((l == 12 && h == 24085967) ? 1 : ((l == 4 && h == 3164875) ? 1 : 0))))))))))))));
fn is_ctrl_kw(h:int, l:int) -> int = ((l == 2 && h == 3548) ? 1 : ((l == 10 && h == 32747660) ? 1 : ((l == 4 && h == 3092207) ? 1 : ((l == 4 && h == 3441070) ? 1 : ((l == 4 && h == 3568429) ? 1 : ((l == 8 && h == 6506768) ? 1 : ((l == 4 && h == 3529466) ? 1 : ((l == 4 && h == 3433489) ? 1 : ((l == 6 && h == 13900938) ? 1 : ((l == 6 && h == 24385672) ? 1 : 0))))))))));

fn pack_fsm(err:int, st:int, csec:int, seen:int, cr:int, wsp:int, bw:int, kc:int) -> int =
  err * 65536 + st * 8192 + csec * 4096 + seen * 2048 + cr * 1024 + wsp * 512 + bw * 256 + kc;

fn pack_meta(kl:int, vl:int, fl:int) -> int = kl * 65536 + vl * 256 + fl;

fn check_val(typ:int, vh:int, vl:int, fl:int, bw:int) -> int =
  let d_bad = (fl / 16) % 2 in
  let h_bad = (fl / 32) % 2 in
  let is_uint = (d_bad == 0 && vl >= 1 && vl <= 16) ? 1 : 0 in
  let is_hex = (h_bad == 0 && vl >= 1 && vl <= 18) ? 1 : 0 in
  (vl <= 0 || bw != 0) ? 0 :
  (typ == 12) ? is_uint :
  (typ == 13) ? is_bool_kw(vh, vl) :
  (typ == 14) ? is_kind_kw(vh, vl) :
  (typ == 15) ? is_hex :
  ((typ == 17) ? is_ctrl_kw(vh, vl) : 0);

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
  let hc = is_hex_ch(b) in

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
  let s6_fl = (ws == 0) ? (((d == 1) ? 0 : 1) * 16 + ((hc == 1) ? 0 : 1) * 32) : 0 in

  let d_bad = (fl / 16) % 2 in
  let h_bad = (fl / 32) % 2 in
  let v_fl = ((d_bad == 0 && d == 1) ? 0 : 1) * 16 + ((h_bad == 0 && hc == 1) ? 0 : 1) * 32 in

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
    wr(done, 2054, p / 65536)
  ) in
  i1;

fn load_t0(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 75), 1038, 105), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 61), 1042, 105), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 103), 1045, 114), 1046, 101), 1047, 115) in
  let a6 = wr(wr(a5, 1048, 115), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 75), 1038, 105), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 61), 1042, 97), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 95), 1046, 99), 1047, 111) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 105), 1051, 110) in
  let a7 = wr(wr(wr(a6, 1052, 117), 1053, 101), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 75), 1038, 105), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 61), 1042, 103), 1043, 97) in
  let a5 = wr(wr(wr(a4, 1044, 99), 1045, 116), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 65), 1038, 99), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 111), 1042, 110), 1043, 61) in
  let a5 = wr(wr(wr(a4, 1044, 111), 1045, 107), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 65), 1038, 99), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 111), 1042, 110), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 99), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 115), 1050, 115), 1051, 105) in
  let a7 = wr(wr(wr(a6, 1052, 102), 1053, 121), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 65), 1038, 99), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 111), 1042, 110), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 100), 1045, 114), 1046, 111), 1047, 112) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 65), 1038, 99), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 111), 1042, 110), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 112), 1045, 105), 1046, 112), 1047, 101) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 65), 1038, 99), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 111), 1042, 110), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 114), 1046, 97), 1047, 112) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 65), 1038, 99), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 111), 1042, 110), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 99), 1045, 111), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 105), 1049, 110), 1050, 117), 1051, 101) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);
fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 65), 1038, 99), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 111), 1042, 110), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 104), 1046, 111), 1047, 116) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 65), 1038, 99), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 111), 1042, 110), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 112), 1045, 97), 1046, 115), 1047, 115) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 73), 1038, 110), 1039, 100) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 120), 1042, 61), 1043, 50) in
  let a5 = wr(wr(a4, 1044, 51), 1045, 10) in
  wr(a5, 2055, 22);
fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 67), 1038, 111), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 114), 1042, 111), 1043, 108) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 99), 1046, 111), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 105), 1050, 110), 1051, 117) in
  let a7 = wr(wr(a6, 1052, 101), 1053, 10) in
  wr(a7, 2055, 30);
fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 66), 1038, 105), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 61), 1042, 53), 1043, 10) in
  wr(a4, 2055, 20);
fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 82), 1038, 101), 1039, 102) in
  let a4 = wr(wr(wr(wr(a3, 1040, 67), 1041, 111), 1042, 117), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 55), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 83), 1038, 107), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 112), 1041, 72), 1042, 87), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 121), 1045, 101), 1046, 115), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 83), 1038, 107), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 112), 1041, 83), 1042, 87), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 102), 1045, 97), 1046, 108), 1047, 115) in
  let a6 = wr(wr(a5, 1048, 101), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 70), 1038, 108), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 103), 1041, 115), 1042, 61), 1043, 48) in
  let a5 = wr(wr(wr(wr(a4, 1044, 120), 1045, 54), 1046, 102), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 114), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 114), 1042, 105), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 121), 1045, 61), 1046, 52), 1047, 48) in
  let a6 = wr(wr(a5, 1048, 48), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 67), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 107), 1041, 105), 1042, 101), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 48), 1045, 120), 1046, 49), 1047, 51) in
  let a6 = wr(wr(wr(wr(a5, 1048, 53), 1049, 55), 1050, 57), 1051, 98) in
  let a7 = wr(wr(wr(a6, 1052, 100), 1053, 102), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 97), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(a4, 1044, 49), 1045, 10) in
  wr(a5, 2055, 22);
fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 32), 1034, 108), 1035, 105) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 101), 1038, 10), 1039, 59) in
  let a4 = wr(wr(wr(wr(a3, 1040, 32), 1041, 115), 1042, 101), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 100), 1047, 32) in
  let a6 = wr(wr(wr(wr(a5, 1048, 99), 1049, 111), 1050, 109), 1051, 109) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 110), 1054, 116), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 91), 1057, 73), 1058, 110), 1059, 103) in
  let a9 = wr(wr(wr(wr(a8, 1060, 114), 1061, 101), 1062, 115), 1063, 115) in
  let a10 = wr(wr(wr(wr(a9, 1064, 65), 1065, 99), 1066, 116), 1067, 93) in
  let a11 = wr(wr(wr(wr(a10, 1068, 10), 1069, 75), 1070, 105), 1071, 110) in
  let a12 = wr(wr(wr(wr(a11, 1072, 100), 1073, 61), 1074, 99), 1075, 111) in
  let a13 = wr(wr(wr(wr(a12, 1076, 110), 1077, 116), 1078, 105), 1079, 110) in
  let a14 = wr(wr(wr(wr(a13, 1080, 117), 1081, 101), 1082, 10), 1083, 73) in
  let a15 = wr(wr(wr(wr(a14, 1084, 110), 1085, 100), 1086, 101), 1087, 120) in
  let a16 = wr(wr(wr(a15, 1088, 61), 1089, 55), 1090, 10) in
  wr(a16, 2055, 67);
fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 13), 1037, 10), 1038, 75), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 100), 1042, 61), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 116), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 117), 1050, 101), 1051, 13) in
  let a7 = wr(wr(wr(wr(a6, 1052, 10), 1053, 80), 1054, 114), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 111), 1057, 114), 1058, 105), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 121), 1061, 61), 1062, 53), 1063, 13) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);
fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 32), 1038, 32), 1039, 75) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 110), 1042, 100), 1043, 32) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 32), 1046, 99), 1047, 111) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 116), 1050, 105), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 117), 1053, 101), 1054, 32), 1055, 32) in
  let a8 = wr(wr(wr(wr(a7, 1056, 10), 1057, 32), 1058, 32), 1059, 83) in
  let a9 = wr(wr(wr(wr(a8, 1060, 107), 1061, 105), 1062, 112), 1063, 72) in
  let a10 = wr(wr(wr(wr(a9, 1064, 87), 1065, 32), 1066, 61), 1067, 32) in
  let a11 = wr(wr(wr(wr(a10, 1068, 111), 1069, 110), 1070, 32), 1071, 10) in
  wr(a11, 2055, 48);
fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 83), 1038, 107), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 112), 1041, 83), 1042, 87), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 48), 1045, 10), 1046, 70), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 103), 1050, 115), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 48), 1053, 10), 1054, 66), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 100), 1058, 61), 1059, 48) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);
fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 75), 1038, 105), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 61), 1042, 99), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 105), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 117), 1049, 101), 1050, 10), 1051, 65) in
  let a7 = wr(wr(wr(wr(a6, 1052, 99), 1053, 116), 1054, 105), 1055, 111) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 61), 1058, 111), 1059, 107) in
  let a9 = wr(wr(wr(wr(a8, 1060, 10), 1061, 67), 1062, 111), 1063, 110) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 114), 1066, 111), 1067, 108) in
  let a11 = wr(wr(wr(wr(a10, 1068, 61), 1069, 112), 1070, 105), 1071, 112) in
  let a12 = wr(wr(wr(wr(a11, 1072, 101), 1073, 10), 1074, 73), 1075, 110) in
  let a13 = wr(wr(wr(wr(a12, 1076, 100), 1077, 101), 1078, 120), 1079, 61) in
  let a14 = wr(wr(wr(a13, 1080, 56), 1081, 56), 1082, 10) in
  wr(a14, 2055, 59);
fn load_t26(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 75), 1038, 105), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 61), 1042, 99), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 105), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 117), 1049, 101), 1050, 1), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t27(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 75), 1038, 105), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 61), 1042, 99), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 105), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 117), 1049, 101), 1050, 127), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t28(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 75), 1038, 105), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 61), 1042, 99), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 105), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 117), 1049, 101), 1050, 128), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 13), 1037, 75), 1038, 105), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 61), 1042, 99), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 105), 1047, 110) in
  let a6 = wr(wr(wr(a5, 1048, 117), 1049, 101), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t30(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 73), 1038, 110), 1039, 100) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 120), 1042, 61), 1043, 49) in
  let a5 = wr(wr(wr(wr(a4, 1044, 13), 1045, 66), 1046, 105), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 100), 1049, 61), 1050, 50), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t31(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 75), 1037, 105), 1038, 110), 1039, 100) in
  let a4 = wr(wr(wr(wr(a3, 1040, 61), 1041, 99), 1042, 111), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 105), 1046, 110), 1047, 117) in
  let a6 = wr(wr(a5, 1048, 101), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 120), 1037, 10), 1038, 75), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 100), 1042, 61), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 116), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 117), 1050, 101), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 32) in
  let a3 = wr(wr(wr(a2, 1036, 88), 1037, 93), 1038, 10) in
  wr(a3, 2055, 15);
fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10) in
  wr(a0, 2055, 3);
fn load_t35(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 75) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 100), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 111), 1042, 110), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 110), 1046, 117), 1047, 101) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t36(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 85), 1026, 110), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 110), 1029, 111), 1030, 119), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 73), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 100), 1037, 101), 1038, 120), 1039, 61) in
  let a4 = wr(wr(a3, 1040, 49), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 73), 1038, 110), 1039, 100) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 120), 1042, 61), 1043, 49) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 91), 1046, 73), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 103), 1049, 114), 1050, 101), 1051, 115) in
  let a7 = wr(wr(wr(wr(a6, 1052, 115), 1053, 65), 1054, 99), 1055, 116) in
  let a8 = wr(wr(a7, 1056, 93), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 75), 1025, 105), 1026, 110), 1027, 100) in
  let a1 = wr(wr(wr(wr(a0, 1028, 61), 1029, 99), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 105), 1034, 110), 1035, 117) in
  let a3 = wr(wr(a2, 1036, 101), 1037, 10) in
  wr(a3, 2055, 14);
fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 73), 1025, 110), 1026, 100), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 120), 1029, 61), 1030, 49), 1031, 10) in
  let a2 = wr(wr(wr(wr(a1, 1032, 91), 1033, 73), 1034, 110), 1035, 103) in
  let a3 = wr(wr(wr(wr(a2, 1036, 114), 1037, 101), 1038, 115), 1039, 115) in
  let a4 = wr(wr(wr(wr(a3, 1040, 65), 1041, 99), 1042, 116), 1043, 93) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 73), 1038, 110), 1039, 100) in
  let a4 = wr(wr(wr(a3, 1040, 101), 1041, 120), 1042, 10) in
  wr(a4, 2055, 19);
fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 73), 1038, 110), 1039, 36) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 120), 1042, 61), 1043, 49) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 70), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 66), 1041, 97), 1042, 114), 1043, 61) in
  let a5 = wr(wr(a4, 1044, 49), 1045, 10) in
  wr(a5, 2055, 22);
fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 67), 1038, 108), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 115), 1042, 73), 1043, 100) in
  let a5 = wr(wr(wr(a4, 1044, 61), 1045, 49), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 90), 1038, 111), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 61), 1042, 49), 1043, 10) in
  wr(a4, 2055, 20);
fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 73), 1038, 110), 1039, 100) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 120), 1042, 61), 1043, 49) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 73), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 120), 1050, 61), 1051, 50) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);
fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 83), 1038, 107), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 112), 1041, 72), 1042, 87), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 121), 1045, 101), 1046, 115), 1047, 10) in
  let a6 = wr(wr(wr(wr(a5, 1048, 83), 1049, 107), 1050, 105), 1051, 112) in
  let a7 = wr(wr(wr(wr(a6, 1052, 72), 1053, 87), 1054, 61), 1055, 110) in
  let a8 = wr(wr(a7, 1056, 111), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 73), 1038, 110), 1039, 100) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 120), 1042, 61), 1043, 10) in
  wr(a4, 2055, 20);
fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 75), 1038, 105), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 100), 1041, 61), 1042, 98), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 100), 1045, 107), 1046, 105), 1047, 110) in
  let a6 = wr(wr(a5, 1048, 100), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 65), 1038, 99), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 111), 1042, 110), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 98), 1045, 97), 1046, 100), 1047, 97) in
  let a6 = wr(wr(wr(a5, 1048, 99), 1049, 116), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 83), 1038, 107), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 112), 1041, 72), 1042, 87), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 109), 1045, 97), 1046, 121), 1047, 98) in
  let a6 = wr(wr(a5, 1048, 101), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 110), 1027, 103) in
  let a1 = wr(wr(wr(wr(a0, 1028, 114), 1029, 101), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 65), 1033, 99), 1034, 116), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 73), 1038, 110), 1039, 100) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 120), 1042, 61), 1043, 97) in
  let a5 = wr(wr(wr(a4, 1044, 98), 1045, 99), 1046, 10) in
  wr(a5, 2055, 23);

fn load_test(s:ints, t:int) -> ints =
  ((t <= 25) ? ((t <= 12) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? load_t0(s) : load_t1(s)) : ((t <= 2) ? load_t2(s) : load_t3(s))) : ((t <= 5) ? ((t <= 4) ? load_t4(s) : load_t5(s)) : load_t6(s))) : ((t <= 9) ? ((t <= 8) ? ((t <= 7) ? load_t7(s) : load_t8(s)) : load_t9(s)) : ((t <= 11) ? ((t <= 10) ? load_t10(s) : load_t11(s)) : load_t12(s)))) : ((t <= 19) ? ((t <= 16) ? ((t <= 14) ? ((t <= 13) ? load_t13(s) : load_t14(s)) : ((t <= 15) ? load_t15(s) : load_t16(s))) : ((t <= 18) ? ((t <= 17) ? load_t17(s) : load_t18(s)) : load_t19(s))) : ((t <= 22) ? ((t <= 21) ? ((t <= 20) ? load_t20(s) : load_t21(s)) : load_t22(s)) : ((t <= 24) ? ((t <= 23) ? load_t23(s) : load_t24(s)) : load_t25(s))))) : ((t <= 38) ? ((t <= 32) ? ((t <= 29) ? ((t <= 27) ? ((t <= 26) ? load_t26(s) : load_t27(s)) : ((t <= 28) ? load_t28(s) : load_t29(s))) : ((t <= 31) ? ((t <= 30) ? load_t30(s) : load_t31(s)) : load_t32(s))) : ((t <= 35) ? ((t <= 34) ? ((t <= 33) ? load_t33(s) : load_t34(s)) : load_t35(s)) : ((t <= 37) ? ((t <= 36) ? load_t36(s) : load_t37(s)) : load_t38(s)))) : ((t <= 45) ? ((t <= 42) ? ((t <= 40) ? ((t <= 39) ? load_t39(s) : load_t40(s)) : ((t <= 41) ? load_t41(s) : load_t42(s))) : ((t <= 44) ? ((t <= 43) ? load_t43(s) : load_t44(s)) : load_t45(s))) : ((t <= 48) ? ((t <= 47) ? ((t <= 46) ? load_t46(s) : load_t47(s)) : load_t48(s)) : ((t <= 50) ? ((t <= 49) ? load_t49(s) : load_t50(s)) : load_t51(s))))));

fn exp_code(t:int) -> int =
  ((t <= 25) ? ((t <= 12) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? 0 : 0) : ((t <= 2) ? 0 : 0)) : ((t <= 5) ? ((t <= 4) ? 0 : 0) : 0)) : ((t <= 9) ? ((t <= 8) ? ((t <= 7) ? 0 : 0) : 0) : ((t <= 11) ? ((t <= 10) ? 0 : 0) : 0))) : ((t <= 19) ? ((t <= 16) ? ((t <= 14) ? ((t <= 13) ? 0 : 0) : ((t <= 15) ? 0 : 0)) : ((t <= 18) ? ((t <= 17) ? 0 : 0) : 0)) : ((t <= 22) ? ((t <= 21) ? ((t <= 20) ? 0 : 0) : 0) : ((t <= 24) ? ((t <= 23) ? 0 : 0) : 0)))) : ((t <= 38) ? ((t <= 32) ? ((t <= 29) ? ((t <= 27) ? ((t <= 26) ? 2 : 2) : ((t <= 28) ? 2 : 2)) : ((t <= 31) ? ((t <= 30) ? 2 : 3) : 3)) : ((t <= 35) ? ((t <= 34) ? ((t <= 33) ? 3 : 3) : 4) : ((t <= 37) ? ((t <= 36) ? 4 : 5) : 6))) : ((t <= 45) ? ((t <= 42) ? ((t <= 40) ? ((t <= 39) ? 6 : 6) : ((t <= 41) ? 6 : 7)) : ((t <= 44) ? ((t <= 43) ? 7 : 7) : 8)) : ((t <= 48) ? ((t <= 47) ? ((t <= 46) ? 8 : 9) : 10) : ((t <= 50) ? ((t <= 49) ? 10 : 10) : 10)))));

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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1229866834), 1, 0), 2, 52), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 52, s0, 52) in
  let passed = rd(s1, 1) in
  let ok = (passed == 52) ? 1 : 0 in
  let err = (passed == 52) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
