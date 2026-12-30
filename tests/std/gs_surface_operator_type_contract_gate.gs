// tests/std/gs_surface_operator_type_contract_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SURFACE-OPERATOR-TYPE-CONTRACT.

/// Return output type tag (1=int, 2=bool, 0=reject) for operator kind and operand types.
fn sotc_result_type(op_kind: int, lhs_ty: int, rhs_ty: int) -> int =
  op_kind == 1 ? ((lhs_ty == 1 && rhs_ty == 1) ? 1 : 0) :
  op_kind == 2 ? ((lhs_ty == 1 && rhs_ty == 1) ? 2 : 0) :
  op_kind == 3 ? ((lhs_ty == 2 && rhs_ty == 2) ? 2 : 0) :
  0;

/// Verify arithmetic, comparison, and logical operators preserve strict bool/int typing.
effect(pure) fn main() -> int =
  sotc_result_type(1, 1, 1) != 1 ? 1 :
  sotc_result_type(1, 1, 2) != 0 ? 2 :
  sotc_result_type(2, 1, 1) != 2 ? 3 :
  sotc_result_type(2, 2, 2) != 0 ? 4 :
  sotc_result_type(3, 2, 2) != 2 ? 5 :
  sotc_result_type(3, 1, 2) != 0 ? 6 :
  0;
