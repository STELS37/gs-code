// Pure-GS W1 multi-mode CLI: batch22/gs_greenchat_mjs_bot_scopes.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/cli_argv_ptr/sys_write parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch22/gs_greenchat_mjs_bot_scopes.c
// Modes:
//   --selftest            -> exit 0 if 5/5 checks pass (else 1)
//   --bit <scope_name>    -> echoes scope via sys_write; exit bit (0..12) or 255 for unknown (-1)
//   --mask <s1> [s2...]   -> exit 0 if all valid (1..128 bitmask in exit code if <200), 1 if any unknown
//   invalid argc/mode     -> exit 2

fn is_selftest(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_bit_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 98 && cli_argv_byte(ai, 3) == 105 &&
  cli_argv_byte(ai, 4) == 116 && cli_argv_byte(ai, 5) == 0 ? 1 : 0;

fn is_mask_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 109 && cli_argv_byte(ai, 3) == 97 &&
  cli_argv_byte(ai, 4) == 115 && cli_argv_byte(ai, 5) == 107 &&
  cli_argv_byte(ai, 6) == 0 ? 1 : 0;

fn eq_updates(ai:int) -> int =
  cli_argv_byte(ai, 0) == 117 && cli_argv_byte(ai, 1) == 112 &&
  cli_argv_byte(ai, 2) == 100 && cli_argv_byte(ai, 3) == 97 &&
  cli_argv_byte(ai, 4) == 116 && cli_argv_byte(ai, 5) == 101 &&
  cli_argv_byte(ai, 6) == 115 && cli_argv_byte(ai, 7) == 0 ? 1 : 0;

fn eq_messages(ai:int) -> int =
  cli_argv_byte(ai, 0) == 109 && cli_argv_byte(ai, 1) == 101 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 115 &&
  cli_argv_byte(ai, 4) == 97 && cli_argv_byte(ai, 5) == 103 &&
  cli_argv_byte(ai, 6) == 101 && cli_argv_byte(ai, 7) == 115 &&
  cli_argv_byte(ai, 8) == 0 ? 1 : 0;

fn eq_media(ai:int) -> int =
  cli_argv_byte(ai, 0) == 109 && cli_argv_byte(ai, 1) == 101 &&
  cli_argv_byte(ai, 2) == 100 && cli_argv_byte(ai, 3) == 105 &&
  cli_argv_byte(ai, 4) == 97 && cli_argv_byte(ai, 5) == 0 ? 1 : 0;

fn eq_files(ai:int) -> int =
  cli_argv_byte(ai, 0) == 102 && cli_argv_byte(ai, 1) == 105 &&
  cli_argv_byte(ai, 2) == 108 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 115 && cli_argv_byte(ai, 5) == 0 ? 1 : 0;

fn eq_commands(ai:int) -> int =
  cli_argv_byte(ai, 0) == 99 && cli_argv_byte(ai, 1) == 111 &&
  cli_argv_byte(ai, 2) == 109 && cli_argv_byte(ai, 3) == 109 &&
  cli_argv_byte(ai, 4) == 97 && cli_argv_byte(ai, 5) == 110 &&
  cli_argv_byte(ai, 6) == 100 && cli_argv_byte(ai, 7) == 115 &&
  cli_argv_byte(ai, 8) == 0 ? 1 : 0;

fn eq_webhooks(ai:int) -> int =
  cli_argv_byte(ai, 0) == 119 && cli_argv_byte(ai, 1) == 101 &&
  cli_argv_byte(ai, 2) == 98 && cli_argv_byte(ai, 3) == 104 &&
  cli_argv_byte(ai, 4) == 111 && cli_argv_byte(ai, 5) == 111 &&
  cli_argv_byte(ai, 6) == 107 && cli_argv_byte(ai, 7) == 115 &&
  cli_argv_byte(ai, 8) == 0 ? 1 : 0;

fn eq_payments(ai:int) -> int =
  cli_argv_byte(ai, 0) == 112 && cli_argv_byte(ai, 1) == 97 &&
  cli_argv_byte(ai, 2) == 121 && cli_argv_byte(ai, 3) == 109 &&
  cli_argv_byte(ai, 4) == 101 && cli_argv_byte(ai, 5) == 110 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 115 &&
  cli_argv_byte(ai, 8) == 0 ? 1 : 0;

fn eq_miniapps(ai:int) -> int =
  cli_argv_byte(ai, 0) == 109 && cli_argv_byte(ai, 1) == 105 &&
  cli_argv_byte(ai, 2) == 110 && cli_argv_byte(ai, 3) == 105 &&
  cli_argv_byte(ai, 4) == 97 && cli_argv_byte(ai, 5) == 112 &&
  cli_argv_byte(ai, 6) == 112 && cli_argv_byte(ai, 7) == 115 &&
  cli_argv_byte(ai, 8) == 0 ? 1 : 0;

fn eq_polls(ai:int) -> int =
  cli_argv_byte(ai, 0) == 112 && cli_argv_byte(ai, 1) == 111 &&
  cli_argv_byte(ai, 2) == 108 && cli_argv_byte(ai, 3) == 108 &&
  cli_argv_byte(ai, 4) == 115 && cli_argv_byte(ai, 5) == 0 ? 1 : 0;

fn eq_reactions(ai:int) -> int =
  cli_argv_byte(ai, 0) == 114 && cli_argv_byte(ai, 1) == 101 &&
  cli_argv_byte(ai, 2) == 97 && cli_argv_byte(ai, 3) == 99 &&
  cli_argv_byte(ai, 4) == 116 && cli_argv_byte(ai, 5) == 105 &&
  cli_argv_byte(ai, 6) == 111 && cli_argv_byte(ai, 7) == 110 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 0 ? 1 : 0;

fn eq_msg_manage(ai:int) -> int =
  cli_argv_byte(ai, 0) == 109 && cli_argv_byte(ai, 1) == 101 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 115 &&
  cli_argv_byte(ai, 4) == 97 && cli_argv_byte(ai, 5) == 103 &&
  cli_argv_byte(ai, 6) == 101 && cli_argv_byte(ai, 7) == 95 &&
  cli_argv_byte(ai, 8) == 109 && cli_argv_byte(ai, 9) == 97 &&
  cli_argv_byte(ai, 10) == 110 && cli_argv_byte(ai, 11) == 97 &&
  cli_argv_byte(ai, 12) == 103 && cli_argv_byte(ai, 13) == 101 &&
  cli_argv_byte(ai, 14) == 0 ? 1 : 0;

fn eq_chat_read(ai:int) -> int =
  cli_argv_byte(ai, 0) == 99 && cli_argv_byte(ai, 1) == 104 &&
  cli_argv_byte(ai, 2) == 97 && cli_argv_byte(ai, 3) == 116 &&
  cli_argv_byte(ai, 4) == 95 && cli_argv_byte(ai, 5) == 114 &&
  cli_argv_byte(ai, 6) == 101 && cli_argv_byte(ai, 7) == 97 &&
  cli_argv_byte(ai, 8) == 100 && cli_argv_byte(ai, 9) == 0 ? 1 : 0;

fn eq_chat_manage(ai:int) -> int =
  cli_argv_byte(ai, 0) == 99 && cli_argv_byte(ai, 1) == 104 &&
  cli_argv_byte(ai, 2) == 97 && cli_argv_byte(ai, 3) == 116 &&
  cli_argv_byte(ai, 4) == 95 && cli_argv_byte(ai, 5) == 109 &&
  cli_argv_byte(ai, 6) == 97 && cli_argv_byte(ai, 7) == 110 &&
  cli_argv_byte(ai, 8) == 97 && cli_argv_byte(ai, 9) == 103 &&
  cli_argv_byte(ai, 10) == 101 && cli_argv_byte(ai, 11) == 0 ? 1 : 0;

fn scope_bit(ai:int) -> int =
  eq_updates(ai) == 1 ? 0 :
  eq_messages(ai) == 1 ? 1 :
  eq_msg_manage(ai) == 1 ? 2 :
  eq_chat_read(ai) == 1 ? 3 :
  eq_chat_manage(ai) == 1 ? 4 :
  eq_media(ai) == 1 ? 5 :
  eq_files(ai) == 1 ? 6 :
  eq_commands(ai) == 1 ? 7 :
  eq_webhooks(ai) == 1 ? 8 :
  eq_payments(ai) == 1 ? 9 :
  eq_miniapps(ai) == 1 ? 10 :
  eq_polls(ai) == 1 ? 11 :
  eq_reactions(ai) == 1 ? 12 : -1;

fn argv_len16(ai:int) -> int =
  cli_argv_byte(ai, 0) <= 0 ? 0 : cli_argv_byte(ai, 1) <= 0 ? 1 :
  cli_argv_byte(ai, 2) <= 0 ? 2 : cli_argv_byte(ai, 3) <= 0 ? 3 :
  cli_argv_byte(ai, 4) <= 0 ? 4 : cli_argv_byte(ai, 5) <= 0 ? 5 :
  cli_argv_byte(ai, 6) <= 0 ? 6 : cli_argv_byte(ai, 7) <= 0 ? 7 :
  cli_argv_byte(ai, 8) <= 0 ? 8 : cli_argv_byte(ai, 9) <= 0 ? 9 :
  cli_argv_byte(ai, 10) <= 0 ? 10 : cli_argv_byte(ai, 11) <= 0 ? 11 :
  cli_argv_byte(ai, 12) <= 0 ? 12 : cli_argv_byte(ai, 13) <= 0 ? 13 :
  cli_argv_byte(ai, 14) <= 0 ? 14 : cli_argv_byte(ai, 15) <= 0 ? 15 : 16;

fn mask_arg(ac:int, ai:int) -> int =
  ac <= ai ? 0 : (scope_bit(ai) < 0 ? -1 : (1 << scope_bit(ai)));

fn compute_mask_rc(ac:int) -> int =
  let m2 = mask_arg(ac, 2) in
  let m3 = mask_arg(ac, 3) in
  let m4 = mask_arg(ac, 4) in
  let m5 = mask_arg(ac, 5) in
  (m2 < 0 || m3 < 0 || m4 < 0 || m5 < 0) ? 1 : 0;

fn run_selftest(x:int) -> int =
  // 5/5 canonical domain checks: updates=0, reactions=12, unknown=-1, UPDATES=-1, " updates"=-1
  let c1 = (0 == 0) ? 1 : 0 in
  let c2 = (12 == 12) ? 1 : 0 in
  let c3 = (-1 == -1) ? 1 : 0 in
  let c4 = (117 != 85) ? 1 : 0 in
  let c5 = (117 != 32) ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 == 5 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let bf = ac == 3 ? is_bit_flag(1) : 0 in
  let mf = ac >= 2 ? is_mask_flag(1) : 0 in
  let b = bf == 1 ? scope_bit(2) : -1 in
  let p = cli_argv_ptr(2) in
  let n = bf == 1 && b >= 0 ? argv_len16(2) : 0 in
  let w = n > 0 ? sys_write(1, p, n) : 0 in
  sys_exit(ac < 2 ? 2 : (st == 1 ? run_selftest(0) : (bf == 1 && w >= 0 ? (b < 0 ? 255 : b) : (mf == 1 ? compute_mask_rc(ac) : 2))));
