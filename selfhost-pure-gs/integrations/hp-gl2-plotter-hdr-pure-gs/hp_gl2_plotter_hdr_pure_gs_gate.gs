// HP-GL/2 vector plotter command stream framing & syntax validator
// (Pure-GS zero-libc S1).
//
// Return codes (slot 1024 = ok 1/0, slot 1025 = rc):
//   0 = OK
//   1 = empty or whitespace-only stream
//   2 = missing leading IN; initialization
//   3 = missing terminating ';' or truncated opcode
//   4 = unknown or lowercase opcode
//   5 = forbidden control byte (<32 except HT/LF/CR, or >=127)
//   6 = malformed numeric argument
//
// Scratch slots:
//   0..127     : active ASCII stream buffer
//   512        : buf_len
//   513        : state (0=SEEK_OP, 1=NEED_OP1, 2=IN_ARGS)
//   514        : op0 (first opcode char)
//   515        : cmd_cnt
//   516        : sp_cnt (SP commands seen)
//   517        : err (0=ok)
//   518        : arg_state (0=none, 1=in_num, 2=after_num, 3=after_comma)
//   519        : has_dot (0/1)
//   520        : has_digit (0/1)
//   1024..1025 : parse result (ok, rc)
//   7936..7943 : summary (ok, total, pass, fail, grpA, grpB, grpC, magic 0x48504732)
//   7944..7987 : per-test pass flags (44 vectors)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn set_err(s:ints, rc:int) -> ints = w(w(s, 1024, 0), 1025, rc);
fn set_ok(s:ints) -> ints = w(w(s, 1024, 1), 1025, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9 || b == 10 || b == 13) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && is_ws(b) == 0) || b >= 127) ? 1 : 0;
fn is_upper(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_sign(b:int) -> int = (b == 43 || b == 45) ? 1 : 0;

// Allowed 2-uppercase-letter opcodes: IN DF IP SC SP PW PT PA PR PU PD VS LT PG
fn op_ok(op:int) -> int =
  (op == 18766 || op == 17478 || op == 18768 || op == 21315 ||
   op == 21328 || op == 20567 || op == 20564 || op == 20545 ||
   op == 20562 || op == 20565 || op == 20548 || op == 22099 ||
   op == 19540 || op == 20551) ? 1 : 0;

fn enter_args(s:ints, op:int) -> ints =
  w(w(w(w(w(w(w(s, 513, 2),
              515, r(s, 515) + 1),
            516, (op == 21328) ? (r(s, 516) + 1) : r(s, 516)),
          518, 0),
        519, 0),
      520, 0),
    514, op);

fn st_op0(s:ints, b:int) -> ints =
  (is_ws(b) == 1) ? s :
  ((is_upper(b) == 1) ? w(w(s, 514, b), 513, 1) : w(s, 517, 4));

fn st_op1(s:ints, b:int) -> ints =
  (is_upper(b) == 0) ? w(s, 517, 4) :
  ((op_ok(r(s, 514) * 256 + b) == 0) ? w(s, 517, 4) :
   ((r(s, 515) == 0 && (r(s, 514) * 256 + b) != 18766) ? w(s, 517, 2) :
    enter_args(s, r(s, 514) * 256 + b)));

fn arg_semi(s:ints) -> ints =
  ((r(s, 518) == 1 && r(s, 520) == 0) || r(s, 518) == 3) ? w(s, 517, 6) :
  w(w(w(w(s, 513, 0), 518, 0), 519, 0), 520, 0);

fn arg_ws(s:ints) -> ints =
  (r(s, 518) == 1 && r(s, 520) == 0) ? w(s, 517, 6) :
  ((r(s, 518) == 1) ? w(s, 518, 2) : s);

fn arg_comma(s:ints) -> ints =
  (r(s, 518) == 0 || r(s, 518) == 3) ? w(s, 517, 6) :
  ((r(s, 518) == 1 && r(s, 520) == 0) ? w(s, 517, 6) :
   w(w(w(s, 518, 3), 519, 0), 520, 0));

fn arg_sign(s:ints) -> ints =
  (r(s, 518) == 1) ? w(s, 517, 6) :
  w(w(w(s, 518, 1), 519, 0), 520, 0);

fn arg_dot(s:ints) -> ints =
  (r(s, 518) == 1) ? ((r(s, 519) == 1) ? w(s, 517, 6) : w(s, 519, 1)) :
  w(w(w(s, 518, 1), 519, 1), 520, 0);

fn arg_digit(s:ints) -> ints =
  (r(s, 518) == 1) ? w(s, 520, 1) :
  w(w(w(s, 518, 1), 519, 0), 520, 1);

fn st_args(s:ints, b:int) -> ints =
  (b == 59) ? arg_semi(s) :
  (is_ws(b) == 1) ? arg_ws(s) :
  (b == 44) ? arg_comma(s) :
  (is_sign(b) == 1) ? arg_sign(s) :
  (b == 46) ? arg_dot(s) :
  (is_digit(b) == 1) ? arg_digit(s) :
  w(s, 517, 6);

fn dispatch(s:ints, b:int) -> ints =
  (is_ctrl(b) == 1) ? w(s, 517, 5) :
  (r(s, 513) == 0) ? st_op0(s, b) :
  (r(s, 513) == 1) ? st_op1(s, b) :
  st_args(s, b);

fn step(s:ints, i:int) -> ints =
  (i >= r(s, 512) || r(s, 517) != 0) ? s : dispatch(s, r(s, i) & 255);

fn init_st(s:ints, blen:int) -> ints =
  w(w(w(w(w(w(w(w(w(s, 512, blen), 513, 0), 514, 0), 515, 0), 516, 0), 517, 0), 518, 0), 519, 0), 520, 0);

fn fin_hpgl(s:ints) -> ints =
  (r(s, 517) != 0) ? set_err(s, r(s, 517)) :
  (r(s, 513) != 0) ? set_err(s, (r(s, 513) == 2 && r(s, 518) == 1 && r(s, 520) == 0) ? 6 : 3) :
  (r(s, 515) == 0) ? set_err(s, 1) :
  set_ok(s);

fn parse_hpgl(s:ints, blen:int) -> ints =
  (blen <= 0) ? set_err(s, 1) :
  fin_hpgl(iterate(step, 128, init_st(s, blen)));

fn clr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn clr(s:ints) -> ints = iterate(clr_step, 64, s);

fn p2(s:ints, o:int, a:int, b:int) -> ints = w(w(s, o, a), o + 1, b);
fn p3(s:ints, o:int, a:int, b:int, c:int) -> ints = w(p2(s, o, a, b), o + 2, c);
fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints = w(p3(s, o, a, b, c), o + 3, d);
fn p6(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints =
  p2(p4(s, o, a, b, c, d), o + 4, e, f);
fn p8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  p4(p4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Prefix "IN;" = 73, 78, 59
fn in_hdr(s:ints) -> ints = p3(clr(s), 0, 73, 78, 59);

fn rec(s:ints, idx:int, exp_ok:int, exp_rc:int) -> ints =
  w(s, 7944 + idx, (r(s, 1024) == exp_ok && r(s, 1025) == exp_rc) ? 1 : 0);

// --- Group A: 16 vectors (core opcodes, init, whitespace) ---
// t00: "IN;"
fn t00(s:ints) -> ints = rec(parse_hpgl(in_hdr(s), 3), 0, 1, 0);
// t01: "  IN;"
fn t01(s:ints) -> ints = rec(parse_hpgl(p4(p3(clr(s), 0, 32, 32, 73), 3, 78, 59, 0, 0), 5), 1, 1, 0);
// t02: "IN;\r\nSP1;"
fn t02(s:ints) -> ints = rec(parse_hpgl(p6(in_hdr(s), 3, 13, 10, 83, 80, 49, 59), 9), 2, 1, 0);
// t03: "IN;DF;"
fn t03(s:ints) -> ints = rec(parse_hpgl(p3(in_hdr(s), 3, 68, 70, 59), 6), 3, 1, 0);
// t04: "IN;PG;"
fn t04(s:ints) -> ints = rec(parse_hpgl(p3(in_hdr(s), 3, 80, 71, 59), 6), 4, 1, 0);
// t05: "IN;PU;"
fn t05(s:ints) -> ints = rec(parse_hpgl(p3(in_hdr(s), 3, 80, 85, 59), 6), 5, 1, 0);
// t06: "IN;PD;"
fn t06(s:ints) -> ints = rec(parse_hpgl(p3(in_hdr(s), 3, 80, 68, 59), 6), 6, 1, 0);
// t07: "IN;SP1;PA0,0;"
fn t07(s:ints) -> ints =
  rec(parse_hpgl(p6(p4(in_hdr(s), 3, 83, 80, 49, 59), 7, 80, 65, 48, 44, 48, 59), 13), 7, 1, 0);
// t08: "IN;PR10,-20;"
fn t08(s:ints) -> ints =
  rec(parse_hpgl(p3(p6(in_hdr(s), 3, 80, 82, 49, 48, 44, 45), 9, 50, 48, 59), 12), 8, 1, 0);
// t09: "IN;IP0,0,10,10;"
fn t09(s:ints) -> ints =
  rec(parse_hpgl(p4(p8(in_hdr(s), 3, 73, 80, 48, 44, 48, 44, 49, 48), 11, 44, 49, 48, 59), 15), 9, 1, 0);
// t10: "IN;SC0,100,0,100;"
fn t10(s:ints) -> ints =
  rec(parse_hpgl(p6(p8(in_hdr(s), 3, 83, 67, 48, 44, 49, 48, 48, 44), 11, 48, 44, 49, 48, 48, 59), 17), 10, 1, 0);
// t11: "IN;PW0.35;"
fn t11(s:ints) -> ints =
  rec(parse_hpgl(p3(p4(in_hdr(s), 3, 80, 87, 48, 46), 7, 51, 53, 59), 10), 11, 1, 0);
// t12: "IN;PT0.2;"
fn t12(s:ints) -> ints =
  rec(parse_hpgl(p6(in_hdr(s), 3, 80, 84, 48, 46, 50, 59), 9), 12, 1, 0);
// t13: "IN;VS10;"
fn t13(s:ints) -> ints =
  rec(parse_hpgl(p6(in_hdr(s), 3, 86, 83, 49, 48, 59, 0), 8), 13, 1, 0);
// t14: "IN;LT2,4.5;"
fn t14(s:ints) -> ints =
  rec(parse_hpgl(p4(p4(in_hdr(s), 3, 76, 84, 50, 44), 7, 52, 46, 53, 59), 11), 14, 1, 0);
// t15: "IN;SP1;PA1 2;PD;" (space-separated coords)
fn t15(s:ints) -> ints =
  rec(parse_hpgl(p4(p6(p4(in_hdr(s), 3, 83, 80, 49, 59), 7, 80, 65, 49, 32, 50, 59), 13, 80, 68, 59, 0), 16), 15, 1, 0);

// --- Group B: 14 vectors (empty, missing IN;, missing ';', bad/lowercase opcodes) ---
// t16: "" (empty)
fn t16(s:ints) -> ints = rec(parse_hpgl(clr(s), 0), 16, 0, 1);
// t17: "   \t\r\n" (whitespace only)
fn t17(s:ints) -> ints = rec(parse_hpgl(p6(clr(s), 0, 32, 32, 32, 9, 13, 10), 6), 17, 0, 1);
// t18: "SP1;" (missing leading IN;)
fn t18(s:ints) -> ints = rec(parse_hpgl(p4(clr(s), 0, 83, 80, 49, 59), 4), 18, 0, 2);
// t19: "PU0,0;" (missing leading IN;)
fn t19(s:ints) -> ints = rec(parse_hpgl(p6(clr(s), 0, 80, 85, 48, 44, 48, 59), 6), 19, 0, 2);
// t20: "DF;" (missing leading IN;)
fn t20(s:ints) -> ints = rec(parse_hpgl(p3(clr(s), 0, 68, 70, 59), 3), 20, 0, 2);
// t21: "IN" (missing ';')
fn t21(s:ints) -> ints = rec(parse_hpgl(p2(clr(s), 0, 73, 78), 2), 21, 0, 3);
// t22: "I" (truncated opcode)
fn t22(s:ints) -> ints = rec(parse_hpgl(w(clr(s), 0, 73), 1), 22, 0, 3);
// t23: "IN;SP1" (missing trailing ';')
fn t23(s:ints) -> ints = rec(parse_hpgl(p3(in_hdr(s), 3, 83, 80, 49), 6), 23, 0, 3);
// t24: "IN;P" (truncated second opcode)
fn t24(s:ints) -> ints = rec(parse_hpgl(w(in_hdr(s), 3, 80), 4), 24, 0, 3);
// t25: "in;" (lowercase opcode)
fn t25(s:ints) -> ints = rec(parse_hpgl(p3(clr(s), 0, 105, 110, 59), 3), 25, 0, 4);
// t26: "IN;sp1;" (lowercase second opcode)
fn t26(s:ints) -> ints = rec(parse_hpgl(p4(in_hdr(s), 3, 115, 112, 49, 59), 7), 26, 0, 4);
// t27: "IN;ZZ;" (unknown opcode)
fn t27(s:ints) -> ints = rec(parse_hpgl(p3(in_hdr(s), 3, 90, 90, 59), 6), 27, 0, 4);
// t28: "IN;12;" (digit where opcode expected)
fn t28(s:ints) -> ints = rec(parse_hpgl(p3(in_hdr(s), 3, 49, 50, 59), 6), 28, 0, 4);
// t29: "IN;A1;" (non-letter second opcode char)
fn t29(s:ints) -> ints = rec(parse_hpgl(p3(in_hdr(s), 3, 65, 49, 59), 6), 29, 0, 4);

// --- Group C: 14 vectors (control bytes, malformed numeric args, valid edge cases) ---
// t30: "IN;\x00;" (NUL control byte)
fn t30(s:ints) -> ints = rec(parse_hpgl(p2(in_hdr(s), 3, 0, 59), 5), 30, 0, 5);
// t31: "IN;\x1B;" (ESC control byte)
fn t31(s:ints) -> ints = rec(parse_hpgl(p2(in_hdr(s), 3, 27, 59), 5), 31, 0, 5);
// t32: "IN;\x7F;" (DEL control byte)
fn t32(s:ints) -> ints = rec(parse_hpgl(p2(in_hdr(s), 3, 127, 59), 5), 32, 0, 5);
// t33: "IN;\x80;" (high byte)
fn t33(s:ints) -> ints = rec(parse_hpgl(p2(in_hdr(s), 3, 128, 59), 5), 33, 0, 5);
// t34: "IN;PA1..2;" (double dot)
fn t34(s:ints) -> ints = rec(parse_hpgl(p6(in_hdr(s), 3, 80, 65, 49, 46, 46, 50), 9), 34, 0, 6);
// t35: "IN;PA-;" (dangling minus sign)
fn t35(s:ints) -> ints = rec(parse_hpgl(p4(in_hdr(s), 3, 80, 65, 45, 59), 7), 35, 0, 6);
// t36: "IN;PA,1;" (leading comma)
fn t36(s:ints) -> ints = rec(parse_hpgl(p6(in_hdr(s), 3, 80, 65, 44, 49, 59, 0), 8), 36, 0, 6);
// t37: "IN;PA1,,2;" (double comma)
fn t37(s:ints) -> ints = rec(parse_hpgl(p6(in_hdr(s), 3, 80, 65, 49, 44, 44, 50), 9), 37, 0, 6);
// t38: "IN;PA1,;" (trailing comma)
fn t38(s:ints) -> ints = rec(parse_hpgl(p6(in_hdr(s), 3, 80, 65, 49, 44, 59, 0), 8), 38, 0, 6);
// t39: "IN;PA1-2;" (mid-number sign)
fn t39(s:ints) -> ints = rec(parse_hpgl(p6(in_hdr(s), 3, 80, 65, 49, 45, 50, 59), 9), 39, 0, 6);
// t40: "IN;PAabc;" (alpha in numeric arg)
fn t40(s:ints) -> ints = rec(parse_hpgl(p6(in_hdr(s), 3, 80, 65, 97, 98, 99, 59), 9), 40, 0, 6);
// t41: "IN;PA+5.5,-3.2;" (signed decimals)
fn t41(s:ints) -> ints =
  rec(parse_hpgl(p4(p8(in_hdr(s), 3, 80, 65, 43, 53, 46, 53, 44, 45), 11, 51, 46, 50, 59), 15), 41, 1, 0);
// t42: "IN;PA.5,.25;" (leading-dot decimals)
fn t42(s:ints) -> ints =
  rec(parse_hpgl(p4(p6(in_hdr(s), 3, 80, 65, 46, 53, 44, 46), 9, 50, 53, 59, 0), 12), 42, 1, 0);
// t43: "IN;\t\nSP2;\nPG;" (mixed whitespace & multi-cmd)
fn t43(s:ints) -> ints =
  rec(parse_hpgl(p4(p6(in_hdr(s), 3, 9, 10, 83, 80, 50, 59), 9, 10, 80, 71, 59), 13), 43, 1, 0);

fn rb1(s:ints) -> ints = t07(t06(t05(t04(t03(t02(t01(t00(s))))))));
fn rb2(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(s))))))));
fn rb3(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(s))))))));
fn rb4(s:ints) -> ints = t31(t30(t29(t28(t27(t26(t25(t24(s))))))));
fn rb5(s:ints) -> ints = t39(t38(t37(t36(t35(t34(t33(t32(s))))))));
fn rb6(s:ints) -> ints = t43(t42(t41(t40(s))));

fn count_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));
fn finalize_after(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, (r(s, 7938) == 44) ? 1 : 0), 7937, 44), 7939, 44 - r(s, 7938)), 7940, 16), 7941, 14), 7942, 14);
fn finalize(s:ints) -> ints = w(finalize_after(iterate(count_step, 44, w(s, 7938, 0))), 7943, 1213220658);
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
