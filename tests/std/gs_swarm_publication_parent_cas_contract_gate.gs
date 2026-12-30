// tests/std/gs_swarm_publication_parent_cas_contract_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SWARM-PUBLICATION-PARENT-CAS-CONTRACT.

/// Evaluate strict compare-and-swap with ABA nonce and force-disabled guard.
fn swcas_eval(live_par: int, exp_par: int, live_gen: int, exp_gen: int, is_ff: int, force_flag: int) -> int =
  force_flag != 0 ? 0 :
  is_ff == 0 ? 0 :
  live_par != exp_par ? 0 :
  live_gen != exp_gen ? 0 :
  1;

/// Verify exact CAS passes and ABA, non-FF, mismatch, and force attempts fail closed.
fn main() -> int =
  swcas_eval(55, 55, 9, 9, 1, 0) != 1 ? 1 :
  swcas_eval(55, 56, 9, 9, 1, 0) != 0 ? 2 :
  swcas_eval(55, 55, 10, 9, 1, 0) != 0 ? 3 :
  swcas_eval(55, 55, 9, 9, 0, 0) != 0 ? 4 :
  swcas_eval(55, 55, 9, 9, 1, 1) != 0 ? 5 :
  0;
