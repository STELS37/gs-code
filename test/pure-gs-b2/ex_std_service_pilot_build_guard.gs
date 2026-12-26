// Pure-GS zero-libc guard for examples/std-service-pilot/build.sh
fn sb_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn sb_rc(reg: int, sc: int, sr: int, b: int, mb: int) -> int =
  (reg != 0 || sc != 2 || sr != 1) ? 501 :
  ((b <= 0 || mb <= 0) ? 502 :
  (b > mb ? 503 : 0));

fn ex_std_service_pilot_build_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let reg = ints_get(buf, 1, -1) in
     let sc = ints_get(buf, 2, -1) in
     let sr = ints_get(buf, 3, -1) in
     let b = ints_get(buf, 4, -1) in
     let mb = ints_get(buf, 5, -1) in
     let r = sb_rc(reg, sc, sr, b, mb) in
     r == 0 ? sb_res(buf, 0, b) : (r == 501 ? sb_res(buf, 501, 0) : sb_res(buf, r, b))) :
  (mode == 1 ?
    (let ok = (sb_rc(0, 2, 1, 12345, 65536) == 0 ? 1 : 0) +
              (sb_rc(1, 2, 1, 12345, 65536) == 501 ? 1 : 0) +
              (sb_rc(0, 2, 1, 0, 65536) == 502 ? 1 : 0) +
              (sb_rc(0, 2, 1, 70000, 65536) == 503 ? 1 : 0) in
     ok == 4 ? sb_res(buf, 0, 4) : sb_res(buf, 1, ok)) :
  sb_res(buf, 2, -1));
