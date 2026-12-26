// Pure-GS zero-libc guard for examples/zero-copy-frame-abi/test_ledger_parity.sh
fn lg_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn lg_rc(v: int, mm: int, neg: int, f: int, sl: int, zl: int, det: int) -> int =
  (zl != 1 || det != 1) ? 201 :
  (neg != 4 ? 202 :
  ((f != 15 || sl != 30) ? 203 :
  (v < 120 ? 204 :
  (mm != 0 ? 205 : 0))));

fn ex_ledger_parity_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let v = ints_get(buf, 1, -1) in
     let mm = ints_get(buf, 2, -1) in
     let neg = ints_get(buf, 3, -1) in
     let f = ints_get(buf, 4, -1) in
     let sl = ints_get(buf, 5, -1) in
     let zl = ints_get(buf, 6, -1) in
     let det = ints_get(buf, 7, -1) in
     let r = lg_rc(v, mm, neg, f, sl, zl, det) in
     r == 0 ? lg_res(buf, 0, v) : (r == 204 ? lg_res(buf, 204, v) : (r == 205 ? lg_res(buf, 205, mm) : lg_res(buf, r, -1)))) :
  (mode == 1 ?
    (let ok = (lg_rc(120, 0, 4, 15, 30, 1, 1) == 0 ? 1 : 0) +
              (lg_rc(120, 0, 4, 15, 30, 0, 1) == 201 ? 1 : 0) +
              (lg_rc(120, 0, 3, 15, 30, 1, 1) == 202 ? 1 : 0) +
              (lg_rc(120, 0, 4, 16, 30, 1, 1) == 203 ? 1 : 0) +
              (lg_rc(119, 0, 4, 15, 30, 1, 1) == 204 ? 1 : 0) +
              (lg_rc(120, 1, 4, 15, 30, 1, 1) == 205 ? 1 : 0) in
     ok == 6 ? lg_res(buf, 0, 6) : lg_res(buf, 1, ok)) :
  lg_res(buf, 2, -1));
