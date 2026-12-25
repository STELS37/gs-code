import std/cli
import std/ed25519_sig_layout

// Arena v2 expansion (874_cli_ed25519_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ck = std_cli_argc_ok(a) == 1 && std_cli_arg_len_ok(b) == 1 && std_cli_is_flag_char(97) == 1 && std_cli_seen_before(10, 1) == 1 && std_cli_seen_before(10, 0) == 0 in
  let ek = ed25519_validate_layout(a, b, 15, false) == 0 && ed25519_validate_layout(a, b, 17, false) == -3 && ed25519_validate_layout(a, b, 1, true) == -4 in
  (ck && ek) ? (a + b + ed25519_max_top_byte()) : -1;
