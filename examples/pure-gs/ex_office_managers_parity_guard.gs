// Pure-GS zero-libc guard for examples/zero-copy-frame-abi/test_office_managers_parity.sh
fn om_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn om_rc(v: int, mm: int, neg: int, f: int, sl: int, zl: int, det: int) -> int =
  (zl != 1 || det != 1) ? 401 :
  (neg != 4 ? 402 :
  ((f != 8 || sl != 16) ? 403 :
  (v < 120 ? 404 :
  (mm != 0 ? 405 : 0))));

fn ex_office_managers_parity_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let v = ints_get(buf, 1, -1) in
     let mm = ints_get(buf, 2, -1) in
     let neg = ints_get(buf, 3, -1) in
     let f = ints_get(buf, 4, -1) in
     let sl = ints_get(buf, 5, -1) in
     let zl = ints_get(buf, 6, -1) in
     let det = ints_get(buf, 7, -1) in
     let r = om_rc(v, mm, neg, f, sl, zl, det) in
     r == 0 ? om_res(buf, 0, v) : (r == 404 ? om_res(buf, 404, v) : (r == 405 ? om_res(buf, 405, mm) : om_res(buf, r, -1)))) :
  (mode == 1 ?
    (let ok = (om_rc(120, 0, 4, 8, 16, 1, 1) == 0 ? 1 : 0) +
              (om_rc(120, 0, 4, 8, 16, 0, 1) == 401 ? 1 : 0) +
              (om_rc(120, 0, 3, 8, 16, 1, 1) == 402 ? 1 : 0) +
              (om_rc(120, 0, 4, 9, 16, 1, 1) == 403 ? 1 : 0) +
              (om_rc(119, 0, 4, 8, 16, 1, 1) == 404 ? 1 : 0) +
              (om_rc(120, 1, 4, 8, 16, 1, 1) == 405 ? 1 : 0) in
     ok == 6 ? om_res(buf, 0, 6) : om_res(buf, 1, ok)) :
  om_res(buf, 2, -1));
