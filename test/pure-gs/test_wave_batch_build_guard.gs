// Pure-GS zero-libc guard for wave-76-80..wave-101-110/build_all.sh
// buf[0]=mode (0=check, 1=selftest), buf[1]=expected_suites (>=1),
// buf[2]=built_ok, buf[3]=det_ok, buf[4]=zero_libc_ok, buf[5]=oracle_ok
fn wb_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn wb_eval(exp: int, built: int, det: int, zl: int, ok: int) -> int =
  exp < 1 ? 601 :
  (built != exp ? 602 :
  (det != exp ? 603 :
  (zl != exp ? 604 :
  (ok != exp ? 605 : 0))));

fn test_wave_batch_build_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let exp = ints_get(buf, 1, 0) in
     let fc = wb_eval(exp, ints_get(buf, 2, 0), ints_get(buf, 3, 0),
                      ints_get(buf, 4, 0), ints_get(buf, 5, 0)) in
     fc == 0 ? wb_res(buf, 0, exp) : wb_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (wb_eval(10, 10, 10, 10, 10) == 0 ? 1 : 0) +
              (wb_eval(10, 9, 10, 10, 10) == 602 ? 1 : 0) +
              (wb_eval(10, 10, 10, 9, 10) == 604 ? 1 : 0) in
     ok == 3 ? wb_res(buf, 0, 3) : wb_res(buf, 1, ok)) :
  wb_res(buf, 2, -1));
