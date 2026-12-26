// Pure-GS zero-libc guard for examples/zero-copy-frame-abi/test_greenchat_parity.sh
fn gc_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn gc_rc(v: int, mm: int, neg: int, f: int, sl: int, zl: int, det: int) -> int =
  (zl != 1 || det != 1) ? 101 :
  (neg != 4 ? 102 :
  ((f != 16 || sl != 32) ? 103 :
  (v < 120 ? 104 :
  (mm != 0 ? 105 : 0))));

fn ex_greenchat_parity_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let v = ints_get(buf, 1, -1) in
     let mm = ints_get(buf, 2, -1) in
     let neg = ints_get(buf, 3, -1) in
     let f = ints_get(buf, 4, -1) in
     let sl = ints_get(buf, 5, -1) in
     let zl = ints_get(buf, 6, -1) in
     let det = ints_get(buf, 7, -1) in
     let r = gc_rc(v, mm, neg, f, sl, zl, det) in
     r == 0 ? gc_res(buf, 0, v) : (r == 104 ? gc_res(buf, 104, v) : (r == 105 ? gc_res(buf, 105, mm) : gc_res(buf, r, -1)))) :
  (mode == 1 ?
    (let ok = (gc_rc(120, 0, 4, 16, 32, 1, 1) == 0 ? 1 : 0) +
              (gc_rc(120, 0, 4, 16, 32, 0, 1) == 101 ? 1 : 0) +
              (gc_rc(120, 0, 3, 16, 32, 1, 1) == 102 ? 1 : 0) +
              (gc_rc(120, 0, 4, 15, 32, 1, 1) == 103 ? 1 : 0) +
              (gc_rc(119, 0, 4, 16, 32, 1, 1) == 104 ? 1 : 0) +
              (gc_rc(120, 1, 4, 16, 32, 1, 1) == 105 ? 1 : 0) in
     ok == 6 ? gc_res(buf, 0, 6) : gc_res(buf, 1, ok)) :
  gc_res(buf, 2, -1));
