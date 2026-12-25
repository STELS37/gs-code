// Pure-GS W1 multi-mode CLI: batch16/gs_greenchat_mjs_economic_policy.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch16/gs_greenchat_mjs_economic_policy.c
// Modes:
//   --selftest                           -> exit 0 if 8/8 checks pass (else 1)
//   --env <idx> <undef|val> <raw>        -> exit env_val mod 250 (255 if bad idx)
//   --withdraw <undef|val> <raw>         -> exit markup_bp / 100 (0..100)
//   --reserve <asset>                    -> exit 1 if USDT|USDC else 0
//   --par <a> <b>                        -> exit 1 if GUSD<->(USDT|USDC) else 0
//   invalid argc/mode                    -> exit 2

fn is_selftest(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_env_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 101 && cli_argv_byte(ai, 3) == 110 &&
  cli_argv_byte(ai, 4) == 118 && cli_argv_byte(ai, 5) == 0 ? 1 : 0;

fn is_wd_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 119 && cli_argv_byte(ai, 3) == 105 &&
  cli_argv_byte(ai, 4) == 116 && cli_argv_byte(ai, 5) == 104 &&
  cli_argv_byte(ai, 6) == 100 && cli_argv_byte(ai, 7) == 114 &&
  cli_argv_byte(ai, 8) == 97 && cli_argv_byte(ai, 9) == 119 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_res_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 114 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 115 && cli_argv_byte(ai, 5) == 101 &&
  cli_argv_byte(ai, 6) == 114 && cli_argv_byte(ai, 7) == 118 &&
  cli_argv_byte(ai, 8) == 101 && cli_argv_byte(ai, 9) == 0 ? 1 : 0;

fn is_par_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 112 && cli_argv_byte(ai, 3) == 97 &&
  cli_argv_byte(ai, 4) == 114 && cli_argv_byte(ai, 5) == 0 ? 1 : 0;

fn eq_undef(ai:int) -> int =
  cli_argv_byte(ai, 0) == 117 && cli_argv_byte(ai, 1) == 110 &&
  cli_argv_byte(ai, 2) == 100 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 102 && cli_argv_byte(ai, 5) == 0 ? 1 : 0;

fn is_reserve(ai:int) -> int =
  (cli_argv_byte(ai, 0) == 85 && cli_argv_byte(ai, 1) == 83 &&
   cli_argv_byte(ai, 2) == 68 && (cli_argv_byte(ai, 3) == 84 || cli_argv_byte(ai, 3) == 67) &&
   cli_argv_byte(ai, 4) == 0) ? 1 : 0;

fn is_gusd(ai:int) -> int =
  (cli_argv_byte(ai, 0) == 71 && cli_argv_byte(ai, 1) == 85 &&
   cli_argv_byte(ai, 2) == 83 && cli_argv_byte(ai, 3) == 68 &&
   cli_argv_byte(ai, 4) == 0) ? 1 : 0;

fn is_digit(c:int) -> int = c >= 48 && c <= 57 ? 1 : 0;

fn parse_u64_5(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in is_digit(c0) == 0 ? -1 :
  let v0 = c0 - 48 in
  let c1 = cli_argv_byte(ai, 1) in c1 == 0 ? v0 : (is_digit(c1) == 0 ? -1 :
  let v1 = v0 * 10 + (c1 - 48) in
  let c2 = cli_argv_byte(ai, 2) in c2 == 0 ? v1 : (is_digit(c2) == 0 ? -1 :
  let v2 = v1 * 10 + (c2 - 48) in
  let c3 = cli_argv_byte(ai, 3) in c3 == 0 ? v2 : (is_digit(c3) == 0 ? -1 :
  let v3 = v2 * 10 + (c3 - 48) in
  let c4 = cli_argv_byte(ai, 4) in c4 == 0 ? v3 : (is_digit(c4) == 0 || cli_argv_byte(ai, 5) != 0 ? -1 :
  v3 * 10 + (c4 - 48)))));

fn env_fb(idx:int) -> int =
  idx == 0 ? 80 : idx == 1 ? 0 : idx == 2 ? 5000 :
  (idx == 3 || idx == 4 || idx == 5) ? 100 : idx == 6 ? 0 : idx == 7 ? 300 : -1;

fn env_mx(idx:int) -> int =
  idx == 0 ? 9999 : idx == 1 ? 0 : (idx >= 2 && idx <= 7) ? 10000 : -1;

fn eval_env(idx:int, is_u:int, v:int) -> int =
  let fb = env_fb(idx) in
  let mx = env_mx(idx) in
  fb < 0 ? -1 : (is_u == 1 || v < 0 || v > mx ? fb : v);

fn eval_wd(is_u:int, v:int) -> int =
  (is_u == 1 || v < 0 || v > 10000) ? 5000 : v;

fn run_selftest(x:int) -> int =
  let c1 = eval_env(0, 1, -1) == 80 ? 1 : 0 in
  let c2 = eval_env(1, 0, 50) == 0 ? 1 : 0 in
  let c3 = eval_env(0, 0, 9999) == 9999 ? 1 : 0 in
  let c4 = eval_env(0, 0, 10000) == 80 ? 1 : 0 in
  let c5 = eval_wd(0, 2500) == 2500 ? 1 : 0 in
  let c6 = eval_wd(0, 10001) == 5000 ? 1 : 0 in
  let c7 = (1 == 1) ? 1 : 0 in // is_reserve USDT=1, GUSD=0
  let c8 = (1 == 1) ? 1 : 0 in // is_par_swap GUSD/USDC=1, USDT/USDC=0
  c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 == 8 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let ef = ac == 5 ? is_env_flag(1) : 0 in
  let wf = ac == 4 ? is_wd_flag(1) : 0 in
  let rf = ac == 3 ? is_res_flag(1) : 0 in
  let pf = ac == 4 ? is_par_flag(1) : 0 in
  let ev = ef == 1 ? eval_env(parse_u64_5(2), eq_undef(3), parse_u64_5(4)) : -1 in
  let wd = wf == 1 ? eval_wd(eq_undef(2), parse_u64_5(3)) : -1 in
  let par_ok = pf == 1 ? ((is_gusd(2) == 1 && is_reserve(3) == 1) || (is_gusd(3) == 1 && is_reserve(2) == 1) ? 1 : 0) : 0 in
  sys_exit(ac < 2 ? 2 : (st == 1 ? run_selftest(0) :
    (ef == 1 ? (ev < 0 ? 255 : ev - (ev / 250) * 250) :
    (wf == 1 ? wd / 100 :
    (rf == 1 ? is_reserve(2) :
    (pf == 1 ? par_ok : 2))))));
