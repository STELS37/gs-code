import std/chacha20
import std/keccak

// Cross-module: RFC 8439 ChaCha20 param guard + Keccak-f[1600] state topology.
fn solve(klen:int, words:int) -> int =
  let pos = std_chacha20_params_ok(klen, 12, 0) == 1 && std_keccak_state_words() == words && std_keccak_lanes() == 25 && std_keccak_rounds() == 24 in
  let neg = std_chacha20_params_ok(16, 12, 0) == 0 && std_keccak_row_start(7) == 5 in
  (pos && neg) ? (klen + 12 + std_chacha20_rounds() + words + std_keccak_rounds()) : -1;
