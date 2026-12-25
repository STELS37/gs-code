// Pure-GS contract for p146_native_arithmetic_cost (replaces gs_p146_native_arithmetic_cost.c)
fn p146_mul_cost(wa:int, wb:int) -> int =
  (wa <= 0 || wb <= 0) ? -1 : wa * wb;

// obj: 1=mem, 2=time; returns 1=schoolbook, 2=karatsuba, 3=err
fn p146_select_impl(w:int, obj:int) -> int =
  w <= 0 ? 3 :
  obj == 1 ? 1 :
  obj == 2 ? (w >= 256 ? 2 : 1) : 3;

fn gs_p146_native_arithmetic_cost() -> int =
  let c0 = p146_mul_cost(32, 64) == 2048 && p146_mul_cost(0, 64) == -1 && p146_mul_cost(32, -1) == -1 ? 1 : 0 in
  let c1 = c0 + (p146_select_impl(512, 1) == 1 && p146_select_impl(256, 2) == 2 && p146_select_impl(128, 2) == 1 ? 1 : 0) in
  let c2 = c1 + (p146_select_impl(0, 2) == 3 && p146_select_impl(256, 9) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
