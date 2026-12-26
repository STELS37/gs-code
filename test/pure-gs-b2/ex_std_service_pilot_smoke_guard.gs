// Pure-GS zero-libc guard for examples/std-service-pilot/smoke.sh
fn ss_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn ss_rc(p: int, y: int, g: int, zl: int) -> int =
  zl != 1 ? 601 :
  ((p < 0 || y < 1970 || y > 2100) ? 602 :
  (p > 4096 ? (g != 413 ? 603 : 0) : (g != 66058 ? 604 : 0)));

fn ex_std_service_pilot_smoke_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let p = ints_get(buf, 1, -1) in
     let y = ints_get(buf, 2, -1) in
     let g = ints_get(buf, 3, -1) in
     let zl = ints_get(buf, 4, -1) in
     let r = ss_rc(p, y, g, zl) in
     r == 0 ? (p > 4096 ? ss_res(buf, 0, 413) : ss_res(buf, 0, 66058)) :
     ((r == 601 || r == 602) ? ss_res(buf, r, -1) : ss_res(buf, r, g))) :
  (mode == 1 ?
    (let ok = (ss_rc(100, 2024, 66058, 1) == 0 ? 1 : 0) +
              (ss_rc(5000, 2024, 413, 1) == 0 ? 1 : 0) +
              (ss_rc(100, 2024, 66058, 0) == 601 ? 1 : 0) +
              (ss_rc(-1, 2024, 66058, 1) == 602 ? 1 : 0) +
              (ss_rc(5000, 2024, 200, 1) == 603 ? 1 : 0) +
              (ss_rc(100, 2024, 999, 1) == 604 ? 1 : 0) in
     ok == 6 ? ss_res(buf, 0, 6) : ss_res(buf, 1, ok)) :
  ss_res(buf, 2, -1));
