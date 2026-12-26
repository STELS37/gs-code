// Pure-GS zero-libc systemd.network(5) [DHCPServer] INI validator gate.
// Flat iterate (cap=128); packed 6-slot state; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x44535256 ("DSRV"), pass_count, total_tests=56, ok_flag, err_flag]
//   16..71     : per-test actual error code (0=valid, 1..11=error)
//   1024..1279 : scratch config input buffer (max 256 bytes)
//   2048..2055 : packed FSM state slots (6 updated per byte)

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

fn lookup_sec(h:int, l:int) -> int = (l == 10 && h == 16427915) ? 1 : 0;
fn lookup_key_bit(h:int, l:int) -> int = ((l == 10 && h == 5180422) ? 1 : ((l == 8 && h == 31308137) ? 2 : ((l == 19 && h == 30169057) ? 4 : ((l == 15 && h == 10082913) ? 8 : ((l == 15 && h == 8208622) ? 16 : ((l == 7 && h == 835805) ? 32 : ((l == 3 && h == 67849) ? 64 : ((l == 7 && h == 845598) ? 128 : ((l == 3 && h == 77642) ? 256 : ((l == 7 && h == 850062) ? 512 : ((l == 10 && h == 31866355) ? 1024 : ((l == 12 && h == 20731809) ? 2048 : ((l == 8 && h == 4480629) ? 4096 : ((l == 6 && h == 4230792) ? 8192 : ((l == 13 && h == 3118696) ? 16384 : 0)))))))))))))));
fn lookup_key_typ(h:int, l:int) -> int = ((l == 10 && h == 5180422) ? 10 : ((l == 8 && h == 31308137) ? 11 : ((l == 19 && h == 30169057) ? 12 : ((l == 15 && h == 10082913) ? 12 : ((l == 15 && h == 8208622) ? 13 : ((l == 7 && h == 835805) ? 14 : ((l == 3 && h == 67849) ? 15 : ((l == 7 && h == 845598) ? 14 : ((l == 3 && h == 77642) ? 15 : ((l == 7 && h == 850062) ? 14 : ((l == 10 && h == 31866355) ? 14 : ((l == 12 && h == 20731809) ? 14 : ((l == 8 && h == 4480629) ? 16 : ((l == 6 && h == 4230792) ? 15 : ((l == 13 && h == 3118696) ? 17 : 0)))))))))))))));
fn is_bool_val(h:int, l:int) -> int = ((l == 3 && h == 119527) ? 1 : ((l == 2 && h == 3521) ? 1 : ((l == 4 && h == 3569038) ? 1 : ((l == 5 && h == 30087537) ? 1 : ((l == 1 && h == 49) ? 1 : ((l == 1 && h == 48) ? 1 : 0))))));
fn is_persist_val(h:int, l:int) -> int = (is_bool_val(h, l) == 1 || (l == 7 && h == 7580378)) ? 1 : 0;

fn pack_fsm(err:int, st:int, csec:int, seen:int, cr:int, wsp:int, bw:int, kc:int) -> int =
  err * 65536 + st * 8192 + csec * 4096 + seen * 2048 + cr * 1024 + wsp * 512 + bw * 256 + kc;

fn pack_meta(kl:int, vl:int, fl:int) -> int = kl * 65536 + vl * 256 + fl;

fn check_val(typ:int, vh:int, vl:int, fl:int, vn:int, bw:int) -> int =
  let vp = (fl % 2) in
  let ip_bad = ((fl / 2) % 2) in
  let if_bad = ((fl / 4) % 2) in
  let tz_bad = ((fl / 8) % 2) in
  let dur_bad = ((fl / 16) % 2) in
  let fdig = ((fl / 32) % 2) in
  let hsep = ((fl / 64) % 2) in
  let is_u16 = (vp == 0 && vl >= 1 && vl <= 5 && vn >= 0 && vn <= 65535) ? 1 : 0 in
  (vl <= 0 || bw != 0) ? 0 :
  (typ == 10) ? is_u16 :
  (typ == 11) ? ((is_u16 == 1 && vn >= 1) ? 1 : 0) :
  (typ == 12) ? ((dur_bad == 0 && fdig == 1 && vl >= 1 && vl <= 16) ? 1 : 0) :
  (typ == 13) ? ((if_bad == 0 && vl >= 1 && vl <= 15) ? 1 : 0) :
  (typ == 14) ? is_bool_val(vh, vl) :
  (typ == 15) ? ((ip_bad == 0 && hsep == 1 && vl >= 3 && vl <= 45) ? 1 : 0) :
  (typ == 16) ? ((tz_bad == 0 && vl >= 1 && vl <= 63) ? 1 : 0) :
  (typ == 17) ? is_persist_val(vh, vl) : 0;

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

  let vp = fl % 2 in
  let ip_bad = (fl / 2) % 2 in
  let if_bad = (fl / 4) % 2 in
  let tz_bad = (fl / 8) % 2 in
  let dur_bad = (fl / 16) % 2 in
  let fdig = (fl / 32) % 2 in
  let hsep = (fl / 64) % 2 in

  let d = is_digit(b) in
  let a = is_alnum(b) in
  let hx = is_hex(b) in
  let v_vp = (vp == 0 && d == 1) ? 0 : 1 in
  let v_ip_bad = (ip_bad == 0 && (hx == 1 || b == 46 || b == 58)) ? 0 : 1 in
  let v_if_bad = (if_bad == 0 && (a == 1 || b == 95 || b == 46 || b == 45)) ? 0 : 1 in
  let v_tz_bad = (tz_bad == 0 && (a == 1 || b == 47 || b == 95 || b == 43 || b == 45)) ? 0 : 1 in
  let v_dur_bad = (dur_bad == 0 && a == 1) ? 0 : 1 in
  let v_fdig = (vl == 0) ? d : fdig in
  let v_hsep = (hsep == 1 || b == 46 || b == 58) ? 1 : 0 in
  let v_fl = v_vp + v_ip_bad * 2 + v_if_bad * 4 + v_tz_bad * 8 + v_dur_bad * 16 + v_fdig * 32 + v_hsep * 64 in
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

  let s4_eq = (b == 61) ? 1 : 0 in
  let s4_bit = (s4_eq == 1 || ws == 1) ? lookup_key_bit(kh, kl) : 0 in
  let s4_dup = (s4_bit > 0 && ((mask / s4_bit) % 2) == 1) ? 1 : 0 in
  let s4_err = (s4_eq == 1 || ws == 1) ? ((s4_bit == 0) ? 7 : ((s4_dup == 1) ? 8 : 0)) : ((a == 1) ? 0 : 6) in
  let s4_st = (s4_eq == 1) ? 6 : ((ws == 1) ? 5 : 4) in
  let s4_mask = ((s4_eq == 1 || ws == 1) && s4_err == 0) ? (mask + s4_bit) : mask in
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
    let fv_tz = (a == 1 || b == 47 || b == 95 || b == 43 || b == 45) ? 0 : 1 in
    let fv_dur = (a == 1) ? 0 : 1 in
    let fv_fd = d in
    let fv_hs = (b == 46 || b == 58) ? 1 : 0 in
    fv_vp + fv_ip * 2 + fv_if * 4 + fv_tz * 8 + fv_dur * 16 + fv_fd * 32 + fv_hs * 64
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
  let r_mask = (st == 4) ? s4_mask : mask in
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
  let n_mask = (do_skip == 1 || is_cr == 1 || is_lf == 1) ? mask : r_mask in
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
  wr(w4, 2053, n_vn);

fn validate(s:ints) -> ints =
  let len = rd(s, 2055) in
  let r0 = wr(wr(wr(wr(wr(wr(s, 2048, 0), 2049, 0), 2050, 0), 2051, 0), 2052, 0), 2053, 0) in
  let rlen = (len <= 0 || len > 256) ? 0 : len in
  let r1 = iterate(step_byte, 128, r0, rlen) in
  let p = rd(r1, 2048) in
  let err = p / 65536 in
  let seen = (p / 2048) % 2 in
  let kc = p % 256 in
  let final_err = (len <= 0 || len > 256) ? 1 : ((err != 0) ? err : ((seen == 0 || kc == 0) ? 11 : 0)) in
  wr(r1, 2054, final_err);

fn load_t0(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 79), 1042, 102), 1043, 102) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 116), 1047, 61) in
  let a6 = wr(wr(wr(a5, 1048, 49), 1049, 48), 1050, 10) in
  wr(a6, 2055, 27);

fn load_t1(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 79), 1042, 102), 1043, 102) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 116), 1047, 61) in
  let a6 = wr(wr(a5, 1048, 48), 1049, 10) in
  wr(a6, 2055, 26);

fn load_t2(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 83), 1042, 105), 1043, 122) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 61), 1046, 49), 1047, 48) in
  let a6 = wr(wr(a5, 1048, 48), 1049, 10) in
  wr(a6, 2055, 26);

fn load_t3(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 83), 1042, 105), 1043, 122) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 61), 1046, 49), 1047, 10) in
  wr(a5, 2055, 24);

fn load_t4(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 68), 1038, 101), 1039, 102) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 117), 1042, 108), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 101), 1046, 97), 1047, 115) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 84), 1050, 105), 1051, 109) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 83), 1054, 101), 1055, 99) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 49), 1058, 104), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t5(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 68), 1038, 101), 1039, 102) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 117), 1042, 108), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 101), 1046, 97), 1047, 115) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 84), 1050, 105), 1051, 109) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 83), 1054, 101), 1055, 99) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 51), 1058, 54), 1059, 48) in
  let a9 = wr(wr(a8, 1060, 48), 1061, 10) in
  wr(a9, 2055, 38);

fn load_t6(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 77), 1038, 97), 1039, 120) in
  let a4 = wr(wr(wr(wr(a3, 1040, 76), 1041, 101), 1042, 97), 1043, 115) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 84), 1046, 105), 1047, 109) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 83), 1050, 101), 1051, 99) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 49), 1054, 50), 1055, 104) in
  let a8 = wr(a7, 1056, 10) in
  wr(a8, 2055, 33);

fn load_t7(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 85), 1038, 112), 1039, 108) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 110), 1042, 107), 1043, 73) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 101), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 102), 1049, 97), 1050, 99), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 101), 1054, 116), 1055, 104) in
  let a8 = wr(wr(a7, 1056, 48), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t8(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 85), 1038, 112), 1039, 108) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 110), 1042, 107), 1043, 73) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 101), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 102), 1049, 97), 1050, 99), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 101), 1054, 110), 1055, 112) in
  let a8 = wr(wr(wr(wr(a7, 1056, 48), 1057, 115), 1058, 51), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t9(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 69), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 68), 1042, 78), 1043, 83) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 121), 1046, 101), 1047, 115) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t10(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 68), 1038, 78), 1039, 83) in
  let a4 = wr(wr(wr(wr(a3, 1040, 61), 1041, 49), 1042, 46), 1043, 49) in
  let a5 = wr(wr(wr(wr(a4, 1044, 46), 1045, 49), 1046, 46), 1047, 49) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t11(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 69), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 78), 1042, 84), 1043, 80) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 110), 1046, 111), 1047, 10) in
  wr(a5, 2055, 24);

fn load_t12(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 78), 1038, 84), 1039, 80) in
  let a4 = wr(wr(wr(wr(a3, 1040, 61), 1041, 49), 1042, 57), 1043, 50) in
  let a5 = wr(wr(wr(wr(a4, 1044, 46), 1045, 49), 1046, 54), 1047, 56) in
  let a6 = wr(wr(wr(wr(a5, 1048, 46), 1049, 49), 1050, 46), 1051, 49) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);

fn load_t13(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 69), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 83), 1042, 73), 1043, 80) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 102), 1046, 97), 1047, 108) in
  let a6 = wr(wr(wr(a5, 1048, 115), 1049, 101), 1050, 10) in
  wr(a6, 2055, 27);

fn load_t14(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 69), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 82), 1042, 111), 1043, 117) in
  let a5 = wr(wr(wr(wr(a4, 1044, 116), 1045, 101), 1046, 114), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 116), 1049, 114), 1050, 117), 1051, 101) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);

fn load_t15(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 69), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 84), 1042, 105), 1043, 109) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 122), 1046, 111), 1047, 110) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 61), 1050, 49), 1051, 10) in
  wr(a6, 2055, 28);

fn load_t16(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 84), 1038, 105), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 122), 1042, 111), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 61), 1046, 85), 1047, 84) in
  let a6 = wr(wr(a5, 1048, 67), 1049, 10) in
  wr(a6, 2055, 26);

fn load_t17(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 84), 1038, 105), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 122), 1042, 111), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 61), 1046, 69), 1047, 117) in
  let a6 = wr(wr(wr(wr(a5, 1048, 114), 1049, 111), 1050, 112), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 47), 1053, 77), 1054, 111), 1055, 115) in
  let a8 = wr(wr(wr(wr(a7, 1056, 99), 1057, 111), 1058, 119), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t18(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 82), 1038, 111), 1039, 117) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 101), 1042, 114), 1043, 61) in
  let a5 = wr(wr(wr(wr(a4, 1044, 49), 1045, 57), 1046, 50), 1047, 46) in
  let a6 = wr(wr(wr(wr(a5, 1048, 49), 1049, 54), 1050, 56), 1051, 46) in
  let a7 = wr(wr(wr(wr(a6, 1052, 49), 1053, 46), 1054, 49), 1055, 10) in
  wr(a7, 2055, 32);

fn load_t19(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 105), 1042, 115), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 101), 1046, 97), 1047, 115) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 115), 1050, 61), 1051, 121) in
  let a7 = wr(wr(wr(a6, 1052, 101), 1053, 115), 1054, 10) in
  wr(a7, 2055, 31);

fn load_t20(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 105), 1042, 115), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 101), 1046, 97), 1047, 115) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 115), 1050, 61), 1051, 110) in
  let a7 = wr(wr(a6, 1052, 111), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t21(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 105), 1042, 115), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 101), 1046, 97), 1047, 115) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 115), 1050, 61), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 117), 1053, 110), 1054, 116), 1055, 105) in
  let a8 = wr(wr(wr(a7, 1056, 109), 1057, 101), 1058, 10) in
  wr(a8, 2055, 35);

fn load_t22(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 69), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 68), 1042, 78), 1043, 83) in
  let a5 = wr(wr(wr(a4, 1044, 61), 1045, 48), 1046, 10) in
  wr(a5, 2055, 23);

fn load_t23(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 35), 1025, 32), 1026, 99), 1027, 111) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 109), 1030, 101), 1031, 110) in
  let a2 = wr(wr(wr(wr(a1, 1032, 116), 1033, 32), 1034, 108), 1035, 105) in
  let a3 = wr(wr(wr(wr(a2, 1036, 110), 1037, 101), 1038, 10), 1039, 91) in
  let a4 = wr(wr(wr(wr(a3, 1040, 68), 1041, 72), 1042, 67), 1043, 80) in
  let a5 = wr(wr(wr(wr(a4, 1044, 83), 1045, 101), 1046, 114), 1047, 118) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 114), 1050, 93), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 80), 1053, 111), 1054, 111), 1055, 108) in
  let a8 = wr(wr(wr(wr(a7, 1056, 79), 1057, 102), 1058, 102), 1059, 115) in
  let a9 = wr(wr(wr(wr(a8, 1060, 101), 1061, 116), 1062, 61), 1063, 49) in
  let a10 = wr(wr(wr(wr(a9, 1064, 48), 1065, 10), 1066, 80), 1067, 111) in
  let a11 = wr(wr(wr(wr(a10, 1068, 111), 1069, 108), 1070, 83), 1071, 105) in
  let a12 = wr(wr(wr(wr(a11, 1072, 122), 1073, 101), 1074, 61), 1075, 53) in
  let a13 = wr(wr(a12, 1076, 48), 1077, 10) in
  wr(a13, 2055, 54);

fn load_t24(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 59), 1025, 32), 1026, 115), 1027, 101) in
  let a1 = wr(wr(wr(wr(a0, 1028, 109), 1029, 105), 1030, 99), 1031, 111) in
  let a2 = wr(wr(wr(wr(a1, 1032, 108), 1033, 111), 1034, 110), 1035, 32) in
  let a3 = wr(wr(wr(wr(a2, 1036, 99), 1037, 111), 1038, 109), 1039, 109) in
  let a4 = wr(wr(wr(wr(a3, 1040, 101), 1041, 110), 1042, 116), 1043, 10) in
  let a5 = wr(wr(wr(wr(a4, 1044, 91), 1045, 68), 1046, 72), 1047, 67) in
  let a6 = wr(wr(wr(wr(a5, 1048, 80), 1049, 83), 1050, 101), 1051, 114) in
  let a7 = wr(wr(wr(wr(a6, 1052, 118), 1053, 101), 1054, 114), 1055, 93) in
  let a8 = wr(wr(wr(wr(a7, 1056, 10), 1057, 68), 1058, 78), 1059, 83) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 56), 1062, 46), 1063, 56) in
  let a10 = wr(wr(wr(wr(a9, 1064, 46), 1065, 56), 1066, 46), 1067, 56) in
  let a11 = wr(a10, 1068, 10) in
  wr(a11, 2055, 45);

fn load_t25(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 13), 1037, 10), 1038, 80), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 111), 1041, 108), 1042, 79), 1043, 102) in
  let a5 = wr(wr(wr(wr(a4, 1044, 102), 1045, 115), 1046, 101), 1047, 116) in
  let a6 = wr(wr(wr(wr(a5, 1048, 61), 1049, 53), 1050, 13), 1051, 10) in
  let a7 = wr(wr(wr(wr(a6, 1052, 80), 1053, 111), 1054, 111), 1055, 108) in
  let a8 = wr(wr(wr(wr(a7, 1056, 83), 1057, 105), 1058, 122), 1059, 101) in
  let a9 = wr(wr(wr(wr(a8, 1060, 61), 1061, 50), 1062, 48), 1063, 13) in
  let a10 = wr(a9, 1064, 10) in
  wr(a10, 2055, 41);

fn load_t26(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 32), 1025, 32), 1026, 91), 1027, 68) in
  let a1 = wr(wr(wr(wr(a0, 1028, 72), 1029, 67), 1030, 80), 1031, 83) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 114), 1034, 118), 1035, 101) in
  let a3 = wr(wr(wr(wr(a2, 1036, 114), 1037, 93), 1038, 32), 1039, 32) in
  let a4 = wr(wr(wr(wr(a3, 1040, 10), 1041, 32), 1042, 32), 1043, 80) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 111), 1046, 108), 1047, 79) in
  let a6 = wr(wr(wr(wr(a5, 1048, 102), 1049, 102), 1050, 115), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 116), 1053, 32), 1054, 61), 1055, 32) in
  let a8 = wr(wr(wr(wr(a7, 1056, 53), 1057, 32), 1058, 32), 1059, 10) in
  wr(a8, 2055, 36);

fn load_t27(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 79), 1042, 102), 1043, 102) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 116), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 53), 1049, 10), 1050, 10), 1051, 35) in
  let a7 = wr(wr(wr(wr(a6, 1052, 32), 1053, 116), 1054, 97), 1055, 105) in
  let a8 = wr(wr(a7, 1056, 108), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t28(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 68), 1038, 78), 1039, 83) in
  let a4 = wr(wr(wr(wr(a3, 1040, 61), 1041, 50), 1042, 48), 1043, 48) in
  let a5 = wr(wr(wr(wr(a4, 1044, 49), 1045, 58), 1046, 100), 1047, 98) in
  let a6 = wr(wr(wr(wr(a5, 1048, 56), 1049, 58), 1050, 58), 1051, 49) in
  let a7 = wr(a6, 1052, 10) in
  wr(a7, 2055, 29);

fn load_t29(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 85), 1038, 112), 1039, 108) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 110), 1042, 107), 1043, 73) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 101), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 102), 1049, 97), 1050, 99), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 98), 1054, 114), 1055, 45) in
  let a8 = wr(wr(wr(wr(a7, 1056, 108), 1057, 97), 1058, 110), 1059, 46) in
  let a9 = wr(wr(wr(a8, 1060, 49), 1061, 48), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t30(s:ints) -> ints =
  wr(s, 2055, 0);

fn load_t31(s:ints) -> ints =
  wr(s, 2055, 273);

fn load_t32(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 79), 1042, 102), 1043, 102) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 116), 1047, 61) in
  let a6 = wr(wr(wr(a5, 1048, 49), 1049, 1), 1050, 10) in
  wr(a6, 2055, 27);

fn load_t33(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 79), 1042, 102), 1043, 102) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 116), 1047, 61) in
  let a6 = wr(wr(wr(a5, 1048, 49), 1049, 127), 1050, 10) in
  wr(a6, 2055, 27);

fn load_t34(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 13), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 79), 1042, 102), 1043, 102) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 116), 1047, 61) in
  let a6 = wr(wr(a5, 1048, 49), 1049, 10) in
  wr(a6, 2055, 26);

fn load_t35(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 79), 1042, 102), 1043, 102) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 116), 1047, 61) in
  let a6 = wr(wr(a5, 1048, 49), 1049, 13) in
  wr(a6, 2055, 26);

fn load_t36(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 10) in
  let a3 = wr(wr(wr(wr(a2, 1036, 80), 1037, 111), 1038, 111), 1039, 108) in
  let a4 = wr(wr(wr(wr(a3, 1040, 79), 1041, 102), 1042, 102), 1043, 115) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 116), 1046, 61), 1047, 49) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t37(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 101), 1037, 120), 1038, 116), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 10), 1042, 80), 1043, 111) in
  let a5 = wr(wr(wr(wr(a4, 1044, 111), 1045, 108), 1046, 79), 1047, 102) in
  let a6 = wr(wr(wr(wr(a5, 1048, 102), 1049, 115), 1050, 101), 1051, 116) in
  let a7 = wr(wr(wr(a6, 1052, 61), 1053, 49), 1054, 10) in
  wr(a7, 2055, 31);

fn load_t38(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 93), 1026, 10), 1027, 80) in
  let a1 = wr(wr(wr(wr(a0, 1028, 111), 1029, 111), 1030, 108), 1031, 79) in
  let a2 = wr(wr(wr(wr(a1, 1032, 102), 1033, 102), 1034, 115), 1035, 101) in
  let a3 = wr(wr(wr(wr(a2, 1036, 116), 1037, 61), 1038, 49), 1039, 10) in
  wr(a3, 2055, 16);

fn load_t39(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 118), 1030, 52), 1031, 93) in
  let a2 = wr(wr(wr(wr(a1, 1032, 10), 1033, 80), 1034, 111), 1035, 111) in
  let a3 = wr(wr(wr(wr(a2, 1036, 108), 1037, 79), 1038, 102), 1039, 102) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 101), 1042, 116), 1043, 61) in
  let a5 = wr(wr(a4, 1044, 49), 1045, 10) in
  wr(a5, 2055, 22);

fn load_t40(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 79), 1042, 102), 1043, 102) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 116), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 49), 1049, 10), 1050, 91), 1051, 68) in
  let a7 = wr(wr(wr(wr(a6, 1052, 72), 1053, 67), 1054, 80), 1055, 83) in
  let a8 = wr(wr(wr(wr(a7, 1056, 101), 1057, 114), 1058, 118), 1059, 101) in
  let a9 = wr(wr(wr(a8, 1060, 114), 1061, 93), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t41(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 80), 1025, 111), 1026, 111), 1027, 108) in
  let a1 = wr(wr(wr(wr(a0, 1028, 79), 1029, 102), 1030, 102), 1031, 115) in
  let a2 = wr(wr(wr(wr(a1, 1032, 101), 1033, 116), 1034, 61), 1035, 49) in
  let a3 = wr(a2, 1036, 10) in
  wr(a3, 2055, 13);

fn load_t42(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 79), 1042, 102), 1043, 102) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 116), 1047, 10) in
  wr(a5, 2055, 24);

fn load_t43(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 61), 1038, 49), 1039, 10) in
  wr(a3, 2055, 16);

fn load_t44(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 85), 1038, 110), 1039, 107) in
  let a4 = wr(wr(wr(wr(a3, 1040, 110), 1041, 111), 1042, 119), 1043, 110) in
  let a5 = wr(wr(wr(wr(a4, 1044, 75), 1045, 101), 1046, 121), 1047, 61) in
  let a6 = wr(wr(a5, 1048, 49), 1049, 10) in
  wr(a6, 2055, 26);

fn load_t45(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 79), 1042, 102), 1043, 102) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 116), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 49), 1049, 10), 1050, 80), 1051, 111) in
  let a7 = wr(wr(wr(wr(a6, 1052, 111), 1053, 108), 1054, 79), 1055, 102) in
  let a8 = wr(wr(wr(wr(a7, 1056, 102), 1057, 115), 1058, 101), 1059, 116) in
  let a9 = wr(wr(wr(a8, 1060, 61), 1061, 50), 1062, 10) in
  wr(a9, 2055, 39);

fn load_t46(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 79), 1042, 102), 1043, 102) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 116), 1047, 61) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t47(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 79), 1042, 102), 1043, 102) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 116), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 97), 1049, 98), 1050, 99), 1051, 10) in
  wr(a6, 2055, 28);

fn load_t48(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 79), 1042, 102), 1043, 102) in
  let a5 = wr(wr(wr(wr(a4, 1044, 115), 1045, 101), 1046, 116), 1047, 61) in
  let a6 = wr(wr(wr(wr(a5, 1048, 55), 1049, 48), 1050, 48), 1051, 48) in
  let a7 = wr(wr(a6, 1052, 48), 1053, 10) in
  wr(a7, 2055, 30);

fn load_t49(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 111), 1039, 111) in
  let a4 = wr(wr(wr(wr(a3, 1040, 108), 1041, 83), 1042, 105), 1043, 122) in
  let a5 = wr(wr(wr(wr(a4, 1044, 101), 1045, 61), 1046, 48), 1047, 10) in
  wr(a5, 2055, 24);

fn load_t50(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 68), 1038, 101), 1039, 102) in
  let a4 = wr(wr(wr(wr(a3, 1040, 97), 1041, 117), 1042, 108), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 101), 1046, 97), 1047, 115) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 84), 1050, 105), 1051, 109) in
  let a7 = wr(wr(wr(wr(a6, 1052, 101), 1053, 83), 1054, 101), 1055, 99) in
  let a8 = wr(wr(wr(wr(a7, 1056, 61), 1057, 97), 1058, 98), 1059, 99) in
  let a9 = wr(a8, 1060, 10) in
  wr(a9, 2055, 37);

fn load_t51(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 85), 1038, 112), 1039, 108) in
  let a4 = wr(wr(wr(wr(a3, 1040, 105), 1041, 110), 1042, 107), 1043, 73) in
  let a5 = wr(wr(wr(wr(a4, 1044, 110), 1045, 116), 1046, 101), 1047, 114) in
  let a6 = wr(wr(wr(wr(a5, 1048, 102), 1049, 97), 1050, 99), 1051, 101) in
  let a7 = wr(wr(wr(wr(a6, 1052, 61), 1053, 116), 1054, 104), 1055, 105) in
  let a8 = wr(wr(wr(wr(a7, 1056, 115), 1057, 105), 1058, 102), 1059, 97) in
  let a9 = wr(wr(wr(wr(a8, 1060, 99), 1061, 101), 1062, 110), 1063, 97) in
  let a10 = wr(wr(wr(wr(a9, 1064, 109), 1065, 101), 1066, 105), 1067, 115) in
  let a11 = wr(wr(wr(wr(a10, 1068, 116), 1069, 111), 1070, 111), 1071, 108) in
  let a12 = wr(wr(wr(wr(a11, 1072, 111), 1073, 110), 1074, 103), 1075, 10) in
  wr(a12, 2055, 52);

fn load_t52(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 69), 1038, 109), 1039, 105) in
  let a4 = wr(wr(wr(wr(a3, 1040, 116), 1041, 68), 1042, 78), 1043, 83) in
  let a5 = wr(wr(wr(wr(a4, 1044, 61), 1045, 109), 1046, 97), 1047, 121) in
  let a6 = wr(wr(wr(a5, 1048, 98), 1049, 101), 1050, 10) in
  wr(a6, 2055, 27);

fn load_t53(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 68), 1038, 78), 1039, 83) in
  let a4 = wr(wr(wr(wr(a3, 1040, 61), 1041, 110), 1042, 111), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 97), 1045, 110), 1046, 105), 1047, 112) in
  let a6 = wr(a5, 1048, 10) in
  wr(a6, 2055, 25);

fn load_t54(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
  let a3 = wr(wr(wr(wr(a2, 1036, 10), 1037, 80), 1038, 101), 1039, 114) in
  let a4 = wr(wr(wr(wr(a3, 1040, 115), 1041, 105), 1042, 115), 1043, 116) in
  let a5 = wr(wr(wr(wr(a4, 1044, 76), 1045, 101), 1046, 97), 1047, 115) in
  let a6 = wr(wr(wr(wr(a5, 1048, 101), 1049, 115), 1050, 61), 1051, 97) in
  let a7 = wr(wr(wr(wr(a6, 1052, 108), 1053, 119), 1054, 97), 1055, 121) in
  let a8 = wr(wr(a7, 1056, 115), 1057, 10) in
  wr(a8, 2055, 34);

fn load_t55(s:ints) -> ints =
  let a0 = wr(wr(wr(wr(s, 1024, 91), 1025, 68), 1026, 72), 1027, 67) in
  let a1 = wr(wr(wr(wr(a0, 1028, 80), 1029, 83), 1030, 101), 1031, 114) in
  let a2 = wr(wr(wr(wr(a1, 1032, 118), 1033, 101), 1034, 114), 1035, 93) in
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
  let s0 = wr(wr(wr(wr(wr(s, 0, 1146311254), 1, 0), 2, 56), 3, 0), 4, 0) in
  let s1 = iterate(run_test, 56, s0, 56) in
  let passed = rd(s1, 1) in
  let ok = (passed == 56) ? 1 : 0 in
  let err = (passed == 56) ? 0 : 1 in
  wr(wr(s1, 3, ok), 4, err);
