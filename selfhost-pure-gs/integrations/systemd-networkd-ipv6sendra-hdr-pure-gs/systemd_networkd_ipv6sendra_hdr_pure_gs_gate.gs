// Pure-GS zero-libc systemd.network(5) [IPv6SendRA] INI validator gate.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x52413653 ("RA6S"), pass_count, total_tests=56, ok_flag, err_flag]
//   16..71     : per-test actual error code (0=valid, 1..11=error)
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

fn lookup_sec(h:int, l:int) -> int = (l == 10 && h == 12531683) ? 1 : 0;
fn lookup_key_bit(h:int, l:int) -> int = ((l == 7 && h == 16968389) ? 1 : ((l == 16 && h == 1003430) ? 2 : ((l == 17 && h == 12319135) ? 4 : ((l == 16 && h == 33284913) ? 8 : ((l == 7 && h == 835805) ? 16 : ((l == 3 && h == 67849) ? 32 : ((l == 11 && h == 30457515) ? 64 : ((l == 7 && h == 12614887) ? 128 : ((l == 14 && h == 24111780) ? 256 : ((l == 9 && h == 8369322) ? 512 : ((l == 20 && h == 1937115) ? 1024 : ((l == 19 && h == 4807615) ? 2048 : ((l == 13 && h == 24975420) ? 4096 : ((l == 8 && h == 13394149) ? 8192 : 0))))))))))))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 7 && h == 16968389) ? 10 : ((l == 16 && h == 1003430) ? 10 : ((l == 17 && h == 12319135) ? 11 : ((l == 16 && h == 33284913) ? 12 : ((l == 7 && h == 835805) ? 10 : ((l == 3 && h == 67849) ? 13 : ((l == 11 && h == 30457515) ? 10 : ((l == 7 && h == 12614887) ? 14 : ((l == 14 && h == 24111780) ? 11 : ((l == 9 && h == 8369322) ? 10 : ((l == 20 && h == 1937115) ? 11 : ((l == 19 && h == 4807615) ? 15 : ((l == 13 && h == 24975420) ? 11 : ((l == 8 && h == 13394149) ? 16 : 0))))))))))))));
fn is_bool_val(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : 0))))));
fn is_rpref_val(h:int, l:int) -> int = ((l == 3 && h == 107348) ? 1 : ((l == 6 && h == 29269486) ? 1 : ((l == 4 && h == 3202466) ? 1 : ((l == 6 && h == 445358) ? 1 : 0))));

fn pack_fsm(err:int, st:int, csec:int, seen:int, cr:int, wsp:int, bw:int, kc:int) -> int =
  err * 65536 + st * 8192 + csec * 4096 + seen * 2048 + cr * 1024 + wsp * 512 + bw * 256 + kc;

fn pack_meta(kl:int, vl:int, fl:int) -> int = kl * 65536 + vl * 256 + fl;

// flags: 1=vp(non-digit), 2=ip_bad, 4=dom_bad, 8=dur_bad, 16=first_digit, 32=has_sep
fn check_val(typ:int, vh:int, vl:int, fl:int, vn:int, bw:int) -> int =
  let vp = fl % 2 in
  let ip_bad = (fl / 2) % 2 in
  let dom_bad = (fl / 4) % 2 in
  let dur_bad = (fl / 8) % 2 in
  let fdig = (fl / 16) % 2 in
  let hsep = (fl / 32) % 2 in
  let is_u16 = (vp == 0 && vl >= 1 && vl <= 5 && vn >= 0 && vn <= 65535) ? 1 : 0 in
  let is_u8 = (vp == 0 && vl >= 1 && vl <= 3 && vn >= 0 && vn <= 255) ? 1 : 0 in
  (vl <= 0 || bw != 0) ? 0 :
  (typ == 10) ? is_bool_val(vh, vl) :
  (typ == 11) ? ((dur_bad == 0 && fdig == 1 && vl >= 1 && vl <= 16) ? 1 : 0) :
  (typ == 12) ? is_rpref_val(vh, vl) :
  (typ == 13) ? ((ip_bad == 0 && hsep == 1 && vl >= 3 && vl <= 45) ? 1 : 0) :
  (typ == 14) ? ((dom_bad == 0 && vl >= 1 && vl <= 63) ? 1 : 0) :
  (typ == 15) ? is_u16 :
  (typ == 16) ? is_u8 : 0;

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

  // Flush staged pending key bit into seen mask on valid line end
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
  let dom_bad = (fl / 4) % 2 in
  let dur_bad = (fl / 8) % 2 in
  let fdig = (fl / 16) % 2 in
  let hsep = (fl / 32) % 2 in

  let d = is_digit(b) in
  let a = is_alnum(b) in
  let hx = is_hex(b) in
  let v_vp = (vp == 0 && d == 1) ? 0 : 1 in
  let v_ip_bad = (ip_bad == 0 && (hx == 1 || b == 46 || b == 58)) ? 0 : 1 in
  let v_dom_bad = (dom_bad == 0 && (a == 1 || b == 46 || b == 95 || b == 45)) ? 0 : 1 in
  let v_dur_bad = (dur_bad == 0 && a == 1) ? 0 : 1 in
  let v_fdig = (vl == 0) ? d : fdig in
  let v_hsep = (hsep == 1 || b == 46 || b == 58) ? 1 : 0 in
  let v_fl = v_vp + v_ip_bad * 2 + v_dom_bad * 4 + v_dur_bad * 8 + v_fdig * 16 + v_hsep * 32 in
  let v_vn = (vl < 6 && d == 1 && vn < 100000) ? (vn * 10 + (b - 48)) : vn in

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

  // Stage pending key bit in slot 2056 instead of mutating mask directly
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
    let fv_dom = (a == 1 || b == 46 || b == 95 || b == 45) ? 0 : 1 in
    let fv_dur = (a == 1) ? 0 : 1 in
    let fv_fd = d in
    let fv_hs = (b == 46 || b == 58) ? 1 : 0 in
    fv_vp + fv_ip * 2 + fv_dom * 4 + fv_dur * 8 + fv_fd * 16 + fv_hs * 32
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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 77), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 103), 1042, 101), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 121), 1046, 101), 1047, 115) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 77), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 103), 1042, 101), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 110), 1046, 111), 1047, 10) in
  wr(a5, 2055, 24);

fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 79), 1038, 116), 1039, 104) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 73), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 102), 1045, 111), 1046, 114), 1047, 109) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 116), 1050, 105), 1051, 111) in
  let a7 = wr(wr(wr(wr(a6, 1052, 110), 1053, 61), 1054, 116), 1055, 114) in
  let a8 = wr(wr(wr(a7, 1056, 117), 1057, 101), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 79), 1038, 116), 1039, 104) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 114), 1042, 73), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 102), 1045, 111), 1046, 114), 1047, 109) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 116), 1050, 105), 1051, 111) in
  let a7 = wr(wr(wr(wr(a6, 1052, 110), 1053, 61), 1054, 102), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 108), 1057, 115), 1058, 101), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 82), 1038, 111), 1039, 117) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 101), 1042, 114), 1043, 76) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 102), 1046, 101), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 105), 1049, 109), 1050, 101), 1051, 83) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 99), 1054, 61), 1055, 49) in
  let a8 = wr(wr(wr(wr(a7, 1056, 56), 1057, 48), 1058, 48), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 82), 1038, 111), 1039, 117) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 101), 1042, 114), 1043, 76) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 102), 1046, 101), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 105), 1049, 109), 1050, 101), 1051, 83) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 99), 1054, 61), 1055, 51) in
  let a8 = wr(wr(wr(wr(a7, 1056, 48), 1057, 109), 1058, 105), 1059, 110) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 82), 1038, 111), 1039, 117) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 101), 1042, 114), 1043, 80) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 102), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 101), 1050, 110), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 108), 1055, 111) in
  let a8 = wr(wr(a7, 1056, 119), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 82), 1038, 111), 1039, 117) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 101), 1042, 114), 1043, 80) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 102), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 101), 1050, 110), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 109), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 100), 1057, 105), 1058, 117), 1059, 109) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 82), 1038, 111), 1039, 117) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 101), 1042, 114), 1043, 80) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 102), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 101), 1050, 110), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 104), 1055, 105) in
  let a8 = wr(wr(wr(a7, 1056, 103), 1057, 104), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 82), 1038, 111), 1039, 117) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 101), 1042, 114), 1043, 80) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 102), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 101), 1050, 110), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 110), 1055, 111) in
  let a8 = wr(wr(wr(wr(a7, 1056, 114), 1057, 109), 1058, 97), 1059, 108) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 69), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 68), 1042, 78), 1043, 83) in
  let a5 = wr(wr(wr(a4, 1044, 61), 1045, 49), 1046, 10) in
  wr(a5, 2055, 23);

fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 68), 1038, 78), 1039, 83) in
  let a4 = wr(wr(wr(wr(a3, 1040, 61), 1041, 50), 1042, 48), 1043, 48) in
  let a5 = wr(wr(wr(wr(a4, 1044, 49), 1045, 58), 1046, 100), 1047, 98) in
  let a6 = wr(wr(wr(wr(a5, 1048, 56), 1049, 58), 1050, 58), 1051, 49) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);

fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 69), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 68), 1042, 111), 1043, 109) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 105), 1046, 110), 1047, 115) in
  let a6 = wr(wr(wr(a5, 1048, 61), 1049, 48), 1050, 10) in
  wr(a6, 2055, 27);

fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 68), 1038, 111), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 105), 1042, 110), 1043, 115) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 101), 1046, 120), 1047, 97) in
  let a6 = wr(wr(wr(wr(a5, 1048, 109), 1049, 112), 1050, 108), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 46), 1053, 111), 1054, 114), 1055, 103) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 68), 1038, 78), 1039, 83) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 102), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 105), 1046, 109), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 83), 1049, 101), 1050, 99), 1051, 61) in
  let a7 = wr(wr(wr(wr(a6, 1052, 54), 1053, 48), 1054, 48), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 65), 1042, 103), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 61), 1047, 121) in
  let a6 = wr(wr(wr(a5, 1048, 101), 1049, 115), 1050, 10) in
  wr(a6, 2055, 27);

fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 65), 1042, 103), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 76), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 102), 1049, 101), 1050, 116), 1051, 105) in
  let a7 = wr(wr(wr(wr(a6, 1052, 109), 1053, 101), 1054, 83), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 99), 1057, 61), 1058, 51), 1059, 54) in
  let a9 = wr(wr(wr(a8, 1060, 48), 1061, 48), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 65), 1042, 103), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 80), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 102), 1050, 101), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 110), 1054, 99), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 48), 1059, 48) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 82), 1038, 101), 1039, 116) in
  let a4 = wr(wr(wr(wr(a3, 1040, 114), 1041, 97), 1042, 110), 1043, 115) in
  let a5 = wr(wr(wr(wr(a4, 1044, 109), 1045, 105), 1046, 116), 1047, 83) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 99), 1050, 61), 1051, 49) in
  let a7 = wr(wr(a6, 1052, 115), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 109), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 54), 1047, 52) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 109), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 48), 1047, 10) in
  wr(a5, 2055, 24);

fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 109), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 50), 1047, 53) in
  let a6 = wr(wr(a5, 1048, 53), 1049, 10) in
  wr(a6, 2055, 26);

fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 65), 1042, 103), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 80), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 102), 1050, 101), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 110), 1054, 99), 1055, 101) in
  let a8 = wr(wr(wr(a7, 1056, 61), 1057, 48), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 65), 1042, 103), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 80), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 102), 1050, 101), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 110), 1054, 99), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 54), 1058, 53), 1059, 53) in
  let a9 = wr(wr(wr(a8, 1060, 51), 1061, 53), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 32), 1034, 108), 1035, 105) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 101), 1038, 10), 1039, 91) in
  let a4 = wr(wr(wr(wr(a3, 1040, 73), 1041, 80), 1042, 118), 1043, 54) in
  let a5 = wr(wr(wr(wr(a4, 1044, 83), 1045, 101), 1046, 110), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 82), 1049, 65), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 77), 1053, 97), 1054, 110), 1055, 97) in
  let a8 = wr(wr(wr(wr(a7, 1056, 103), 1057, 101), 1058, 100), 1059, 61) in
  let a9 = wr(wr(wr(wr(a8, 1060, 121), 1061, 101), 1062, 115), 1063, 10) in
  let a10 = wr(wr(wr(wr(a9, 1064, 72), 1065, 111), 1066, 112), 1067, 76) in
  let a11 = wr(wr(wr(wr(a10, 1068, 105), 1069, 109), 1070, 105), 1071, 116) in
  let a12 = wr(wr(wr(wr(a11, 1072, 61), 1073, 54), 1074, 52), 1075, 10) in
  wr(a12, 2055, 52);

fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 59), 1025, 32), 1026, 115), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 105), 1030, 99), 1031, 111) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 111), 1034, 110), 1035, 32) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 111), 1038, 109), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 91), 1045, 73), 1046, 80), 1047, 118) in
  let a6 = wr(wr(wr(wr(a5, 1048, 54), 1049, 83), 1050, 101), 1051, 110) in
  let a7 = wr(wr(wr(wr(a6, 1052, 100), 1053, 82), 1054, 65), 1055, 93) in
  let a8 = wr(wr(wr(wr(a7, 1056, 10), 1057, 68), 1058, 78), 1059, 83) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 102), 1062, 101), 1063, 56) in
  let a10 = wr(wr(wr(wr(a9, 1064, 48), 1065, 58), 1066, 58), 1067, 49) in
  let a11 = wr(a10, 1068, 10) in
  wr(a11, 2055, 45);

fn load_t26(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 13), 1037, 10), 1038, 77), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 97), 1042, 103), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 100), 1045, 61), 1046, 110), 1047, 111) in
  let a6 = wr(wr(wr(wr(a5, 1048, 13), 1049, 10), 1050, 69), 1051, 109) in
  let a7 = wr(wr(wr(wr(a6, 1052, 105), 1053, 116), 1054, 68), 1055, 78) in
  let a8 = wr(wr(wr(wr(a7, 1056, 83), 1057, 61), 1058, 121), 1059, 101) in
  let a9 = wr(wr(wr(a8, 1060, 115), 1061, 13), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t27(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 32), 1025, 32), 1026, 91), 1027, 73) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 118), 1030, 54), 1031, 83) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 110), 1034, 100), 1035, 82) in
  let a3 = wr(wr(wr(wr(a2, 1036, 65), 1037, 93), 1038, 32), 1039, 32) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 32), 1042, 32), 1043, 72) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 112), 1046, 76), 1047, 105) in
  let a6 = wr(wr(wr(wr(a5, 1048, 109), 1049, 105), 1050, 116), 1051, 32) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 32), 1054, 54), 1055, 52) in
  let a8 = wr(wr(wr(a7, 1056, 32), 1057, 32), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t28(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 77), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 103), 1042, 101), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 121), 1046, 101), 1047, 115) in
  let a6 = wr(wr(wr(wr(a5, 1048, 10), 1049, 10), 1050, 35), 1051, 32) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 97), 1054, 105), 1055, 108) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 68), 1038, 111), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 105), 1042, 110), 1043, 115) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 115), 1046, 117), 1047, 98) in
  let a6 = wr(wr(wr(wr(a5, 1048, 45), 1049, 49), 1050, 46), 1051, 108) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 99), 1054, 97), 1055, 108) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t30(s:ints) -> ints =
  wr(s, 2055, 0);

fn load_t31(s:ints) -> ints =
  wr(s, 2055, 277);

fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 109), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 54), 1047, 52) in
  let a6 = wr(wr(a5, 1048, 1), 1049, 10) in
  wr(a6, 2055, 26);

fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 109), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 54), 1047, 52) in
  let a6 = wr(wr(a5, 1048, 127), 1049, 10) in
  wr(a6, 2055, 26);

fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 13), 1037, 72), 1038, 111), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 109), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 54), 1047, 52) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t35(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 109), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 54), 1047, 52) in
  let a6 = wr(a5, 1048, 13) in
  wr(a6, 2055, 25);

fn load_t36(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 72), 1037, 111), 1038, 112), 1039, 76) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 109), 1042, 105), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 54), 1046, 52), 1047, 10) in
  wr(a5, 2055, 24);

fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 120), 1038, 116), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 10), 1042, 72), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 112), 1045, 76), 1046, 105), 1047, 109) in
  let a6 = wr(wr(wr(wr(a5, 1048, 105), 1049, 116), 1050, 61), 1051, 54) in
  let a7 = wr(wr(a6, 1052, 52), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10), 1027, 72) in
  let a1 = wr(wr(wr(wr(a0, 1028, 111), 1029, 112), 1030, 76), 1031, 105) in
  let a2 = wr(wr(wr(wr(a1, 1032, 109), 1033, 105), 1034, 116), 1035, 61) in
  let a3 = wr(wr(wr(a2, 1036, 54), 1037, 52), 1038, 10) in
  wr(a3, 2055, 15);

fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 109), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 54), 1047, 52) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 109), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 54), 1047, 52) in
  let a6 = wr(wr(wr(wr(a5, 1048, 10), 1049, 91), 1050, 73), 1051, 80) in
  let a7 = wr(wr(wr(wr(a6, 1052, 118), 1053, 54), 1054, 83), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 100), 1058, 82), 1059, 65) in
  let a9 = wr(wr(a8, 1060, 93), 1061, 10) in
  wr(a9, 2055, 38);

fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 72), 1025, 111), 1026, 112), 1027, 76) in
  let a1 = wr(wr(wr(wr(a0, 1028, 105), 1029, 109), 1030, 105), 1031, 116) in
  let a2 = wr(wr(wr(wr(a1, 1032, 61), 1033, 54), 1034, 52), 1035, 10) in
  wr(a2, 2055, 12);

fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 109), 1043, 105) in
  let a5 = wr(wr(a4, 1044, 116), 1045, 10) in
  wr(a5, 2055, 22);

fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 61), 1038, 54), 1039, 52) in
  let a4 = wr(a3, 1040, 10) in
  wr(a4, 2055, 17);

fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 85), 1038, 110), 1039, 107) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 111), 1042, 119), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 75), 1045, 101), 1046, 121), 1047, 61) in
  let a6 = wr(wr(a5, 1048, 49), 1049, 10) in
  wr(a6, 2055, 26);

fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 109), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 54), 1047, 52) in
  let a6 = wr(wr(wr(wr(a5, 1048, 10), 1049, 72), 1050, 111), 1051, 112) in
  let a7 = wr(wr(wr(wr(a6, 1052, 76), 1053, 105), 1054, 109), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 116), 1057, 61), 1058, 51), 1059, 50) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 109), 1043, 105) in
  let a5 = wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 10) in
  wr(a5, 2055, 23);

fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 77), 1038, 97), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 103), 1042, 101), 1043, 100) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 109), 1046, 97), 1047, 121) in
  let a6 = wr(wr(wr(a5, 1048, 98), 1049, 101), 1050, 10) in
  wr(a6, 2055, 27);

fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 82), 1038, 111), 1039, 117) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 101), 1042, 114), 1043, 76) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 102), 1046, 101), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 105), 1049, 109), 1050, 101), 1051, 83) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 99), 1054, 61), 1055, 97) in
  let a8 = wr(wr(wr(a7, 1056, 98), 1057, 99), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 82), 1038, 111), 1039, 117) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 101), 1042, 114), 1043, 80) in
  let a5 = wr(wr(wr(wr(a4, 1044, 114), 1045, 101), 1046, 102), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 101), 1050, 110), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 61), 1054, 117), 1055, 114) in
  let a8 = wr(wr(wr(wr(a7, 1056, 103), 1057, 101), 1058, 110), 1059, 116) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 68), 1038, 78), 1039, 83) in
  let a4 = wr(wr(wr(wr(a3, 1040, 61), 1041, 110), 1042, 111), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 110), 1046, 97), 1047, 100) in
  let a6 = wr(wr(wr(a5, 1048, 100), 1049, 114), 1050, 10) in
  wr(a6, 2055, 27);

fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 68), 1038, 111), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 105), 1042, 110), 1043, 115) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 98), 1046, 97), 1047, 100) in
  let a6 = wr(wr(wr(wr(a5, 1048, 47), 1049, 100), 1050, 111), 1051, 109) in
  let a7 = wr(wr(wr(wr(a6, 1052, 97), 1053, 105), 1054, 110), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t52(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 65), 1042, 103), 1043, 101) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 80), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 102), 1050, 101), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 110), 1054, 99), 1055, 101) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 55), 1058, 48), 1059, 48) in
  let a9 = wr(wr(wr(a8, 1060, 48), 1061, 48), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t53(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 109), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 50), 1047, 53) in
  let a6 = wr(wr(a5, 1048, 54), 1049, 10) in
  wr(a6, 2055, 26);

fn load_t54(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 72), 1038, 111), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 105), 1042, 109), 1043, 105) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 61), 1046, 97), 1047, 98) in
  let a6 = wr(wr(a5, 1048, 99), 1049, 10) in
  wr(a6, 2055, 26);

fn load_t55(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 73), 1026, 80), 1027, 118) in
  let a1 = wr(wr(wr(wr(a0, 1028, 54), 1029, 83), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 82), 1034, 65), 1035, 93) in
  let a3 = wr(a2, 1036, 10) in
  wr(a3, 2055, 13);

fn load_test(s:ints, t:int) -> ints = ((t <= 27) ? ((t <= 13) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? load_t0(s) : load_t1(s)) : ((t <= 2) ? load_t2(s) : load_t3(s))) : ((t <= 5) ? ((t <= 4) ? load_t4(s) : load_t5(s)) : load_t6(s))) : ((t <= 10) ? ((t <= 8) ? ((t <= 7) ? load_t7(s) : load_t8(s)) : ((t <= 9) ? load_t9(s) : load_t10(s))) : ((t <= 12) ? ((t <= 11) ? load_t11(s) : load_t12(s)) : load_t13(s)))) : ((t <= 20) ? ((t <= 17) ? ((t <= 15) ? ((t <= 14) ? load_t14(s) : load_t15(s)) : ((t <= 16) ? load_t16(s) : load_t17(s))) : ((t <= 19) ? ((t <= 18) ? load_t18(s) : load_t19(s)) : load_t20(s))) : ((t <= 24) ? ((t <= 22) ? ((t <= 21) ? load_t21(s) : load_t22(s)) : ((t <= 23) ? load_t23(s) : load_t24(s))) : ((t <= 26) ? ((t <= 25) ? load_t25(s) : load_t26(s)) : load_t27(s))))) : ((t <= 41) ? ((t <= 34) ? ((t <= 31) ? ((t <= 29) ? ((t <= 28) ? load_t28(s) : load_t29(s)) : ((t <= 30) ? load_t30(s) : load_t31(s))) : ((t <= 33) ? ((t <= 32) ? load_t32(s) : load_t33(s)) : load_t34(s))) : ((t <= 38) ? ((t <= 36) ? ((t <= 35) ? load_t35(s) : load_t36(s)) : ((t <= 37) ? load_t37(s) : load_t38(s))) : ((t <= 40) ? ((t <= 39) ? load_t39(s) : load_t40(s)) : load_t41(s)))) : ((t <= 48) ? ((t <= 45) ? ((t <= 43) ? ((t <= 42) ? load_t42(s) : load_t43(s)) : ((t <= 44) ? load_t44(s) : load_t45(s))) : ((t <= 47) ? ((t <= 46) ? load_t46(s) : load_t47(s)) : load_t48(s))) : ((t <= 52) ? ((t <= 50) ? ((t <= 49) ? load_t49(s) : load_t50(s)) : ((t <= 51) ? load_t51(s) : load_t52(s))) : ((t <= 54) ? ((t <= 53) ? load_t53(s) : load_t54(s)) : load_t55(s))))));
fn exp_code(t:int) -> int = ((t <= 27) ? ((t <= 13) ? ((t <= 6) ? ((t <= 3) ? ((t <= 1) ? ((t <= 0) ? 0 : 0) : ((t <= 2) ? 0 : 0)) : ((t <= 5) ? ((t <= 4) ? 0 : 0) : 0)) : ((t <= 10) ? ((t <= 8) ? ((t <= 7) ? 0 : 0) : ((t <= 9) ? 0 : 0)) : ((t <= 12) ? ((t <= 11) ? 0 : 0) : 0))) : ((t <= 20) ? ((t <= 17) ? ((t <= 15) ? ((t <= 14) ? 0 : 0) : ((t <= 16) ? 0 : 0)) : ((t <= 19) ? ((t <= 18) ? 0 : 0) : 0)) : ((t <= 24) ? ((t <= 22) ? ((t <= 21) ? 0 : 0) : ((t <= 23) ? 0 : 0)) : ((t <= 26) ? ((t <= 25) ? 0 : 0) : 0)))) : ((t <= 41) ? ((t <= 34) ? ((t <= 31) ? ((t <= 29) ? ((t <= 28) ? 0 : 0) : ((t <= 30) ? 1 : 1)) : ((t <= 33) ? ((t <= 32) ? 2 : 2) : 2)) : ((t <= 38) ? ((t <= 36) ? ((t <= 35) ? 2 : 3) : ((t <= 37) ? 3 : 3)) : ((t <= 40) ? ((t <= 39) ? 4 : 5) : 6))) : ((t <= 48) ? ((t <= 45) ? ((t <= 43) ? ((t <= 42) ? 6 : 6) : ((t <= 44) ? 7 : 8)) : ((t <= 47) ? ((t <= 46) ? 9 : 10) : 10)) : ((t <= 52) ? ((t <= 50) ? ((t <= 49) ? 10 : 10) : ((t <= 51) ? 10 : 10)) : ((t <= 54) ? ((t <= 53) ? 10 : 10) : 11)))));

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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1380005459), 1, 0), 2, 56), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 56, s0, 56) in
  let passed = rd(s1, 1) in
  let ok = (passed == 56) ? 1 : 0 in
  let err = (passed == 56) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
