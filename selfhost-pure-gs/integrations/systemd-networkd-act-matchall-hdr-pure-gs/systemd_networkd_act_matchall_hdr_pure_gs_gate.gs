// Pure-GS zero-libc Linux tc-matchall(8) / act_matchall [Matchall] action INI validator gate.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x4D415443 ("MATC"), pass_count, total_tests=52, ok_flag, err_flag]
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
fn is_hex_ch(b:int) -> int = (is_digit(b) == 1 || (b >= 65 && b <= 70) || (b >= 97 && b <= 102) || b == 120 || b == 88) ? 1 : 0;
fn is_cid_ch(b:int) -> int = (is_hex_ch(b) == 1 || b == 58) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;
fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

fn lookup_sec(h:int, l:int) -> int = ((l == 8 && h == 28580450) ? 1 : (0));
fn lookup_key_bit(h:int, l:int) -> int = ((l == 4 && h == 2338740) ? 1 : (((l == 7 && h == 1763584) ? 2 : (((l == 6 && h == 9728812) ? 4 : (((l == 5 && h == 3684608) ? 8 : (((l == 7 && h == 32578040) ? 16 : (((l == 4 && h == 2070621) ? 32 : (((l == 8 && h == 17962921) ? 64 : (((l == 6 && h == 28803597) ? 128 : (((l == 6 && h == 28803938) ? 256 : (((l == 5 && h == 851637) ? 512 : (((l == 8 && h == 9158717) ? 1024 : (((l == 8 && h == 17683956) ? 2048 : (0))))))))))))))))))))))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 4 && h == 2338740) ? 14 : (((l == 7 && h == 1763584) ? 16 : (((l == 6 && h == 9728812) ? 17 : (((l == 5 && h == 3684608) ? 12 : (((l == 7 && h == 32578040) ? 17 : (((l == 4 && h == 2070621) ? 12 : (((l == 8 && h == 17962921) ? 12 : (((l == 6 && h == 28803597) ? 13 : (((l == 6 && h == 28803938) ? 13 : (((l == 5 && h == 851637) ? 15 : (((l == 8 && h == 9158717) ? 12 : (((l == 8 && h == 17683956) ? 15 : (0))))))))))))))))))))))));
fn is_bool_kw(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : (((l == 2 && h == 3521) ? 1 : (((l == 4 && h == 3569038) ? 1 : (((l == 5 && h == 30087537) ? 1 : (((l == 1 && h == 49) ? 1 : (((l == 1 && h == 48) ? 1 : (((l == 2 && h == 3551) ? 1 : (((l == 3 && h == 109935) ? 1 : (0))))))))))))))));
fn is_kind_kw(h:int, l:int) -> int = ((l == 8 && h == 32068468) ? 1 : (((l == 12 && h == 16093274) ? 1 : (0))));
fn is_ctrl_kw(h:int, l:int) -> int = ((l == 2 && h == 3548) ? 1 : (((l == 4 && h == 3433489) ? 1 : (((l == 4 && h == 3092207) ? 1 : (((l == 4 && h == 3441070) ? 1 : (((l == 4 && h == 3568429) ? 1 : (((l == 10 && h == 32747660) ? 1 : (((l == 8 && h == 6506768) ? 1 : (((l == 4 && h == 3529466) ? 1 : (0))))))))))))))));

fn pack_fsm(err:int, st:int, csec:int, seen:int, cr:int, wsp:int, bw:int, kc:int) -> int =
  err * 65536 + st * 8192 + csec * 4096 + seen * 2048 + cr * 1024 + wsp * 512 + bw * 256 + kc;

fn pack_meta(kl:int, vl:int, fl:int) -> int = kl * 65536 + vl * 256 + fl;

// flags: 16=dig_bad, 32=hex_bad, 64=cid_bad
fn check_val(typ:int, vh:int, vl:int, fl:int, bw:int) -> int =
  let d_bad = (fl / 16) % 2 in
  let h_bad = (fl / 32) % 2 in
  let c_bad = (fl / 64) % 2 in
  let is_uint = (d_bad == 0 && vl >= 1 && vl <= 16) ? 1 : 0 in
  let is_hex = (h_bad == 0 && vl >= 1 && vl <= 18) ? 1 : 0 in
  let is_cid = (c_bad == 0 && vl >= 1 && vl <= 24) ? 1 : 0 in
  (vl <= 0 || bw != 0) ? 0 :
  (typ == 12) ? is_uint :
  (typ == 13) ? is_bool_kw(vh, vl) :
  (typ == 14) ? is_kind_kw(vh, vl) :
  (typ == 15) ? is_hex :
  (typ == 16) ? is_cid :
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
  let cc = is_cid_ch(b) in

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
    let fv_d = (d == 1) ? 0 : 1 in
    let fv_h = (hc == 1) ? 0 : 1 in
    let fv_c = (cc == 1) ? 0 : 1 in
    fv_d * 16 + fv_h * 32 + fv_c * 64
  ) : 0 in

  let d_bad = (fl / 16) % 2 in
  let h_bad = (fl / 32) % 2 in
  let c_bad = (fl / 64) % 2 in
  let v_fl =
    ((d_bad == 0 && d == 1) ? 0 : 1) * 16 +
    ((h_bad == 0 && hc == 1) ? 0 : 1) * 32 +
    ((c_bad == 0 && cc == 1) ? 0 : 1) * 64 in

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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 75) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 100), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 109), 1041, 97), 1042, 116), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 104), 1045, 97), 1046, 108), 1047, 108) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 75) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 100), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 99), 1042, 116), 1043, 95) in
  let a5 = wr(wr(wr(wr(a4, 1044, 109), 1045, 97), 1046, 116), 1047, 99) in
  let a6 = wr(wr(wr(wr(a5, 1048, 104), 1049, 97), 1050, 108), 1051, 108) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);
fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 67) in
  let a3 = wr(wr(wr(wr(a2, 1036, 108), 1037, 97), 1038, 115), 1039, 115) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 100), 1042, 61), 1043, 49) in
  let a5 = wr(wr(wr(wr(a4, 1044, 58), 1045, 49), 1046, 48), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 105), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 61), 1042, 100), 1043, 114) in
  let a5 = wr(wr(wr(a4, 1044, 111), 1045, 112), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 105), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 61), 1042, 112), 1043, 105) in
  let a5 = wr(wr(wr(a4, 1044, 112), 1045, 101), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 65) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 116), 1038, 105), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 61), 1042, 111), 1043, 107) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 73) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 100), 1038, 101), 1039, 120) in
  let a4 = wr(wr(wr(a3, 1040, 61), 1041, 55), 1042, 10) in
  wr(a4, 2055, 19);
fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 67) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 110), 1038, 116), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 108), 1042, 61), 1043, 112) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 112), 1046, 101), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 67) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 110), 1038, 116), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 108), 1042, 61), 1043, 111) in
  let a5 = wr(wr(a4, 1044, 107), 1045, 10) in
  wr(a5, 2055, 22);
fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 67) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 110), 1038, 116), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 108), 1042, 61), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 111), 1046, 112), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 67) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 110), 1038, 116), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 108), 1042, 61), 1043, 114) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 99), 1046, 108), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 115), 1049, 115), 1050, 105), 1051, 102) in
  let a7 = wr(wr(a6, 1052, 121), 1053, 10) in
  wr(a7, 2055, 30);
fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 67) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 110), 1038, 116), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 108), 1042, 61), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 97), 1046, 112), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 67) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 110), 1038, 116), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 108), 1042, 61), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 116), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 110), 1049, 117), 1050, 101), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 66) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 100), 1039, 61) in
  let a4 = wr(wr(a3, 1040, 50), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 82) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 102), 1038, 67), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 117), 1041, 110), 1042, 116), 1043, 61) in
  let a5 = wr(wr(a4, 1044, 51), 1045, 10) in
  wr(a5, 2055, 22);
fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 83) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 105), 1038, 112), 1039, 72) in
  let a4 = wr(wr(wr(wr(a3, 1040, 87), 1041, 61), 1042, 116), 1043, 114) in
  let a5 = wr(wr(wr(a4, 1044, 117), 1045, 101), 1046, 10) in
  wr(a5, 2055, 23);
fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 83) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 105), 1038, 112), 1039, 72) in
  let a4 = wr(wr(wr(wr(a3, 1040, 87), 1041, 61), 1042, 102), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 108), 1045, 115), 1046, 101), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 83) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 105), 1038, 112), 1039, 83) in
  let a4 = wr(wr(wr(wr(a3, 1040, 87), 1041, 61), 1042, 121), 1043, 101) in
  let a5 = wr(wr(a4, 1044, 115), 1045, 10) in
  wr(a5, 2055, 22);
fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 83) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 105), 1038, 112), 1039, 83) in
  let a4 = wr(wr(wr(wr(a3, 1040, 87), 1041, 61), 1042, 110), 1043, 111) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 70) in
  let a3 = wr(wr(wr(wr(a2, 1036, 108), 1037, 97), 1038, 103), 1039, 115) in
  let a4 = wr(wr(wr(wr(a3, 1040, 61), 1041, 48), 1042, 120), 1043, 48) in
  let a5 = wr(wr(a4, 1044, 49), 1045, 10) in
  wr(a5, 2055, 22);
fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 80) in
  let a3 = wr(wr(wr(wr(a2, 1036, 114), 1037, 105), 1038, 111), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 116), 1042, 121), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 49), 1045, 48), 1046, 48), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 80) in
  let a3 = wr(wr(wr(wr(a2, 1036, 114), 1037, 111), 1038, 116), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 111), 1042, 108), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 48), 1045, 120), 1046, 48), 1047, 56) in
  let a6 = wr(wr(wr(a5, 1048, 48), 1049, 48), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 13), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 75), 1037, 105), 1038, 110), 1039, 100) in
  let a4 = wr(wr(wr(wr(a3, 1040, 61), 1041, 109), 1042, 97), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 99), 1045, 104), 1046, 97), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 108), 1049, 13), 1050, 10), 1051, 73) in
  let a7 = wr(wr(wr(wr(a6, 1052, 110), 1053, 100), 1054, 101), 1055, 120) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 52), 1058, 13), 1059, 10) in
  wr(a8, 2055, 36);
fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 10), 1034, 91), 1035, 77) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 116), 1038, 99), 1039, 104) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 108), 1042, 108), 1043, 93) in
  let a5 = wr(wr(wr(wr(a4, 1044, 10), 1045, 59), 1046, 32), 1047, 115) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 109), 1050, 105), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 75), 1053, 105), 1054, 110), 1055, 100) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 109), 1058, 97), 1059, 116) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 104), 1062, 97), 1063, 108) in
  let a10 = wr(wr(a9, 1064, 108), 1065, 10) in
  wr(a10, 2055, 42);
fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 32), 1025, 32), 1026, 91), 1027, 77) in
  let a1 = wr(wr(wr(wr(a0, 1028, 97), 1029, 116), 1030, 99), 1031, 104) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 108), 1034, 108), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 32), 1037, 32), 1038, 10), 1039, 32) in
  let a4 = wr(wr(wr(wr(a3, 1040, 32), 1041, 75), 1042, 105), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 100), 1045, 32), 1046, 61), 1047, 32) in
  let a6 = wr(wr(wr(wr(a5, 1048, 109), 1049, 97), 1050, 116), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 104), 1053, 97), 1054, 108), 1055, 108) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);
fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 75) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 100), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 109), 1041, 97), 1042, 116), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 104), 1045, 97), 1046, 108), 1047, 108) in
  wr(a5, 2055, 24);
fn load_t26(s:ints) -> ints =
  wr(s, 2055, 0);
fn load_t27(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 111), 1027, 110) in
  let a1 = wr(wr(wr(wr(a0, 1028, 108), 1029, 121), 1030, 32), 1031, 99) in
  let a2 = wr(wr(wr(wr(a1, 1032, 111), 1033, 109), 1034, 109), 1035, 101) in
  let a3 = wr(wr(wr(a2, 1036, 110), 1037, 116), 1038, 10) in
  wr(a3, 2055, 15);
fn load_t28(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10) in
  wr(a2, 2055, 11);
fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 78), 1026, 65), 1027, 84) in
  let a1 = wr(wr(wr(wr(a0, 1028, 93), 1029, 10), 1030, 75), 1031, 105) in
  let a2 = wr(wr(wr(wr(a1, 1032, 110), 1033, 100), 1034, 61), 1035, 109) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 116), 1038, 99), 1039, 104) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 108), 1042, 108), 1043, 10) in
  wr(a4, 2055, 20);
fn load_t30(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 109), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 75) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 100), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 109), 1041, 97), 1042, 116), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 104), 1045, 97), 1046, 108), 1047, 108) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t31(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 75) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 100), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 109), 1041, 97), 1042, 116), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 104), 1045, 97), 1046, 108), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 10), 1049, 91), 1050, 77), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 99), 1054, 104), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 108), 1057, 108), 1058, 93), 1059, 10) in
  let a9 = wr(wr(wr(wr(a8, 1060, 73), 1061, 110), 1062, 100), 1063, 101) in
  let a10 = wr(wr(wr(wr(a9, 1064, 120), 1065, 61), 1066, 49), 1067, 10) in
  wr(a10, 2055, 44);
fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 10), 1034, 75), 1035, 105) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 100), 1038, 61), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 116), 1042, 99), 1043, 104) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 108), 1046, 108), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 32), 1035, 101) in
  let a3 = wr(wr(wr(wr(a2, 1036, 120), 1037, 116), 1038, 114), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 75), 1042, 105), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 100), 1045, 61), 1046, 109), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 99), 1050, 104), 1051, 97) in
  let a7 = wr(wr(wr(a6, 1052, 108), 1053, 108), 1054, 10) in
  wr(a7, 2055, 31);
fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10), 1027, 75) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 110), 1030, 100), 1031, 61) in
  let a2 = wr(wr(wr(wr(a1, 1032, 109), 1033, 97), 1034, 116), 1035, 99) in
  let a3 = wr(wr(wr(wr(a2, 1036, 104), 1037, 97), 1038, 108), 1039, 108) in
  let a4 = wr(a3, 1040, 10) in
  wr(a4, 2055, 17);
fn load_t35(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 75), 1025, 105), 1026, 110), 1027, 100) in
  let a1 = wr(wr(wr(wr(a0, 1028, 61), 1029, 109), 1030, 97), 1031, 116) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 104), 1034, 97), 1035, 108) in
  let a3 = wr(wr(a2, 1036, 108), 1037, 10) in
  wr(a3, 2055, 14);
fn load_t36(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 75) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 100), 1039, 10) in
  wr(a3, 2055, 16);
fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 85) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 107), 1038, 110), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 119), 1041, 110), 1042, 61), 1043, 49) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 107) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 100), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 109), 1041, 97), 1042, 116), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 104), 1045, 97), 1046, 108), 1047, 108) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 90) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 110), 1038, 101), 1039, 61) in
  let a4 = wr(wr(a3, 1040, 49), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 75) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 100), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 109), 1041, 97), 1042, 116), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 104), 1045, 97), 1046, 108), 1047, 108) in
  let a6 = wr(wr(wr(wr(a5, 1048, 10), 1049, 75), 1050, 105), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 100), 1053, 61), 1054, 109), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 116), 1057, 99), 1058, 104), 1059, 97) in
  let a9 = wr(wr(wr(a8, 1060, 108), 1061, 108), 1062, 10) in
  wr(a9, 2055, 39);
fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 73) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 100), 1038, 101), 1039, 120) in
  let a4 = wr(wr(wr(wr(a3, 1040, 61), 1041, 49), 1042, 10), 1043, 67) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 110), 1046, 116), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 111), 1049, 108), 1050, 61), 1051, 111) in
  let a7 = wr(wr(wr(wr(a6, 1052, 107), 1053, 10), 1054, 73), 1055, 110) in
  let a8 = wr(wr(wr(wr(a7, 1056, 100), 1057, 101), 1058, 120), 1059, 61) in
  let a9 = wr(wr(a8, 1060, 50), 1061, 10) in
  wr(a9, 2055, 38);
fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 83) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 105), 1038, 112), 1039, 72) in
  let a4 = wr(wr(wr(wr(a3, 1040, 87), 1041, 61), 1042, 116), 1043, 114) in
  let a5 = wr(wr(wr(wr(a4, 1044, 117), 1045, 101), 1046, 10), 1047, 83) in
  let a6 = wr(wr(wr(wr(a5, 1048, 107), 1049, 105), 1050, 112), 1051, 72) in
  let a7 = wr(wr(wr(wr(a6, 1052, 87), 1053, 61), 1054, 102), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 108), 1057, 115), 1058, 101), 1059, 10) in
  wr(a8, 2055, 36);
fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 75) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 100), 1039, 61) in
  let a4 = wr(a3, 1040, 10) in
  wr(a4, 2055, 17);
fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 73) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 100), 1038, 101), 1039, 120) in
  let a4 = wr(wr(wr(wr(a3, 1040, 61), 1041, 32), 1042, 32), 1043, 32) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 75) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 100), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 98), 1041, 111), 1042, 103), 1043, 117) in
  let a5 = wr(wr(a4, 1044, 115), 1045, 10) in
  wr(a5, 2055, 22);
fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 83) in
  let a3 = wr(wr(wr(wr(a2, 1036, 107), 1037, 105), 1038, 112), 1039, 72) in
  let a4 = wr(wr(wr(wr(a3, 1040, 87), 1041, 61), 1042, 109), 1043, 97) in
  let a5 = wr(wr(wr(wr(a4, 1044, 121), 1045, 98), 1046, 101), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 73) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 100), 1038, 101), 1039, 120) in
  let a4 = wr(wr(wr(wr(a3, 1040, 61), 1041, 97), 1042, 98), 1043, 99) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 67) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 110), 1038, 116), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 108), 1042, 61), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 120), 1045, 112), 1046, 108), 1047, 111) in
  let a6 = wr(wr(wr(a5, 1048, 100), 1049, 101), 1050, 10) in
  wr(a6, 2055, 27);
fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 80) in
  let a3 = wr(wr(wr(wr(a2, 1036, 114), 1037, 111), 1038, 116), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 99), 1041, 111), 1042, 108), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 48), 1045, 120), 1046, 122), 1047, 122) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 13), 1035, 75) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 100), 1039, 61) in
  let a4 = wr(wr(wr(wr(a3, 1040, 109), 1041, 97), 1042, 116), 1043, 99) in
  let a5 = wr(wr(wr(wr(a4, 1044, 104), 1045, 97), 1046, 108), 1047, 108) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);
fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 77), 1026, 97), 1027, 116) in
  let a1 = wr(wr(wr(wr(a0, 1028, 99), 1029, 104), 1030, 97), 1031, 108) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 93), 1034, 10), 1035, 73) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 100), 1038, 101), 1039, 120) in
  let a4 = wr(wr(wr(wr(a3, 1040, 61), 1041, 49), 1042, 1), 1043, 10) in
  wr(a4, 2055, 20);

fn load_test(s:ints, t:int) -> ints =
  ((t <= 25) ? ((t <= 12) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? load_t0(s) : load_t1(s)) : ((t <= 2) ? load_t2(s) : load_t3(s))) : ((t <= 5) ? ((t <= 4) ? load_t4(s) : load_t5(s)) : load_t6(s))) : ((t <= 9) ? ((t <= 8) ? ((t <= 7) ? load_t7(s) : load_t8(s)) : load_t9(s)) : ((t <= 11) ? ((t <= 10) ? load_t10(s) : load_t11(s)) : load_t12(s)))) : ((t <= 19) ? ((t <= 16) ? ((t <= 14) ? ((t <= 13) ? load_t13(s) : load_t14(s)) : ((t <= 15) ? load_t15(s) : load_t16(s))) : ((t <= 18) ? ((t <= 17) ? load_t17(s) : load_t18(s)) : load_t19(s))) : ((t <= 22) ? ((t <= 21) ? ((t <= 20) ? load_t20(s) : load_t21(s)) : load_t22(s)) : ((t <= 24) ? ((t <= 23) ? load_t23(s) : load_t24(s)) : load_t25(s))))) : ((t <= 38) ? ((t <= 32) ? ((t <= 29) ? ((t <= 27) ? ((t <= 26) ? load_t26(s) : load_t27(s)) : ((t <= 28) ? load_t28(s) : load_t29(s))) : ((t <= 31) ? ((t <= 30) ? load_t30(s) : load_t31(s)) : load_t32(s))) : ((t <= 35) ? ((t <= 34) ? ((t <= 33) ? load_t33(s) : load_t34(s)) : load_t35(s)) : ((t <= 37) ? ((t <= 36) ? load_t36(s) : load_t37(s)) : load_t38(s)))) : ((t <= 45) ? ((t <= 42) ? ((t <= 40) ? ((t <= 39) ? load_t39(s) : load_t40(s)) : ((t <= 41) ? load_t41(s) : load_t42(s))) : ((t <= 44) ? ((t <= 43) ? load_t43(s) : load_t44(s)) : load_t45(s))) : ((t <= 48) ? ((t <= 47) ? ((t <= 46) ? load_t46(s) : load_t47(s)) : load_t48(s)) : ((t <= 50) ? ((t <= 49) ? load_t49(s) : load_t50(s)) : load_t51(s))))));

fn exp_code(t:int) -> int =
  ((t <= 25) ? ((t <= 12) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? 0 : 0) : ((t <= 2) ? 0 : 0)) : ((t <= 5) ? ((t <= 4) ? 0 : 0) : 0)) : ((t <= 9) ? ((t <= 8) ? ((t <= 7) ? 0 : 0) : 0) : ((t <= 11) ? ((t <= 10) ? 0 : 0) : 0))) : ((t <= 19) ? ((t <= 16) ? ((t <= 14) ? ((t <= 13) ? 0 : 0) : ((t <= 15) ? 0 : 0)) : ((t <= 18) ? ((t <= 17) ? 0 : 0) : 0)) : ((t <= 22) ? ((t <= 21) ? ((t <= 20) ? 0 : 0) : 0) : ((t <= 24) ? ((t <= 23) ? 0 : 0) : 0)))) : ((t <= 38) ? ((t <= 32) ? ((t <= 29) ? ((t <= 27) ? ((t <= 26) ? 1 : 11) : ((t <= 28) ? 11 : 4)) : ((t <= 31) ? ((t <= 30) ? 4 : 5) : 3)) : ((t <= 35) ? ((t <= 34) ? ((t <= 33) ? 3 : 3) : 6) : ((t <= 37) ? ((t <= 36) ? 6 : 7) : 7))) : ((t <= 45) ? ((t <= 42) ? ((t <= 40) ? ((t <= 39) ? 7 : 8) : ((t <= 41) ? 8 : 8)) : ((t <= 44) ? ((t <= 43) ? 9 : 9) : 10)) : ((t <= 48) ? ((t <= 47) ? ((t <= 46) ? 10 : 10) : 10) : ((t <= 50) ? ((t <= 49) ? 10 : 2) : 2)))));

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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1296127043), 1, 0), 2, 52), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 52, s0, 52) in
  let passed = rd(s1, 1) in
  let ok = (passed == 52) ? 1 : 0 in
  let err = (passed == 52) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
