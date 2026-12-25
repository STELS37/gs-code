import std/scram

// SCRAM authentication FSM phase monotonicity + scratch budget invariant.
fn solve(p1:int, p3:int) -> int =
  let pos = std_scram_phase_first() == p1 && std_scram_phase_proof() == 2 && std_scram_phase_authenticated() == p3 in
  pos ? std_scram_scratch_words() : -1;
