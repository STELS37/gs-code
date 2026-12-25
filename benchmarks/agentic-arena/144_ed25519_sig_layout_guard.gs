import std/ed25519_sig_layout

// RFC 8032 Ed25519 signature layout positive + fail-closed non-canonical S guard.
fn solve(sig_len:int, s_top_byte:int) -> int =
  let pos = ed25519_validate_layout(32, sig_len, s_top_byte, false) in
  let neg = ed25519_validate_layout(32, sig_len, 20, false) in
  (pos == 0 && neg == -3) ? (sig_len + s_top_byte) : -1;
