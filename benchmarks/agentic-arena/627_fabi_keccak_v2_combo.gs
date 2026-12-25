import std/frame-abi
import std/keccak

// Pillar 5 ABI v2: Frame ABI v1 header + Keccak-f[1600] state topology.
fn solve(hdr_words:int, words:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = fabi_err_bad_version() == 2 && std_keccak_row_start(7) == 5 in
  (pos && neg) ? (hdr_words * 10 + 1 + words + std_keccak_rounds()) : -1;
