// Pure-GS zero-libc guard for tools/gs-symbol-store/build.sh
// buf[0]=mode (0=det_gate, 1=selftest)
// buf[1]=core_det (1), buf[2]=kernel_det (1), buf[3]=cas_det (1),
// buf[4]=subkernels_det (1), buf[5]=oracle_exec (1), buf[6]=zero_libc_all (1)
// Out: (0, 5001) PASS | (1, fail_code) | (2, -1)
fn ssb_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn ssb_eval(cd: int, kd: int, casd: int, sd: int, oe: int, zl: int) -> int =
  oe != 1 ? 501 :
  (cd != 1 ? 502 :
  (kd != 1 ? 503 :
  (casd != 1 ? 504 :
  (sd != 1 ? 505 :
  (zl != 1 ? 506 : 0)))));

fn tools_gs_symstore_build_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let fc = ssb_eval(
       ints_get(buf, 1, 0), ints_get(buf, 2, 0), ints_get(buf, 3, 0),
       ints_get(buf, 4, 0), ints_get(buf, 5, 0), ints_get(buf, 6, 0)) in
     fc == 0 ? ssb_res(buf, 0, 5001) : ssb_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (ssb_eval(1, 1, 1, 1, 1, 1) == 0 ? 1 : 0) +
              (ssb_eval(0, 1, 1, 1, 1, 1) == 502 ? 1 : 0) +
              (ssb_eval(1, 1, 0, 1, 1, 1) == 504 ? 1 : 0) in
     ok == 3 ? ssb_res(buf, 0, 3) : ssb_res(buf, 1, ok)) :
  ssb_res(buf, 2, -1));
