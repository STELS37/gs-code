// Pure-GS zero-libc suite gate for test/pure-gs/ (10 domain cores)
// buf[0]=mode (0=verify_suite, 1=selftest)
// buf[1]=cores_ok (must be 10), buf[2]=dups (0), buf[3]=idn (0),
// buf[4]=sha_ok (1), buf[5]=new_c (0), buf[6]=new_bak (0)
fn tn_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn tn_eval(c: int, d: int, idn: int, sh: int, nc: int, nb: int) -> int =
  c != 10 ? 1001 :
  (d != 0 ? 1002 :
  (idn != 0 ? 1003 :
  (sh != 1 ? 1004 :
  (nc != 0 ? 1005 :
  (nb != 0 ? 1006 : 0)))));

fn test_non_c_master_gate(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let fc = tn_eval(
       ints_get(buf, 1, 0), ints_get(buf, 2, 1), ints_get(buf, 3, 1),
       ints_get(buf, 4, 0), ints_get(buf, 5, 1), ints_get(buf, 6, 1)) in
     fc == 0 ? tn_res(buf, 0, 10) : tn_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (tn_eval(10, 0, 0, 1, 0, 0) == 0 ? 1 : 0) +
              (tn_eval(9, 0, 0, 1, 0, 0) == 1001 ? 1 : 0) +
              (tn_eval(10, 1, 0, 1, 0, 0) == 1002 ? 1 : 0) +
              (tn_eval(10, 0, 0, 1, 1, 0) == 1005 ? 1 : 0) in
     ok == 4 ? tn_res(buf, 0, 10) : tn_res(buf, 1, ok)) :
  tn_res(buf, 2, -1));
