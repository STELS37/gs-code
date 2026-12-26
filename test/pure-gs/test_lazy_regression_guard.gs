// Pure-GS zero-libc guard for lazy-shared-branch-regression.gs & lazy-ternary-regression.gs
// buf[0]=mode (0=eval_lazy, 1=selftest), buf[1]=cond (0|1), buf[2]=denom (can be 0 if !cond)
// Verifies strict short-circuit ternary & shared-branch safety (zero div-by-zero).
fn lz_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn lz_safe_div(cond: int, num: int, den: int) -> int =
  cond == 0 ? 42 : (den == 0 ? -999 : num / den);

fn test_lazy_regression_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let c = ints_get(buf, 1, 0) in
     let d = ints_get(buf, 2, 0) in
     let v = lz_safe_div(c, 100, d) in
     v == -999 ? lz_res(buf, 1, 901) : lz_res(buf, 0, v)) :
  (mode == 1 ?
    (let ok = (lz_safe_div(0, 100, 0) == 42 ? 1 : 0) +
              (lz_safe_div(1, 100, 5) == 20 ? 1 : 0) +
              (lz_safe_div(1, 100, 0) == -999 ? 1 : 0) in
     ok == 3 ? lz_res(buf, 0, 3) : lz_res(buf, 1, ok)) :
  lz_res(buf, 2, -1));
