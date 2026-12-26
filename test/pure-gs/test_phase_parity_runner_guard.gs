// Pure-GS zero-libc guard for verify_parity.py harness verdict
// buf[0]=mode (0=verdict, 1=selftest), buf[1]=total (>=1), buf[2]=passed,
// buf[3]=failed (==0), buf[4]=selftest_ok (1)
fn pr_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn pr_eval(tot: int, pas: int, fld: int, st: int) -> int =
  tot < 1 ? 811 :
  (st != 1 ? 812 :
  (fld != 0 ? 813 :
  (pas != tot ? 814 : 0)));

fn test_phase_parity_runner_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let tot = ints_get(buf, 1, 0) in
     let fc = pr_eval(tot, ints_get(buf, 2, 0), ints_get(buf, 3, 1), ints_get(buf, 4, 0)) in
     fc == 0 ? pr_res(buf, 0, tot) : pr_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (pr_eval(13, 13, 0, 1) == 0 ? 1 : 0) +
              (pr_eval(13, 12, 1, 1) == 813 ? 1 : 0) +
              (pr_eval(0, 0, 0, 1) == 811 ? 1 : 0) in
     ok == 3 ? pr_res(buf, 0, 3) : pr_res(buf, 1, ok)) :
  pr_res(buf, 2, -1));
