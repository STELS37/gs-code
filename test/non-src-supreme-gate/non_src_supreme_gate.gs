// Pure-GS zero-libc supreme acceptance gate for all 4 closed non-src suites:
//   tools/pure-gs/ (9 ELFs, 8 cores), test/pure-gs/ (11 ELFs, 10 cores),
//   test/pure-gs-b2/ (11 ELFs, 10 cores), examples/pure-gs/ (11 ELFs, 10 cores)
// buf[0]=mode (0=verify_supreme, 1=selftest, 2=suite_count)
// buf[1]=tools_ok, buf[2]=test_b1_ok, buf[3]=test_b2_ok, buf[4]=examples_ok
// buf[5]=total_elfs (42), buf[6]=total_sha_ok (84), buf[7]=new_c (0), buf[8]=new_bak (0)
// Out: (0, 42) PASS | (1, fail_code 1101..1108) | (2, -1)
fn ns_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn ns_sum(s1: int, s2: int, s3: int, s4: int) -> int =
  (s1 == 1 ? 1 : 0) + (s2 == 1 ? 1 : 0) + (s3 == 1 ? 1 : 0) + (s4 == 1 ? 1 : 0);

fn ns_eval(s1: int, s2: int, s3: int, s4: int, elfs: int, shas: int, nc: int, nb: int) -> int =
  s1 != 1 ? 1101 :
  (s2 != 1 ? 1102 :
  (s3 != 1 ? 1103 :
  (s4 != 1 ? 1104 :
  (elfs != 42 ? 1105 :
  (shas != 84 ? 1106 :
  (nc != 0 ? 1107 :
  (nb != 0 ? 1108 : 0)))))));

fn non_src_supreme_gate(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  let s1 = ints_get(buf, 1, 0) in
  let s2 = ints_get(buf, 2, 0) in
  let s3 = ints_get(buf, 3, 0) in
  let s4 = ints_get(buf, 4, 0) in
  mode == 0 ?
    (let fc = ns_eval(
       s1, s2, s3, s4,
       ints_get(buf, 5, 0), ints_get(buf, 6, 0),
       ints_get(buf, 7, 1), ints_get(buf, 8, 1)) in
     fc == 0 ? ns_res(buf, 0, 42) : ns_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (ns_eval(1, 1, 1, 1, 42, 84, 0, 0) == 0 ? 1 : 0) +
              (ns_eval(0, 1, 1, 1, 42, 84, 0, 0) == 1101 ? 1 : 0) +
              (ns_eval(1, 0, 1, 1, 42, 84, 0, 0) == 1102 ? 1 : 0) +
              (ns_eval(1, 1, 0, 1, 42, 84, 0, 0) == 1103 ? 1 : 0) +
              (ns_eval(1, 1, 1, 0, 42, 84, 0, 0) == 1104 ? 1 : 0) +
              (ns_eval(1, 1, 1, 1, 41, 84, 0, 0) == 1105 ? 1 : 0) +
              (ns_eval(1, 1, 1, 1, 42, 83, 0, 0) == 1106 ? 1 : 0) +
              (ns_eval(1, 1, 1, 1, 42, 84, 1, 0) == 1107 ? 1 : 0) +
              (ns_eval(1, 1, 1, 1, 42, 84, 0, 1) == 1108 ? 1 : 0) in
     ok == 9 ? ns_res(buf, 0, 9) : ns_res(buf, 1, ok)) :
  (mode == 2 ? ns_res(buf, 0, ns_sum(s1, s2, s3, s4)) : ns_res(buf, 2, -1)));
