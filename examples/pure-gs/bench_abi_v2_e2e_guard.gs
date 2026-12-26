// Pure-GS zero-libc guard for benchmarks/agentic-arena/abi-v2-real-e2e/run_abi_v2_real_e2e.sh
fn ab_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn ab_rc(ok: int, zl: int, p: int, tot: int, fail: int) -> int =
  ok != 1 ? 701 :
  (zl != 1 ? 702 :
  ((tot <= 0 || p != tot) ? 703 :
  (fail != 0 ? 704 : 0)));

fn bench_abi_v2_e2e_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let ok = ints_get(buf, 1, -1) in
     let zl = ints_get(buf, 2, -1) in
     let p = ints_get(buf, 3, -1) in
     let tot = ints_get(buf, 4, -1) in
     let f = ints_get(buf, 5, -1) in
     let r = ab_rc(ok, zl, p, tot, f) in
     r == 0 ? ab_res(buf, 0, p) : (r == 703 ? ab_res(buf, 703, p) : (r == 704 ? ab_res(buf, 704, f) : ab_res(buf, r, -1)))) :
  (mode == 1 ?
    (let s = (ab_rc(1, 1, 12, 12, 0) == 0 ? 1 : 0) +
             (ab_rc(0, 1, 12, 12, 0) == 701 ? 1 : 0) +
             (ab_rc(1, 0, 12, 12, 0) == 702 ? 1 : 0) +
             (ab_rc(1, 1, 11, 12, 0) == 703 ? 1 : 0) +
             (ab_rc(1, 1, 12, 12, 1) == 704 ? 1 : 0) in
     s == 5 ? ab_res(buf, 0, 5) : ab_res(buf, 1, s)) :
  ab_res(buf, 2, -1));
