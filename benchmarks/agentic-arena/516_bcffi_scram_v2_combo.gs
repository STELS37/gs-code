import std/bindgen_c_ffi
import std/scram

// Pillar 5 ABI v2: C FFI pointer alignment + SCRAM phase monotonicity FSM.
fn solve(addr:int, proof_ph:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_scram_phase_proof() == proof_ph && std_scram_scratch_words() > 0 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 in
  (pos && neg) ? (addr + 16 + proof_ph) : -1;
