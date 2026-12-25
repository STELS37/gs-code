// Pure-GS W1 multi-mode CLI: batch10/gs_greenchat_mjs_finance_technical_preflight.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch10/gs_greenchat_mjs_finance_technical_preflight.c
// Modes:
//   --selftest                     -> exit 0 if 4/4 checks pass (else 1)
//   --rail-mask <9 ints>           -> exit mask (0..255; bit 8 has_reason clamped to 255)
//   --all-ready <1+9*n ints>       -> exit 1=ready, 0=not_ready, 255=invalid n
//   invalid argc/mode              -> exit 2

fn is_selftest(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_rail_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 114 && cli_argv_byte(ai, 3) == 97 &&
  cli_argv_byte(ai, 4) == 105 && cli_argv_byte(ai, 5) == 108 &&
  cli_argv_byte(ai, 6) == 45 && cli_argv_byte(ai, 7) == 109 &&
  cli_argv_byte(ai, 8) == 97 && cli_argv_byte(ai, 9) == 115 &&
  cli_argv_byte(ai, 10) == 107 && cli_argv_byte(ai, 11) == 0 ? 1 : 0;

fn is_all_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 97 && cli_argv_byte(ai, 3) == 108 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 45 &&
  cli_argv_byte(ai, 6) == 114 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 97 && cli_argv_byte(ai, 9) == 100 &&
  cli_argv_byte(ai, 10) == 121 && cli_argv_byte(ai, 11) == 0 ? 1 : 0;

fn parse_01(ac:int, ai:int, defv:int) -> int =
  ac <= ai ? defv :
  (cli_argv_byte(ai, 0) == 49 && cli_argv_byte(ai, 1) == 0 ? 1 :
   cli_argv_byte(ai, 0) == 48 && cli_argv_byte(ai, 1) == 0 ? 0 :
   defv);

fn parse_digit(ac:int, ai:int) -> int =
  ac <= ai ? -1 :
  (cli_argv_byte(ai, 1) != 0 ? -1 :
   (cli_argv_byte(ai, 0) >= 48 && cli_argv_byte(ai, 0) <= 57 ? cli_argv_byte(ai, 0) - 48 : -1));

fn rail_mask(p:int, cfg:int, rpc:int, sig:int, wat:int, gas:int, ast:int, bak:int, hsr:int) -> int =
  p != 1 ? 1 :
  (cfg == 1 ? 0 : 2) + (rpc == 1 ? 0 : 4) + (sig == 1 ? 0 : 8) +
  (wat == 1 ? 0 : 16) + (gas == 1 ? 0 : 32) + (ast == 1 ? 0 : 64) +
  (bak == 1 ? 0 : 128) + (hsr == 0 ? 0 : 256);

fn rail_ready(ac:int, base:int) -> int =
  rail_mask(parse_01(ac, base, 0), parse_01(ac, base + 1, 0), parse_01(ac, base + 2, 0),
            parse_01(ac, base + 3, 0), parse_01(ac, base + 4, 0), parse_01(ac, base + 5, 0),
            parse_01(ac, base + 6, 0), parse_01(ac, base + 7, 0), parse_01(ac, base + 8, 1)) == 0 ? 1 : 0;

fn all_ready(ac:int) -> int =
  let n = parse_digit(ac, 2) in
  (n < 0 || n > 4) ? 255 :
  let ok0 = n < 1 ? 1 : rail_ready(ac, 3) in
  let ok1 = n < 2 ? 1 : rail_ready(ac, 12) in
  let ok2 = n < 3 ? 1 : rail_ready(ac, 21) in
  let ok3 = n < 4 ? 1 : rail_ready(ac, 30) in
  (ok0 == 1 && ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0;

fn run_selftest(x:int) -> int =
  let c1 = rail_mask(1, 1, 1, 1, 1, 1, 1, 1, 0) == 0 ? 1 : 0 in
  let c2 = rail_mask(0, 1, 1, 1, 1, 1, 1, 1, 0) == 1 ? 1 : 0 in
  let c3 = (rail_mask(1, 1, 1, 1, 1, 1, 1, 1, 0) == 0 && rail_mask(1, 1, 1, 1, 1, 1, 1, 1, 0) == 0) ? 1 : 0 in
  let c4 = (rail_mask(1, 1, 1, 1, 1, 1, 1, 0, 0) == 128) ? 1 : 0 in
  c1 + c2 + c3 + c4 == 4 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let rf = ac >= 2 ? is_rail_flag(1) : 0 in
  let af = ac >= 2 ? is_all_flag(1) : 0 in
  let m = rf == 1 ? rail_mask(parse_01(ac, 2, 0), parse_01(ac, 3, 0), parse_01(ac, 4, 0),
                              parse_01(ac, 5, 0), parse_01(ac, 6, 0), parse_01(ac, 7, 0),
                              parse_01(ac, 8, 0), parse_01(ac, 9, 0), parse_01(ac, 10, 1)) : 0 in
  sys_exit(ac < 2 ? 2 : (st == 1 ? run_selftest(0) :
    (rf == 1 ? (m > 255 ? 255 : m) :
    (af == 1 ? all_ready(ac) : 2))));
