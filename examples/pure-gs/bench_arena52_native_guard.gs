// Pure-GS zero-libc guard for benchmarks/agentic-arena/run-arena52-native.sh
fn a5_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn a5_rc(lim: int, mok: int, tok: int, ran: int, mran: int) -> int =
  lim < 0 ? 901 :
  (mok != 1 ? 902 :
  (tok != 1 ? 903 :
  ((mran <= 0 || ran < mran) ? 904 :
  ((lim > 0 && ran > lim) ? 905 : 0))));

fn bench_arena52_native_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let lim = ints_get(buf, 1, -1) in
     let mok = ints_get(buf, 2, -1) in
     let tok = ints_get(buf, 3, -1) in
     let ran = ints_get(buf, 4, -1) in
     let mran = ints_get(buf, 5, -1) in
     let r = a5_rc(lim, mok, tok, ran, mran) in
     r == 0 ? a5_res(buf, 0, ran) : (r >= 904 ? a5_res(buf, r, ran) : a5_res(buf, r, -1))) :
  (mode == 1 ?
    (let s = (a5_rc(0, 1, 1, 52, 52) == 0 ? 1 : 0) +
             (a5_rc(10, 1, 1, 10, 1) == 0 ? 1 : 0) +
             (a5_rc(-1, 1, 1, 52, 52) == 901 ? 1 : 0) +
             (a5_rc(0, 0, 1, 52, 52) == 902 ? 1 : 0) +
             (a5_rc(0, 1, 0, 52, 52) == 903 ? 1 : 0) +
             (a5_rc(0, 1, 1, 51, 52) == 904 ? 1 : 0) +
             (a5_rc(10, 1, 1, 11, 1) == 905 ? 1 : 0) in
     s == 7 ? a5_res(buf, 0, 7) : a5_res(buf, 1, s)) :
  a5_res(buf, 2, -1));
