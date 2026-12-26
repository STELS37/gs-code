// Pure-GS zero-libc guard for test/helpers/raster-png-decode-elf.mjs
// buf[0]=mode (0=check_budget, 1=selftest)
// buf[1]=width (1..16384), buf[2]=height (1..16384), buf[3]=bit_depth (1|2|4|8|16),
// buf[4]=max_mem_kib (>=1)
// Out: (0, est_kib) PASS | (1, fail_code) | (2, -1)
fn rp_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn rp_depth_ok(d: int) -> int =
  (d == 1 || d == 2 || d == 4 || d == 8 || d == 16) ? 1 : 0;

fn rp_eval(w: int, h: int, d: int, max_kib: int) -> int =
  (w < 1 || w > 16384 || h < 1 || h > 16384) ? 301 :
  (rp_depth_ok(d) != 1 ? 302 :
  (max_kib < 1 ? 303 :
  (let est_kib = (w * h * 4 * ((d + 7) / 8) + 1023) / 1024 in
   est_kib <= max_kib ? 0 : 304)));

fn test_raster_png_budget_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let w = ints_get(buf, 1, 0) in
     let h = ints_get(buf, 2, 0) in
     let d = ints_get(buf, 3, 0) in
     let mk = ints_get(buf, 4, 0) in
     let fc = rp_eval(w, h, d, mk) in
     let est = (w * h * 4 * ((d + 7) / 8) + 1023) / 1024 in
     fc == 0 ? rp_res(buf, 0, est) : rp_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (rp_eval(64, 64, 8, 64) == 0 ? 1 : 0) +
              (rp_eval(0, 64, 8, 64) == 301 ? 1 : 0) +
              (rp_eval(64, 64, 3, 64) == 302 ? 1 : 0) +
              (rp_eval(1024, 1024, 8, 1024) == 304 ? 1 : 0) in
     ok == 4 ? rp_res(buf, 0, 4) : rp_res(buf, 1, ok)) :
  rp_res(buf, 2, -1));
