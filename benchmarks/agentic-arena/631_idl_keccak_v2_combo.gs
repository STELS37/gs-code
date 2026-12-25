import std/idl_emitter
import std/keccak

// Pillar 5 Zero-MD: IDL target mask allowlist + Keccak-f[1600] state topology.
fn solve(full_mask:int, words:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = idl_target_mask_ok(16) == 0 && std_keccak_row_start(7) == 5 in
  (pos && neg) ? (full_mask + words + std_keccak_rounds()) : -1;
