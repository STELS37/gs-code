// Pure-GS zero-libc guard for benchmarks/agentic-arena/validate-arena.sh
fn va_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn va_rc(bok: int, v2ok: int, eok: int, sok: int, cols: int, dups: int, lv: int) -> int =
  (bok != 1 || v2ok != 1 || eok != 1) ? 1001 :
  (sok != 1 ? 1002 :
  (cols != 5 ? 1003 :
  (dups != 0 ? 1004 :
  (lv != 0 ? 1005 : 0))));

fn bench_validate_arena_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let bok = ints_get(buf, 1, -1) in
     let v2ok = ints_get(buf, 2, -1) in
     let eok = ints_get(buf, 3, -1) in
     let sok = ints_get(buf, 4, -1) in
     let cols = ints_get(buf, 5, -1) in
     let dups = ints_get(buf, 6, -1) in
     let lv = ints_get(buf, 7, -1) in
     let r = va_rc(bok, v2ok, eok, sok, cols, dups, lv) in
     r == 0 ? va_res(buf, 0, cols) :
     (r == 1003 ? va_res(buf, 1003, cols) :
     (r == 1004 ? va_res(buf, 1004, dups) :
     (r == 1005 ? va_res(buf, 1005, lv) : va_res(buf, r, -1))))) :
  (mode == 1 ?
    (let s = (va_rc(1, 1, 1, 1, 5, 0, 0) == 0 ? 1 : 0) +
             (va_rc(0, 1, 1, 1, 5, 0, 0) == 1001 ? 1 : 0) +
             (va_rc(1, 1, 1, 0, 5, 0, 0) == 1002 ? 1 : 0) +
             (va_rc(1, 1, 1, 1, 4, 0, 0) == 1003 ? 1 : 0) +
             (va_rc(1, 1, 1, 1, 5, 1, 0) == 1004 ? 1 : 0) +
             (va_rc(1, 1, 1, 1, 5, 0, 1) == 1005 ? 1 : 0) in
     s == 6 ? va_res(buf, 0, 6) : va_res(buf, 1, s)) :
  va_res(buf, 2, -1));
