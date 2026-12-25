import std/base64

// RFC 4648 base64 length + standard/URL alphabet boundary witness.
fn solve(n:int, ch:int) -> int =
  let pos = std_base64_sextet_std(ch) == 0 && std_base64_sextet_url(ch) == 0 in
  let neg = std_base64_dec_max_len(0) == 0 in
  (pos && neg) ? std_base64_enc_len(n, 1) : -1;
