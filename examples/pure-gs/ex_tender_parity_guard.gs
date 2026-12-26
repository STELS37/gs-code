// Pure-GS zero-libc guard for examples/zero-copy-frame-abi/test_tender_parity.sh
fn td_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn td_rc(v: int, mm: int, neg: int, f: int, zl: int, det: int) -> int =
  (zl != 1 || det != 1) ? 601 :
  (neg != 4 ? 602 :
  (f < 8 ? 603 :
  (v < 120 ? 604 :
  (mm != 0 ? 605 : 0))));

fn ex_tender_parity_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let v = ints_get(buf, 1, -1) in
     let mm = ints_get(buf, 2, -1) in
     let neg = ints_get(buf, 3, -1) in
     let f = ints_get(buf, 4, -1) in
     let zl = ints_get(buf, 5, -1) in
     let det = ints_get(buf, 6, -1) in
     let r = td_rc(v, mm, neg, f, zl, det) in
     r == 0 ? td_res(buf, 0, v) : (r == 604 ? td_res(buf, 604, v) : (r == 605 ? td_res(buf, 605, mm) : td_res(buf, r, -1)))) :
  (mode == 1 ?
    (let ok = (td_rc(120, 0, 4, 8, 1, 1) == 0 ? 1 : 0) +
              (td_rc(120, 0, 4, 8, 0, 1) == 601 ? 1 : 0) +
              (td_rc(120, 0, 3, 8, 1, 1) == 602 ? 1 : 0) +
              (td_rc(120, 0, 4, 7, 1, 1) == 603 ? 1 : 0) +
              (td_rc(119, 0, 4, 8, 1, 1) == 604 ? 1 : 0) +
              (td_rc(120, 1, 4, 8, 1, 1) == 605 ? 1 : 0) in
     ok == 6 ? td_res(buf, 0, 6) : td_res(buf, 1, ok)) :
  td_res(buf, 2, -1));
