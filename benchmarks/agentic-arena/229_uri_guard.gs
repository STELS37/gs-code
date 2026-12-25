import std/uri

// URI byte safety allowlist + backslash/ctrl reject witness.
fn solve(ch:int, max_l:int) -> int =
  let pos = std_uri_byte_safe(ch) == 1 && std_uri_max_len() == max_l && std_uri_err_ok() == 0 in
  let neg = std_uri_byte_safe(92) == 0 && std_uri_byte_safe(10) == 0 in
  (pos && neg) ? (ch + max_l) : -1;
