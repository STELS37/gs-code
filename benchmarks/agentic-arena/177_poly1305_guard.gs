import std/poly1305

// RFC 8439 Poly1305 key/tag contract positive + short tag fail-closed guard.
fn solve(key_len:int, tag_len:int) -> int =
  let pos = std_poly1305_params_ok(key_len, tag_len) == 1 && std_poly1305_blocks_for_len(48) == 3 in
  let neg = std_poly1305_params_ok(key_len, 8) == 0 in
  (pos && neg) ? (key_len + tag_len) : -1;
