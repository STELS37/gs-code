import std/keccak

// Keccak-f[1600] state topology (words/lanes/rounds/row-start).
fn solve(words:int, rounds:int) -> int =
  let pos = std_keccak_state_words() == words && std_keccak_lanes() == 25 && std_keccak_rounds() == rounds in
  let row = std_keccak_row_start(7) == 5 in
  (pos && row) ? (words + rounds) : -1;
