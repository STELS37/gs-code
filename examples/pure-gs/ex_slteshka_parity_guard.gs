// Pure-GS zero-libc guard for examples/zero-copy-frame-abi/test_slteshka_parity.sh
/// Write status code rc and value v1 into the result buffer buf.
fn sl_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

/// Combine Slteshka parity guard booleans into a single pass/fail return code.
fn sl_rc(v: int, mm: int, neg: int, f: int, zl: int, det: int) -> int =
  (zl != 1 || det != 1) ? 501 :
  (neg != 4 ? 502 :
  (f < 8 ? 503 :
  (v < 120 ? 504 :
  (mm != 0 ? 505 : 0))));

/// Execute the Slteshka example parity guard over buffer buf.
fn ex_slteshka_parity_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let v = ints_get(buf, 1, -1) in
     let mm = ints_get(buf, 2, -1) in
     let neg = ints_get(buf, 3, -1) in
     let f = ints_get(buf, 4, -1) in
     let zl = ints_get(buf, 5, -1) in
     let det = ints_get(buf, 6, -1) in
     let r = sl_rc(v, mm, neg, f, zl, det) in
     r == 0 ? sl_res(buf, 0, v) : (r == 504 ? sl_res(buf, 504, v) : (r == 505 ? sl_res(buf, 505, mm) : sl_res(buf, r, -1)))) :
  (mode == 1 ?
    (let ok = (sl_rc(120, 0, 4, 8, 1, 1) == 0 ? 1 : 0) +
              (sl_rc(120, 0, 4, 8, 0, 1) == 501 ? 1 : 0) +
              (sl_rc(120, 0, 3, 8, 1, 1) == 502 ? 1 : 0) +
              (sl_rc(120, 0, 4, 7, 1, 1) == 503 ? 1 : 0) +
              (sl_rc(119, 0, 4, 8, 1, 1) == 504 ? 1 : 0) +
              (sl_rc(120, 1, 4, 8, 1, 1) == 505 ? 1 : 0) in
     ok == 6 ? sl_res(buf, 0, 6) : sl_res(buf, 1, ok)) :
  sl_res(buf, 2, -1));
