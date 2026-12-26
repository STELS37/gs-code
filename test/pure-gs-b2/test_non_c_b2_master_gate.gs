// Pure-GS zero-libc suite gate for test/pure-gs-b2/ (10 domain cores)
// buf[0]=mode (0=gate, 1=count), buf[1..10]=pass flags (1=PASS)
fn mg_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn mg_sum(buf: ints) -> int =
  (ints_get(buf, 1, 0) == 1 ? 1 : 0) +
  (ints_get(buf, 2, 0) == 1 ? 1 : 0) +
  (ints_get(buf, 3, 0) == 1 ? 1 : 0) +
  (ints_get(buf, 4, 0) == 1 ? 1 : 0) +
  (ints_get(buf, 5, 0) == 1 ? 1 : 0) +
  (ints_get(buf, 6, 0) == 1 ? 1 : 0) +
  (ints_get(buf, 7, 0) == 1 ? 1 : 0) +
  (ints_get(buf, 8, 0) == 1 ? 1 : 0) +
  (ints_get(buf, 9, 0) == 1 ? 1 : 0) +
  (ints_get(buf, 10, 0) == 1 ? 1 : 0);

fn test_non_c_b2_master_gate(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  let ok = mg_sum(buf) in
  mode == 0 ? (ok == 10 ? mg_res(buf, 0, 10) : mg_res(buf, 1, ok)) :
  (mode == 1 ? mg_res(buf, 0, ok) : mg_res(buf, 2, -1));
