// Pure-GS zero-libc suite gate for tools/pure-gs/ (8 non-C script guards)
// buf[0]=mode (0=verify_suite, 1=selftest)
// buf[1]=guards_ok (must be 8), buf[2]=dups (must be 0),
// buf[3]=interp_dyn_needed (must be 0), buf[4]=sha_ok (must be 1),
// buf[5]=new_c (must be 0), buf[6]=new_bak (must be 0)
// Out: (0, 8) PASS | (1, fail_code) | (2, -1)
fn tm_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn tm_eval(g: int, d: int, idn: int, sh: int, nc: int, nb: int) -> int =
  g != 8 ? 901 :
  (d != 0 ? 902 :
  (idn != 0 ? 903 :
  (sh != 1 ? 904 :
  (nc != 0 ? 905 :
  (nb != 0 ? 906 : 0)))));

fn tools_non_c_master_gate(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let fc = tm_eval(
       ints_get(buf, 1, 0), ints_get(buf, 2, 1), ints_get(buf, 3, 1),
       ints_get(buf, 4, 0), ints_get(buf, 5, 1), ints_get(buf, 6, 1)) in
     fc == 0 ? tm_res(buf, 0, 8) : tm_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (tm_eval(8, 0, 0, 1, 0, 0) == 0 ? 1 : 0) +
              (tm_eval(7, 0, 0, 1, 0, 0) == 901 ? 1 : 0) +
              (tm_eval(8, 1, 0, 1, 0, 0) == 902 ? 1 : 0) +
              (tm_eval(8, 0, 0, 1, 1, 0) == 905 ? 1 : 0) in
     ok == 4 ? tm_res(buf, 0, 8) : tm_res(buf, 1, ok)) :
  tm_res(buf, 2, -1));
