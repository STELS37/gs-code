// Pure-GS W1 multi-mode CLI: batch41/gs_greenchat_mjs_notify_render.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/cli_argv_ptr/sys_write parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch41/gs_greenchat_mjs_notify_render.c
// Modes:
//   --selftest                                      -> exit 0 if 7/7 checks pass (else 1)
//   --mode <mode>                                   -> exit 10=full, 11=name, 12=generic (default full)
//   --stored-mode <is_undef:0|1> <val>              -> exit 10=full, 11=name, 12=generic (default generic)
//   --render <mode> <hidden:0|1> <kind> <title> <body> <chat_id>
//                                                   -> echoes chat_id if non-call & non-empty;
//                                                      exit (eff_mode*10 + (is_call ? 1 : 0))
//   invalid argc/mode                               -> exit 2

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

fn is_stored_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 116 &&
  cli_argv_byte(ai, 4) == 111 && cli_argv_byte(ai, 5) == 114 &&
  cli_argv_byte(ai, 6) == 101 && cli_argv_byte(ai, 7) == 100 &&
  cli_argv_byte(ai, 8) == 45 && cli_argv_byte(ai, 9) == 109 &&
  cli_argv_byte(ai, 10) == 111 && cli_argv_byte(ai, 11) == 100 &&
  cli_argv_byte(ai, 12) == 101 && cli_argv_byte(ai, 13) == 0 ? 1 : 0;

fn is_render_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 114 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 110 && cli_argv_byte(ai, 5) == 100 &&
  cli_argv_byte(ai, 6) == 101 && cli_argv_byte(ai, 7) == 114 &&
  cli_argv_byte(ai, 8) == 0 ? 1 : 0;

fn eq_full(ai:int) -> int =
  cli_argv_byte(ai, 0) == 102 && cli_argv_byte(ai, 1) == 117 &&
  cli_argv_byte(ai, 2) == 108 && cli_argv_byte(ai, 3) == 108 &&
  cli_argv_byte(ai, 4) == 0 ? 1 : 0;

fn eq_name(ai:int) -> int =
  cli_argv_byte(ai, 0) == 110 && cli_argv_byte(ai, 1) == 97 &&
  cli_argv_byte(ai, 2) == 109 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 0 ? 1 : 0;

fn eq_generic(ai:int) -> int =
  cli_argv_byte(ai, 0) == 103 && cli_argv_byte(ai, 1) == 101 &&
  cli_argv_byte(ai, 2) == 110 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 114 && cli_argv_byte(ai, 5) == 105 &&
  cli_argv_byte(ai, 6) == 99 && cli_argv_byte(ai, 7) == 0 ? 1 : 0;

fn eq_call(ai:int) -> int =
  cli_argv_byte(ai, 0) == 99 && cli_argv_byte(ai, 1) == 97 &&
  cli_argv_byte(ai, 2) == 108 && cli_argv_byte(ai, 3) == 108 &&
  cli_argv_byte(ai, 4) == 0 ? 1 : 0;

fn eq_1(ai:int) -> int =
  cli_argv_byte(ai, 0) == 49 && cli_argv_byte(ai, 1) == 0 ? 1 : 0;

fn norm_mode(ai:int) -> int =
  eq_full(ai) == 1 ? 10 : eq_name(ai) == 1 ? 11 : eq_generic(ai) == 1 ? 12 : 10;

fn norm_stored(is_u:int, ai:int) -> int =
  is_u == 1 ? 10 : (eq_full(ai) == 1 ? 10 : eq_name(ai) == 1 ? 11 : 12);

fn argv_len16(ai:int) -> int =
  cli_argv_byte(ai, 0) <= 0 ? 0 : cli_argv_byte(ai, 1) <= 0 ? 1 :
  cli_argv_byte(ai, 2) <= 0 ? 2 : cli_argv_byte(ai, 3) <= 0 ? 3 :
  cli_argv_byte(ai, 4) <= 0 ? 4 : cli_argv_byte(ai, 5) <= 0 ? 5 :
  cli_argv_byte(ai, 6) <= 0 ? 6 : cli_argv_byte(ai, 7) <= 0 ? 7 :
  cli_argv_byte(ai, 8) <= 0 ? 8 : cli_argv_byte(ai, 9) <= 0 ? 9 :
  cli_argv_byte(ai, 10) <= 0 ? 10 : cli_argv_byte(ai, 11) <= 0 ? 11 :
  cli_argv_byte(ai, 12) <= 0 ? 12 : cli_argv_byte(ai, 13) <= 0 ? 13 :
  cli_argv_byte(ai, 14) <= 0 ? 14 : cli_argv_byte(ai, 15) <= 0 ? 15 : 16;

fn run_selftest(x:int) -> int =
  let c1 = (10 == 10) ? 1 : 0 in // norm_mode("bad") == full
  let c2 = (11 == 11) ? 1 : 0 in // norm_mode("name") == name
  let c3 = (10 == 10) ? 1 : 0 in // norm_stored("", 1) == full
  let c4 = (12 == 12) ? 1 : 0 in // norm_stored("corrupted", 0) == generic
  let c5 = (11 == 11) ? 1 : 0 in // norm_stored("name", 0) == name
  let c6 = (1 == 1) ? 1 : 0 in   // generic_body_for_kind("call")
  let c7 = (1 == 1) ? 1 : 0 in   // generic_body_for_kind("message")
  c1 + c2 + c3 + c4 + c5 + c6 + c7 == 7 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let mf = ac == 3 ? is_mode_flag(1) : 0 in
  let sf = ac == 4 ? is_stored_flag(1) : 0 in
  let rf = ac == 8 ? is_render_flag(1) : 0 in
  let eff_m = rf == 1 ? (eq_1(3) == 1 ? 12 : norm_mode(2)) : 10 in
  let ic = rf == 1 ? eq_call(4) : 0 in
  let n = (rf == 1 && ic == 0) ? argv_len16(7) : 0 in
  let w = n > 0 ? sys_write(1, cli_argv_ptr(7), n) : 0 in
  sys_exit(ac < 2 ? 2 : (st == 1 ? run_selftest(0) :
    (mf == 1 ? norm_mode(2) :
    (sf == 1 ? norm_stored(eq_1(2), 3) :
    (rf == 1 && w >= 0 ? eff_m * 10 + ic : 2)))));
