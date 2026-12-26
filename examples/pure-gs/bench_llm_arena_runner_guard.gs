// Pure-GS zero-libc guard for benchmarks/agentic-arena/llm_arena_runner.py
fn la_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn la_rc(done: int, tot: int, to: int, mto: int, pe: int, sc: int, msc: int) -> int =
  (tot <= 0 || done != tot) ? 801 :
  ((mto < 0 || to < 0 || to > mto) ? 802 :
  (pe != 0 ? 803 :
  (sc < msc ? 804 : 0)));

fn bench_llm_arena_runner_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let d = ints_get(buf, 1, -1) in
     let t = ints_get(buf, 2, -1) in
     let to = ints_get(buf, 3, -1) in
     let mto = ints_get(buf, 4, -1) in
     let pe = ints_get(buf, 5, -1) in
     let sc = ints_get(buf, 6, -1) in
     let msc = ints_get(buf, 7, -1) in
     let r = la_rc(d, t, to, mto, pe, sc, msc) in
     r == 0 ? la_res(buf, 0, sc) : (r == 801 ? la_res(buf, 801, d) : (r == 802 ? la_res(buf, 802, to) : (r == 803 ? la_res(buf, 803, pe) : la_res(buf, 804, sc))))) :
  (mode == 1 ?
    (let s = (la_rc(52, 52, 0, 2, 0, 95, 80) == 0 ? 1 : 0) +
             (la_rc(51, 52, 0, 2, 0, 95, 80) == 801 ? 1 : 0) +
             (la_rc(52, 52, 3, 2, 0, 95, 80) == 802 ? 1 : 0) +
             (la_rc(52, 52, 0, 2, 1, 95, 80) == 803 ? 1 : 0) +
             (la_rc(52, 52, 0, 2, 0, 79, 80) == 804 ? 1 : 0) in
     s == 5 ? la_res(buf, 0, 5) : la_res(buf, 1, s)) :
  la_res(buf, 2, -1));
