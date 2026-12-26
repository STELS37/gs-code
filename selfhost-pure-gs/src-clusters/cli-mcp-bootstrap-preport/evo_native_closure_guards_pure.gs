// Pure-GS zero-libc port of src/evolution.mjs new-URL & nativeModuleClosure guards (W97).
// Mirrors lines 4108-4216. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (op, a0, a1, a2, a3, a4, a5, a6)

fn new_url_comma_guard(p_depth:int, b_depth:int, br_depth:int, seen_count:int) -> int =
  (p_depth == 1 && b_depth == 0 && br_depth == 0) ? (seen_count == 0 ? 1 : 2) : 0;

fn import_meta_url_guard(comma_gt_0:int, close_eq_p6:int, meta_seq_ok:int, is_i4_str:int, starts_dot:int) -> int =
  (comma_gt_0 != 0 && close_eq_p6 != 0 && meta_seq_ok != 0) ?
    (is_i4_str != 0 ? (starts_dot != 0 ? 1 : 0) : 2) : 0;

fn root_boundary_guard(is_dotdot:int, starts_dotdot_slash:int, is_abs:int) -> int =
  (is_dotdot != 0 || starts_dotdot_slash != 0 || is_abs != 0) ? 301 : 0;

fn closure_reuse_guard(has_prior:int, digest_eq:int, arrays_ok:int, opaque_bool:int) -> int =
  (has_prior != 0 && digest_eq != 0 && arrays_ok != 0 && opaque_bool != 0) ? 1 : 0;

fn closure_mode_guard(opaque_imports_len:int, opaque_resources_len:int) -> int =
  (opaque_imports_len > 0 || opaque_resources_len > 0) ? 1 : 0;

fn brace_eof_guard(brace_stack_len:int) -> int =
  brace_stack_len != 0 ? 601 : 0;

fn main(op:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int) -> int =
  op == 1 ? new_url_comma_guard(a0, a1, a2, a3) :
  (op == 2 ? import_meta_url_guard(a0, a1, a2, a3, a4) :
  (op == 3 ? root_boundary_guard(a0, a1, a2) :
  (op == 4 ? closure_reuse_guard(a0, a1, a2, a3) :
  (op == 5 ? closure_mode_guard(a0, a1) :
  (op == 6 ? brace_eof_guard(a0) : 999)))));
