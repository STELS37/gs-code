import std/utf16
import std/aes-gcm

// Arena v2 milestone (995_utf16_aesgcm_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  (utf16_max_cp() & 255) + std_gcm_header_words() + a + b;
