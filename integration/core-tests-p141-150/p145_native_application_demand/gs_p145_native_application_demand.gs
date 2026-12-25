// Pure-GS contract for p145_native_application_demand (replaces gs_p145_native_application_demand.c)
fn p145_viewport(lo:int, hi:int) -> int =
  (lo < 0 || hi < lo) ? 3 : 0;

// mode: 1=omit_wire, 2=full
fn p145_projection(mode:int) -> int =
  (mode == 1 || mode == 2) ? 0 : 3;

fn gs_p145_native_application_demand() -> int =
  let c0 = p145_viewport(0, 10) == 0 && p145_viewport(5, 5) == 0 ? 1 : 0 in
  let c1 = c0 + (p145_viewport(-1, 10) == 3 && p145_viewport(10, 5) == 3 ? 1 : 0) in
  let c2 = c1 + (p145_projection(1) == 0 && p145_projection(2) == 0 && p145_projection(9) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
