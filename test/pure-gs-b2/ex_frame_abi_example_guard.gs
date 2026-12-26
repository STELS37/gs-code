// Pure-GS zero-libc guard for examples/zero-copy-frame-abi/test.sh
fn fa_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn fa_rc(dr: int, ds: int, i: int, d: int, n: int, f: int, sr: int, ss: int) -> int =
  (dr != 1 || ds != 1) ? 901 :
  ((i != 0 || d != 0 || n != 0) ? 902 :
  (f < 20 ? 903 :
  ((sr <= 0 || ss <= 0) ? 904 : 0)));

fn ex_frame_abi_example_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let dr = ints_get(buf, 1, -1) in
     let ds = ints_get(buf, 2, -1) in
     let i = ints_get(buf, 3, -1) in
     let d = ints_get(buf, 4, -1) in
     let n = ints_get(buf, 5, -1) in
     let f = ints_get(buf, 6, -1) in
     let sr = ints_get(buf, 7, -1) in
     let ss = ints_get(buf, 8, -1) in
     let r = fa_rc(dr, ds, i, d, n, f, sr, ss) in
     r == 0 ? fa_res(buf, 0, sr + ss) :
     (r == 902 ? fa_res(buf, 902, i + d + n) :
     (r == 903 ? fa_res(buf, 903, f) : fa_res(buf, r, 0)))) :
  (mode == 1 ?
    (let ok = (fa_rc(1, 1, 0, 0, 0, 20, 4000, 3500) == 0 ? 1 : 0) +
              (fa_rc(0, 1, 0, 0, 0, 20, 4000, 3500) == 901 ? 1 : 0) +
              (fa_rc(1, 1, 1, 0, 0, 20, 4000, 3500) == 902 ? 1 : 0) +
              (fa_rc(1, 1, 0, 0, 0, 19, 4000, 3500) == 903 ? 1 : 0) +
              (fa_rc(1, 1, 0, 0, 0, 20, 0, 3500) == 904 ? 1 : 0) in
     ok == 5 ? fa_res(buf, 0, 5) : fa_res(buf, 1, ok)) :
  fa_res(buf, 2, -1));
