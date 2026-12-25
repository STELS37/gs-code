import std/bindgen_c_ffi
import std/keccak

// Pillar 5 ABI v2: C FFI pointer alignment + Keccak-f[1600] state topology.
fn solve(addr:int, words:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && std_keccak_row_start(7) == 5 in
  (pos && neg) ? (addr + 16 + words + std_keccak_rounds()) : -1;
