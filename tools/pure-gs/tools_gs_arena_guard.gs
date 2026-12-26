// Pure-GS zero-libc guard for tools/gs-arena/gs-arena.sh
// buf[0]=mode (0=regression_guard, 1=selftest)
// buf[1]=kernel_exec (1), buf[2]=baseline_present (1), buf[3]=sha_match (1),
// buf[4]=cand_bytes (>=0), buf[5]=base_bytes (>=0), buf[6]=max_bytes_pct (>=0),
// buf[7]=score_drop_ok (1=cand_score >= base_score - max_score_drop)
// Out: (0, cand_bytes-base_bytes) PASS | (1, fail_code) | (2, -1)
fn ga_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn ga_eval(ke: int, bp: int, sm: int, cb: int, bb: int, pct: int, sdok: int) -> int =
  ke != 1 ? 101 :
  (bp != 1 ? 102 :
  (sm != 1 ? 103 :
  ((cb < 0 || bb < 0 || pct < 0) ? 104 :
  (cb > bb + (bb * pct) / 100 ? 105 :
  (sdok != 1 ? 106 : 0)))));

fn tools_gs_arena_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let cb = ints_get(buf, 4, -1) in
     let bb = ints_get(buf, 5, -1) in
     let fc = ga_eval(
       ints_get(buf, 1, 0), ints_get(buf, 2, 0), ints_get(buf, 3, 0),
       cb, bb, ints_get(buf, 6, -1), ints_get(buf, 7, 0)) in
     fc == 0 ? ga_res(buf, 0, cb - bb) : ga_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (ga_eval(1, 1, 1, 100, 100, 0, 1) == 0 ? 1 : 0) +
              (ga_eval(1, 1, 1, 105, 100, 5, 1) == 0 ? 1 : 0) +
              (ga_eval(1, 1, 1, 106, 100, 5, 1) == 105 ? 1 : 0) +
              (ga_eval(1, 1, 0, 100, 100, 0, 1) == 103 ? 1 : 0) in
     ok == 4 ? ga_res(buf, 0, 4) : ga_res(buf, 1, ok)) :
  ga_res(buf, 2, -1));
