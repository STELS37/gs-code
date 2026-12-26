// Pure-GS zero-libc guard for examples/zero-copy-frame-abi/test_myvpn_parity.sh
fn mv_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn mv_rc(v: int, mm: int, neg: int, f: int, ssz: int, rsz: int, zl: int, det: int) -> int =
  (zl != 1 || det != 1) ? 301 :
  (neg != 4 ? 302 :
  (f != 16 ? 303 :
  ((ssz <= 0 || rsz <= 0) ? 304 :
  (v < 100 ? 305 :
  (mm != 0 ? 306 : 0)))));

fn ex_myvpn_parity_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let v = ints_get(buf, 1, -1) in
     let mm = ints_get(buf, 2, -1) in
     let neg = ints_get(buf, 3, -1) in
     let f = ints_get(buf, 4, -1) in
     let ssz = ints_get(buf, 5, -1) in
     let rsz = ints_get(buf, 6, -1) in
     let zl = ints_get(buf, 7, -1) in
     let det = ints_get(buf, 8, -1) in
     let r = mv_rc(v, mm, neg, f, ssz, rsz, zl, det) in
     r == 0 ? mv_res(buf, 0, v) : (r == 305 ? mv_res(buf, 305, v) : (r == 306 ? mv_res(buf, 306, mm) : mv_res(buf, r, -1)))) :
  (mode == 1 ?
    (let ok = (mv_rc(100, 0, 4, 16, 4096, 8192, 1, 1) == 0 ? 1 : 0) +
              (mv_rc(100, 0, 4, 16, 4096, 8192, 0, 1) == 301 ? 1 : 0) +
              (mv_rc(100, 0, 3, 16, 4096, 8192, 1, 1) == 302 ? 1 : 0) +
              (mv_rc(100, 0, 4, 15, 4096, 8192, 1, 1) == 303 ? 1 : 0) +
              (mv_rc(100, 0, 4, 16, 0, 8192, 1, 1) == 304 ? 1 : 0) +
              (mv_rc(99, 0, 4, 16, 4096, 8192, 1, 1) == 305 ? 1 : 0) +
              (mv_rc(100, 1, 4, 16, 4096, 8192, 1, 1) == 306 ? 1 : 0) in
     ok == 7 ? mv_res(buf, 0, 7) : mv_res(buf, 1, ok)) :
  mv_res(buf, 2, -1));
