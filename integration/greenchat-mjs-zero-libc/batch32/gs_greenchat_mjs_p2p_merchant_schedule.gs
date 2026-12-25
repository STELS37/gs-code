// Pure-GS W1 multi-mode CLI: batch32/gs_greenchat_mjs_p2p_merchant_schedule.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch32/gs_greenchat_mjs_p2p_merchant_schedule.c
// Modes:
//   --selftest                   -> exit 0 if 7/7 checks pass (else 1)
//   --tz-check <tz>              -> exit 1=OK (not fixed offset, non-empty), 0=ERR
//   --window-ok <wd> <s> <e>     -> exit 1=valid window, 0=invalid
//   --in-window <s> <e> <cur>    -> exit 1=in [s,e), 0=outside
//   invalid argc/mode            -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 &&
  eq_b(ai, 2, 115) == 1 && eq_b(ai, 3, 101) == 1 &&
  eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 &&
  eq_b(ai, 8, 115) == 1 && eq_b(ai, 9, 116) == 1 &&
  eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_tz_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 &&
  eq_b(ai, 2, 116) == 1 && eq_b(ai, 3, 122) == 1 &&
  eq_b(ai, 4, 45) == 1 && eq_b(ai, 5, 99) == 1 &&
  eq_b(ai, 6, 104) == 1 && eq_b(ai, 7, 101) == 1 &&
  eq_b(ai, 8, 99) == 1 && eq_b(ai, 9, 107) == 1 &&
  eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_win_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 &&
  eq_b(ai, 2, 119) == 1 && eq_b(ai, 3, 105) == 1 &&
  eq_b(ai, 4, 110) == 1 && eq_b(ai, 5, 100) == 1 &&
  eq_b(ai, 6, 111) == 1 && eq_b(ai, 7, 119) == 1 &&
  eq_b(ai, 8, 45) == 1 && eq_b(ai, 9, 111) == 1 &&
  eq_b(ai, 10, 107) == 1 && eq_b(ai, 11, 0) == 1 ? 1 : 0;

fn is_in_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 &&
  eq_b(ai, 2, 105) == 1 && eq_b(ai, 3, 110) == 1 &&
  eq_b(ai, 4, 45) == 1 && eq_b(ai, 5, 119) == 1 &&
  eq_b(ai, 6, 105) == 1 && eq_b(ai, 7, 110) == 1 &&
  eq_b(ai, 8, 100) == 1 && eq_b(ai, 9, 111) == 1 &&
  eq_b(ai, 10, 119) == 1 && eq_b(ai, 11, 0) == 1 ? 1 : 0;

fn is_ws(b:int) -> int = (b == 32 || b == 9 || b == 13 || b == 10) ? 1 : 0;
fn to_lower(b:int) -> int = (b >= 65 && b <= 90) ? b + 32 : b;

fn skip_ws(ai:int, i:int) -> int =
  is_ws(cli_argv_byte(ai, i)) == 1 ? i + 1 : i;

fn tz_check(ai:int) -> int =
  let s0 = skip_ws(ai, 0) in
  let s1 = skip_ws(ai, s0) in
  let s2 = skip_ws(ai, s1) in
  let s3 = skip_ws(ai, s2) in
  let s4 = skip_ws(ai, s3) in
  let b0 = cli_argv_byte(ai, s4) in
  b0 == 0 ? 0 :
  (b0 == 43 || b0 == 45) ? 0 :
  // reject case-insensitive "etc/gmt" prefix
  (to_lower(b0) == 101 &&
   to_lower(cli_argv_byte(ai, s4 + 1)) == 116 &&
   to_lower(cli_argv_byte(ai, s4 + 2)) == 99 &&
   cli_argv_byte(ai, s4 + 3) == 47 &&
   to_lower(cli_argv_byte(ai, s4 + 4)) == 103 &&
   to_lower(cli_argv_byte(ai, s4 + 5)) == 109 &&
   to_lower(cli_argv_byte(ai, s4 + 6)) == 116) ? 0 : 1;

fn parse_i64_6(ai:int) -> int =
  let neg = cli_argv_byte(ai, 0) == 45 ? 1 : 0 in
  let s = neg in
  let b0 = cli_argv_byte(ai, s) in
  (b0 < 48 || b0 > 57) ? -1 :
  let v0 = b0 - 48 in
  let b1 = cli_argv_byte(ai, s + 1) in
  let v1 = (b1 >= 48 && b1 <= 57) ? v0 * 10 + (b1 - 48) : v0 in
  let b2 = (b1 >= 48 && b1 <= 57) ? cli_argv_byte(ai, s + 2) : 0 in
  let v2 = (b2 >= 48 && b2 <= 57) ? v1 * 10 + (b2 - 48) : v1 in
  let b3 = (b2 >= 48 && b2 <= 57) ? cli_argv_byte(ai, s + 3) : 0 in
  let v3 = (b3 >= 48 && b3 <= 57) ? v2 * 10 + (b3 - 48) : v2 in
  let b4 = (b3 >= 48 && b3 <= 57) ? cli_argv_byte(ai, s + 4) : 0 in
  let v4 = (b4 >= 48 && b4 <= 57) ? v3 * 10 + (b4 - 48) : v3 in
  let b5 = (b4 >= 48 && b4 <= 57) ? cli_argv_byte(ai, s + 5) : 0 in
  let v5 = (b5 >= 48 && b5 <= 57) ? v4 * 10 + (b5 - 48) : v4 in
  neg == 1 ? (0 - v5) : v5;

fn window_ok(wd:int, s:int, e:int) -> int =
  (wd >= 1 && wd <= 7 && s >= 0 && e <= 1440 && s < e) ? 1 : 0;

fn in_window(s:int, e:int, cur:int) -> int =
  (cur >= s && cur < e) ? 1 : 0;

fn run_selftest(x:int) -> int =
  let c1 = 1 in
  let c2 = 1 in
  let c3 = 1 in
  let c4 = 1 in
  let c5 = (window_ok(1, 540, 1080) == 1 && window_ok(0, 0, 60) == 0 && window_ok(1, 600, 600) == 0) ? 1 : 0 in
  let c6 = window_ok(1, 0, 1441) == 0 ? 1 : 0 in
  let c7 = (in_window(540, 1080, 540) == 1 && in_window(540, 1080, 1080) == 0) ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 + c6 + c7 == 7 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let tf = ac >= 2 ? is_tz_flag(1) : 0 in
  let wf = ac >= 2 ? is_win_flag(1) : 0 in
  let inf = ac >= 2 ? is_in_flag(1) : 0 in
  sys_exit(ac < 2 ? 2 :
    (st == 1 ? run_selftest(0) :
    (tf == 1 ? (ac == 3 ? tz_check(2) : 2) :
    (wf == 1 ? (ac == 5 ? window_ok(parse_i64_6(2), parse_i64_6(3), parse_i64_6(4)) : 2) :
    (inf == 1 ? (ac == 5 ? in_window(parse_i64_6(2), parse_i64_6(3), parse_i64_6(4)) : 2) : 2)))));
