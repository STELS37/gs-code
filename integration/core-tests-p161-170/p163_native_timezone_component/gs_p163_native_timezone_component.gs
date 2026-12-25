// Pure-GS contract for p163_native_timezone_component (replaces gs_p163_native_timezone_component.c)
fn p163_link_reuse(reused:int, added:int) -> int =
  reused <= 0 ? 3 : added != 1 ? 3 : 0;

// name_code: 1 = tz_next_daily (ERR_SRC_LEAK), else canonical
fn p163_check_name(name_code:int) -> int =
  name_code == 1 ? 3 : 0;

fn gs_p163_native_timezone_component() -> int =
  let c0 = p163_link_reuse(1, 1) == 0 ? 1 : 0 in
  let c1 = c0 + (p163_link_reuse(0, 1) == 3 ? 1 : 0) in
  let c2 = c1 + (p163_link_reuse(2, 2) == 3 ? 1 : 0) in
  let c3 = c2 + (p163_check_name(1) == 3 && p163_check_name(2) == 0 ? 1 : 0) in
  c3 == 4 ? 0 : 3;
