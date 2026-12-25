// Pure-GS W1 multi-mode CLI: batch42/gs_greenchat_mjs_sticker_cutout.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch42/gs_greenchat_mjs_sticker_cutout.c
// Modes:
//   --selftest                    -> exit 0 if 7/7 checks pass (else 1)
//   --blend <alpha> <mask>        -> exit blended value 0..255 (2 if invalid/out of range)
//   --ratio-valid <vis> <chg>     -> exit 1=VALID, 0=OBJECT_NOT_FOUND (2 if invalid)
//   invalid argc/mode             -> exit 2

fn is_selftest(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_blend_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 98 && cli_argv_byte(ai, 3) == 108 &&
  cli_argv_byte(ai, 4) == 101 && cli_argv_byte(ai, 5) == 110 &&
  cli_argv_byte(ai, 6) == 100 && cli_argv_byte(ai, 7) == 0 ? 1 : 0;

fn is_ratio_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 114 && cli_argv_byte(ai, 3) == 97 &&
  cli_argv_byte(ai, 4) == 116 && cli_argv_byte(ai, 5) == 105 &&
  cli_argv_byte(ai, 6) == 111 && cli_argv_byte(ai, 7) == 45 &&
  cli_argv_byte(ai, 8) == 118 && cli_argv_byte(ai, 9) == 97 &&
  cli_argv_byte(ai, 10) == 108 && cli_argv_byte(ai, 11) == 105 &&
  cli_argv_byte(ai, 12) == 100 && cli_argv_byte(ai, 13) == 0 ? 1 : 0;

fn is_digit(c:int) -> int = c >= 48 && c <= 57 ? 1 : 0;

fn parse_u64_8(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  let c5 = cli_argv_byte(ai, 5) in
  let c6 = cli_argv_byte(ai, 6) in
  let c7 = cli_argv_byte(ai, 7) in
  let c8 = cli_argv_byte(ai, 8) in
  is_digit(c0) == 0 ? -1 :
  let v0 = c0 - 48 in
  c1 == 0 ? v0 : (is_digit(c1) == 0 ? -1 :
  let v1 = v0 * 10 + (c1 - 48) in
  c2 == 0 ? v1 : (is_digit(c2) == 0 ? -1 :
  let v2 = v1 * 10 + (c2 - 48) in
  c3 == 0 ? v2 : (is_digit(c3) == 0 ? -1 :
  let v3 = v2 * 10 + (c3 - 48) in
  c4 == 0 ? v3 : (is_digit(c4) == 0 ? -1 :
  let v4 = v3 * 10 + (c4 - 48) in
  c5 == 0 ? v4 : (is_digit(c5) == 0 ? -1 :
  let v5 = v4 * 10 + (c5 - 48) in
  c6 == 0 ? v5 : (is_digit(c6) == 0 ? -1 :
  let v6 = v5 * 10 + (c6 - 48) in
  c7 == 0 ? v6 : (is_digit(c7) == 0 || c8 != 0 ? -1 :
  v6 * 10 + (c7 - 48))))))));

fn alpha_blend(a:int, m:int) -> int = (a * m + 127) / 255;

fn cutout_ratio_valid(vis:int, chg:int) -> int =
  vis == 0 ? 0 : (chg * 200 < vis ? 0 : (chg * 100 > vis * 99 ? 0 : 1));

fn run_selftest(x:int) -> int =
  let c1 = alpha_blend(255, 128) == 128 ? 1 : 0 in
  let c2 = alpha_blend(255, 0) == 0 && alpha_blend(255, 255) == 255 ? 1 : 0 in
  let c3 = alpha_blend(1, 127) == 0 && alpha_blend(1, 128) == 1 ? 1 : 0 in
  let c4 = cutout_ratio_valid(0, 0) == 0 ? 1 : 0 in
  let c5 = cutout_ratio_valid(400, 1) == 0 ? 1 : 0 in
  let c6 = cutout_ratio_valid(400, 399) == 0 ? 1 : 0 in
  let c7 = cutout_ratio_valid(100, 50) == 1 ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 + c6 + c7 == 7 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let bf = ac == 4 ? is_blend_flag(1) : 0 in
  let rf = ac == 4 ? is_ratio_flag(1) : 0 in
  let a = (bf == 1 || rf == 1) ? parse_u64_8(2) : -1 in
  let b = (bf == 1 || rf == 1) ? parse_u64_8(3) : -1 in
  let rc_b = (a < 0 || b < 0 || a > 255 || b > 255) ? 2 : alpha_blend(a, b) in
  let rc_r = (a < 0 || b < 0) ? 2 : cutout_ratio_valid(a, b) in
  sys_exit(ac < 2 ? 2 : (st == 1 ? run_selftest(0) : (bf == 1 ? rc_b : (rf == 1 ? rc_r : 2))));
