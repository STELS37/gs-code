// Pure-GS W1 multi-mode CLI: batch14/gs_greenchat_mjs_privacy_policy.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/cli_argv_ptr/sys_write parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch14/gs_greenchat_mjs_privacy_policy.c
// Modes:
//   --selftest                                      -> exit 0 if 8/8 checks pass (else 1)
//   --default <key>                                 -> echoes key; exit 10=everyone, 11=contacts, 12=on, 13=off, 19=UNDEFINED
//   --effective <key> <kind:undef|non|str> <stored> <fallback>
//                                                   -> exit 10=everyone, 11=contacts, 12=on, 13=off, 14=nobody, 2=invalid_kind
//   invalid argc/mode                               -> exit 2

fn is_selftest(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_default_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 100 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 102 && cli_argv_byte(ai, 5) == 97 &&
  cli_argv_byte(ai, 6) == 117 && cli_argv_byte(ai, 7) == 108 &&
  cli_argv_byte(ai, 8) == 116 && cli_argv_byte(ai, 9) == 0 ? 1 : 0;

fn is_eff_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 101 && cli_argv_byte(ai, 3) == 102 &&
  cli_argv_byte(ai, 4) == 102 && cli_argv_byte(ai, 5) == 101 &&
  cli_argv_byte(ai, 6) == 99 && cli_argv_byte(ai, 7) == 116 &&
  cli_argv_byte(ai, 8) == 105 && cli_argv_byte(ai, 9) == 118 &&
  cli_argv_byte(ai, 10) == 101 && cli_argv_byte(ai, 11) == 0 ? 1 : 0;

fn eq_on(ai:int) -> int =
  cli_argv_byte(ai, 0) == 111 && cli_argv_byte(ai, 1) == 110 && cli_argv_byte(ai, 2) == 0 ? 1 : 0;

fn eq_off(ai:int) -> int =
  cli_argv_byte(ai, 0) == 111 && cli_argv_byte(ai, 1) == 102 && cli_argv_byte(ai, 2) == 102 && cli_argv_byte(ai, 3) == 0 ? 1 : 0;

fn eq_everyone(ai:int) -> int =
  cli_argv_byte(ai, 0) == 101 && cli_argv_byte(ai, 1) == 118 &&
  cli_argv_byte(ai, 2) == 101 && cli_argv_byte(ai, 3) == 114 &&
  cli_argv_byte(ai, 4) == 121 && cli_argv_byte(ai, 5) == 111 &&
  cli_argv_byte(ai, 6) == 110 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 0 ? 1 : 0;

fn eq_contacts(ai:int) -> int =
  cli_argv_byte(ai, 0) == 99 && cli_argv_byte(ai, 1) == 111 &&
  cli_argv_byte(ai, 2) == 110 && cli_argv_byte(ai, 3) == 116 &&
  cli_argv_byte(ai, 4) == 97 && cli_argv_byte(ai, 5) == 99 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 115 &&
  cli_argv_byte(ai, 8) == 0 ? 1 : 0;

fn eq_nobody(ai:int) -> int =
  cli_argv_byte(ai, 0) == 110 && cli_argv_byte(ai, 1) == 111 &&
  cli_argv_byte(ai, 2) == 98 && cli_argv_byte(ai, 3) == 111 &&
  cli_argv_byte(ai, 4) == 100 && cli_argv_byte(ai, 5) == 121 &&
  cli_argv_byte(ai, 6) == 0 ? 1 : 0;

fn eq_undef(ai:int) -> int =
  cli_argv_byte(ai, 0) == 117 && cli_argv_byte(ai, 1) == 110 &&
  cli_argv_byte(ai, 2) == 100 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 102 && cli_argv_byte(ai, 5) == 0 ? 1 : 0;

fn eq_str(ai:int) -> int =
  cli_argv_byte(ai, 0) == 115 && cli_argv_byte(ai, 1) == 116 &&
  cli_argv_byte(ai, 2) == 114 && cli_argv_byte(ai, 3) == 0 ? 1 : 0;

fn eq_non(ai:int) -> int =
  cli_argv_byte(ai, 0) == 110 && cli_argv_byte(ai, 1) == 111 &&
  cli_argv_byte(ai, 2) == 110 && cli_argv_byte(ai, 3) == 0 ? 1 : 0;

// Val codes: 10=everyone, 11=contacts, 12=on, 13=off, 14=nobody, 19=UNDEFINED
fn val_code(ai:int) -> int =
  eq_everyone(ai) == 1 ? 10 : eq_contacts(ai) == 1 ? 11 :
  eq_on(ai) == 1 ? 12 : eq_off(ai) == 1 ? 13 :
  eq_nobody(ai) == 1 ? 14 : 19;

// Key classes: 1=everyone(last_seen,group_invite,find_by_name,who_can_message,calls),
//              2=contacts(find_by_phone,find_by_email,birthday),
//              3=toggle_on(read_receipts,typing_indicator),
//              4=toggle_off(forward_privacy,incognito_mode),
//              5=who_can_message, 0=unknown
fn key_class(ai:int) -> int =
  let b0 = cli_argv_byte(ai, 0) in
  let b1 = cli_argv_byte(ai, 1) in
  let b8 = cli_argv_byte(ai, 8) in
  (b0 == 119 && b1 == 104) ? 5 : // who_can_message
  (b0 == 108 && b1 == 97) ? 1 : // last_seen
  (b0 == 103 && b1 == 114) ? 1 : // group_invite
  (b0 == 99 && b1 == 97) ? 1 : // calls
  (b0 == 102 && b1 == 105 && b8 == 110) ? 1 : // find_by_name
  (b0 == 102 && b1 == 105 && b8 == 112) ? 2 : // find_by_phone
  (b0 == 102 && b1 == 105 && b8 == 101) ? 2 : // find_by_email
  (b0 == 98 && b1 == 105) ? 2 : // birthday
  (b0 == 114 && b1 == 101) ? 3 : // read_receipts
  (b0 == 116 && b1 == 121) ? 3 : // typing_indicator
  (b0 == 102 && b1 == 111) ? 4 : // forward_privacy
  (b0 == 105 && b1 == 110) ? 4 : 0; // incognito_mode

fn default_code(kc:int) -> int =
  (kc == 1 || kc == 5) ? 10 : kc == 2 ? 11 : kc == 3 ? 12 : kc == 4 ? 13 : 19;

fn effective_code(kc:int, is_u:int, is_s:int, sv:int, fb:int) -> int =
  is_u == 1 ? fb :
  let allowed = (kc == 3 || kc == 4) ? ((sv == 12 || sv == 13) ? 1 : 0) :
                kc == 5 ? ((sv == 10 || sv == 11) ? 1 : 0) :
                ((sv == 10 || sv == 11 || sv == 14) ? 1 : 0) in
  (is_s == 1 && allowed == 1) ? sv :
  kc == 5 ? 11 : kc == 3 ? 13 : kc == 4 ? 12 : 14;

fn run_selftest(x:int) -> int =
  let c1 = default_code(1) == 10 ? 1 : 0 in
  let c2 = default_code(4) == 13 ? 1 : 0 in
  let c3 = default_code(0) == 19 ? 1 : 0 in
  let c4 = effective_code(5, 0, 1, 14, 10) == 11 ? 1 : 0 in
  let c5 = effective_code(3, 0, 0, 19, 12) == 13 ? 1 : 0 in
  let c6 = effective_code(4, 0, 1, 19, 13) == 12 ? 1 : 0 in
  let c7 = effective_code(1, 1, 0, 19, 10) == 10 ? 1 : 0 in
  let c8 = effective_code(1, 0, 1, 19, 10) == 14 ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 == 8 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let df = ac == 3 ? is_default_flag(1) : 0 in
  let ef = ac == 6 ? is_eff_flag(1) : 0 in
  let is_u = ef == 1 ? eq_undef(3) : 0 in
  let is_s = ef == 1 ? eq_str(3) : 0 in
  let is_n = ef == 1 ? eq_non(3) : 0 in
  let bad_k = (ef == 1 && is_u == 0 && is_s == 0 && is_n == 0) ? 1 : 0 in
  sys_exit(ac < 2 ? 2 : (st == 1 ? run_selftest(0) :
    (df == 1 ? default_code(key_class(2)) :
    (ef == 1 ? (bad_k == 1 ? 2 : effective_code(key_class(2), is_u, is_s, val_code(4), val_code(5))) : 2))));
