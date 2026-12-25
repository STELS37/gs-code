import std/bindgen_http_json
import std/pbkdf2

// Pillar 5 ABI v2 (762_bhttp_pbkdf2_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bhttp_content_len_ok(a) == 1 && std_pbkdf2_params_ok(a, b) == 1 in
  let neg = bhttp_content_len_ok(-1) == 0 && std_pbkdf2_params_ok(-1, b) == 0 in
  (pos && neg) ? (a + b + std_pbkdf2_blocks_needed(b) + bhttp_target_id()) : -1;
