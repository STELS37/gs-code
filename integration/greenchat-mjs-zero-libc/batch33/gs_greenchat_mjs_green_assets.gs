// Pure-GS W1 multi-mode CLI: batch33/gs_greenchat_mjs_green_assets.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/cli_argv_ptr/sys_write parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch33/gs_greenchat_mjs_green_assets.c
// Modes:
//   --selftest                 -> exit 0 if 7/7 checks pass (else 1)
//   --mode <asset_id> <kind>   -> exit 10=fixed, 11=expandable, 12=external (echoes asset_id via sys_write on valid)
//   invalid argc/mode          -> exit 2

fn is_selftest(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_mode_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 109 && cli_argv_byte(ai, 3) == 111 &&
  cli_argv_byte(ai, 4) == 100 && cli_argv_byte(ai, 5) == 101 &&
  cli_argv_byte(ai, 6) == 0 ? 1 : 0;

fn is_gcn(ai:int) -> int =
  cli_argv_byte(ai, 0) == 71 && cli_argv_byte(ai, 1) == 67 &&
  cli_argv_byte(ai, 2) == 78 && cli_argv_byte(ai, 3) == 0 ? 1 : 0;

fn is_gusd(ai:int) -> int =
  cli_argv_byte(ai, 0) == 71 && cli_argv_byte(ai, 1) == 85 &&
  cli_argv_byte(ai, 2) == 83 && cli_argv_byte(ai, 3) == 68 &&
  cli_argv_byte(ai, 4) == 0 ? 1 : 0;

fn is_gfiat(ai:int) -> int =
  cli_argv_byte(ai, 0) == 103 && cli_argv_byte(ai, 1) == 102 &&
  cli_argv_byte(ai, 2) == 105 && cli_argv_byte(ai, 3) == 97 &&
  cli_argv_byte(ai, 4) == 116 && cli_argv_byte(ai, 5) == 0 ? 1 : 0;

fn argv_len16(ai:int) -> int =
  cli_argv_byte(ai, 0) <= 0 ? 0 : cli_argv_byte(ai, 1) <= 0 ? 1 :
  cli_argv_byte(ai, 2) <= 0 ? 2 : cli_argv_byte(ai, 3) <= 0 ? 3 :
  cli_argv_byte(ai, 4) <= 0 ? 4 : cli_argv_byte(ai, 5) <= 0 ? 5 :
  cli_argv_byte(ai, 6) <= 0 ? 6 : cli_argv_byte(ai, 7) <= 0 ? 7 :
  cli_argv_byte(ai, 8) <= 0 ? 8 : cli_argv_byte(ai, 9) <= 0 ? 9 :
  cli_argv_byte(ai, 10) <= 0 ? 10 : cli_argv_byte(ai, 11) <= 0 ? 11 :
  cli_argv_byte(ai, 12) <= 0 ? 12 : cli_argv_byte(ai, 13) <= 0 ? 13 :
  cli_argv_byte(ai, 14) <= 0 ? 14 : cli_argv_byte(ai, 15) <= 0 ? 15 : 16;

// Pure domain classifier: 0=fixed, 1=expandable, 2=external
fn classify_asset_mode(gcn:int, gusd:int, starts_g:int, gfiat:int) -> int =
  gcn == 1 ? 0 : (gusd == 1 ? 1 : (starts_g == 0 ? 2 : (gfiat == 1 ? 1 : 2)));

fn run_selftest(x:int) -> int =
  let c1 = classify_asset_mode(1, 0, 1, 0) == 0 ? 1 : 0 in
  let c2 = classify_asset_mode(1, 0, 1, 1) == 0 ? 1 : 0 in
  let c3 = classify_asset_mode(0, 1, 1, 0) == 1 ? 1 : 0 in
  let c4 = classify_asset_mode(0, 0, 1, 1) == 1 ? 1 : 0 in
  let c5 = classify_asset_mode(0, 0, 1, 0) == 2 ? 1 : 0 in
  let c6 = classify_asset_mode(0, 0, 0, 1) == 2 ? 1 : 0 in
  let c7 = classify_asset_mode(0, 0, 0, 1) == 2 ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 + c6 + c7 == 7 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let mf = ac == 4 ? is_mode_flag(1) : 0 in
  let cls = mf == 1 ? classify_asset_mode(is_gcn(2), is_gusd(2), cli_argv_byte(2, 0) == 71 ? 1 : 0, is_gfiat(3)) : -1 in
  let p = cli_argv_ptr(2) in
  let n = mf == 1 ? argv_len16(2) : 0 in
  let w = n > 0 ? sys_write(1, p, n) : 0 in
  sys_exit(ac < 2 ? 2 : (st == 1 ? run_selftest(0) : (mf == 1 && w >= 0 ? 10 + cls : 2)));
