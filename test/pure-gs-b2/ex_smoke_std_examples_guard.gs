// Pure-GS zero-libc guard for examples/smoke-std-examples.sh
fn se_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn se_rc(hzl: int, hok: int, pok: int, chk: int, md: int, cyc: int) -> int =
  hzl != 1 ? 401 :
  (hok != 1 ? 402 :
  (pok != 1 ? 403 :
  ((md <= 0 || chk < md) ? 404 :
  (cyc != 0 ? 405 : 0))));

fn ex_smoke_std_examples_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let hzl = ints_get(buf, 1, -1) in
     let hok = ints_get(buf, 2, -1) in
     let pok = ints_get(buf, 3, -1) in
     let chk = ints_get(buf, 4, -1) in
     let md = ints_get(buf, 5, -1) in
     let cyc = ints_get(buf, 6, -1) in
     let r = se_rc(hzl, hok, pok, chk, md, cyc) in
     r == 0 ? se_res(buf, 0, chk) : (r == 404 ? se_res(buf, 404, chk) : (r == 405 ? se_res(buf, 405, cyc) : se_res(buf, r, 0)))) :
  (mode == 1 ?
    (let ok = (se_rc(1, 1, 1, 9, 9, 0) == 0 ? 1 : 0) +
              (se_rc(0, 1, 1, 9, 9, 0) == 401 ? 1 : 0) +
              (se_rc(1, 0, 1, 9, 9, 0) == 402 ? 1 : 0) +
              (se_rc(1, 1, 0, 9, 9, 0) == 403 ? 1 : 0) +
              (se_rc(1, 1, 1, 8, 9, 0) == 404 ? 1 : 0) +
              (se_rc(1, 1, 1, 9, 9, 1) == 405 ? 1 : 0) in
     ok == 6 ? se_res(buf, 0, 6) : se_res(buf, 1, ok)) :
  se_res(buf, 2, -1));
