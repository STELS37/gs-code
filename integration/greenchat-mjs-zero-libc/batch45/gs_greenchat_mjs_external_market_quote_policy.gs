// Pure-GS W1 multi-mode CLI: batch45/gs_greenchat_mjs_external_market_quote_policy.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch45/gs_greenchat_mjs_external_market_quote_policy.c
// Modes:
//   --selftest                                                  -> exit 0 if 7/7 checks pass (else 1)
//   --status <risk> <venue> <slip> <max_spread> <max_age> <now> <obs> <bid> <ask>
//                                                               -> exit 0=OK, 1..10=validation failure code
//   invalid argc/mode                                           -> exit 2

fn is_selftest(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_status_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 116 &&
  cli_argv_byte(ai, 4) == 97 && cli_argv_byte(ai, 5) == 116 &&
  cli_argv_byte(ai, 6) == 117 && cli_argv_byte(ai, 7) == 115 &&
  cli_argv_byte(ai, 8) == 0 ? 1 : 0;

fn is_digit(c:int) -> int = c >= 48 && c <= 57 ? 1 : 0;

fn parse_pos_10(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in is_digit(c0) == 0 ? -1 :
  let v0 = c0 - 48 in
  let c1 = cli_argv_byte(ai, 1) in c1 == 0 ? v0 : (is_digit(c1) == 0 ? -1 :
  let v1 = v0 * 10 + (c1 - 48) in
  let c2 = cli_argv_byte(ai, 2) in c2 == 0 ? v1 : (is_digit(c2) == 0 ? -1 :
  let v2 = v1 * 10 + (c2 - 48) in
  let c3 = cli_argv_byte(ai, 3) in c3 == 0 ? v2 : (is_digit(c3) == 0 ? -1 :
  let v3 = v2 * 10 + (c3 - 48) in
  let c4 = cli_argv_byte(ai, 4) in c4 == 0 ? v3 : (is_digit(c4) == 0 ? -1 :
  let v4 = v3 * 10 + (c4 - 48) in
  let c5 = cli_argv_byte(ai, 5) in c5 == 0 ? v4 : (is_digit(c5) == 0 ? -1 :
  let v5 = v4 * 10 + (c5 - 48) in
  let c6 = cli_argv_byte(ai, 6) in c6 == 0 ? v5 : (is_digit(c6) == 0 ? -1 :
  let v6 = v5 * 10 + (c6 - 48) in
  let c7 = cli_argv_byte(ai, 7) in c7 == 0 ? v6 : (is_digit(c7) == 0 ? -1 :
  let v7 = v6 * 10 + (c7 - 48) in
  let c8 = cli_argv_byte(ai, 8) in c8 == 0 ? v7 : (is_digit(c8) == 0 ? -1 :
  let v8 = v7 * 10 + (c8 - 48) in
  let c9 = cli_argv_byte(ai, 9) in c9 == 0 ? v8 : (is_digit(c9) == 0 || cli_argv_byte(ai, 10) != 0 ? -1 :
  v8 * 10 + (c9 - 48))))))))));

fn ceil_div(v:int, d:int) -> int = v == 0 ? 0 : ((v - 1) / d) + 1;

fn quote_status(risk:int, venue:int, slip:int, max_sp:int, max_age:int, now:int, obs:int, bid:int, ask:int) -> int =
  (risk < 0 || risk > 5000 || venue < 0 || venue > 5000 || slip < 0 || slip > 5000) ? 1 :
  (max_sp < 1 || max_sp > 5000) ? 2 :
  (max_age < 1 || max_age > 3600) ? 3 :
  (risk + venue + slip <= 0 || risk + venue + slip >= 10000) ? 4 :
  (now < 0 || obs < 0) ? 5 :
  (obs > now) ? 6 :
  (now - obs > max_age) ? 7 :
  (bid <= 0 || ask <= 0) ? 8 :
  (bid > ask) ? 9 :
  let mid = (ask + bid) / 2 in
  mid == 0 ? 10 :
  (ceil_div((ask - bid) * 10000, mid) > max_sp ? 10 : 0);

fn run_selftest(x:int) -> int =
  let c1 = quote_status(300, 10, 20, 200, 60, 1700000000, 1700000000, 1000000, 1005000) == 0 ? 1 : 0 in
  let c2 = quote_status(-1, 10, 20, 200, 60, 1000, 1000, 1000, 1001) == 1 ? 1 : 0 in
  let c3 = quote_status(10, 10, 10, 0, 60, 1000, 1000, 1000, 1001) == 2 ? 1 : 0 in
  let c4 = quote_status(10, 10, 10, 200, 3601, 1000, 1000, 1000, 1001) == 3 ? 1 : 0 in
  let c5 = quote_status(5000, 5000, 0, 200, 60, 1000, 1000, 1000, 1001) == 4 ? 1 : 0 in
  let c6 = quote_status(100, 10, 10, 100, 60, 100, 100, 1000, 1010) == 0 ? 1 : 0 in
  let c7 = quote_status(100, 10, 10, 99, 60, 100, 100, 1000, 1010) == 10 ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 + c6 + c7 == 7 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let sf = ac == 11 ? is_status_flag(1) : 0 in
  let a0 = sf == 1 ? parse_pos_10(2) : 0 in
  let a1 = sf == 1 ? parse_pos_10(3) : 0 in
  let a2 = sf == 1 ? parse_pos_10(4) : 0 in
  let a3 = sf == 1 ? parse_pos_10(5) : 0 in
  let a4 = sf == 1 ? parse_pos_10(6) : 0 in
  let a5 = sf == 1 ? parse_pos_10(7) : 0 in
  let a6 = sf == 1 ? parse_pos_10(8) : 0 in
  let a7 = sf == 1 ? parse_pos_10(9) : 0 in
  let a8 = sf == 1 ? parse_pos_10(10) : 0 in
  sys_exit(ac < 2 ? 2 : (st == 1 ? run_selftest(0) : (sf == 1 ? quote_status(a0, a1, a2, a3, a4, a5, a6, a7, a8) : 2)));
