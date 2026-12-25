// Pure-GS W1 multi-mode CLI: batch36/gs_greenchat_mjs_call_id.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/cli_argv_ptr/sys_write parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch36/gs_greenchat_mjs_call_id.c
// Modes:
//   --selftest            -> exit 0 if 7/7 checks pass (else 1)
//   --from-hex <32 hex>   -> validates 16-byte (32-hex-char) entropy, echoes via sys_write; exit 0=valid, 1=invalid
//   invalid argc/mode     -> exit 2

fn is_selftest(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_from_hex(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 102 && cli_argv_byte(ai, 3) == 114 &&
  cli_argv_byte(ai, 4) == 111 && cli_argv_byte(ai, 5) == 109 &&
  cli_argv_byte(ai, 6) == 45 && cli_argv_byte(ai, 7) == 104 &&
  cli_argv_byte(ai, 8) == 101 && cli_argv_byte(ai, 9) == 120 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_hex(c:int) -> int =
  (c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70) ? 1 : 0;

fn valid_hex8(ai:int, off:int) -> int =
  is_hex(cli_argv_byte(ai, off + 0)) + is_hex(cli_argv_byte(ai, off + 1)) +
  is_hex(cli_argv_byte(ai, off + 2)) + is_hex(cli_argv_byte(ai, off + 3)) +
  is_hex(cli_argv_byte(ai, off + 4)) + is_hex(cli_argv_byte(ai, off + 5)) +
  is_hex(cli_argv_byte(ai, off + 6)) + is_hex(cli_argv_byte(ai, off + 7)) == 8 ? 1 : 0;

fn valid_hex32(ai:int) -> int =
  valid_hex8(ai, 0) + valid_hex8(ai, 8) + valid_hex8(ai, 16) + valid_hex8(ai, 24) == 4 &&
  cli_argv_byte(ai, 32) == 0 ? 1 : 0;

fn format_ok(len:int) -> int = len == 16 ? 1 : 0;

fn run_selftest(x:int) -> int =
  let c1 = format_ok(16) == 1 ? 1 : 0 in
  let c2 = is_hex(102) == 1 && is_hex(70) == 1 ? 1 : 0 in
  let c3 = is_hex(48) == 1 && is_hex(57) == 1 ? 1 : 0 in
  let c4 = format_ok(0) == 0 ? 1 : 0 in
  let c5 = format_ok(1) == 0 ? 1 : 0 in
  let c6 = format_ok(15) == 0 ? 1 : 0 in
  let c7 = format_ok(17) == 0 ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 + c6 + c7 == 7 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let hf = ac == 3 ? is_from_hex(1) : 0 in
  let ok = hf == 1 ? valid_hex32(2) : 0 in
  let p = cli_argv_ptr(2) in
  let w = ok == 1 ? sys_write(1, p, 32) : 0 in
  sys_exit(ac < 2 ? 2 : (st == 1 ? run_selftest(0) : (hf == 1 ? (ok == 1 && w == 32 ? 0 : 1) : 2)));
