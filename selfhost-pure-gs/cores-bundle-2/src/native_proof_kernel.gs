// Pure-GS decision/gate kernel extracted from:
//   /srv/projects/gs-code/src/native-proof.mjs (310,624 B, 5,669 lines)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc, seccomp-BPF).
//
// op == 1: semanticFactBackend(facts, view)
//   a1=direct(0=undef, 1=native, 2=z3), a2=clauses_len,
//   a3=all_clauses_present(0/1), a4=any_clause_z3(0/1)
//   Returns: 0=undef, 1=native, 2=z3
//
// op == 2: establishedCallSafety(proof)
//   a1=status(0=other, 1=proven, 2=unchecked),
//   a2=call_safety(0=other, 1=proven),
//   a3=postconditions
//   Returns: 1=established, 0=not_established
//
// op == 3: obligationResultGate (lines 2782-2800 / 3002-3011)
//   a1=finite_proven(0/1), a2=obs_proven(0/1),
//   a3=check_domain(0/1), a4=domain_status(0=unknown, 1=sat, 2=unsat),
//   a5=solver_status(0=unknown, 1=sat, 2=unsat),
//   a6=kind(0=goal, 1=equiv)
//   Returns: 10=PROVEN_FINITE, 11=PROVEN_OBS, 12=CLAIM_PROVEN,
//            13=CLAIM_PRESERVED, 20=FAILED, 21=CHANGED,
//            30=UNREACHABLE, 40=UNKNOWN
//
// op == 4: preservation / sampling gate (lines 3579-3590 / 3650-3652)
//   a1=0 (preservation): a2=proof_proven(0/1), a3=same_expr_or_word(0/1), a4=has_witness(0/1)
//     Returns: 1=PRESERVED_PROOF, 2=PRESERVED_EQ, 3=CHANGED, 0=UNKNOWN
//   a1=1 (sampling): a2=checked, a3=target, a4=any_unsat(0/1)
//     Returns: 2=REJECTED, 1=PASSED, 0=PENDING

fn np_fact_backend(direct: int, clauses_len: int, all_present: int, any_z3: int) -> int =
  direct == 1 ? 1 :
  clauses_len > 0 && all_present == 1 ? (any_z3 == 1 ? 2 : 1) :
  direct;

fn np_call_safety(status: int, call_safe: int, postconditions: int) -> int =
  status == 1 || (status == 2 && call_safe == 1 && postconditions == 0) ? 1 : 0;

fn np_obligation_gate(
  finite_ok: int, obs_ok: int, check_dom: int,
  dom_status: int, solver_status: int, kind: int
) -> int =
  finite_ok == 1 ? 10 :
  obs_ok == 1 ? 11 :
  check_dom == 1 && dom_status == 2 ? 30 :
  check_dom == 1 && dom_status != 1 ? 40 :
  solver_status == 1 ? (kind == 0 ? 20 : 21) :
  solver_status != 2 ? 40 :
  kind == 0 ? 12 : 13;

fn np_aux_gate(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (
    a2 == 1 ? 1 :
    a3 == 1 ? 2 :
    a4 == 1 ? 3 : 0
  ) :
  sub == 1 ? (
    a4 == 1 ? 2 :
    a2 >= a3 && a3 >= 0 ? 1 : 0
  ) : -1;

fn native_proof_kernel(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? np_fact_backend(a1, a2, a3, a4) :
  op == 2 ? np_call_safety(a1, a2, a3) :
  op == 3 ? np_obligation_gate(a1, a2, a3, a4, a5, a6) :
  op == 4 ? np_aux_gate(a1, a2, a3, a4) :
  -2;
