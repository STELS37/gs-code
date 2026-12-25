import std/service_descriptor
import std/keccak

// Pillar 5 Zero-MD: GSD4 service descriptor + Keccak-f[1600] state topology.
fn solve(max_bytes:int, words:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = std_keccak_row_start(7) == 5 in
  (pos && neg) ? (max_bytes + words + std_keccak_rounds()) : -1;
