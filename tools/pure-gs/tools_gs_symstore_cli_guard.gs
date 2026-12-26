// Pure-GS zero-libc guard for tools/gs-symbol-store/gs-symbol-store.sh
// buf[0]=mode (0=cli_check, 1=selftest)
// buf[1]=core_exec (1), buf[2]=kernel_exec (1), buf[3]=dangling_idx_flag (0=ok),
// buf[4]=idx_path_nonempty (1), buf[5]=idx_exists_nonempty (1)
// Out: (0, 6001) PASS | (1, fail_code) | (2, -1)
fn ssc_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn ssc_eval(ce: int, ke: int, dang: int, ne: int, ex: int) -> int =
  ce != 1 ? 601 :
  (ke != 1 ? 602 :
  (dang != 0 ? 603 :
  (ne != 1 ? 604 :
  (ex != 1 ? 605 : 0))));

fn tools_gs_symstore_cli_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let fc = ssc_eval(
       ints_get(buf, 1, 0), ints_get(buf, 2, 0), ints_get(buf, 3, 1),
       ints_get(buf, 4, 0), ints_get(buf, 5, 0)) in
     fc == 0 ? ssc_res(buf, 0, 6001) : ssc_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (ssc_eval(1, 1, 0, 1, 1) == 0 ? 1 : 0) +
              (ssc_eval(1, 1, 1, 1, 1) == 603 ? 1 : 0) +
              (ssc_eval(1, 1, 0, 1, 0) == 605 ? 1 : 0) in
     ok == 3 ? ssc_res(buf, 0, 3) : ssc_res(buf, 1, ok)) :
  ssc_res(buf, 2, -1));
