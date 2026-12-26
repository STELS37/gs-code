// Pure-GS zero-libc Linux tc-ct(8) / act_ct [CT] action INI validator gate.
// Flat iterate (cap=128); packed state + staged pending_bit slot; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x43544143 ("CTAC"), pass_count, total_tests=52, ok_flag, err_flag]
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

fn lookup_sec(h:int, l:int) -> int = ((l == 2 && h == 2161) ? 1 : 0);
fn lookup_key_bit(h:int, l:int) -> int = ((l == 4 && h == 2338740) ? 1 : ((l == 4 && h == 2791372) ? 2 : ((l == 6 && h == 10755707) ? 4 : ((l == 5 && h == 957209) ? 8 : ((l == 5 && h == 31639124) ? 16 : ((l == 3 && h == 77057) ? 32 : ((l == 6 && h == 13989759) ? 64 : ((l == 6 && h == 13975392) ? 128 : ((l == 5 && h == 3684608) ? 256 : ((l == 7 && h == 32578040) ? 512 : ((l == 6 && h == 28803597) ? 1024 : ((l == 6 && h == 28803938) ? 2048 : 0))))))))))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 4 && h == 2338740) ? 14 : ((l == 4 && h == 2791372) ? 12 : ((l == 6 && h == 10755707) ? 13 : ((l == 5 && h == 957209) ? 13 : ((l == 5 && h == 31639124) ? 13 : ((l == 3 && h == 77057) ? 13 : ((l == 6 && h == 13989759) ? 13 : ((l == 6 && h == 13975392) ? 13 : ((l == 5 && h == 3684608) ? 12 : ((l == 7 && h == 32578040) ? 17 : ((l == 6 && h == 28803597) ? 13 : ((l == 6 && h == 28803938) ? 13 : 0))))))))))));
fn is_bool_kw(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : ((l == 2 && h == 3551) ? 1 : ((l == 3 && h == 109935) ? 1 : 0))))))));
fn is_kind_kw(h:int, l:int) -> int = ((l == 2 && h == 3185) ? 1 : ((l == 6 && h == 19883057) ? 1 : 0));
fn is_action_kw(h:int, l:int) -> int = ((l == 2 && h == 3548) ? 1 : ((l == 4 && h == 3433489) ? 1 : ((l == 4 && h == 3092207) ? 1 : ((l == 4 && h == 3529466) ? 1 : ((l == 4 && h == 3441070) ? 1 : ((l == 10 && h == 32747660) ? 1 : ((l == 8 && h == 6506768) ? 1 : ((l == 4 && h == 3568429) ? 1 : 0))))))));

fn pack_fsm(err:int, st:int, csec:int, seen:int, cr:int, wsp:int, bw:int, kc:int) -> int =
  err * 65536 + st * 8192 + csec * 4096 + seen * 2048 + cr * 1024 + wsp * 512 + bw * 256 + kc;

fn pack_meta(kl:int, vl:int, fl:int) -> int = kl * 65536 + vl * 256 + fl;

fn check_val(typ:int, vh:int, vl:int, fl:int, bw:int) -> int =
  let d_bad = (fl / 16) % 2 in
  let is_uint = (d_bad == 0 && vl >= 1 && vl <= 16) ? 1 : 0 in
  (vl <= 0 || bw != 0) ? 0 :
  (typ == 12) ? is_uint :
  (typ == 13) ? is_bool_kw(vh, vl) :
  (typ == 14) ? is_kind_kw(vh, vl) :
  ((typ == 17) ? is_action_kw(vh, vl) : 0);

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
    let fv_hc = (hx == 1) ? 0 : 1 in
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
    ((hc_bad == 0 && hx == 1) ? 0 : 1) +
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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 75), 1030, 105), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 61), 1034, 99), 1035, 116) in
  let a3 = wr(a2, 1036, 10) in
  wr(a3, 2055, 13);
fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 75), 1030, 105), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 61), 1034, 97), 1035, 99) in
  let a3 = wr(wr(wr(wr(a2, 1036, 116), 1037, 95), 1038, 99), 1039, 116) in
  let a4 = wr(a3, 1040, 10) in
  wr(a4, 2055, 17);
fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 90), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 61), 1034, 48), 1035, 10) in
  wr(a2, 2055, 12);
fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 90), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 61), 1034, 49), 1035, 48) in
  let a3 = wr(wr(a2, 1036, 48), 1037, 10) in
  wr(a3, 2055, 14);
fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 90), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 61), 1034, 54), 1035, 53) in
  let a3 = wr(wr(wr(wr(a2, 1036, 53), 1037, 51), 1038, 53), 1039, 10) in
  wr(a3, 2055, 16);
fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 67), 1030, 111), 1031, 109) in
  let a2 = wr(wr(wr(wr(a1, 1032, 109), 1033, 105), 1034, 116), 1035, 61) in
  let a3 = wr(wr(wr(wr(a2, 1036, 121), 1037, 101), 1038, 115), 1039, 10) in
  wr(a3, 2055, 16);
fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 67), 1030, 111), 1031, 109) in
  let a2 = wr(wr(wr(wr(a1, 1032, 109), 1033, 105), 1034, 116), 1035, 61) in
  let a3 = wr(wr(wr(a2, 1036, 110), 1037, 111), 1038, 10) in
  wr(a3, 2055, 15);
fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 70), 1030, 111), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 101), 1034, 61), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 114), 1037, 117), 1038, 101), 1039, 10) in
  wr(a3, 2055, 16);
fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 70), 1030, 111), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 101), 1034, 61), 1035, 102) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 108), 1038, 115), 1039, 101) in
  let a4 = wr(a3, 1040, 10) in
  wr(a4, 2055, 17);
fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 67), 1030, 108), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 114), 1034, 61), 1035, 49) in
  let a3 = wr(a2, 1036, 10) in
  wr(a3, 2055, 13);
fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 67), 1030, 108), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 114), 1034, 61), 1035, 48) in
  let a3 = wr(a2, 1036, 10) in
  wr(a3, 2055, 13);
fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 78), 1030, 65), 1031, 84) in
  let a2 = wr(wr(wr(wr(a1, 1032, 61), 1033, 111), 1034, 110), 1035, 10) in
  wr(a2, 2055, 12);
fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 78), 1030, 65), 1031, 84) in
  let a2 = wr(wr(wr(wr(a1, 1032, 61), 1033, 111), 1034, 102), 1035, 102) in
  let a3 = wr(a2, 1036, 10) in
  wr(a3, 2055, 13);
fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 78), 1030, 65), 1031, 84) in
  let a2 = wr(wr(wr(wr(a1, 1032, 83), 1033, 114), 1034, 99), 1035, 61) in
  let a3 = wr(wr(wr(wr(a2, 1036, 121), 1037, 101), 1038, 115), 1039, 10) in
  wr(a3, 2055, 16);
fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 78), 1030, 65), 1031, 84) in
  let a2 = wr(wr(wr(wr(a1, 1032, 68), 1033, 115), 1034, 116), 1035, 61) in
  let a3 = wr(wr(wr(a2, 1036, 110), 1037, 111), 1038, 10) in
  wr(a3, 2055, 15);
fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 73), 1030, 110), 1031, 100) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 120), 1034, 61), 1035, 52) in
  let a3 = wr(wr(a2, 1036, 50), 1037, 10) in
  wr(a3, 2055, 14);
fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 67), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 114), 1034, 111), 1035, 108) in
  let a3 = wr(wr(wr(wr(a2, 1036, 61), 1037, 111), 1038, 107), 1039, 10) in
  wr(a3, 2055, 16);
fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 67), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 114), 1034, 111), 1035, 108) in
  let a3 = wr(wr(wr(wr(a2, 1036, 61), 1037, 112), 1038, 97), 1039, 115) in
  let a4 = wr(wr(a3, 1040, 115), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 67), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 114), 1034, 111), 1035, 108) in
  let a3 = wr(wr(wr(wr(a2, 1036, 61), 1037, 100), 1038, 114), 1039, 111) in
  let a4 = wr(wr(a3, 1040, 112), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 67), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 114), 1034, 111), 1035, 108) in
  let a3 = wr(wr(wr(wr(a2, 1036, 61), 1037, 115), 1038, 104), 1039, 111) in
  let a4 = wr(wr(a3, 1040, 116), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 67), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 114), 1034, 111), 1035, 108) in
  let a3 = wr(wr(wr(wr(a2, 1036, 61), 1037, 112), 1038, 105), 1039, 112) in
  let a4 = wr(wr(a3, 1040, 101), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 67), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 114), 1034, 111), 1035, 108) in
  let a3 = wr(wr(wr(wr(a2, 1036, 61), 1037, 114), 1038, 101), 1039, 99) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 97), 1042, 115), 1043, 115) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 102), 1046, 121), 1047, 10) in
  wr(a5, 2055, 24);
fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 83), 1030, 107), 1031, 105) in
  let a2 = wr(wr(wr(wr(a1, 1032, 112), 1033, 72), 1034, 87), 1035, 61) in
  let a3 = wr(wr(wr(wr(a2, 1036, 121), 1037, 101), 1038, 115), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 83), 1041, 107), 1042, 105), 1043, 112) in
  let a5 = wr(wr(wr(wr(a4, 1044, 83), 1045, 87), 1046, 61), 1047, 110) in
  let a6 = wr(wr(a5, 1048, 111), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 32), 1034, 108), 1035, 105) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 101), 1038, 10), 1039, 91) in
  let a4 = wr(wr(wr(wr(a3, 1040, 67), 1041, 84), 1042, 93), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 90), 1045, 111), 1046, 110), 1047, 101) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 53), 1050, 10), 1051, 67) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 109), 1054, 109), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 116), 1057, 61), 1058, 116), 1059, 114) in
  let a9 = wr(wr(wr(a8, 1060, 117), 1061, 101), 1062, 10) in
  wr(a9, 2055, 39);
fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 59), 1025, 32), 1026, 115), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 105), 1030, 99), 1031, 111) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 111), 1034, 110), 1035, 13) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 91), 1038, 67), 1039, 84) in
  let a4 = wr(wr(wr(wr(a3, 1040, 93), 1041, 13), 1042, 10), 1043, 75) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 110), 1046, 100), 1047, 32) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 32), 1050, 99), 1051, 116) in
  let a7 = wr(wr(wr(wr(a6, 1052, 13), 1053, 10), 1054, 90), 1055, 111) in
  let a8 = wr(wr(wr(wr(a7, 1056, 110), 1057, 101), 1058, 32), 1059, 61) in
  let a9 = wr(wr(wr(wr(a8, 1060, 32), 1061, 49), 1062, 48), 1063, 13) in
  let a10 = wr(wr(wr(wr(a9, 1064, 10), 1065, 78), 1066, 65), 1067, 84) in
  let a11 = wr(wr(wr(wr(a10, 1068, 32), 1069, 61), 1070, 32), 1071, 121) in
  let a12 = wr(wr(wr(wr(a11, 1072, 101), 1073, 115), 1074, 13), 1075, 10) in
  wr(a12, 2055, 52);
fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 75), 1030, 105), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 61), 1034, 99), 1035, 116) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 90), 1038, 111), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 61), 1042, 55), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 67), 1045, 111), 1046, 109), 1047, 109) in
  let a6 = wr(wr(wr(wr(a5, 1048, 105), 1049, 116), 1050, 61), 1051, 121) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 115), 1054, 10), 1055, 70) in
  let a8 = wr(wr(wr(wr(a7, 1056, 111), 1057, 114), 1058, 99), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 110), 1062, 111), 1063, 10) in
  let a10 = wr(wr(wr(wr(a9, 1064, 78), 1065, 65), 1066, 84), 1067, 61) in
  let a11 = wr(wr(wr(wr(a10, 1068, 111), 1069, 110), 1070, 10), 1071, 78) in
  let a12 = wr(wr(wr(wr(a11, 1072, 65), 1073, 84), 1074, 83), 1075, 114) in
  let a13 = wr(wr(wr(wr(a12, 1076, 99), 1077, 61), 1078, 121), 1079, 101) in
  let a14 = wr(wr(wr(wr(a13, 1080, 115), 1081, 10), 1082, 73), 1083, 110) in
  let a15 = wr(wr(wr(wr(a14, 1084, 100), 1085, 101), 1086, 120), 1087, 61) in
  let a16 = wr(wr(wr(wr(a15, 1088, 51), 1089, 10), 1090, 67), 1091, 111) in
  let a17 = wr(wr(wr(wr(a16, 1092, 110), 1093, 116), 1094, 114), 1095, 111) in
  let a18 = wr(wr(wr(wr(a17, 1096, 108), 1097, 61), 1098, 112), 1099, 105) in
  let a19 = wr(wr(wr(a18, 1100, 112), 1101, 101), 1102, 10) in
  wr(a19, 2055, 79);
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
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(a0, 1028, 10) in
  wr(a1, 2055, 5);
fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 70), 1026, 111), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 93), 1029, 10), 1030, 90), 1031, 111) in
  let a2 = wr(wr(wr(wr(a1, 1032, 110), 1033, 101), 1034, 61), 1035, 49) in
  let a3 = wr(a2, 1036, 10) in
  wr(a3, 2055, 13);
fn load_t30(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 90), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 61), 1034, 49), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 91), 1037, 67), 1038, 84), 1039, 93) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 67), 1042, 111), 1043, 109) in
  let a5 = wr(wr(wr(wr(a4, 1044, 109), 1045, 105), 1046, 116), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 121), 1049, 101), 1050, 115), 1051, 10) in
  wr(a6, 2055, 28);
fn load_t31(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 10) in
  let a1 = wr(wr(wr(wr(a0, 1028, 90), 1029, 111), 1030, 110), 1031, 101) in
  let a2 = wr(wr(wr(a1, 1032, 61), 1033, 49), 1034, 10) in
  wr(a2, 2055, 11);
fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 32), 1029, 101), 1030, 120), 1031, 116) in
  let a2 = wr(wr(wr(wr(a1, 1032, 114), 1033, 97), 1034, 10), 1035, 90) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 110), 1038, 101), 1039, 61) in
  let a4 = wr(wr(a3, 1040, 49), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 90), 1025, 111), 1026, 110), 1027, 101) in
  let a1 = wr(wr(wr(a0, 1028, 61), 1029, 49), 1030, 10) in
  wr(a1, 2055, 7);
fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 85), 1030, 110), 1031, 107) in
  let a2 = wr(wr(wr(wr(a1, 1032, 110), 1033, 111), 1034, 119), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 75), 1037, 101), 1038, 121), 1039, 61) in
  let a4 = wr(wr(a3, 1040, 49), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t35(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 90), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 61), 1034, 49), 1035, 48) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 90), 1038, 111), 1039, 110) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 61), 1042, 50), 1043, 48) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t36(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 67), 1030, 111), 1031, 109) in
  let a2 = wr(wr(wr(wr(a1, 1032, 109), 1033, 105), 1034, 116), 1035, 61) in
  let a3 = wr(wr(wr(wr(a2, 1036, 121), 1037, 101), 1038, 115), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 67), 1041, 111), 1042, 109), 1043, 109) in
  let a5 = wr(wr(wr(wr(a4, 1044, 105), 1045, 116), 1046, 61), 1047, 110) in
  let a6 = wr(wr(a5, 1048, 111), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 83), 1030, 107), 1031, 105) in
  let a2 = wr(wr(wr(wr(a1, 1032, 112), 1033, 72), 1034, 87), 1035, 61) in
  let a3 = wr(wr(wr(wr(a2, 1036, 121), 1037, 101), 1038, 115), 1039, 10) in
  let a4 = wr(wr(wr(wr(a3, 1040, 83), 1041, 107), 1042, 105), 1043, 112) in
  let a5 = wr(wr(wr(wr(a4, 1044, 72), 1045, 87), 1046, 61), 1047, 110) in
  let a6 = wr(wr(a5, 1048, 111), 1049, 10) in
  wr(a6, 2055, 26);
fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 90), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(a1, 1032, 101), 1033, 61), 1034, 10) in
  wr(a2, 2055, 11);
fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 90), 1030, 111), 1031, 110) in
  let a2 = wr(wr(a1, 1032, 101), 1033, 10) in
  wr(a2, 2055, 10);
fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 75), 1030, 105), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 100), 1033, 61), 1034, 118), 1035, 108) in
  let a3 = wr(wr(wr(a2, 1036, 97), 1037, 110), 1038, 10) in
  wr(a3, 2055, 15);
fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 90), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 61), 1034, 97), 1035, 98) in
  let a3 = wr(wr(a2, 1036, 99), 1037, 10) in
  wr(a3, 2055, 14);
fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 73), 1030, 110), 1031, 100) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 120), 1034, 61), 1035, 120) in
  let a3 = wr(wr(wr(a2, 1036, 121), 1037, 122), 1038, 10) in
  wr(a3, 2055, 15);
fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 67), 1030, 111), 1031, 109) in
  let a2 = wr(wr(wr(wr(a1, 1032, 109), 1033, 105), 1034, 116), 1035, 61) in
  let a3 = wr(wr(wr(wr(a2, 1036, 109), 1037, 97), 1038, 121), 1039, 98) in
  let a4 = wr(wr(a3, 1040, 101), 1041, 10) in
  wr(a4, 2055, 18);
fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 70), 1030, 111), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 99), 1033, 101), 1034, 61), 1035, 50) in
  let a3 = wr(a2, 1036, 10) in
  wr(a3, 2055, 13);
fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 67), 1030, 108), 1031, 101) in
  let a2 = wr(wr(wr(wr(a1, 1032, 97), 1033, 114), 1034, 61), 1035, 110) in
  let a3 = wr(wr(wr(wr(a2, 1036, 111), 1037, 112), 1038, 101), 1039, 10) in
  wr(a3, 2055, 16);
fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 78), 1030, 65), 1031, 84) in
  let a2 = wr(wr(wr(wr(a1, 1032, 61), 1033, 97), 1034, 108), 1035, 119) in
  let a3 = wr(wr(wr(wr(a2, 1036, 97), 1037, 121), 1038, 115), 1039, 10) in
  wr(a3, 2055, 16);
fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 78), 1030, 65), 1031, 84) in
  let a2 = wr(wr(wr(wr(a1, 1032, 83), 1033, 114), 1034, 99), 1035, 61) in
  let a3 = wr(wr(wr(wr(a2, 1036, 105), 1037, 110), 1038, 118), 1039, 97) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 105), 1042, 100), 1043, 10) in
  wr(a4, 2055, 20);
fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 67), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 114), 1034, 111), 1035, 108) in
  let a3 = wr(wr(wr(wr(a2, 1036, 61), 1037, 101), 1038, 120), 1039, 112) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 111), 1042, 100), 1043, 101) in
  let a5 = wr(a4, 1044, 10) in
  wr(a5, 2055, 21);
fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 90), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 61), 1034, 49), 1035, 32) in
  let a3 = wr(wr(a2, 1036, 50), 1037, 10) in
  wr(a3, 2055, 14);
fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 90), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 61), 1034, 49), 1035, 13) in
  let a3 = wr(wr(wr(wr(a2, 1036, 90), 1037, 111), 1038, 110), 1039, 101) in
  let a4 = wr(wr(wr(a3, 1040, 61), 1041, 50), 1042, 10) in
  wr(a4, 2055, 19);
fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 67), 1026, 84), 1027, 93) in
  let a1 = wr(wr(wr(wr(a0, 1028, 10), 1029, 90), 1030, 111), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 61), 1034, 49), 1035, 1) in
  let a3 = wr(a2, 1036, 10) in
  wr(a3, 2055, 13);

fn load_test(s:ints, t:int) -> ints =
  ((t <= 25) ? ((t <= 12) ? ((t <= 5) ? ((t <= 2) ? ((t <= 0) ? load_t0(s) : ((t <= 1) ? load_t1(s) : load_t2(s))) : ((t <= 3) ? load_t3(s) : ((t <= 4) ? load_t4(s) : load_t5(s)))) : ((t <= 8) ? ((t <= 6) ? load_t6(s) : ((t <= 7) ? load_t7(s) : load_t8(s))) : ((t <= 10) ? ((t <= 9) ? load_t9(s) : load_t10(s)) : ((t <= 11) ? load_t11(s) : load_t12(s))))) : ((t <= 18) ? ((t <= 15) ? ((t <= 13) ? load_t13(s) : ((t <= 14) ? load_t14(s) : load_t15(s))) : ((t <= 16) ? load_t16(s) : ((t <= 17) ? load_t17(s) : load_t18(s)))) : ((t <= 21) ? ((t <= 19) ? load_t19(s) : ((t <= 20) ? load_t20(s) : load_t21(s))) : ((t <= 23) ? ((t <= 22) ? load_t22(s) : load_t23(s)) : ((t <= 24) ? load_t24(s) : load_t25(s)))))) : ((t <= 38) ? ((t <= 31) ? ((t <= 28) ? ((t <= 26) ? load_t26(s) : ((t <= 27) ? load_t27(s) : load_t28(s))) : ((t <= 29) ? load_t29(s) : ((t <= 30) ? load_t30(s) : load_t31(s)))) : ((t <= 34) ? ((t <= 32) ? load_t32(s) : ((t <= 33) ? load_t33(s) : load_t34(s))) : ((t <= 36) ? ((t <= 35) ? load_t35(s) : load_t36(s)) : ((t <= 37) ? load_t37(s) : load_t38(s))))) : ((t <= 44) ? ((t <= 41) ? ((t <= 39) ? load_t39(s) : ((t <= 40) ? load_t40(s) : load_t41(s))) : ((t <= 42) ? load_t42(s) : ((t <= 43) ? load_t43(s) : load_t44(s)))) : ((t <= 47) ? ((t <= 45) ? load_t45(s) : ((t <= 46) ? load_t46(s) : load_t47(s))) : ((t <= 49) ? ((t <= 48) ? load_t48(s) : load_t49(s)) : ((t <= 50) ? load_t50(s) : load_t51(s)))))));

fn exp_code(t:int) -> int =
  ((t <= 25) ? ((t <= 12) ? ((t <= 5) ? ((t <= 2) ? ((t <= 0) ? 0 : ((t <= 1) ? 0 : 0)) : ((t <= 3) ? 0 : ((t <= 4) ? 0 : 0))) : ((t <= 8) ? ((t <= 6) ? 0 : ((t <= 7) ? 0 : 0)) : ((t <= 10) ? ((t <= 9) ? 0 : 0) : ((t <= 11) ? 0 : 0)))) : ((t <= 18) ? ((t <= 15) ? ((t <= 13) ? 0 : ((t <= 14) ? 0 : 0)) : ((t <= 16) ? 0 : ((t <= 17) ? 0 : 0))) : ((t <= 21) ? ((t <= 19) ? 0 : ((t <= 20) ? 0 : 0)) : ((t <= 23) ? ((t <= 22) ? 0 : 0) : ((t <= 24) ? 0 : 0))))) : ((t <= 38) ? ((t <= 31) ? ((t <= 28) ? ((t <= 26) ? 1 : ((t <= 27) ? 11 : 11)) : ((t <= 29) ? 4 : ((t <= 30) ? 5 : 3))) : ((t <= 34) ? ((t <= 32) ? 3 : ((t <= 33) ? 6 : 7)) : ((t <= 36) ? ((t <= 35) ? 8 : 8) : ((t <= 37) ? 8 : 9)))) : ((t <= 44) ? ((t <= 41) ? ((t <= 39) ? 6 : ((t <= 40) ? 10 : 10)) : ((t <= 42) ? 10 : ((t <= 43) ? 10 : 10))) : ((t <= 47) ? ((t <= 45) ? 10 : ((t <= 46) ? 10 : 10)) : ((t <= 49) ? ((t <= 48) ? 10 : 10) : ((t <= 50) ? 2 : 2))))));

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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1129595203), 1, 0), 2, 52), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 52, s0, 52) in
  let passed = rd(s1, 1) in
  let ok = (passed == 52) ? 1 : 0 in
  let err = (passed == 52) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
