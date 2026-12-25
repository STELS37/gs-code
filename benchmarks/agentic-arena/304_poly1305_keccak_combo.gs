import std/poly1305
import std/keccak

// Cross-module: RFC 8439 Poly1305 key/tag guard + Keccak-f[1600] state topology.
fn solve(klen:int, words:int) -> int =
  let pos = std_poly1305_params_ok(klen, 16) == 1 && std_keccak_state_words() == words && std_keccak_lanes() == 25 && std_keccak_rounds() == 24 in
  let neg = std_poly1305_params_ok(klen, 8) == 0 && std_keccak_row_start(7) == 5 in
  (pos && neg) ? (klen + 16 + words + std_keccak_rounds()) : -1;
