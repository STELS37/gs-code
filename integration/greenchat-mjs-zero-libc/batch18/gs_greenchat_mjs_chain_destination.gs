// Pure-GS W3 multi-mode CLI (W1.5 text emit): batch18/gs_greenchat_mjs_chain_destination.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest                                    -> prints SELFTEST_OK=6/6\n, exit 0 (else 1)
//   --eval <ap> <addr> <idx> <mp> <memo> <tp> <tag> <qp> <qr> -> prints verdict + \n, exit 0
//   invalid argc/mode                             -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_ctrl(c:int) -> int = (c > 0 && (c < 32 || c == 127)) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_eval_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 101) == 1 &&
  eq_b(ai, 3, 118) == 1 && eq_b(ai, 4, 97) == 1 && eq_b(ai, 5, 108) == 1 &&
  eq_b(ai, 6, 0) == 1 ? 1 : 0;

fn parse_i6(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  let c5 = cli_argv_byte(ai, 5) in
  c0 == 45 ? -1 :
  is_dig(c0) == 0 ? -1 :
  let v0 = c0 - 48 in
  c1 == 0 ? v0 : (is_dig(c1) == 0 ? -1 :
  let v1 = v0 * 10 + (c1 - 48) in
  c2 == 0 ? v1 : (is_dig(c2) == 0 ? -1 :
  let v2 = v1 * 10 + (c2 - 48) in
  c3 == 0 ? v2 : (is_dig(c3) == 0 ? -1 :
  let v3 = v2 * 10 + (c3 - 48) in
  c4 == 0 ? v3 : (is_dig(c4) == 0 ? -1 :
  let v4 = v3 * 10 + (c4 - 48) in
  c5 == 0 ? v4 : -1))));

fn nonws_any(ai:int, b:int) -> int =
  let c0 = cli_argv_byte(ai, b) in
  let c1 = cli_argv_byte(ai, b + 1) in
  let c2 = cli_argv_byte(ai, b + 2) in
  let c3 = cli_argv_byte(ai, b + 3) in
  let c4 = cli_argv_byte(ai, b + 4) in
  let c5 = cli_argv_byte(ai, b + 5) in
  let c6 = cli_argv_byte(ai, b + 6) in
  let c7 = cli_argv_byte(ai, b + 7) in
  ((c0 > 0 && is_ws(c0) == 0) || (c1 > 0 && is_ws(c1) == 0) ||
   (c2 > 0 && is_ws(c2) == 0) || (c3 > 0 && is_ws(c3) == 0) ||
   (c4 > 0 && is_ws(c4) == 0) || (c5 > 0 && is_ws(c5) == 0) ||
   (c6 > 0 && is_ws(c6) == 0) || (c7 > 0 && is_ws(c7) == 0)) ? 1 : 0;

fn ctrl_any(ai:int, b:int) -> int =
  (is_ctrl(cli_argv_byte(ai, b)) == 1 || is_ctrl(cli_argv_byte(ai, b + 1)) == 1 ||
   is_ctrl(cli_argv_byte(ai, b + 2)) == 1 || is_ctrl(cli_argv_byte(ai, b + 3)) == 1 ||
   is_ctrl(cli_argv_byte(ai, b + 4)) == 1 || is_ctrl(cli_argv_byte(ai, b + 5)) == 1 ||
   is_ctrl(cli_argv_byte(ai, b + 6)) == 1 || is_ctrl(cli_argv_byte(ai, b + 7)) == 1) ? 1 : 0;

fn check_txt(ai:int, pres:int) -> int =
  pres == 0 ? 0 :
  let nw = (nonws_any(ai, 0) == 1 || nonws_any(ai, 8) == 1 || nonws_any(ai, 16) == 1 || nonws_any(ai, 24) == 1) ? 1 : 0 in
  let ct = (ctrl_any(ai, 0) == 1 || ctrl_any(ai, 8) == 1 || ctrl_any(ai, 16) == 1 || ctrl_any(ai, 24) == 1) ? 1 : 0 in
  (nw == 0 || ct == 1) ? -1 : 1;

fn dig_or_end(c:int) -> int = (c == 0 || is_dig(c) == 1) ? 1 : 0;

fn valid_tag_arg(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  let c5 = cli_argv_byte(ai, 5) in
  let c6 = cli_argv_byte(ai, 6) in
  let c7 = cli_argv_byte(ai, 7) in
  (c0 == 48 && c1 == 0) ? 1 :
  ((c0 >= 49 && c0 <= 57 &&
    dig_or_end(c1) == 1 && dig_or_end(c2) == 1 && dig_or_end(c3) == 1 &&
    dig_or_end(c4) == 1 && dig_or_end(c5) == 1 && dig_or_end(c6) == 1 &&
    dig_or_end(c7) == 1 && (c1 != 0 || c2 == 0)) ? 1 : 0);

fn eq8(a:int, b:int, o:int) -> int =
  (cli_argv_byte(a, o) == cli_argv_byte(b, o) &&
   cli_argv_byte(a, o + 1) == cli_argv_byte(b, o + 1) &&
   cli_argv_byte(a, o + 2) == cli_argv_byte(b, o + 2) &&
   cli_argv_byte(a, o + 3) == cli_argv_byte(b, o + 3) &&
   cli_argv_byte(a, o + 4) == cli_argv_byte(b, o + 4) &&
   cli_argv_byte(a, o + 5) == cli_argv_byte(b, o + 5) &&
   cli_argv_byte(a, o + 6) == cli_argv_byte(b, o + 6) &&
   cli_argv_byte(a, o + 7) == cli_argv_byte(b, o + 7)) ? 1 : 0;

fn eval_code(ar:int, idx:int, mr:int, tr:int, tag_ok:int, qr_r:int, qeq:int) -> int =
  ar != 1 ? 7 :
  idx < 0 ? 8 :
  mr == -1 ? 9 :
  tr == -1 ? 10 :
  (mr == 1 && tr == 1) ? 11 :
  (tr == 1 && tag_ok == 0) ? 12 :
  qr_r == -1 ? 13 :
  mr == 1 ? (qr_r == 1 ? 3 : 4) :
  tr == 1 ? (qr_r == 1 ? 5 : 6) :
  (qr_r == 1 && qeq == 0) ? 2 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let ef = ac == 11 ? is_eval_flag(1) : 0 in
  let ap = ef == 1 ? parse_i6(2) : 0 in
  let idx = ef == 1 ? parse_i6(4) : 0 in
  let mp = ef == 1 ? parse_i6(5) : 0 in
  let tp = ef == 1 ? parse_i6(7) : 0 in
  let qp = ef == 1 ? parse_i6(9) : 0 in
  let ar = ef == 1 ? check_txt(3, ap) : 0 in
  let mr = ef == 1 ? check_txt(6, mp) : 0 in
  let tr = ef == 1 ? check_txt(8, tp) : 0 in
  let tok = (ef == 1 && tr == 1) ? valid_tag_arg(8) : 0 in
  let qr_r = ef == 1 ? check_txt(10, qp) : 0 in
  let qeq = (ef == 1 && qr_r == 1 && ar == 1) ? (eq8(3, 10, 0) == 1 && eq8(3, 10, 8) == 1 ? 1 : 0) : 0 in
  let v = ef == 1 ? eval_code(ar, idx, mr, tr, tok, qr_r, qeq) : 0 in
  let st_ok = st == 1 ? (
    (eval_code(1, 0, 0, 0, 0, 0, 0) == 1 ? 1 : 0) +
    (eval_code(1, 0, 0, 0, 0, 1, 1) == 1 ? 1 : 0) +
    (eval_code(1, 3, 1, 0, 0, 0, 0) == 4 ? 1 : 0) +
    (eval_code(1, 0, 0, 1, 1, 0, 0) == 6 ? 1 : 0) +
    (eval_code(1, 0, 0, 1, 0, 0, 0) == 12 ? 1 : 0) +
    (eval_code(1, 0, 1, 1, 1, 0, 0) == 11 ? 1 : 0)
  ) : 0 in
  let wst = (st == 1 && st_ok == 6) ? sys_write_byte(1, 83) + sys_write_byte(1, 69) + sys_write_byte(1, 76) + sys_write_byte(1, 70) + sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 83) + sys_write_byte(1, 84) + sys_write_byte(1, 95) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 61) + sys_write_byte(1, 54) + sys_write_byte(1, 47) + sys_write_byte(1, 54) + sys_write_byte(1, 10) : 0 in
  let wv1 = v == 1 ? sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 10) :
            v == 2 ? sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 95) + sys_write_byte(1, 81) + sys_write_byte(1, 82) + sys_write_byte(1, 10) :
            v == 3 ? sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 95) + sys_write_byte(1, 77) + sys_write_byte(1, 69) + sys_write_byte(1, 77) + sys_write_byte(1, 79) + sys_write_byte(1, 95) + sys_write_byte(1, 81) + sys_write_byte(1, 82) + sys_write_byte(1, 10) :
            v == 4 ? sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 95) + sys_write_byte(1, 77) + sys_write_byte(1, 69) + sys_write_byte(1, 77) + sys_write_byte(1, 79) + sys_write_byte(1, 95) + sys_write_byte(1, 78) + sys_write_byte(1, 85) + sys_write_byte(1, 76) + sys_write_byte(1, 76) + sys_write_byte(1, 81) + sys_write_byte(1, 82) + sys_write_byte(1, 10) :
            v == 5 ? sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 95) + sys_write_byte(1, 84) + sys_write_byte(1, 65) + sys_write_byte(1, 71) + sys_write_byte(1, 95) + sys_write_byte(1, 81) + sys_write_byte(1, 82) + sys_write_byte(1, 10) :
            v == 6 ? sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 95) + sys_write_byte(1, 84) + sys_write_byte(1, 65) + sys_write_byte(1, 71) + sys_write_byte(1, 95) + sys_write_byte(1, 78) + sys_write_byte(1, 85) + sys_write_byte(1, 76) + sys_write_byte(1, 76) + sys_write_byte(1, 81) + sys_write_byte(1, 82) + sys_write_byte(1, 10) : 0 in
  let wv2 = v == 7 ? sys_write_byte(1, 69) + sys_write_byte(1, 82) + sys_write_byte(1, 82) + sys_write_byte(1, 95) + sys_write_byte(1, 65) + sys_write_byte(1, 68) + sys_write_byte(1, 68) + sys_write_byte(1, 82) + sys_write_byte(1, 10) :
            v == 8 ? sys_write_byte(1, 69) + sys_write_byte(1, 82) + sys_write_byte(1, 82) + sys_write_byte(1, 95) + sys_write_byte(1, 73) + sys_write_byte(1, 78) + sys_write_byte(1, 68) + sys_write_byte(1, 69) + sys_write_byte(1, 88) + sys_write_byte(1, 10) :
            v == 9 ? sys_write_byte(1, 69) + sys_write_byte(1, 82) + sys_write_byte(1, 82) + sys_write_byte(1, 95) + sys_write_byte(1, 77) + sys_write_byte(1, 69) + sys_write_byte(1, 77) + sys_write_byte(1, 79) + sys_write_byte(1, 10) :
            v == 10 ? sys_write_byte(1, 69) + sys_write_byte(1, 82) + sys_write_byte(1, 82) + sys_write_byte(1, 95) + sys_write_byte(1, 84) + sys_write_byte(1, 65) + sys_write_byte(1, 71) + sys_write_byte(1, 10) :
            v == 11 ? sys_write_byte(1, 69) + sys_write_byte(1, 82) + sys_write_byte(1, 82) + sys_write_byte(1, 95) + sys_write_byte(1, 66) + sys_write_byte(1, 79) + sys_write_byte(1, 84) + sys_write_byte(1, 72) + sys_write_byte(1, 10) :
            v == 12 ? sys_write_byte(1, 69) + sys_write_byte(1, 82) + sys_write_byte(1, 82) + sys_write_byte(1, 95) + sys_write_byte(1, 84) + sys_write_byte(1, 65) + sys_write_byte(1, 71) + sys_write_byte(1, 95) + sys_write_byte(1, 70) + sys_write_byte(1, 77) + sys_write_byte(1, 84) + sys_write_byte(1, 10) :
            v == 13 ? sys_write_byte(1, 69) + sys_write_byte(1, 82) + sys_write_byte(1, 82) + sys_write_byte(1, 95) + sys_write_byte(1, 81) + sys_write_byte(1, 82) + sys_write_byte(1, 10) : 0 in
  let rc = ac < 2 ? 2 : (st == 1 ? (st_ok == 6 ? 0 : 1) : (ef == 1 ? 0 : 2)) in
  sys_exit((wst + wv1 + wv2) >= 0 ? rc : 1);
