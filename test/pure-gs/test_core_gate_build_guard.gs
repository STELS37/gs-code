// Pure-GS zero-libc guard for test/zero-libc-core-suites/gate/build.sh
// buf[0]=mode (0=check, 1=selftest), buf[1]=det, buf[2]=interp, buf[3]=dyn,
// buf[4]=needed, buf[5]=oracle_ok
fn cg_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn cg_eval(det: int, i: int, d: int, n: int, ok: int) -> int =
  det != 1 ? 401 :
  ((i != 0 || d != 0 || n != 0) ? 402 :
  (ok != 1 ? 403 : 0));

fn test_core_gate_build_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let fc = cg_eval(ints_get(buf, 1, 0), ints_get(buf, 2, 1), ints_get(buf, 3, 1),
                      ints_get(buf, 4, 1), ints_get(buf, 5, 0)) in
     fc == 0 ? cg_res(buf, 0, 4001) : cg_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (cg_eval(1, 0, 0, 0, 1) == 0 ? 1 : 0) +
              (cg_eval(0, 0, 0, 0, 1) == 401 ? 1 : 0) +
              (cg_eval(1, 1, 0, 0, 1) == 402 ? 1 : 0) in
     ok == 3 ? cg_res(buf, 0, 3) : cg_res(buf, 1, ok)) :
  cg_res(buf, 2, -1));
