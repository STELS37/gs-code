// Pure-GS zero-libc guard for linux_regions_core_harness/build.sh
// buf[0]=mode (0=check, 1=selftest), buf[1]=det_cmp_ok, buf[2]=zero_libc_ok,
// buf[3]=selftest_passed (>=6), buf[4]=selftest_rc (0)
fn lr_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn lr_eval(det: int, zl: int, sp: int, src: int) -> int =
  det != 1 ? 501 :
  (zl != 1 ? 502 :
  (src != 0 ? 503 :
  (sp < 6 ? 504 : 0)));

fn test_linux_regions_harness_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let sp = ints_get(buf, 3, 0) in
     let fc = lr_eval(ints_get(buf, 1, 0), ints_get(buf, 2, 0), sp, ints_get(buf, 4, 1)) in
     fc == 0 ? lr_res(buf, 0, sp) : lr_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (lr_eval(1, 1, 6, 0) == 0 ? 1 : 0) +
              (lr_eval(1, 1, 5, 0) == 504 ? 1 : 0) +
              (lr_eval(1, 0, 6, 0) == 502 ? 1 : 0) in
     ok == 3 ? lr_res(buf, 0, 3) : lr_res(buf, 1, ok)) :
  lr_res(buf, 2, -1));
