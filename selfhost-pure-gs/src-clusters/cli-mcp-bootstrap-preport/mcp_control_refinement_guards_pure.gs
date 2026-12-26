// Pure-GS port of src/mcp-stdio.mjs:11486-11585 (W254)
// Guarded control equality, scalar control refinement witnesses & difference-certificate gates

fn equal_swap_allowed(op_code: int) -> int =
  (op_code >= 1 && op_code <= 4) ? 1 : 0;

fn equal_flip_pair(a_op: int, b_op: int) -> int =
  ((a_op == 3 && b_op == 6) || (a_op == 6 && b_op == 3) || (a_op == 4 && b_op == 5) || (a_op == 5 && b_op == 4)) ? 1 : 0;

fn refinement_witness_route(exact_eq: int, comm_eq: int, guarded_eq: int) -> int =
  exact_eq != 0 ? 1 :
  comm_eq != 0 ? 2 :
  guarded_eq != 0 ? 3 :
  4;

fn diff_cert_needed(has_cmp: int, all_leaves_zero: int) -> int =
  (has_cmp == 0 || all_leaves_zero == 0) ? 1 : 0;

fn proof_verify_gate(proof_proven: int, cert_verified: int, cert_proven: int) -> int =
  proof_proven == 0 ? 9501 :
  (cert_verified == 0 || cert_proven == 0) ? 9502 :
  1;

fn verify_machine_mode(is_arith_region: int) -> int =
  is_arith_region != 0 ? 1 : 2;

fn equal_dispatch_kind(same_ref: int, same_type: int, a_kind: int, b_kind: int) -> int =
  same_ref != 0 ? 1 :
  same_type == 0 ? 0 :
  a_kind != b_kind ? 0 :
  a_kind == 1 ? 2 :
  a_kind == 2 ? 3 :
  4;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? equal_swap_allowed(a1) :
  op == 2 ? equal_flip_pair(a1, a2) :
  op == 3 ? refinement_witness_route(a1, a2, a3) :
  op == 4 ? diff_cert_needed(a1, a2) :
  op == 5 ? proof_verify_gate(a1, a2, a3) :
  op == 6 ? verify_machine_mode(a1) :
  op == 7 ? equal_dispatch_kind(a1, a2, a3, a4) :
  9999;
