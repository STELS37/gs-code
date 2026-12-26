// CNC G-code RS-274NGC program block framing, word syntax, comment & M02/M30
// terminator validator (Pure-GS zero-libc S1).
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0 = OK
//   1 = empty / comment-only program (no command words)
//   2 = unknown or lowercase word letter
//   3 = unclosed or nested '(' comment
//   4 = malformed numeric argument
//   5 = forbidden control byte (<32 except HT/LF/CR, or >=127)
//   6 = missing M02 / M2 / M30 terminator
//   7 = line length exceeds bound (>80)
//
// Scratch slots:
//   0..127     : active ASCII program buffer
//   512        : buf_len
//   513        : state (0=NORMAL, 1=IN_NUM, 2=IN_PAREN, 3=IN_SEMI)
//   514        : cur_letter
//   515        : has_digit
//   516        : has_dot
//   517        : has_sign
//   518        : int_val (capped < 10000)
//   519        : cmd_cnt
//   520        : saw_end (1 if M02/M2/M30 seen)
//   521        : err
//   522        : line_len
//   1024..1025 : parse result (ok, rc)
//   7936..7943 : summary (ok, total, pass, fail, grpA, grpB, grpC, magic 0x47434431)
//   7944..7987 : per-test pass flags (44 vectors)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn set_err(s:ints, rc:int) -> ints = w(w(s, 1024, 0), 1025, rc);
fn set_ok(s:ints) -> ints = w(w(s, 1024, 1), 1025, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_eol(b:int) -> int = (b == 10 || b == 13) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_sign(b:int) -> int = (b == 43 || b == 45) ? 1 : 0;

// Allowlisted letters: N O G M X Y Z A B C I J K R F S T P H D
fn addr_ok(b:int) -> int =
  (b == 78 || b == 79 || b == 71 || b == 77 || b == 88 || b == 89 || b == 90 ||
   b == 65 || b == 66 || b == 67 || b == 73 || b == 74 || b == 75 || b == 82 ||
   b == 70 || b == 83 || b == 84 || b == 80 || b == 72 || b == 68) ? 1 : 0;

fn finish_word(s:ints) -> ints =
  (r(s, 515) == 0) ? w(s, 521, 4) :
  w(w(w(w(w(w(w(s,
      519, (r(s, 514) != 78 && r(s, 514) != 79) ? (r(s, 519) + 1) : r(s, 519)),
      520, (r(s, 514) == 77 && r(s, 516) == 0 && (r(s, 518) == 2 || r(s, 518) == 30)) ? 1 : r(s, 520)),
      513, 0),
      514, 0),
      515, 0),
      516, 0),
      517, 0);

fn start_word(s:ints, b:int) -> ints =
  (addr_ok(b) == 0) ? w(s, 521, 2) :
  w(w(w(w(w(w(s, 513, 1), 514, b), 515, 0), 516, 0), 517, 0), 518, 0);

fn st_normal(s:ints, b:int) -> ints =
  (is_ws(b) == 1 || is_eol(b) == 1 || b == 37) ? s :
  (b == 40) ? w(s, 513, 2) :
  (b == 59) ? w(s, 513, 3) :
  (b == 41) ? w(s, 521, 3) :
  start_word(s, b);

fn num_digit(s:ints, b:int) -> ints =
  w(w(s, 515, 1),
    518, (r(s, 516) == 0 && r(s, 518) < 1000) ? (r(s, 518) * 10 + (b - 48)) : r(s, 518));

fn num_dot(s:ints) -> ints =
  (r(s, 516) == 1) ? w(s, 521, 4) : w(s, 516, 1);

fn num_sign(s:ints) -> ints =
  (r(s, 515) == 1 || r(s, 516) == 1 || r(s, 517) == 1) ? w(s, 521, 4) : w(s, 517, 1);

fn num_after_word(s:ints, b:int) -> ints =
  (r(s, 521) != 0) ? s :
  (is_ws(b) == 1 || is_eol(b) == 1) ? s :
  (b == 40) ? w(s, 513, 2) :
  (b == 59) ? w(s, 513, 3) :
  (b == 37) ? s :
  start_word(s, b);

fn st_num(s:ints, b:int) -> ints =
  (is_digit(b) == 1) ? num_digit(s, b) :
  (b == 46) ? num_dot(s) :
  (is_sign(b) == 1) ? num_sign(s) :
  (b == 41) ? w(s, 521, 3) :
  num_after_word(finish_word(s), b);

fn st_paren(s:ints, b:int) -> ints =
  (b == 40) ? w(s, 521, 3) :
  (b == 41) ? w(s, 513, 0) :
  (is_eol(b) == 1) ? w(s, 521, 3) : s;

fn st_semi(s:ints, b:int) -> ints =
  (is_eol(b) == 1) ? w(s, 513, 0) : s;

fn dispatch(s:ints, b:int) -> ints =
  (r(s, 513) == 0) ? st_normal(s, b) :
  (r(s, 513) == 1) ? st_num(s, b) :
  (r(s, 513) == 2) ? st_paren(s, b) :
  st_semi(s, b);

fn step_line(s:ints, b:int) -> ints =
  (is_ctrl(b) == 1) ? w(s, 521, 5) :
  (is_eol(b) == 1) ? dispatch(w(s, 522, 0), b) :
  ((r(s, 522) + 1 > 80) ? w(s, 521, 7) : dispatch(w(s, 522, r(s, 522) + 1), b));

fn step(s:ints, i:int) -> ints =
  (i >= r(s, 512) || r(s, 521) != 0) ? s : step_line(s, r(s, i) & 255);

fn init_st(s:ints, blen:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(s,
      512, blen), 513, 0), 514, 0), 515, 0), 516, 0),
      517, 0), 518, 0), 519, 0), 520, 0), 521, 0), 522, 0);

fn fin_check(s:ints) -> ints =
  (r(s, 521) != 0) ? set_err(s, r(s, 521)) :
  (r(s, 519) == 0) ? set_err(s, 1) :
  (r(s, 520) == 0) ? set_err(s, 6) :
  set_ok(s);

fn fin_eof(s:ints) -> ints =
  (r(s, 521) != 0) ? set_err(s, r(s, 521)) :
  (r(s, 513) == 2) ? set_err(s, 3) :
  (r(s, 513) == 1) ? fin_check(finish_word(s)) :
  fin_check(s);

fn parse_gcode(s:ints, blen:int) -> ints =
  (blen <= 0) ? set_err(s, 1) :
  fin_eof(iterate(step, 128, init_st(s, blen)));

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr(s:ints) -> ints = iterate(clr_step, 128, s);

fn p2(s:ints, o:int, a:int, b:int) -> ints = w(w(s, o, a), o + 1, b);
fn p3(s:ints, o:int, a:int, b:int, c:int) -> ints = w(p2(s, o, a, b), o + 2, c);
fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints = w(p3(s, o, a, b, c), o + 3, d);
fn p6(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints =
  p2(p4(s, o, a, b, c, d), o + 4, e, f);
fn p8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  p4(p4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Helpers: "M30" = 77,51,48; "M02" = 77,48,50; "M2" = 77,50
fn fill85_step(s:ints, i:int) -> ints = w(s, i, 32);
fn fill85(s:ints) -> ints = iterate(fill85_step, 85, clr(s));

fn rec(s:ints, idx:int, exp_ok:int, exp_rc:int) -> ints =
  w(s, 7944 + idx, (r(s, 1024) == exp_ok && r(s, 1025) == exp_rc) ? 1 : 0);

// --- Group A: 16 vectors (valid programs, delimiters, comments, terminators) ---
fn t00(s:ints) -> ints = rec(parse_gcode(p4(clr(s), 0, 77, 51, 48, 10), 4), 0, 1, 0);
fn t01(s:ints) -> ints = rec(parse_gcode(p4(clr(s), 0, 77, 48, 50, 10), 4), 1, 1, 0);
fn t02(s:ints) -> ints = rec(parse_gcode(p3(clr(s), 0, 77, 50, 10), 3), 2, 1, 0);
fn t03(s:ints) -> ints = rec(parse_gcode(p3(clr(s), 0, 77, 51, 48), 3), 3, 1, 0);
fn t04(s:ints) -> ints = rec(parse_gcode(p8(clr(s), 0, 37, 10, 77, 51, 48, 10, 37, 10), 8), 4, 1, 0);
fn t05(s:ints) -> ints = rec(parse_gcode(p4(p6(clr(s), 0, 79, 49, 48, 48, 10, 77), 6, 51, 48, 10, 0), 9), 5, 1, 0);
fn t06(s:ints) -> ints =
  rec(parse_gcode(p6(p8(clr(s), 0, 78, 49, 48, 32, 71, 48, 32, 88), 8, 49, 10, 77, 51, 48, 10), 14), 6, 1, 0);
fn t07(s:ints) -> ints =
  rec(parse_gcode(p6(p6(p8(p8(clr(s), 0, 71, 49, 32, 88, 45, 49, 46, 53), 8, 32, 89, 43, 50, 46, 50, 53, 32), 16, 70, 51, 48, 48, 13, 10), 22, 77, 48, 50, 13, 10, 0), 27), 7, 1, 0);
fn t08(s:ints) -> ints =
  rec(parse_gcode(p6(p6(p8(clr(s), 0, 71, 50, 32, 88, 49, 32, 89, 49), 8, 32, 73, 48, 32, 74, 49), 14, 10, 77, 51, 48, 10, 0), 19), 8, 1, 0);
fn t09(s:ints) -> ints =
  rec(parse_gcode(p3(p8(clr(s), 0, 71, 48, 32, 90, 46, 53, 10, 77), 8, 51, 48, 10), 11), 9, 1, 0);
fn t10(s:ints) -> ints =
  rec(parse_gcode(p8(p8(clr(s), 0, 71, 48, 32, 88, 49, 46, 32, 40), 8, 111, 107, 41, 10, 77, 51, 48, 10), 16), 10, 1, 0);
fn t11(s:ints) -> ints =
  rec(parse_gcode(p4(p6(p8(clr(s), 0, 71, 48, 32, 88, 48, 59, 99, 111), 8, 109, 109, 101, 110, 116, 10), 14, 77, 51, 48, 10), 18), 11, 1, 0);
fn t12(s:ints) -> ints =
  rec(parse_gcode(p6(p6(p8(clr(s), 0, 83, 49, 48, 48, 48, 32, 84, 49), 8, 32, 72, 49, 32, 68, 49), 14, 10, 77, 51, 48, 10, 0), 19), 12, 1, 0);
fn t13(s:ints) -> ints =
  rec(parse_gcode(p6(p8(p8(clr(s), 0, 65, 48, 32, 66, 48, 32, 67, 48), 8, 32, 75, 48, 32, 82, 49, 32, 80), 16, 50, 10, 77, 51, 48, 10), 22), 13, 1, 0);
fn t14(s:ints) -> ints =
  rec(parse_gcode(p3(p6(clr(s), 0, 71, 48, 88, 49, 89, 50), 6, 77, 51, 48), 9), 14, 1, 0);
fn t15(s:ints) -> ints =
  rec(parse_gcode(p8(p8(clr(s), 0, 40, 104, 100, 114, 41, 10, 71, 48), 8, 32, 88, 48, 10, 77, 51, 48, 10), 16), 15, 1, 0);

// --- Group B: 14 vectors (empty, unknown letter, unclosed/nested paren) ---
fn t16(s:ints) -> ints = rec(parse_gcode(clr(s), 0), 16, 0, 1);
fn t17(s:ints) -> ints = rec(parse_gcode(p4(clr(s), 0, 32, 32, 32, 10), 4), 17, 0, 1);
fn t18(s:ints) -> ints = rec(parse_gcode(p8(p8(clr(s), 0, 40, 111, 110, 108, 121, 32, 99, 109), 8, 116, 41, 10, 0, 0, 0, 0, 0), 11), 18, 0, 1);
fn t19(s:ints) -> ints = rec(parse_gcode(p6(clr(s), 0, 59, 32, 111, 110, 108, 10), 6), 19, 0, 1);
fn t20(s:ints) -> ints = rec(parse_gcode(p6(clr(s), 0, 79, 49, 48, 48, 10, 0), 5), 20, 0, 1);
fn t21(s:ints) -> ints = rec(parse_gcode(p6(clr(s), 0, 81, 49, 10, 77, 51, 48), 6), 21, 0, 2);
fn t22(s:ints) -> ints = rec(parse_gcode(p6(clr(s), 0, 69, 53, 10, 77, 51, 48), 6), 22, 0, 2);
fn t23(s:ints) -> ints = rec(parse_gcode(p6(clr(s), 0, 85, 48, 10, 77, 51, 48), 6), 23, 0, 2);
fn t24(s:ints) -> ints = rec(parse_gcode(p6(clr(s), 0, 103, 48, 10, 77, 51, 48), 6), 24, 0, 2);
fn t25(s:ints) -> ints = rec(parse_gcode(p4(clr(s), 0, 109, 51, 48, 10), 4), 25, 0, 2);
fn t26(s:ints) -> ints = rec(parse_gcode(p4(p6(clr(s), 0, 40, 117, 110, 99, 108, 10), 6, 77, 51, 48, 10), 10), 26, 0, 3);
fn t27(s:ints) -> ints = rec(parse_gcode(p6(p6(clr(s), 0, 40, 110, 40, 120, 41, 41), 6, 10, 77, 51, 48, 10, 0), 11), 27, 0, 3);
fn t28(s:ints) -> ints = rec(parse_gcode(p4(p4(clr(s), 0, 41, 98, 10, 77), 4, 51, 48, 10, 0), 7), 28, 0, 3);
fn t29(s:ints) -> ints = rec(parse_gcode(p4(clr(s), 0, 40, 101, 111, 102), 4), 29, 0, 3);

// --- Group C: 14 vectors (malformed numbers, control bytes, missing M02/M30, line len) ---
fn t30(s:ints) -> ints = rec(parse_gcode(p6(clr(s), 0, 71, 10, 77, 51, 48, 10), 6), 30, 0, 4);
fn t31(s:ints) -> ints = rec(parse_gcode(p6(clr(s), 0, 88, 45, 10, 77, 51, 48), 6), 31, 0, 4);
fn t32(s:ints) -> ints = rec(parse_gcode(p4(p6(clr(s), 0, 88, 49, 46, 46, 50, 10), 6, 77, 51, 48, 10), 10), 32, 0, 4);
fn t33(s:ints) -> ints = rec(parse_gcode(p4(p6(clr(s), 0, 88, 49, 45, 50, 10, 77), 6, 51, 48, 10, 0), 9), 33, 0, 4);
fn t34(s:ints) -> ints = rec(parse_gcode(p4(p6(clr(s), 0, 88, 45, 45, 49, 10, 77), 6, 51, 48, 10, 0), 9), 34, 0, 4);
fn t35(s:ints) -> ints = rec(parse_gcode(p6(clr(s), 0, 88, 46, 10, 77, 51, 48), 6), 35, 0, 4);
fn t36(s:ints) -> ints = rec(parse_gcode(p4(p4(clr(s), 0, 71, 48, 0, 10), 4, 77, 51, 48, 10), 8), 36, 0, 5);
fn t37(s:ints) -> ints = rec(parse_gcode(p4(p4(clr(s), 0, 71, 48, 27, 10), 4, 77, 51, 48, 10), 8), 37, 0, 5);
fn t38(s:ints) -> ints = rec(parse_gcode(p4(p4(clr(s), 0, 71, 48, 127, 10), 4, 77, 51, 48, 10), 8), 38, 0, 5);
fn t39(s:ints) -> ints = rec(parse_gcode(p4(p4(clr(s), 0, 71, 48, 128, 10), 4, 77, 51, 48, 10), 8), 39, 0, 5);
fn t40(s:ints) -> ints = rec(parse_gcode(p8(clr(s), 0, 71, 48, 32, 88, 49, 32, 89, 50), 8), 40, 0, 6);
fn t41(s:ints) -> ints = rec(parse_gcode(p4(clr(s), 0, 77, 48, 53, 10), 4), 41, 0, 6);
fn t42(s:ints) -> ints = rec(parse_gcode(p6(clr(s), 0, 77, 51, 48, 46, 49, 10), 6), 42, 0, 6);
fn t43(s:ints) -> ints = rec(parse_gcode(fill85(s), 85), 43, 0, 7);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 16), 7941, 14), 7942, 14);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1195590705);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
