// Pure-GS zero-libc Linux /etc/locale.conf validator gate.
// Flat iterate; linear s:ints; zero libc.
// Memory map (geo 4096, --region-result):
//   0..4       : [magic=0x4C4F434C ("LOCL"), pass_count, total_tests=46, ok_flag, err_flag]
//   16..61     : per-test actual error code (0=valid, 1..10=error)
//   1024..1279 : scratch /etc/locale.conf input buffer (max 256 bytes)
//   2048..2069 : FSM state slots
//   2100..2113 : seen key flags (14 allowlisted locale keys)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rdi(s:ints, i:int) -> int = ints_get(s, 1024 + i, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_eol(b:int) -> int = (b == 10 || b == 13) ? 1 : 0;
fn is_dig(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_low(b:int) -> int = (b >= 97 && b <= 122) ? 1 : 0;
fn is_upp(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_cset(b:int) -> int =
  let c = is_low(b) + is_upp(b) + is_dig(b) + ((b == 45) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_modc(b:int) -> int =
  let c = is_low(b) + is_upp(b) + is_dig(b) + ((b == 45 || b == 95) ? 1 : 0) in
  (c > 0) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 33554393;

fn lookup_key(len:int, h:int) -> int =
  ((len == 4 && h == 2329070)) ? 0 :
  ((len == 8 && h == 10397961)) ? 1 :
  ((len == 8 && h == 20256027)) ? 2 :
  ((len == 10 && h == 19940156)) ? 3 :
  ((len == 7 && h == 1148911)) ? 4 :
  ((len == 10 && h == 16994109)) ? 5 :
  ((len == 11 && h == 21407518)) ? 6 :
  ((len == 11 && h == 26027265)) ? 7 :
  ((len == 8 && h == 31686794)) ? 8 :
  ((len == 7 && h == 962477)) ? 9 :
  ((len == 10 && h == 232857)) ? 10 :
  ((len == 12 && h == 17092229)) ? 11 :
  ((len == 14 && h == 18051256)) ? 12 :
  ((len == 17 && h == 22195885)) ? 13 :
  -1;

fn vphase_ok(vp:int, seg:int, tl:int, th:int) -> int =
  (vp == 10) ? 1 :
  (vp == 11) ? ((tl == 5 && th == 9208497) ? 1 : 0) :
  (vp == 1) ? ((seg >= 2 && seg <= 3) ? 1 : 0) :
  (vp == 2) ? ((seg == 2) ? 1 : 0) :
  (vp == 3) ? ((seg >= 1) ? 1 : 0) :
  (vp == 4) ? ((seg >= 1) ? 1 : 0) :
  0;

// State slots:
//   2048: len, 2051: err, 2052: entry_cnt, 2053: st
//   2054: th, 2055: tl, 2056: cur_kid, 2057: qch
//   2058: vphase, 2059: pass_count, 2060: total_count
//   2061: seg_len, 2062: vlen
//
// States (st):
//   0=SOL, 1=COMMENT, 2=KEY, 3=WAIT_VAL, 4=VAL, 5=AFTER_VAL
//
// Error codes:
//   0=OK, 1=EMPTY, 2=TOO_LONG, 3=CTRL, 4=NO_ENTRY, 5=MISSING_EQ,
//   6=UNKNOWN_KEY, 7=DUP_KEY, 8=EMPTY_VAL, 9=BAD_QUOTE, 10=BAD_LOCALE

fn val_feed(s:ints, b:int, kid:int, vp:int, seg:int, tl:int, th:int, vlen:int) -> ints =
  (vp == 0) ?
    ((b == 67) ? wr(wr(wr(wr(s, 2058, 10), 2055, 1), 2061, 1), 2062, vlen + 1) :
     (b == 80) ? wr(wr(wr(wr(s, 2058, 11), 2054, hstep(0, b)), 2055, 1), 2062, vlen + 1) :
     (is_low(b) == 1) ? wr(wr(wr(s, 2058, 1), 2061, 1), 2062, vlen + 1) :
     wr(s, 2051, 10)) :
  (vp == 10) ?
    ((b == 46) ? wr(wr(wr(s, 2058, 3), 2061, 0), 2062, vlen + 1) :
     (b == 58 && kid == 1) ? wr(wr(s, 2058, 0), 2062, vlen + 1) :
     wr(s, 2051, 10)) :
  (vp == 11) ?
    ((is_upp(b) == 1 && tl < 5) ? wr(wr(wr(s, 2054, hstep(th, b)), 2055, tl + 1), 2062, vlen + 1) :
     (b == 58 && kid == 1 && tl == 5 && th == 9208497) ? wr(wr(s, 2058, 0), 2062, vlen + 1) :
     wr(s, 2051, 10)) :
  (vp == 1) ?
    ((is_low(b) == 1) ? ((seg >= 3) ? wr(s, 2051, 10) : wr(wr(s, 2061, seg + 1), 2062, vlen + 1)) :
     (b == 95 && seg >= 2) ? wr(wr(wr(s, 2058, 2), 2061, 0), 2062, vlen + 1) :
     (b == 46 && seg >= 2) ? wr(wr(wr(s, 2058, 3), 2061, 0), 2062, vlen + 1) :
     (b == 64 && seg >= 2) ? wr(wr(wr(s, 2058, 4), 2061, 0), 2062, vlen + 1) :
     (b == 58 && kid == 1 && seg >= 2) ? wr(wr(wr(s, 2058, 0), 2061, 0), 2062, vlen + 1) :
     wr(s, 2051, 10)) :
  (vp == 2) ?
    ((is_upp(b) == 1) ? ((seg >= 2) ? wr(s, 2051, 10) : wr(wr(s, 2061, seg + 1), 2062, vlen + 1)) :
     (b == 46 && seg == 2) ? wr(wr(wr(s, 2058, 3), 2061, 0), 2062, vlen + 1) :
     (b == 64 && seg == 2) ? wr(wr(wr(s, 2058, 4), 2061, 0), 2062, vlen + 1) :
     (b == 58 && kid == 1 && seg == 2) ? wr(wr(wr(s, 2058, 0), 2061, 0), 2062, vlen + 1) :
     wr(s, 2051, 10)) :
  (vp == 3) ?
    ((is_cset(b) == 1) ? ((seg >= 24) ? wr(s, 2051, 10) : wr(wr(s, 2061, seg + 1), 2062, vlen + 1)) :
     (b == 64 && seg >= 1) ? wr(wr(wr(s, 2058, 4), 2061, 0), 2062, vlen + 1) :
     (b == 58 && kid == 1 && seg >= 1) ? wr(wr(wr(s, 2058, 0), 2061, 0), 2062, vlen + 1) :
     wr(s, 2051, 10)) :
  // vp == 4
  ((is_modc(b) == 1) ? ((seg >= 24) ? wr(s, 2051, 10) : wr(wr(s, 2061, seg + 1), 2062, vlen + 1)) :
   (b == 58 && kid == 1 && seg >= 1) ? wr(wr(wr(s, 2058, 0), 2061, 0), 2062, vlen + 1) :
   wr(s, 2051, 10));

fn commit_key(s:ints, kid:int, ec:int) -> ints =
  (kid < 0) ? wr(s, 2051, 6) :
  let already = rd(s, 2100 + kid) in
  (already != 0) ? wr(s, 2051, 7) :
  wr(wr(wr(wr(s, 2100 + kid, 1), 2056, kid), 2052, ec + 1), 2053, 3);

fn step_byte(s:ints, i:int, len:int) -> ints =
  let cur_err = rd(s, 2051) in
  (i > len || cur_err != 0) ? s :
  let b = (i == len) ? 10 : rdi(s, i) in
  let bad = (i < len && is_ctrl_bad(b) == 1) ? 1 : 0 in
  (bad == 1) ? wr(s, 2051, 3) :

  let ec = rd(s, 2052) in
  let st = rd(s, 2053) in
  let th = rd(s, 2054) in
  let tl = rd(s, 2055) in
  let kid = rd(s, 2056) in
  let qch = rd(s, 2057) in
  let vp = rd(s, 2058) in
  let seg = rd(s, 2061) in
  let vlen = rd(s, 2062) in

  let ws = is_ws(b) in
  let eol = is_eol(b) in

  (st == 0) ?
    ((ws == 1 || eol == 1) ? s :
     (b == 35) ? wr(s, 2053, 1) :
     (b == 61) ? wr(s, 2051, 6) :
     wr(wr(wr(s, 2053, 2), 2054, hstep(0, b)), 2055, 1)) :

  (st == 1) ?
    ((eol == 1) ? wr(s, 2053, 0) : s) :

  (st == 2) ?
    ((eol == 1) ? wr(s, 2051, 5) :
     (ws == 1) ? wr(s, 2051, 5) :
     (b == 61) ? commit_key(s, lookup_key(tl, th), ec) :
     (tl >= 32) ? wr(s, 2051, 6) :
     wr(wr(s, 2054, hstep(th, b)), 2055, tl + 1)) :

  (st == 3) ?
    ((eol == 1) ? wr(s, 2051, 8) :
     (b == 34 || b == 39) ? wr(wr(wr(wr(wr(s, 2053, 4), 2057, b), 2058, 0), 2061, 0), 2062, 0) :
     let s0 = wr(wr(wr(wr(s, 2053, 4), 2057, 0), 2058, 0), 2061, 0) in
     val_feed(s0, b, kid, 0, 0, 0, 0, 0)) :

  (st == 4) ?
    ((qch != 0) ?
       ((eol == 1) ? wr(s, 2051, 9) :
        (b == qch) ?
          ((vlen == 0) ? wr(s, 2051, 8) :
           (vphase_ok(vp, seg, tl, th) == 1) ? wr(s, 2053, 5) :
           wr(s, 2051, 10)) :
        val_feed(s, b, kid, vp, seg, tl, th, vlen)) :
     ((ws == 1 || eol == 1) ?
        ((vlen == 0) ? wr(s, 2051, 8) :
         (vphase_ok(vp, seg, tl, th) == 1) ?
           ((eol == 1) ? wr(s, 2053, 0) : wr(s, 2053, 5)) :
         wr(s, 2051, 10)) :
      val_feed(s, b, kid, vp, seg, tl, th, vlen))) :

  // st == 5 (AFTER_VAL)
  ((ws == 1) ? s :
   (eol == 1) ? wr(s, 2053, 0) :
   (qch != 0) ? wr(s, 2051, 9) :
   wr(s, 2051, 10));

fn clear_seen(s:ints, i:int, _u:int) -> ints = wr(s, 2100 + i, 0);

fn reset_state(s:ints) -> ints =
  let c = iterate(clear_seen, 14, s, 0) in
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(c, 2051, 0), 2052, 0), 2053, 0), 2054, 0), 2055, 0), 2056, 0), 2057, 0), 2058, 0), 2061, 0), 2062, 0);

fn validate(s:ints) -> ints =
  let len = rd(s, 2048) in
  (len <= 0) ? wr(s, 2051, 1) :
  (len > 256) ? wr(s, 2051, 2) :
  let r0 = reset_state(s) in
  let r1 = iterate(step_byte, 257, r0, len) in
  let e = rd(r1, 2051) in
  (e != 0) ? r1 :
  let ec = rd(r1, 2052) in
  (ec == 0) ? wr(r1, 2051, 4) : r1;

fn run_case(s:ints, idx:int, exp:int) -> ints =
  let v = validate(s) in
  let got = rd(v, 2051) in
  let p = rd(v, 2059) in
  let t = rd(v, 2060) in
  let np = (got == exp) ? (p + 1) : p in
  wr(wr(wr(v, 16 + idx, got), 2059, np), 2060, t + 1);

fn load_c0(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 110) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 85) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 84) in
  let s13 = wr(s12, 1037, 70) in
  let s14 = wr(s13, 1038, 45) in
  let s15 = wr(s14, 1039, 56) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);
fn load_c1(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 67) in
  let s6 = wr(s5, 1030, 10) in
  wr(s6, 2048, 7);
fn load_c2(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 80) in
  let s6 = wr(s5, 1030, 79) in
  let s7 = wr(s6, 1031, 83) in
  let s8 = wr(s7, 1032, 73) in
  let s9 = wr(s8, 1033, 88) in
  let s10 = wr(s9, 1034, 10) in
  wr(s10, 2048, 11);
fn load_c3(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 67) in
  let s6 = wr(s5, 1030, 46) in
  let s7 = wr(s6, 1031, 85) in
  let s8 = wr(s7, 1032, 84) in
  let s9 = wr(s8, 1033, 70) in
  let s10 = wr(s9, 1034, 45) in
  let s11 = wr(s10, 1035, 56) in
  let s12 = wr(s11, 1036, 10) in
  wr(s12, 2048, 13);
fn load_c4(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 67) in
  let s6 = wr(s5, 1030, 46) in
  let s7 = wr(s6, 1031, 117) in
  let s8 = wr(s7, 1032, 116) in
  let s9 = wr(s8, 1033, 102) in
  let s10 = wr(s9, 1034, 56) in
  let s11 = wr(s10, 1035, 10) in
  wr(s11, 2048, 12);
fn load_c5(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 110) in
  let s7 = wr(s6, 1031, 10) in
  wr(s7, 2048, 8);
fn load_c6(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 102) in
  let s6 = wr(s5, 1030, 105) in
  let s7 = wr(s6, 1031, 108) in
  let s8 = wr(s7, 1032, 95) in
  let s9 = wr(s8, 1033, 80) in
  let s10 = wr(s9, 1034, 72) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 85) in
  let s13 = wr(s12, 1037, 84) in
  let s14 = wr(s13, 1038, 70) in
  let s15 = wr(s14, 1039, 45) in
  let s16 = wr(s15, 1040, 56) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);
fn load_c7(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 100) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 68) in
  let s9 = wr(s8, 1033, 69) in
  let s10 = wr(s9, 1034, 10) in
  wr(s10, 2048, 11);
fn load_c8(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 115) in
  let s6 = wr(s5, 1030, 114) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 82) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 64) in
  let s11 = wr(s10, 1035, 108) in
  let s12 = wr(s11, 1036, 97) in
  let s13 = wr(s12, 1037, 116) in
  let s14 = wr(s13, 1038, 105) in
  let s15 = wr(s14, 1039, 110) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);
fn load_c9(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 99) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 69) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 84) in
  let s13 = wr(s12, 1037, 70) in
  let s14 = wr(s13, 1038, 45) in
  let s15 = wr(s14, 1039, 56) in
  let s16 = wr(s15, 1040, 64) in
  let s17 = wr(s16, 1041, 118) in
  let s18 = wr(s17, 1042, 97) in
  let s19 = wr(s18, 1043, 108) in
  let s20 = wr(s19, 1044, 101) in
  let s21 = wr(s20, 1045, 110) in
  let s22 = wr(s21, 1046, 99) in
  let s23 = wr(s22, 1047, 105) in
  let s24 = wr(s23, 1048, 97) in
  let s25 = wr(s24, 1049, 10) in
  wr(s25, 2048, 26);
fn load_c10(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 85) in
  let s5 = wr(s4, 1029, 65) in
  let s6 = wr(s5, 1030, 71) in
  let s7 = wr(s6, 1031, 69) in
  let s8 = wr(s7, 1032, 61) in
  let s9 = wr(s8, 1033, 101) in
  let s10 = wr(s9, 1034, 110) in
  let s11 = wr(s10, 1035, 95) in
  let s12 = wr(s11, 1036, 85) in
  let s13 = wr(s12, 1037, 83) in
  let s14 = wr(s13, 1038, 58) in
  let s15 = wr(s14, 1039, 101) in
  let s16 = wr(s15, 1040, 110) in
  let s17 = wr(s16, 1041, 58) in
  let s18 = wr(s17, 1042, 100) in
  let s19 = wr(s18, 1043, 101) in
  let s20 = wr(s19, 1044, 95) in
  let s21 = wr(s20, 1045, 68) in
  let s22 = wr(s21, 1046, 69) in
  let s23 = wr(s22, 1047, 10) in
  wr(s23, 2048, 24);
fn load_c11(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 85) in
  let s5 = wr(s4, 1029, 65) in
  let s6 = wr(s5, 1030, 71) in
  let s7 = wr(s6, 1031, 69) in
  let s8 = wr(s7, 1032, 61) in
  let s9 = wr(s8, 1033, 114) in
  let s10 = wr(s9, 1034, 117) in
  let s11 = wr(s10, 1035, 95) in
  let s12 = wr(s11, 1036, 82) in
  let s13 = wr(s12, 1037, 85) in
  let s14 = wr(s13, 1038, 58) in
  let s15 = wr(s14, 1039, 67) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);
fn load_c12(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 34) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 110) in
  let s8 = wr(s7, 1032, 95) in
  let s9 = wr(s8, 1033, 71) in
  let s10 = wr(s9, 1034, 66) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 85) in
  let s13 = wr(s12, 1037, 84) in
  let s14 = wr(s13, 1038, 70) in
  let s15 = wr(s14, 1039, 45) in
  let s16 = wr(s15, 1040, 56) in
  let s17 = wr(s16, 1041, 34) in
  let s18 = wr(s17, 1042, 10) in
  wr(s18, 2048, 19);
fn load_c13(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 67) in
  let s2 = wr(s1, 1026, 95) in
  let s3 = wr(s2, 1027, 84) in
  let s4 = wr(s3, 1028, 73) in
  let s5 = wr(s4, 1029, 77) in
  let s6 = wr(s5, 1030, 69) in
  let s7 = wr(s6, 1031, 61) in
  let s8 = wr(s7, 1032, 39) in
  let s9 = wr(s8, 1033, 100) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 95) in
  let s12 = wr(s11, 1036, 68) in
  let s13 = wr(s12, 1037, 69) in
  let s14 = wr(s13, 1038, 46) in
  let s15 = wr(s14, 1039, 85) in
  let s16 = wr(s15, 1040, 84) in
  let s17 = wr(s16, 1041, 70) in
  let s18 = wr(s17, 1042, 45) in
  let s19 = wr(s18, 1043, 56) in
  let s20 = wr(s19, 1044, 39) in
  let s21 = wr(s20, 1045, 10) in
  wr(s21, 2048, 22);
fn load_c14(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 110) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 85) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 84) in
  let s13 = wr(s12, 1037, 70) in
  let s14 = wr(s13, 1038, 45) in
  let s15 = wr(s14, 1039, 56) in
  let s16 = wr(s15, 1040, 13) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 76) in
  let s19 = wr(s18, 1043, 67) in
  let s20 = wr(s19, 1044, 95) in
  let s21 = wr(s20, 1045, 78) in
  let s22 = wr(s21, 1046, 85) in
  let s23 = wr(s22, 1047, 77) in
  let s24 = wr(s23, 1048, 69) in
  let s25 = wr(s24, 1049, 82) in
  let s26 = wr(s25, 1050, 73) in
  let s27 = wr(s26, 1051, 67) in
  let s28 = wr(s27, 1052, 61) in
  let s29 = wr(s28, 1053, 67) in
  let s30 = wr(s29, 1054, 13) in
  let s31 = wr(s30, 1055, 10) in
  wr(s31, 2048, 32);
fn load_c15(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 108) in
  let s3 = wr(s2, 1027, 111) in
  let s4 = wr(s3, 1028, 99) in
  let s5 = wr(s4, 1029, 97) in
  let s6 = wr(s5, 1030, 108) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 101) in
  let s11 = wr(s10, 1035, 116) in
  let s12 = wr(s11, 1036, 116) in
  let s13 = wr(s12, 1037, 105) in
  let s14 = wr(s13, 1038, 110) in
  let s15 = wr(s14, 1039, 103) in
  let s16 = wr(s15, 1040, 115) in
  let s17 = wr(s16, 1041, 10) in
  let s18 = wr(s17, 1042, 10) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 32) in
  let s21 = wr(s20, 1045, 9) in
  let s22 = wr(s21, 1046, 32) in
  let s23 = wr(s22, 1047, 10) in
  let s24 = wr(s23, 1048, 76) in
  let s25 = wr(s24, 1049, 65) in
  let s26 = wr(s25, 1050, 78) in
  let s27 = wr(s26, 1051, 71) in
  let s28 = wr(s27, 1052, 61) in
  let s29 = wr(s28, 1053, 102) in
  let s30 = wr(s29, 1054, 114) in
  let s31 = wr(s30, 1055, 95) in
  let s32 = wr(s31, 1056, 70) in
  let s33 = wr(s32, 1057, 82) in
  let s34 = wr(s33, 1058, 46) in
  let s35 = wr(s34, 1059, 85) in
  let s36 = wr(s35, 1060, 84) in
  let s37 = wr(s36, 1061, 70) in
  let s38 = wr(s37, 1062, 45) in
  let s39 = wr(s38, 1063, 56) in
  let s40 = wr(s39, 1064, 10) in
  let s41 = wr(s40, 1065, 35) in
  let s42 = wr(s41, 1066, 32) in
  let s43 = wr(s42, 1067, 101) in
  let s44 = wr(s43, 1068, 110) in
  let s45 = wr(s44, 1069, 100) in
  let s46 = wr(s45, 1070, 10) in
  wr(s46, 2048, 47);
fn load_c16(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 106) in
  let s6 = wr(s5, 1030, 97) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 74) in
  let s9 = wr(s8, 1033, 80) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 84) in
  let s13 = wr(s12, 1037, 70) in
  let s14 = wr(s13, 1038, 45) in
  let s15 = wr(s14, 1039, 56) in
  wr(s15, 2048, 16);
fn load_c17(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 32) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 76) in
  let s3 = wr(s2, 1027, 65) in
  let s4 = wr(s3, 1028, 78) in
  let s5 = wr(s4, 1029, 71) in
  let s6 = wr(s5, 1030, 61) in
  let s7 = wr(s6, 1031, 101) in
  let s8 = wr(s7, 1032, 110) in
  let s9 = wr(s8, 1033, 95) in
  let s10 = wr(s9, 1034, 85) in
  let s11 = wr(s10, 1035, 83) in
  let s12 = wr(s11, 1036, 46) in
  let s13 = wr(s12, 1037, 85) in
  let s14 = wr(s13, 1038, 84) in
  let s15 = wr(s14, 1039, 70) in
  let s16 = wr(s15, 1040, 45) in
  let s17 = wr(s16, 1041, 56) in
  let s18 = wr(s17, 1042, 32) in
  let s19 = wr(s18, 1043, 32) in
  let s20 = wr(s19, 1044, 10) in
  wr(s20, 2048, 21);
fn load_c18(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 67) in
  let s2 = wr(s1, 1026, 95) in
  let s3 = wr(s2, 1027, 67) in
  let s4 = wr(s3, 1028, 84) in
  let s5 = wr(s4, 1029, 89) in
  let s6 = wr(s5, 1030, 80) in
  let s7 = wr(s6, 1031, 69) in
  let s8 = wr(s7, 1032, 61) in
  let s9 = wr(s8, 1033, 67) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 84) in
  let s13 = wr(s12, 1037, 70) in
  let s14 = wr(s13, 1038, 45) in
  let s15 = wr(s14, 1039, 56) in
  let s16 = wr(s15, 1040, 10) in
  let s17 = wr(s16, 1041, 76) in
  let s18 = wr(s17, 1042, 67) in
  let s19 = wr(s18, 1043, 95) in
  let s20 = wr(s19, 1044, 67) in
  let s21 = wr(s20, 1045, 79) in
  let s22 = wr(s21, 1046, 76) in
  let s23 = wr(s22, 1047, 76) in
  let s24 = wr(s23, 1048, 65) in
  let s25 = wr(s24, 1049, 84) in
  let s26 = wr(s25, 1050, 69) in
  let s27 = wr(s26, 1051, 61) in
  let s28 = wr(s27, 1052, 67) in
  let s29 = wr(s28, 1053, 10) in
  let s30 = wr(s29, 1054, 76) in
  let s31 = wr(s30, 1055, 67) in
  let s32 = wr(s31, 1056, 95) in
  let s33 = wr(s32, 1057, 77) in
  let s34 = wr(s33, 1058, 79) in
  let s35 = wr(s34, 1059, 78) in
  let s36 = wr(s35, 1060, 69) in
  let s37 = wr(s36, 1061, 84) in
  let s38 = wr(s37, 1062, 65) in
  let s39 = wr(s38, 1063, 82) in
  let s40 = wr(s39, 1064, 89) in
  let s41 = wr(s40, 1065, 61) in
  let s42 = wr(s41, 1066, 101) in
  let s43 = wr(s42, 1067, 110) in
  let s44 = wr(s43, 1068, 95) in
  let s45 = wr(s44, 1069, 85) in
  let s46 = wr(s45, 1070, 83) in
  let s47 = wr(s46, 1071, 46) in
  let s48 = wr(s47, 1072, 85) in
  let s49 = wr(s48, 1073, 84) in
  let s50 = wr(s49, 1074, 70) in
  let s51 = wr(s50, 1075, 45) in
  let s52 = wr(s51, 1076, 56) in
  let s53 = wr(s52, 1077, 10) in
  let s54 = wr(s53, 1078, 76) in
  let s55 = wr(s54, 1079, 67) in
  let s56 = wr(s55, 1080, 95) in
  let s57 = wr(s56, 1081, 77) in
  let s58 = wr(s57, 1082, 69) in
  let s59 = wr(s58, 1083, 83) in
  let s60 = wr(s59, 1084, 83) in
  let s61 = wr(s60, 1085, 65) in
  let s62 = wr(s61, 1086, 71) in
  let s63 = wr(s62, 1087, 69) in
  let s64 = wr(s63, 1088, 83) in
  let s65 = wr(s64, 1089, 61) in
  let s66 = wr(s65, 1090, 101) in
  let s67 = wr(s66, 1091, 110) in
  let s68 = wr(s67, 1092, 95) in
  let s69 = wr(s68, 1093, 85) in
  let s70 = wr(s69, 1094, 83) in
  let s71 = wr(s70, 1095, 46) in
  let s72 = wr(s71, 1096, 85) in
  let s73 = wr(s72, 1097, 84) in
  let s74 = wr(s73, 1098, 70) in
  let s75 = wr(s74, 1099, 45) in
  let s76 = wr(s75, 1100, 56) in
  let s77 = wr(s76, 1101, 10) in
  let s78 = wr(s77, 1102, 76) in
  let s79 = wr(s78, 1103, 67) in
  let s80 = wr(s79, 1104, 95) in
  let s81 = wr(s80, 1105, 80) in
  let s82 = wr(s81, 1106, 65) in
  let s83 = wr(s82, 1107, 80) in
  let s84 = wr(s83, 1108, 69) in
  let s85 = wr(s84, 1109, 82) in
  let s86 = wr(s85, 1110, 61) in
  let s87 = wr(s86, 1111, 101) in
  let s88 = wr(s87, 1112, 110) in
  let s89 = wr(s88, 1113, 95) in
  let s90 = wr(s89, 1114, 85) in
  let s91 = wr(s90, 1115, 83) in
  let s92 = wr(s91, 1116, 46) in
  let s93 = wr(s92, 1117, 85) in
  let s94 = wr(s93, 1118, 84) in
  let s95 = wr(s94, 1119, 70) in
  let s96 = wr(s95, 1120, 45) in
  let s97 = wr(s96, 1121, 56) in
  let s98 = wr(s97, 1122, 10) in
  wr(s98, 2048, 99);
fn load_c19(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 67) in
  let s2 = wr(s1, 1026, 95) in
  let s3 = wr(s2, 1027, 78) in
  let s4 = wr(s3, 1028, 65) in
  let s5 = wr(s4, 1029, 77) in
  let s6 = wr(s5, 1030, 69) in
  let s7 = wr(s6, 1031, 61) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 110) in
  let s10 = wr(s9, 1034, 95) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 83) in
  let s13 = wr(s12, 1037, 46) in
  let s14 = wr(s13, 1038, 85) in
  let s15 = wr(s14, 1039, 84) in
  let s16 = wr(s15, 1040, 70) in
  let s17 = wr(s16, 1041, 45) in
  let s18 = wr(s17, 1042, 56) in
  let s19 = wr(s18, 1043, 10) in
  let s20 = wr(s19, 1044, 76) in
  let s21 = wr(s20, 1045, 67) in
  let s22 = wr(s21, 1046, 95) in
  let s23 = wr(s22, 1047, 65) in
  let s24 = wr(s23, 1048, 68) in
  let s25 = wr(s24, 1049, 68) in
  let s26 = wr(s25, 1050, 82) in
  let s27 = wr(s26, 1051, 69) in
  let s28 = wr(s27, 1052, 83) in
  let s29 = wr(s28, 1053, 83) in
  let s30 = wr(s29, 1054, 61) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 110) in
  let s33 = wr(s32, 1057, 95) in
  let s34 = wr(s33, 1058, 85) in
  let s35 = wr(s34, 1059, 83) in
  let s36 = wr(s35, 1060, 46) in
  let s37 = wr(s36, 1061, 85) in
  let s38 = wr(s37, 1062, 84) in
  let s39 = wr(s38, 1063, 70) in
  let s40 = wr(s39, 1064, 45) in
  let s41 = wr(s40, 1065, 56) in
  let s42 = wr(s41, 1066, 10) in
  let s43 = wr(s42, 1067, 76) in
  let s44 = wr(s43, 1068, 67) in
  let s45 = wr(s44, 1069, 95) in
  let s46 = wr(s45, 1070, 84) in
  let s47 = wr(s46, 1071, 69) in
  let s48 = wr(s47, 1072, 76) in
  let s49 = wr(s48, 1073, 69) in
  let s50 = wr(s49, 1074, 80) in
  let s51 = wr(s50, 1075, 72) in
  let s52 = wr(s51, 1076, 79) in
  let s53 = wr(s52, 1077, 78) in
  let s54 = wr(s53, 1078, 69) in
  let s55 = wr(s54, 1079, 61) in
  let s56 = wr(s55, 1080, 101) in
  let s57 = wr(s56, 1081, 110) in
  let s58 = wr(s57, 1082, 95) in
  let s59 = wr(s58, 1083, 85) in
  let s60 = wr(s59, 1084, 83) in
  let s61 = wr(s60, 1085, 46) in
  let s62 = wr(s61, 1086, 85) in
  let s63 = wr(s62, 1087, 84) in
  let s64 = wr(s63, 1088, 70) in
  let s65 = wr(s64, 1089, 45) in
  let s66 = wr(s65, 1090, 56) in
  let s67 = wr(s66, 1091, 10) in
  let s68 = wr(s67, 1092, 76) in
  let s69 = wr(s68, 1093, 67) in
  let s70 = wr(s69, 1094, 95) in
  let s71 = wr(s70, 1095, 77) in
  let s72 = wr(s71, 1096, 69) in
  let s73 = wr(s72, 1097, 65) in
  let s74 = wr(s73, 1098, 83) in
  let s75 = wr(s74, 1099, 85) in
  let s76 = wr(s75, 1100, 82) in
  let s77 = wr(s76, 1101, 69) in
  let s78 = wr(s77, 1102, 77) in
  let s79 = wr(s78, 1103, 69) in
  let s80 = wr(s79, 1104, 78) in
  let s81 = wr(s80, 1105, 84) in
  let s82 = wr(s81, 1106, 61) in
  let s83 = wr(s82, 1107, 101) in
  let s84 = wr(s83, 1108, 110) in
  let s85 = wr(s84, 1109, 95) in
  let s86 = wr(s85, 1110, 85) in
  let s87 = wr(s86, 1111, 83) in
  let s88 = wr(s87, 1112, 46) in
  let s89 = wr(s88, 1113, 85) in
  let s90 = wr(s89, 1114, 84) in
  let s91 = wr(s90, 1115, 70) in
  let s92 = wr(s91, 1116, 45) in
  let s93 = wr(s92, 1117, 56) in
  let s94 = wr(s93, 1118, 10) in
  let s95 = wr(s94, 1119, 76) in
  let s96 = wr(s95, 1120, 67) in
  let s97 = wr(s96, 1121, 95) in
  let s98 = wr(s97, 1122, 73) in
  let s99 = wr(s98, 1123, 68) in
  let s100 = wr(s99, 1124, 69) in
  let s101 = wr(s100, 1125, 78) in
  let s102 = wr(s101, 1126, 84) in
  let s103 = wr(s102, 1127, 73) in
  let s104 = wr(s103, 1128, 70) in
  let s105 = wr(s104, 1129, 73) in
  let s106 = wr(s105, 1130, 67) in
  let s107 = wr(s106, 1131, 65) in
  let s108 = wr(s107, 1132, 84) in
  let s109 = wr(s108, 1133, 73) in
  let s110 = wr(s109, 1134, 79) in
  let s111 = wr(s110, 1135, 78) in
  let s112 = wr(s111, 1136, 61) in
  let s113 = wr(s112, 1137, 101) in
  let s114 = wr(s113, 1138, 110) in
  let s115 = wr(s114, 1139, 95) in
  let s116 = wr(s115, 1140, 85) in
  let s117 = wr(s116, 1141, 83) in
  let s118 = wr(s117, 1142, 46) in
  let s119 = wr(s118, 1143, 85) in
  let s120 = wr(s119, 1144, 84) in
  let s121 = wr(s120, 1145, 70) in
  let s122 = wr(s121, 1146, 45) in
  let s123 = wr(s122, 1147, 56) in
  let s124 = wr(s123, 1148, 10) in
  wr(s124, 2048, 125);
fn load_c20(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 67) in
  let s2 = wr(s1, 1026, 95) in
  let s3 = wr(s2, 1027, 77) in
  let s4 = wr(s3, 1028, 69) in
  let s5 = wr(s4, 1029, 83) in
  let s6 = wr(s5, 1030, 83) in
  let s7 = wr(s6, 1031, 65) in
  let s8 = wr(s7, 1032, 71) in
  let s9 = wr(s8, 1033, 69) in
  let s10 = wr(s9, 1034, 83) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 34) in
  let s13 = wr(s12, 1037, 100) in
  let s14 = wr(s13, 1038, 101) in
  let s15 = wr(s14, 1039, 95) in
  let s16 = wr(s15, 1040, 65) in
  let s17 = wr(s16, 1041, 84) in
  let s18 = wr(s17, 1042, 46) in
  let s19 = wr(s18, 1043, 73) in
  let s20 = wr(s19, 1044, 83) in
  let s21 = wr(s20, 1045, 79) in
  let s22 = wr(s21, 1046, 45) in
  let s23 = wr(s22, 1047, 56) in
  let s24 = wr(s23, 1048, 56) in
  let s25 = wr(s24, 1049, 53) in
  let s26 = wr(s25, 1050, 57) in
  let s27 = wr(s26, 1051, 45) in
  let s28 = wr(s27, 1052, 49) in
  let s29 = wr(s28, 1053, 53) in
  let s30 = wr(s29, 1054, 64) in
  let s31 = wr(s30, 1055, 101) in
  let s32 = wr(s31, 1056, 117) in
  let s33 = wr(s32, 1057, 114) in
  let s34 = wr(s33, 1058, 111) in
  let s35 = wr(s34, 1059, 34) in
  let s36 = wr(s35, 1060, 10) in
  wr(s36, 2048, 37);
fn load_c21(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 110) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 85) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 84) in
  let s13 = wr(s12, 1037, 70) in
  let s14 = wr(s13, 1038, 45) in
  let s15 = wr(s14, 1039, 56) in
  let s16 = wr(s15, 1040, 10) in
  let s17 = wr(s16, 1041, 76) in
  let s18 = wr(s17, 1042, 65) in
  let s19 = wr(s18, 1043, 78) in
  let s20 = wr(s19, 1044, 71) in
  let s21 = wr(s20, 1045, 85) in
  let s22 = wr(s21, 1046, 65) in
  let s23 = wr(s22, 1047, 71) in
  let s24 = wr(s23, 1048, 69) in
  let s25 = wr(s24, 1049, 61) in
  let s26 = wr(s25, 1050, 101) in
  let s27 = wr(s26, 1051, 110) in
  let s28 = wr(s27, 1052, 95) in
  let s29 = wr(s28, 1053, 85) in
  let s30 = wr(s29, 1054, 83) in
  let s31 = wr(s30, 1055, 58) in
  let s32 = wr(s31, 1056, 101) in
  let s33 = wr(s32, 1057, 110) in
  let s34 = wr(s33, 1058, 10) in
  let s35 = wr(s34, 1059, 76) in
  let s36 = wr(s35, 1060, 67) in
  let s37 = wr(s36, 1061, 95) in
  let s38 = wr(s37, 1062, 84) in
  let s39 = wr(s38, 1063, 73) in
  let s40 = wr(s39, 1064, 77) in
  let s41 = wr(s40, 1065, 69) in
  let s42 = wr(s41, 1066, 61) in
  let s43 = wr(s42, 1067, 101) in
  let s44 = wr(s43, 1068, 110) in
  let s45 = wr(s44, 1069, 95) in
  let s46 = wr(s45, 1070, 71) in
  let s47 = wr(s46, 1071, 66) in
  let s48 = wr(s47, 1072, 46) in
  let s49 = wr(s48, 1073, 85) in
  let s50 = wr(s49, 1074, 84) in
  let s51 = wr(s50, 1075, 70) in
  let s52 = wr(s51, 1076, 45) in
  let s53 = wr(s52, 1077, 56) in
  let s54 = wr(s53, 1078, 10) in
  let s55 = wr(s54, 1079, 76) in
  let s56 = wr(s55, 1080, 67) in
  let s57 = wr(s56, 1081, 95) in
  let s58 = wr(s57, 1082, 78) in
  let s59 = wr(s58, 1083, 85) in
  let s60 = wr(s59, 1084, 77) in
  let s61 = wr(s60, 1085, 69) in
  let s62 = wr(s61, 1086, 82) in
  let s63 = wr(s62, 1087, 73) in
  let s64 = wr(s63, 1088, 67) in
  let s65 = wr(s64, 1089, 61) in
  let s66 = wr(s65, 1090, 80) in
  let s67 = wr(s66, 1091, 79) in
  let s68 = wr(s67, 1092, 83) in
  let s69 = wr(s68, 1093, 73) in
  let s70 = wr(s69, 1094, 88) in
  let s71 = wr(s70, 1095, 10) in
  wr(s71, 2048, 72);
fn load_c22(s:ints, _u:int) -> ints =
  wr(s, 2048, 0);
fn load_c23(s:ints, _u:int) -> ints = wr(s, 2048, 257);
fn load_c24(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 110) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 85) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 0) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 85) in
  let s13 = wr(s12, 1037, 84) in
  let s14 = wr(s13, 1038, 70) in
  let s15 = wr(s14, 1039, 45) in
  let s16 = wr(s15, 1040, 56) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);
fn load_c25(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 67) in
  let s6 = wr(s5, 1030, 27) in
  let s7 = wr(s6, 1031, 10) in
  wr(s7, 2048, 8);
fn load_c26(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 67) in
  let s6 = wr(s5, 1030, 127) in
  let s7 = wr(s6, 1031, 10) in
  wr(s7, 2048, 8);
fn load_c27(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 32) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 10) in
  let s3 = wr(s2, 1027, 9) in
  let s4 = wr(s3, 1028, 10) in
  wr(s4, 2048, 5);
fn load_c28(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 35) in
  let s1 = wr(s0, 1025, 32) in
  let s2 = wr(s1, 1026, 106) in
  let s3 = wr(s2, 1027, 117) in
  let s4 = wr(s3, 1028, 115) in
  let s5 = wr(s4, 1029, 116) in
  let s6 = wr(s5, 1030, 32) in
  let s7 = wr(s6, 1031, 97) in
  let s8 = wr(s7, 1032, 32) in
  let s9 = wr(s8, 1033, 99) in
  let s10 = wr(s9, 1034, 111) in
  let s11 = wr(s10, 1035, 109) in
  let s12 = wr(s11, 1036, 109) in
  let s13 = wr(s12, 1037, 101) in
  let s14 = wr(s13, 1038, 110) in
  let s15 = wr(s14, 1039, 116) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);
fn load_c29(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 32) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 110) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 85) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 84) in
  let s13 = wr(s12, 1037, 70) in
  let s14 = wr(s13, 1038, 45) in
  let s15 = wr(s14, 1039, 56) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);
fn load_c30(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 10) in
  wr(s4, 2048, 5);
fn load_c31(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 67) in
  let s2 = wr(s1, 1026, 95) in
  let s3 = wr(s2, 1027, 70) in
  let s4 = wr(s3, 1028, 65) in
  let s5 = wr(s4, 1029, 75) in
  let s6 = wr(s5, 1030, 69) in
  let s7 = wr(s6, 1031, 61) in
  let s8 = wr(s7, 1032, 67) in
  let s9 = wr(s8, 1033, 10) in
  wr(s9, 2048, 10);
fn load_c32(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 108) in
  let s1 = wr(s0, 1025, 97) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 103) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 110) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 85) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 84) in
  let s13 = wr(s12, 1037, 70) in
  let s14 = wr(s13, 1038, 45) in
  let s15 = wr(s14, 1039, 56) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);
fn load_c33(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 61) in
  let s1 = wr(s0, 1025, 101) in
  let s2 = wr(s1, 1026, 110) in
  let s3 = wr(s2, 1027, 95) in
  let s4 = wr(s3, 1028, 85) in
  let s5 = wr(s4, 1029, 83) in
  let s6 = wr(s5, 1030, 46) in
  let s7 = wr(s6, 1031, 85) in
  let s8 = wr(s7, 1032, 84) in
  let s9 = wr(s8, 1033, 70) in
  let s10 = wr(s9, 1034, 45) in
  let s11 = wr(s10, 1035, 56) in
  let s12 = wr(s11, 1036, 10) in
  wr(s12, 2048, 13);
fn load_c34(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 67) in
  let s6 = wr(s5, 1030, 10) in
  let s7 = wr(s6, 1031, 76) in
  let s8 = wr(s7, 1032, 65) in
  let s9 = wr(s8, 1033, 78) in
  let s10 = wr(s9, 1034, 71) in
  let s11 = wr(s10, 1035, 61) in
  let s12 = wr(s11, 1036, 80) in
  let s13 = wr(s12, 1037, 79) in
  let s14 = wr(s13, 1038, 83) in
  let s15 = wr(s14, 1039, 73) in
  let s16 = wr(s15, 1040, 88) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);
fn load_c35(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 67) in
  let s2 = wr(s1, 1026, 95) in
  let s3 = wr(s2, 1027, 84) in
  let s4 = wr(s3, 1028, 73) in
  let s5 = wr(s4, 1029, 77) in
  let s6 = wr(s5, 1030, 69) in
  let s7 = wr(s6, 1031, 61) in
  let s8 = wr(s7, 1032, 67) in
  let s9 = wr(s8, 1033, 10) in
  let s10 = wr(s9, 1034, 76) in
  let s11 = wr(s10, 1035, 67) in
  let s12 = wr(s11, 1036, 95) in
  let s13 = wr(s12, 1037, 84) in
  let s14 = wr(s13, 1038, 73) in
  let s15 = wr(s14, 1039, 77) in
  let s16 = wr(s15, 1040, 69) in
  let s17 = wr(s16, 1041, 61) in
  let s18 = wr(s17, 1042, 101) in
  let s19 = wr(s18, 1043, 110) in
  let s20 = wr(s19, 1044, 95) in
  let s21 = wr(s20, 1045, 85) in
  let s22 = wr(s21, 1046, 83) in
  let s23 = wr(s22, 1047, 46) in
  let s24 = wr(s23, 1048, 85) in
  let s25 = wr(s24, 1049, 84) in
  let s26 = wr(s25, 1050, 70) in
  let s27 = wr(s26, 1051, 45) in
  let s28 = wr(s27, 1052, 56) in
  let s29 = wr(s28, 1053, 10) in
  wr(s29, 2048, 30);
fn load_c36(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 10) in
  wr(s5, 2048, 6);
fn load_c37(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 34) in
  let s6 = wr(s5, 1030, 34) in
  let s7 = wr(s6, 1031, 10) in
  wr(s7, 2048, 8);
fn load_c38(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 39) in
  let s6 = wr(s5, 1030, 39) in
  let s7 = wr(s6, 1031, 10) in
  wr(s7, 2048, 8);
fn load_c39(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 34) in
  let s6 = wr(s5, 1030, 101) in
  let s7 = wr(s6, 1031, 110) in
  let s8 = wr(s7, 1032, 95) in
  let s9 = wr(s8, 1033, 85) in
  let s10 = wr(s9, 1034, 83) in
  let s11 = wr(s10, 1035, 46) in
  let s12 = wr(s11, 1036, 85) in
  let s13 = wr(s12, 1037, 84) in
  let s14 = wr(s13, 1038, 70) in
  let s15 = wr(s14, 1039, 45) in
  let s16 = wr(s15, 1040, 56) in
  let s17 = wr(s16, 1041, 10) in
  wr(s17, 2048, 18);
fn load_c40(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 39) in
  let s6 = wr(s5, 1030, 67) in
  let s7 = wr(s6, 1031, 10) in
  wr(s7, 2048, 8);
fn load_c41(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 34) in
  let s6 = wr(s5, 1030, 67) in
  let s7 = wr(s6, 1031, 34) in
  let s8 = wr(s7, 1032, 101) in
  let s9 = wr(s8, 1033, 120) in
  let s10 = wr(s9, 1034, 116) in
  let s11 = wr(s10, 1035, 114) in
  let s12 = wr(s11, 1036, 97) in
  let s13 = wr(s12, 1037, 10) in
  wr(s13, 2048, 14);
fn load_c42(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 69) in
  let s6 = wr(s5, 1030, 78) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 85) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 85) in
  let s12 = wr(s11, 1036, 84) in
  let s13 = wr(s12, 1037, 70) in
  let s14 = wr(s13, 1038, 45) in
  let s15 = wr(s14, 1039, 56) in
  let s16 = wr(s15, 1040, 10) in
  wr(s16, 2048, 17);
fn load_c43(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 10) in
  wr(s6, 2048, 7);
fn load_c44(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 110) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 117) in
  let s9 = wr(s8, 1033, 115) in
  let s10 = wr(s9, 1034, 10) in
  wr(s10, 2048, 11);
fn load_c45(s:ints, _u:int) -> ints =
  let s0 = wr(s, 1024, 76) in
  let s1 = wr(s0, 1025, 65) in
  let s2 = wr(s1, 1026, 78) in
  let s3 = wr(s2, 1027, 71) in
  let s4 = wr(s3, 1028, 61) in
  let s5 = wr(s4, 1029, 101) in
  let s6 = wr(s5, 1030, 110) in
  let s7 = wr(s6, 1031, 95) in
  let s8 = wr(s7, 1032, 85) in
  let s9 = wr(s8, 1033, 83) in
  let s10 = wr(s9, 1034, 46) in
  let s11 = wr(s10, 1035, 10) in
  wr(s11, 2048, 12);

fn finalize(s:ints) -> ints =
  let p = rd(s, 2059) in
  let t = rd(s, 2060) in
  let ok = (p == t) ? 1 : 0 in
  let e = (ok == 1) ? 0 : 1 in
  wr(wr(wr(wr(wr(s, 0, 1280262988), 1, p), 2, t), 3, ok), 4, e);

fn main(s:ints) -> ints =
  let s0 = wr(wr(s, 2059, 0), 2060, 0) in
  let t0 = run_case(load_c0(s0, 0), 0, 0) in
  let t1 = run_case(load_c1(t0, 0), 1, 0) in
  let t2 = run_case(load_c2(t1, 0), 2, 0) in
  let t3 = run_case(load_c3(t2, 0), 3, 0) in
  let t4 = run_case(load_c4(t3, 0), 4, 0) in
  let t5 = run_case(load_c5(t4, 0), 5, 0) in
  let t6 = run_case(load_c6(t5, 0), 6, 0) in
  let t7 = run_case(load_c7(t6, 0), 7, 0) in
  let t8 = run_case(load_c8(t7, 0), 8, 0) in
  let t9 = run_case(load_c9(t8, 0), 9, 0) in
  let t10 = run_case(load_c10(t9, 0), 10, 0) in
  let t11 = run_case(load_c11(t10, 0), 11, 0) in
  let t12 = run_case(load_c12(t11, 0), 12, 0) in
  let t13 = run_case(load_c13(t12, 0), 13, 0) in
  let t14 = run_case(load_c14(t13, 0), 14, 0) in
  let t15 = run_case(load_c15(t14, 0), 15, 0) in
  let t16 = run_case(load_c16(t15, 0), 16, 0) in
  let t17 = run_case(load_c17(t16, 0), 17, 0) in
  let t18 = run_case(load_c18(t17, 0), 18, 0) in
  let t19 = run_case(load_c19(t18, 0), 19, 0) in
  let t20 = run_case(load_c20(t19, 0), 20, 0) in
  let t21 = run_case(load_c21(t20, 0), 21, 0) in
  let t22 = run_case(load_c22(t21, 0), 22, 1) in
  let t23 = run_case(load_c23(t22, 0), 23, 2) in
  let t24 = run_case(load_c24(t23, 0), 24, 3) in
  let t25 = run_case(load_c25(t24, 0), 25, 3) in
  let t26 = run_case(load_c26(t25, 0), 26, 3) in
  let t27 = run_case(load_c27(t26, 0), 27, 4) in
  let t28 = run_case(load_c28(t27, 0), 28, 4) in
  let t29 = run_case(load_c29(t28, 0), 29, 5) in
  let t30 = run_case(load_c30(t29, 0), 30, 5) in
  let t31 = run_case(load_c31(t30, 0), 31, 6) in
  let t32 = run_case(load_c32(t31, 0), 32, 6) in
  let t33 = run_case(load_c33(t32, 0), 33, 6) in
  let t34 = run_case(load_c34(t33, 0), 34, 7) in
  let t35 = run_case(load_c35(t34, 0), 35, 7) in
  let t36 = run_case(load_c36(t35, 0), 36, 8) in
  let t37 = run_case(load_c37(t36, 0), 37, 8) in
  let t38 = run_case(load_c38(t37, 0), 38, 8) in
  let t39 = run_case(load_c39(t38, 0), 39, 9) in
  let t40 = run_case(load_c40(t39, 0), 40, 9) in
  let t41 = run_case(load_c41(t40, 0), 41, 9) in
  let t42 = run_case(load_c42(t41, 0), 42, 10) in
  let t43 = run_case(load_c43(t42, 0), 43, 10) in
  let t44 = run_case(load_c44(t43, 0), 44, 10) in
  let t45 = run_case(load_c45(t44, 0), 45, 10) in
  finalize(t45);
