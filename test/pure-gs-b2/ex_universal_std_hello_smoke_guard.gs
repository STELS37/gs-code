// Pure-GS zero-libc guard for examples/universal-std-hello/smoke.sh
// buf[0]=mode (0=verify hash, 1=selftest), buf[1]=a, buf[2]=b, buf[3]=got
fn us_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn us_hash(a: int, b: int) -> int =
  let h0 = 7 * 131 + a + 17 in
  h0 * 131 + b + 17;

fn us_rc(a: int, b: int, got: int) -> int =
  (a < 0 || a > 10000 || b < 0 || b > 10000) ? 801 :
  (got != us_hash(a, b) ? 802 : 0);

fn ex_universal_std_hello_smoke_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let a = ints_get(buf, 1, -1) in
     let b = ints_get(buf, 2, -1) in
     let g = ints_get(buf, 3, -1) in
     let r = us_rc(a, b, g) in
     r == 801 ? us_res(buf, 801, -1) : us_res(buf, r, us_hash(a, b))) :
  (mode == 1 ?
    (let ok = (us_rc(42, 7, 127880) == 0 ? 1 : 0) +
              (us_rc(0, 0, 122371) == 0 ? 1 : 0) +
              (us_rc(-1, 7, 0) == 801 ? 1 : 0) +
              (us_rc(42, 7, 127881) == 802 ? 1 : 0) in
     ok == 4 ? us_res(buf, 0, 4) : us_res(buf, 1, ok)) :
  us_res(buf, 2, -1));
