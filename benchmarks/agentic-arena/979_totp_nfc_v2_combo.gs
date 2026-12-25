import std/totp
import std/unicode-nfc

// Arena v2 milestone (979_totp_nfc_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_totp_min_secret_len() + std_nfc_status_ok() + a + b;
