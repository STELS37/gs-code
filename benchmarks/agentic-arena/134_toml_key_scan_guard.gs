import std/toml_key_scan

// TOML v1.0 bare-key positive + fail-closed invalid-char guard.
fn solve(key_len:int, depth:int) -> int =
  let pos = tomlk_validate_key(key_len, depth, true) in
  let neg = tomlk_validate_key(key_len, depth, false) in
  (pos == 0 && neg == -2) ? (key_len + depth) : -1;
