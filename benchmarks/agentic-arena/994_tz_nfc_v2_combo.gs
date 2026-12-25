import std/timezone
import std/unicode-nfc

// Arena v2 milestone (994_tz_nfc_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_tz_meta_words() + std_nfc_status_ok() + a + b;
