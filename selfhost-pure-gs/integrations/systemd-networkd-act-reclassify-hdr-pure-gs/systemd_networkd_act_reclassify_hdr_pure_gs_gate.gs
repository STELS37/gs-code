// Pure-GS zero-libc Linux tc reclassify action [ReclassifyAct] INI validator gate.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x52434C53 ("RCLS"), pass_count, total_tests=52, ok_flag, err_flag]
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

fn lookup_sec(h:int, l:int) -> int = ((l == 13 && h == 12032879) ? 1 : 0);
fn lookup_key_bit(h:int, l:int) -> int = ((l == 4 && h == 2338740) ? 1 : ((l == 6 && h == 9728812) ? 2 : ((l == 5 && h == 3684608) ? 4 : ((l == 7 && h == 32578040) ? 8 : ((l == 4 && h == 2070621) ? 16 : ((l == 8 && h == 17962921) ? 32 : ((l == 6 && h == 28803597) ? 64 : ((l == 6 && h == 28803938) ? 128 : ((l == 5 && h == 851637) ? 256 : ((l == 8 && h == 9158717) ? 512 : ((l == 6 && h == 10813352) ? 1024 : ((l == 6 && h == 1048475) ? 2048 : 0))))))))))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 4 && h == 2338740) ? 14 : ((l == 6 && h == 9728812) ? 17 : ((l == 5 && h == 3684608) ? 12 : ((l == 7 && h == 32578040) ? 17 : ((l == 4 && h == 2070621) ? 12 : ((l == 8 && h == 17962921) ? 12 : ((l == 6 && h == 28803597) ? 13 : ((l == 6 && h == 28803938) ? 13 : ((l == 5 && h == 851637) ? 15 : ((l == 8 && h == 9158717) ? 12 : ((l == 6 && h == 10813352) ? 15 : ((l == 6 && h == 1048475) ? 12 : 0))))))))))));
fn is_bool_kw(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : ((l == 2 && h == 3551) ? 1 : ((l == 3 && h == 109935) ? 1 : 0))))))));
fn is_kind_kw(h:int, l:int) -> int = ((l == 10 && h == 32747660) ? 1 : ((l == 14 && h == 14943827) ? 1 : ((l == 4 && h == 3164875) ? 1 : 0)));
fn is_ctrl_kw(h:int, l:int) -> int = ((l == 2 && h == 3548) ? 1 : ((l == 10 && h == 32747660) ? 1 : ((l == 4 && h == 3092207) ? 1 : ((l == 4 && h == 3441070) ? 1 : ((l == 4 && h == 3568429) ? 1 : ((l == 8 && h == 6506768) ? 1 : ((l == 4 && h == 3529466) ? 1 : ((l == 4 && h == 3433489) ? 1 : 0))))))));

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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 75), 1041, 105), 1042, 110), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 114), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 97), 1050, 115), 1051, 115) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 102), 1054, 121), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 75), 1041, 105), 1042, 110), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 97), 1046, 99), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 95), 1049, 114), 1050, 101), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 108), 1053, 97), 1054, 115), 1055, 115) in
  let a8 = wr(wr(wr(wr(a7, 1056, 105), 1057, 102), 1058, 121), 1059, 10) in
  wr(a8, 2055, 36);
fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 75), 1041, 105), 1042, 110), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 103), 1046, 97), 1047, 99) in
  let a6 = wr(wr(a5, 1048, 116), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 65), 1041, 99), 1042, 116), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 61), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 108), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 115), 1053, 115), 1054, 105), 1055, 102) in
  let a8 = wr(wr(a7, 1056, 121), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 65), 1041, 99), 1042, 116), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 61), 1047, 111) in
  let a6 = wr(wr(a5, 1048, 107), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 65), 1041, 99), 1042, 116), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 61), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 111), 1050, 112), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 65), 1041, 99), 1042, 116), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 61), 1047, 112) in
  let a6 = wr(wr(wr(wr(a5, 1048, 105), 1049, 112), 1050, 101), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 65), 1041, 99), 1042, 116), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 61), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 97), 1050, 112), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 65), 1041, 99), 1042, 116), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 61), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 111), 1049, 110), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 110), 1053, 117), 1054, 101), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 65), 1041, 99), 1042, 116), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 61), 1047, 115) in
  let a6 = wr(wr(wr(wr(a5, 1048, 104), 1049, 111), 1050, 116), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 65), 1041, 99), 1042, 116), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 61), 1047, 112) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 115), 1050, 115), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 110), 1042, 100), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 120), 1045, 61), 1046, 49), 1047, 48) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 67), 1041, 111), 1042, 110), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 111), 1046, 108), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 101), 1050, 99), 1051, 108) in
  let a7 = wr(wr(wr(wr(a6, 1052, 97), 1053, 115), 1054, 115), 1055, 105) in
  let a8 = wr(wr(wr(a7, 1056, 102), 1057, 121), 1058, 10) in
  wr(a8, 2055, 35);
fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 66), 1041, 105), 1042, 110), 1043, 100) in
  let a5 = wr(wr(wr(a4, 1044, 61), 1045, 49), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 82), 1041, 101), 1042, 102), 1043, 67) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 117), 1046, 110), 1047, 116) in
  let a6 = wr(wr(wr(a5, 1048, 61), 1049, 50), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 83), 1041, 107), 1042, 105), 1043, 112) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 87), 1046, 61), 1047, 121) in
  let a6 = wr(wr(wr(a5, 1048, 101), 1049, 115), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 83), 1041, 107), 1042, 105), 1043, 112) in
  let a5 = wr(wr(wr(wr(a4, 1044, 83), 1045, 87), 1046, 61), 1047, 102) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 108), 1050, 115), 1051, 101) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);
fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 70), 1041, 108), 1042, 97), 1043, 103) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 61), 1046, 48), 1047, 120) in
  let a6 = wr(wr(wr(a5, 1048, 49), 1049, 102), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 80), 1041, 114), 1042, 105), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 105), 1046, 116), 1047, 121) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 49), 1050, 48), 1051, 48) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);
fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 67), 1041, 111), 1042, 111), 1043, 107) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 101), 1046, 61), 1047, 48) in
  let a6 = wr(wr(wr(wr(a5, 1048, 120), 1049, 100), 1050, 101), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 100), 1053, 98), 1054, 101), 1055, 101) in
  let a8 = wr(wr(a7, 1056, 102), 1057, 10) in
  wr(a8, 2055, 34);
fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 80), 1041, 97), 1042, 114), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 61), 1047, 49) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 32), 1034, 108), 1035, 105) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 101), 1038, 10), 1039, 59) in
  let a4 = wr(wr(wr(wr(a3, 1040, 32), 1041, 115), 1042, 101), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 100), 1047, 32) in
  let a6 = wr(wr(wr(wr(a5, 1048, 99), 1049, 111), 1050, 109), 1051, 109) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 110), 1054, 116), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 91), 1057, 82), 1058, 101), 1059, 99) in
  let a9 = wr(wr(wr(wr(a8, 1060, 108), 1061, 97), 1062, 115), 1063, 115) in
  let a10 = wr(wr(wr(wr(a9, 1064, 105), 1065, 102), 1066, 121), 1067, 65) in
  let a11 = wr(wr(wr(wr(a10, 1068, 99), 1069, 116), 1070, 93), 1071, 10) in
  let a12 = wr(wr(wr(wr(a11, 1072, 75), 1073, 105), 1074, 110), 1075, 100) in
  let a13 = wr(wr(wr(wr(a12, 1076, 61), 1077, 114), 1078, 101), 1079, 99) in
  let a14 = wr(wr(wr(wr(a13, 1080, 108), 1081, 97), 1082, 115), 1083, 115) in
  let a15 = wr(wr(wr(wr(a14, 1084, 105), 1085, 102), 1086, 121), 1087, 10) in
  let a16 = wr(wr(wr(wr(a15, 1088, 73), 1089, 110), 1090, 100), 1091, 101) in
  let a17 = wr(wr(wr(wr(a16, 1092, 120), 1093, 61), 1094, 55), 1095, 10) in
  wr(a17, 2055, 72);
fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 13) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 75), 1042, 105), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 100), 1045, 61), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 99), 1049, 108), 1050, 97), 1051, 115) in
  let a7 = wr(wr(wr(wr(a6, 1052, 115), 1053, 105), 1054, 102), 1055, 121) in
  let a8 = wr(wr(wr(wr(a7, 1056, 13), 1057, 10), 1058, 80), 1059, 114) in
  let a9 = wr(wr(wr(wr(a8, 1060, 105), 1061, 111), 1062, 114), 1063, 105) in
  let a10 = wr(wr(wr(wr(a9, 1064, 116), 1065, 121), 1066, 61), 1067, 53) in
  let a11 = wr(wr(a10, 1068, 13), 1069, 10) in
  wr(a11, 2055, 46);
fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 32), 1041, 32), 1042, 75), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 100), 1046, 32), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 32), 1049, 114), 1050, 101), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 108), 1053, 97), 1054, 115), 1055, 115) in
  let a8 = wr(wr(wr(wr(a7, 1056, 105), 1057, 102), 1058, 121), 1059, 32) in
  let a9 = wr(wr(wr(wr(a8, 1060, 32), 1061, 10), 1062, 32), 1063, 32) in
  let a10 = wr(wr(wr(wr(a9, 1064, 83), 1065, 107), 1066, 105), 1067, 112) in
  let a11 = wr(wr(wr(wr(a10, 1068, 72), 1069, 87), 1070, 32), 1071, 61) in
  let a12 = wr(wr(wr(wr(a11, 1072, 32), 1073, 111), 1074, 110), 1075, 32) in
  let a13 = wr(a12, 1076, 10) in
  wr(a13, 2055, 53);
fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 83), 1041, 107), 1042, 105), 1043, 112) in
  let a5 = wr(wr(wr(wr(a4, 1044, 83), 1045, 87), 1046, 61), 1047, 48) in
  let a6 = wr(wr(wr(wr(a5, 1048, 10), 1049, 70), 1050, 108), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 103), 1053, 115), 1054, 61), 1055, 48) in
  let a8 = wr(wr(wr(wr(a7, 1056, 10), 1057, 66), 1058, 105), 1059, 110) in
  let a9 = wr(wr(wr(wr(a8, 1060, 100), 1061, 61), 1062, 48), 1063, 10) in
  wr(a9, 2055, 40);
fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 75), 1041, 105), 1042, 110), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 114), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 97), 1050, 115), 1051, 115) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 102), 1054, 121), 1055, 10) in
  let a8 = wr(wr(wr(wr(a7, 1056, 65), 1057, 99), 1058, 116), 1059, 105) in
  let a9 = wr(wr(wr(wr(a8, 1060, 111), 1061, 110), 1062, 61), 1063, 114) in
  let a10 = wr(wr(wr(wr(a9, 1064, 101), 1065, 99), 1066, 108), 1067, 97) in
  let a11 = wr(wr(wr(wr(a10, 1068, 115), 1069, 115), 1070, 105), 1071, 102) in
  let a12 = wr(wr(wr(wr(a11, 1072, 121), 1073, 10), 1074, 67), 1075, 111) in
  let a13 = wr(wr(wr(wr(a12, 1076, 110), 1077, 116), 1078, 114), 1079, 111) in
  let a14 = wr(wr(wr(wr(a13, 1080, 108), 1081, 61), 1082, 112), 1083, 105) in
  let a15 = wr(wr(wr(wr(a14, 1084, 112), 1085, 101), 1086, 10), 1087, 73) in
  let a16 = wr(wr(wr(wr(a15, 1088, 110), 1089, 100), 1090, 101), 1091, 120) in
  let a17 = wr(wr(wr(wr(a16, 1092, 61), 1093, 52), 1094, 50), 1095, 10) in
  wr(a17, 2055, 72);
fn load_t26(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 75), 1041, 105), 1042, 110), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 114), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 97), 1050, 115), 1051, 115) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 102), 1054, 121), 1055, 1) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t27(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 75), 1041, 105), 1042, 110), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 114), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 97), 1050, 115), 1051, 115) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 102), 1054, 121), 1055, 127) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t28(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 75), 1041, 105), 1042, 110), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 114), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 97), 1050, 115), 1051, 115) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 102), 1054, 121), 1055, 128) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 13) in
  let a4 = wr(wr(wr(wr(a3, 1040, 75), 1041, 105), 1042, 110), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 114), 1046, 101), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 97), 1050, 115), 1051, 115) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 102), 1054, 121), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t30(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 110), 1042, 100), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 120), 1045, 61), 1046, 49), 1047, 13) in
  let a6 = wr(wr(wr(wr(a5, 1048, 66), 1049, 105), 1050, 110), 1051, 100) in
  let a7 = wr(wr(wr(a6, 1052, 61), 1053, 50), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t31(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 10), 1039, 75) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 110), 1042, 100), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 99), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 115), 1050, 115), 1051, 105) in
  let a7 = wr(wr(wr(a6, 1052, 102), 1053, 121), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 120) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 75), 1042, 105), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 100), 1045, 61), 1046, 114), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 99), 1049, 108), 1050, 97), 1051, 115) in
  let a7 = wr(wr(wr(wr(a6, 1052, 115), 1053, 105), 1054, 102), 1055, 121) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 32) in
  let a3 = wr(wr(wr(wr(a2, 1036, 65), 1037, 99), 1038, 116), 1039, 93) in
  let a4 = wr(a3, 1040, 10) in
  wr(a4, 2055, 17);
fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10) in
  wr(a0, 2055, 3);
fn load_t35(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 75) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 100), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 101), 1042, 99), 1043, 108) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 115), 1046, 115), 1047, 105) in
  let a6 = wr(wr(wr(a5, 1048, 102), 1049, 121), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t36(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 85), 1026, 110), 1027, 107) in
  let a1 = wr(wr(wr(wr(a0, 1028, 110), 1029, 111), 1030, 119), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 93), 1033, 10), 1034, 73), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 100), 1037, 101), 1038, 120), 1039, 61) in
  let a4 = wr(wr(a3, 1040, 49), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 110), 1042, 100), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 120), 1045, 61), 1046, 49), 1047, 10) in
  let a6 = wr(wr(wr(wr(a5, 1048, 91), 1049, 82), 1050, 101), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 108), 1053, 97), 1054, 115), 1055, 115) in
  let a8 = wr(wr(wr(wr(a7, 1056, 105), 1057, 102), 1058, 121), 1059, 65) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 116), 1062, 93), 1063, 10) in
  wr(a9, 2055, 40);
fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 75), 1025, 105), 1026, 110), 1027, 100) in
  let a1 = wr(wr(wr(wr(a0, 1028, 61), 1029, 114), 1030, 101), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 97), 1034, 115), 1035, 115) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 102), 1038, 121), 1039, 10) in
  wr(a3, 2055, 16);
fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 73), 1025, 110), 1026, 100), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 120), 1029, 61), 1030, 49), 1031, 10) in
  let a2 = wr(wr(wr(wr(a1, 1032, 91), 1033, 82), 1034, 101), 1035, 99) in
  let a3 = wr(wr(wr(wr(a2, 1036, 108), 1037, 97), 1038, 115), 1039, 115) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 102), 1042, 121), 1043, 65) in
  let a5 = wr(wr(wr(wr(a4, 1044, 99), 1045, 116), 1046, 93), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 110), 1042, 100), 1043, 101) in
  let a5 = wr(wr(a4, 1044, 120), 1045, 10) in
  wr(a5, 2055, 22);
fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 110), 1042, 36), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 120), 1045, 61), 1046, 49), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 70), 1041, 111), 1042, 111), 1043, 66) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 114), 1046, 61), 1047, 49) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 67), 1041, 108), 1042, 97), 1043, 115) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 73), 1046, 100), 1047, 61) in
  let a6 = wr(wr(a5, 1048, 49), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 90), 1041, 111), 1042, 110), 1043, 101) in
  let a5 = wr(wr(wr(a4, 1044, 61), 1045, 49), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 110), 1042, 100), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 120), 1045, 61), 1046, 49), 1047, 10) in
  let a6 = wr(wr(wr(wr(a5, 1048, 73), 1049, 110), 1050, 100), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 120), 1053, 61), 1054, 50), 1055, 10) in
  wr(a7, 2055, 32);
fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 83), 1041, 107), 1042, 105), 1043, 112) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 87), 1046, 61), 1047, 121) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 115), 1050, 10), 1051, 83) in
  let a7 = wr(wr(wr(wr(a6, 1052, 107), 1053, 105), 1054, 112), 1055, 72) in
  let a8 = wr(wr(wr(wr(a7, 1056, 87), 1057, 61), 1058, 110), 1059, 111) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);
fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 110), 1042, 100), 1043, 101) in
  let a5 = wr(wr(wr(a4, 1044, 120), 1045, 61), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 75), 1041, 105), 1042, 110), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 98), 1046, 97), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 105), 1050, 110), 1051, 100) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);
fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 65), 1041, 99), 1042, 116), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 61), 1047, 98) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 100), 1050, 97), 1051, 99) in
  let a7 = wr(wr(a6, 1052, 116), 1053, 10) in
  wr(a7, 2055, 30);
fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 83), 1041, 107), 1042, 105), 1043, 112) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 87), 1046, 61), 1047, 109) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 121), 1050, 98), 1051, 101) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);
fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 82), 1026, 101), 1027, 99) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 97), 1030, 115), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 105), 1033, 102), 1034, 121), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 93), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 110), 1042, 100), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 120), 1045, 61), 1046, 97), 1047, 98) in
  let a6 = wr(wr(a5, 1048, 99), 1049, 10) in
  wr(a6, 2055, 26);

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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1380142163), 1, 0), 2, 52), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 52, s0, 52) in
  let passed = rd(s1, 1) in
  let ok = (passed == 52) ? 1 : 0 in
  let err = (passed == 52) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
