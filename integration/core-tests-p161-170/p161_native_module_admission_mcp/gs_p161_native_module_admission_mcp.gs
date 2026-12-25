// Pure-GS contract for p161_native_module_admission_mcp (replaces gs_p161_native_module_admission_mcp.c)
// Return codes: 0 = accepted (modules=1 base=0 | modules=2 base=1 deps=1), 3 = rejected
fn p161_export_modules(rev:int, base:int, refreshed:int) -> int =
  (rev == 0 && base == 0) ? 0 :
  (rev == 1 && refreshed == 0) ? 3 :
  (rev == 1 && base != 1) ? 3 :
  (rev == 1 && refreshed != 0 && base == 1) ? 0 : 3;

fn gs_p161_native_module_admission_mcp() -> int =
  let c0 = p161_export_modules(0, 0, 0) == 0 ? 1 : 0 in
  let c1 = c0 + (p161_export_modules(1, 1, 0) == 3 ? 1 : 0) in
  let c2 = c1 + (p161_export_modules(1, 0, 1) == 3 ? 1 : 0) in
  let c3 = c2 + (p161_export_modules(1, 1, 1) == 0 ? 1 : 0) in
  let c4 = c3 + (p161_export_modules(2, 0, 0) == 3 ? 1 : 0) in
  c4 == 5 ? 0 : 3;
