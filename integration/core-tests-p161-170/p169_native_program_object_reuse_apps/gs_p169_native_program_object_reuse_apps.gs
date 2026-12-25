// Pure-GS contract for p169_native_program_object_reuse_apps (replaces gs_p169_native_program_object_reuse_apps.c)
// transport: 1=dag, 2=objects, 3=source, other=invalid
fn p169_verify_ctx_ok(tr:int, req_expr:int, tampered:int) -> bool =
  (req_expr == 0 || req_expr == 1) &&
  (tampered == 0 || tampered == 1) &&
  tampered == 0 &&
  !(tr == 3 && req_expr == 1) &&
  (tr >= 1 && tr <= 3);

fn gs_p169_native_program_object_reuse_apps() -> int =
  let c0 = p169_verify_ctx_ok(1, 1, 0) ? 1 : 0 in
  let c1 = c0 + (p169_verify_ctx_ok(2, 1, 0) ? 1 : 0) in
  let c2 = c1 + (p169_verify_ctx_ok(3, 0, 0) ? 1 : 0) in
  let c3 = c2 + (!p169_verify_ctx_ok(3, 1, 0) ? 1 : 0) in
  let c4 = c3 + (!p169_verify_ctx_ok(1, 0, 1) ? 1 : 0) in
  let c5 = c4 + (!p169_verify_ctx_ok(4, 0, 0) && !p169_verify_ctx_ok(1, 2, 0) ? 1 : 0) in
  c5 == 6 ? 0 : 3;
