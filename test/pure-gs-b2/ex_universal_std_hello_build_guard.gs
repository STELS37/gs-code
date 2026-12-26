// Pure-GS zero-libc guard for examples/universal-std-hello/build.sh
fn ub_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn ub_rc(rok: int, reg: int, sc: int, sr: int, b: int) -> int =
  rok != 1 ? 701 :
  ((reg != 0 || sc != 2 || sr != 1) ? 702 :
  ((b <= 0 || b > 1048576) ? 703 : 0));

fn ex_universal_std_hello_build_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let rok = ints_get(buf, 1, -1) in
     let reg = ints_get(buf, 2, -1) in
     let sc = ints_get(buf, 3, -1) in
     let sr = ints_get(buf, 4, -1) in
     let b = ints_get(buf, 5, -1) in
     let r = ub_rc(rok, reg, sc, sr, b) in
     r == 0 ? ub_res(buf, 0, b) : (r == 703 ? ub_res(buf, 703, b) : ub_res(buf, r, 0))) :
  (mode == 1 ?
    (let ok = (ub_rc(1, 0, 2, 1, 4096) == 0 ? 1 : 0) +
              (ub_rc(0, 0, 2, 1, 4096) == 701 ? 1 : 0) +
              (ub_rc(1, 1, 2, 1, 4096) == 702 ? 1 : 0) +
              (ub_rc(1, 0, 2, 1, 0) == 703 ? 1 : 0) in
     ok == 4 ? ub_res(buf, 0, 4) : ub_res(buf, 1, ok)) :
  ub_res(buf, 2, -1));
