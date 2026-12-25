import std/chacha20

// RFC 8439 ChaCha20 key/nonce/rounds positive + short key fail-closed guard.
fn solve(key_len:int, nonce_len:int) -> int =
  let pos = std_chacha20_params_ok(key_len, nonce_len, 0) == 1 && std_chacha20_blocks_needed(128) == 2 in
  let neg = std_chacha20_params_ok(16, nonce_len, 0) == 0 in
  (pos && neg) ? (key_len + nonce_len + std_chacha20_rounds()) : -1;
