import std/bindgen_unix_sock
import std/adler32

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + Adler-32 modulus.
fn solve(path_len:int, mod_val:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && std_adler32_mod() == mod_val && std_adler32_init() == 1 in
  let neg = busock_flags_safe(0) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + mod_val + std_adler32_init()) : -1;
