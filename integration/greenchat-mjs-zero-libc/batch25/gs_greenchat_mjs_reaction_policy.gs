// Pure-GS W1 multi-mode CLI: batch25/gs_greenchat_mjs_reaction_policy.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch25/gs_greenchat_mjs_reaction_policy.c
// Modes:
//   --selftest                 -> exit 0 if 7/7 checks pass (else 1)
//   --trim <code>              -> exit 1=trim unit, 0=no
//   --bidi <code>              -> exit 1=bidi control, 0=no
//   --ctrl <code>              -> exit 1=control unit, 0=no
//   --page-int <s> <fb> <az>   -> exit value (clamped 0..254, 255=ERR)
//   invalid argc/mode          -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_trim_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 116) == 1 &&
  eq_b(ai, 3, 114) == 1 && eq_b(ai, 4, 105) == 1 && eq_b(ai, 5, 109) == 1 &&
  eq_b(ai, 6, 0) == 1 ? 1 : 0;

fn is_bidi_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 98) == 1 &&
  eq_b(ai, 3, 105) == 1 && eq_b(ai, 4, 100) == 1 && eq_b(ai, 5, 105) == 1 &&
  eq_b(ai, 6, 0) == 1 ? 1 : 0;

fn is_ctrl_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 99) == 1 &&
  eq_b(ai, 3, 116) == 1 && eq_b(ai, 4, 114) == 1 && eq_b(ai, 5, 108) == 1 &&
  eq_b(ai, 6, 0) == 1 ? 1 : 0;

fn is_page_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 112) == 1 &&
  eq_b(ai, 3, 97) == 1 && eq_b(ai, 4, 103) == 1 && eq_b(ai, 5, 101) == 1 &&
  eq_b(ai, 6, 45) == 1 && eq_b(ai, 7, 105) == 1 && eq_b(ai, 8, 110) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_trim(c:int) -> int =
  ((c >= 9 && c <= 13) || c == 32 || c == 160 || c == 5760 ||
   (c >= 8192 && c <= 8202) || c == 8232 || c == 8233 ||
   c == 8239 || c == 8287 || c == 12288 || c == 65279) ? 1 : 0;

fn is_bidi(c:int) -> int =
  (c == 1564 || c == 8206 || c == 8207 ||
   (c >= 8234 && c <= 8238) || (c >= 8294 && c <= 8297)) ? 1 : 0;

fn is_ctrl(c:int) -> int =
  (c <= 31 || c == 127 || is_bidi(c) == 1) ? 1 : 0;

fn is_dig(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;

fn parse_u64_6(ai:int) -> int =
  let b0 = cli_argv_byte(ai, 0) in
  (b0 == 0 || is_dig(b0) == 0) ? -1 :
  let v0 = b0 - 48 in
  let b1 = cli_argv_byte(ai, 1) in
  b1 == 0 ? v0 : (is_dig(b1) == 0 ? -1 :
  let v1 = v0 * 10 + (b1 - 48) in
  let b2 = cli_argv_byte(ai, 2) in
  b2 == 0 ? v1 : (is_dig(b2) == 0 ? -1 :
  let v2 = v1 * 10 + (b2 - 48) in
  let b3 = cli_argv_byte(ai, 3) in
  b3 == 0 ? v2 : (is_dig(b3) == 0 ? -1 :
  let v3 = v2 * 10 + (b3 - 48) in
  let b4 = cli_argv_byte(ai, 4) in
  b4 == 0 ? v3 : (is_dig(b4) == 0 ? -1 :
  let v4 = v3 * 10 + (b4 - 48) in
  let b5 = cli_argv_byte(ai, 5) in
  b5 == 0 ? v4 : (is_dig(b5) == 0 ? -1 :
  cli_argv_byte(ai, 6) == 0 ? v4 * 10 + (b5 - 48) : -1)))));

fn page_int(ai:int, fb:int, az:int) -> int =
  cli_argv_byte(ai, 0) == 0 ? (fb > 254 ? 254 : fb) :
  let v = parse_u64_6(ai) in
  v < 0 ? 255 :
  (az == 0 && v == 0) ? 255 :
  v > 254 ? 254 : v;

fn run_selftest(x:int) -> int =
  let c1 = (is_trim(32) == 1 && is_trim(160) == 1 && is_trim(65279) == 1 && is_trim(65) == 0) ? 1 : 0 in
  let c2 = (is_bidi(1564) == 1 && is_bidi(8238) == 1 && is_bidi(8297) == 1 && is_bidi(65) == 0) ? 1 : 0 in
  let c3 = (is_ctrl(0) == 1 && is_ctrl(31) == 1 && is_ctrl(127) == 1 && is_ctrl(8206) == 1) ? 1 : 0 in
  c1 + c2 + c3 == 3 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let tf = ac >= 2 ? is_trim_flag(1) : 0 in
  let bf = ac >= 2 ? is_bidi_flag(1) : 0 in
  let cf = ac >= 2 ? is_ctrl_flag(1) : 0 in
  let pf = ac >= 2 ? is_page_flag(1) : 0 in
  let c = (ac == 3 && (tf == 1 || bf == 1 || cf == 1)) ? parse_u64_6(2) : -1 in
  sys_exit(ac < 2 ? 2 :
    (st == 1 ? run_selftest(0) :
    (tf == 1 ? (ac == 3 && c >= 0 && c <= 65535 ? is_trim(c) : 2) :
    (bf == 1 ? (ac == 3 && c >= 0 && c <= 65535 ? is_bidi(c) : 2) :
    (cf == 1 ? (ac == 3 && c >= 0 && c <= 65535 ? is_ctrl(c) : 2) :
    (pf == 1 ? (ac == 5 ? page_int(2, parse_u64_6(3), parse_u64_6(4)) : 2) : 2))))));
